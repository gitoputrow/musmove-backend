import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type { Database } from "../../src/db/client";
import * as schema from "../../src/db/schema";
import journal from "../../drizzle/meta/_journal.json";
import { getExerciseDetail } from "../../src/modules/catalog/exercises";
import { getEquipmentExercises } from "../../src/modules/equipment/service";

const added = "dumbbell_front_raise";

test("0054 adds the dumbbell front raise with its own family and leaves lateral raises, programs and history untouched", async () => {
  const db = new PGlite();
  const globals = globalThis as unknown as { musmoveDatabase?: Database; musmovePool?: unknown };
  const previousDb = globals.musmoveDatabase, previousPool = globals.musmovePool;
  globals.musmovePool = { query() { throw new Error("Live database forbidden in isolated test"); } };
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const timestamp = journal.entries.find(e => e.tag === "0054_dumbbell_front_raise")!.when;
    const index = migrations.findIndex(m => m.folderMillis === timestamp); assert.ok(index > 0);
    for (const migration of migrations.slice(0, index)) await db.exec(migration.sql.join("\n"));

    const userId = randomUUID();
    await db.query("INSERT INTO users(id,issuer,subject) VALUES($1::uuid,$2,$1::text)", [userId, "synthetic"]);
    const snapshot = [{ id: "raise", idLabel: "Lateral Raise (Dumbbell)", enLabel: "Lateral Raise (Dumbbell)",
      requirements: [["dumbbell"]], sets: 1, reps: 10, targetWeightKg: null }];
    const logs = [{ exerciseId: "raise", setNumber: 1, completed: true, reps: 10, weightKg: 6 }];
    await db.query(`INSERT INTO workout_sessions(user_id,id,plan_id,mode,status,started_at,finished_at,recorded_on,exercise_snapshot,set_log,legacy_metadata,version)
      VALUES($1,'old-session','manual','gym','completed','2026-10-20T00:00:00Z','2026-10-20T00:30:00Z','2026-10-20',$2::jsonb,$3::jsonb,$4::jsonb,7)`,
    [userId, JSON.stringify(snapshot), JSON.stringify(logs), JSON.stringify({ source: "manual" })]);

    const history = () => db.query("SELECT exercise_snapshot,set_log,version,updated_at FROM workout_sessions").then(r => r.rows);
    const programs = () => db.query("SELECT * FROM workout_program_exercises ORDER BY program_id,position").then(r => r.rows);
    const version = () => db.query<{ v: string }>("SELECT version::text v FROM catalog_state WHERE name='exercises'").then(r => BigInt(r.rows[0].v));
    const existing = () => db.query("SELECT * FROM exercise_catalog WHERE NOT (mode='gym' AND id = $1) ORDER BY mode,id", [added]).then(r => r.rows);
    const families = () => db.query<{ id: string; label: string }>("SELECT * FROM exercise_families ORDER BY id").then(r => r.rows);
    const counts = () => db.query<{ exercises: number; families: number; equipment: number }>(
      "SELECT (SELECT count(*)::int FROM exercise_catalog) exercises, (SELECT count(*)::int FROM exercise_families) families, (SELECT count(*)::int FROM equipment_catalog) equipment").then(r => r.rows[0]);
    const historyBefore = await history(), programsBefore = await programs(), versionBefore = await version();
    const existingBefore = await existing(), familiesBefore = await families();
    assert.deepEqual(await counts(), { exercises: 154, families: 97, equipment: 40 });

    await db.exec("BEGIN"); await db.exec(migrations[index].sql.join("\n")); await db.exec("COMMIT");

    assert.deepEqual(await counts(), { exercises: 155, families: 98, equipment: 40 });
    assert.deepEqual(await history(), historyBefore);
    assert.deepEqual(await programs(), programsBefore);
    assert.deepEqual(await existing(), existingBefore, "every other exercise, including the lateral raises, is unchanged");
    assert.deepEqual((await families()).filter(f => f.id !== "front_raise"), familiesBefore);
    assert.ok(await version() > versionBefore);
    const rows = (await db.query(`SELECT e.id,e.id_label,e.en_label,e.default_sets,e.default_reps,e.tracking_type,e.default_duration_seconds,e.requirements,e.movement_tags,
        e.muscle_targets,e.active,e.gif_url,e.video_main_url,e.tutorial_video_url,e.short_label,e.family_id,f.label family_label
      FROM exercise_catalog e JOIN exercise_families f ON f.id=e.family_id WHERE e.mode='gym' AND e.id = $1`, [added])).rows;
    assert.deepEqual(rows, [{
      id: added, id_label: "Front Raise (Dumbbell)", en_label: "Front Raise (Dumbbell)",
      default_sets: 3, default_reps: 10, tracking_type: "repetitions", default_duration_seconds: null, requirements: [["dumbbell"]],
      movement_tags: ["shoulder", "elbow", "wrist"],
      muscle_targets: { version: "1", primary: ["shoulders"], secondary: [] }, active: true, gif_url: null, video_main_url: null, tutorial_video_url: null,
      short_label: "Front Raise (Dumbbell)", family_id: "front_raise", family_label: "Front Raise",
    }]);

    // Re-running changes nothing.
    const catalog = () => db.query("SELECT * FROM exercise_catalog ORDER BY mode,id").then(r => r.rows);
    const before = await catalog(), familiesAfter = await families();
    await db.exec(migrations[index].sql.join("\n"));
    assert.deepEqual(await catalog(), before);
    assert.deepEqual(await families(), familiesAfter);

    // API: template name and equipment scan (ready with dumbbell only).
    for (const migration of migrations.slice(index + 1)) await db.exec(migration.sql.join("\n"));
    globals.musmoveDatabase = drizzle(db, { schema }) as unknown as Database;
    const detail = await getExerciseDetail({ mode: "gym", id: added });
    assert.deepEqual({ shortLabel: detail.exercise.shortLabel, family: detail.exercise.family },
      { shortLabel: "Front Raise (Dumbbell)", family: { id: "front_raise", label: "Front Raise" } });
    const dumbbellOnly = await getEquipmentExercises(["dumbbell"], "gym");
    assert.ok(dumbbellOnly.ready.some(e => e.id === added));
    assert.ok(!dumbbellOnly.needsMoreEquipment.some(e => e.id === added));
  } finally {
    globals.musmoveDatabase = previousDb; globals.musmovePool = previousPool;
    await db.close();
  }
});

test("0054 leaves an existing front raise and the families untouched", async () => {
  const db = new PGlite();
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const timestamp = journal.entries.find(e => e.tag === "0054_dumbbell_front_raise")!.when;
    const index = migrations.findIndex(m => m.folderMillis === timestamp); assert.ok(index > 0);
    for (const migration of migrations.slice(0, index)) await db.exec(migration.sql.join("\n"));
    // A pre-existing row with the same name under another ID blocks the insert, including its family.
    await db.exec(`INSERT INTO exercise_catalog (id, mode, id_label, en_label, default_sets, default_reps, requirements, movement_tags, tracking_type, muscle_targets, family_id, short_label, active)
      SELECT 'front_raise_existing', 'gym', 'Front Raise (Dumbbell)', 'Front Raise (Dumbbell)', 3, 10, '[["dumbbell"]]'::jsonb, movement_tags, tracking_type, muscle_targets, family_id, short_label, false
      FROM exercise_catalog WHERE mode='gym' AND id='raise'`);
    const snapshot = () => Promise.all([
      db.query("SELECT * FROM exercise_catalog ORDER BY mode,id").then(r => r.rows),
      db.query("SELECT * FROM exercise_families ORDER BY id").then(r => r.rows),
    ]);
    const before = await snapshot();
    await db.exec(migrations[index].sql.join("\n"));
    assert.deepEqual(await snapshot(), before);
  } finally {
    await db.close();
  }
});
