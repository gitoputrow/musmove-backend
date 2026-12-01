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

const added = "seated_dumbbell_front_raise";

test("0055 adds the seated dumbbell front raise to the front raise family and leaves the standing one, programs and history untouched", async () => {
  const db = new PGlite();
  const globals = globalThis as unknown as { musmoveDatabase?: Database; musmovePool?: unknown };
  const previousDb = globals.musmoveDatabase, previousPool = globals.musmovePool;
  globals.musmovePool = { query() { throw new Error("Live database forbidden in isolated test"); } };
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const timestamp = journal.entries.find(e => e.tag === "0055_seated_dumbbell_front_raise")!.when;
    const index = migrations.findIndex(m => m.folderMillis === timestamp); assert.ok(index > 0);
    for (const migration of migrations.slice(0, index)) await db.exec(migration.sql.join("\n"));

    const userId = randomUUID();
    await db.query("INSERT INTO users(id,issuer,subject) VALUES($1::uuid,$2,$1::text)", [userId, "synthetic"]);
    const snapshot = [{ id: "dumbbell_front_raise", idLabel: "Front Raise (Dumbbell)", enLabel: "Front Raise (Dumbbell)",
      requirements: [["dumbbell"]], sets: 1, reps: 10, targetWeightKg: null }];
    const logs = [{ exerciseId: "dumbbell_front_raise", setNumber: 1, completed: true, reps: 10, weightKg: 6 }];
    await db.query(`INSERT INTO workout_sessions(user_id,id,plan_id,mode,status,started_at,finished_at,recorded_on,exercise_snapshot,set_log,legacy_metadata,version)
      VALUES($1,'old-session','manual','gym','completed','2026-10-20T00:00:00Z','2026-10-20T00:30:00Z','2026-10-20',$2::jsonb,$3::jsonb,$4::jsonb,7)`,
    [userId, JSON.stringify(snapshot), JSON.stringify(logs), JSON.stringify({ source: "manual" })]);

    const history = () => db.query("SELECT exercise_snapshot,set_log,version,updated_at FROM workout_sessions").then(r => r.rows);
    const programs = () => db.query("SELECT * FROM workout_program_exercises ORDER BY program_id,position").then(r => r.rows);
    const version = () => db.query<{ v: string }>("SELECT version::text v FROM catalog_state WHERE name='exercises'").then(r => BigInt(r.rows[0].v));
    const existing = () => db.query("SELECT * FROM exercise_catalog WHERE NOT (mode='gym' AND id = $1) ORDER BY mode,id", [added]).then(r => r.rows);
    const families = () => db.query("SELECT * FROM exercise_families ORDER BY id").then(r => r.rows);
    const counts = () => db.query<{ exercises: number; families: number; equipment: number }>(
      "SELECT (SELECT count(*)::int FROM exercise_catalog) exercises, (SELECT count(*)::int FROM exercise_families) families, (SELECT count(*)::int FROM equipment_catalog) equipment").then(r => r.rows[0]);
    const historyBefore = await history(), programsBefore = await programs(), versionBefore = await version();
    const existingBefore = await existing(), familiesBefore = await families();
    assert.deepEqual(await counts(), { exercises: 155, families: 98, equipment: 40 });

    await db.exec("BEGIN"); await db.exec(migrations[index].sql.join("\n")); await db.exec("COMMIT");

    assert.deepEqual(await counts(), { exercises: 156, families: 98, equipment: 40 });
    assert.deepEqual(await history(), historyBefore);
    assert.deepEqual(await programs(), programsBefore);
    assert.deepEqual(await existing(), existingBefore, "every other exercise, including dumbbell_front_raise, is unchanged");
    assert.deepEqual(await families(), familiesBefore, "no family is added or changed");
    assert.ok(await version() > versionBefore);
    const rows = (await db.query(`SELECT id,id_label,en_label,default_sets,default_reps,tracking_type,default_duration_seconds,requirements,movement_tags,
        muscle_targets,active,gif_url,video_main_url,tutorial_video_url,short_label,family_id
      FROM exercise_catalog WHERE mode='gym' AND id = $1`, [added])).rows;
    assert.deepEqual(rows, [{
      id: added, id_label: "Seated Front Raise (Dumbbell)", en_label: "Seated Front Raise (Dumbbell)",
      default_sets: 3, default_reps: 10, tracking_type: "repetitions", default_duration_seconds: null, requirements: [["dumbbell", "bench"]],
      movement_tags: ["shoulder", "elbow", "wrist"],
      muscle_targets: { version: "1", primary: ["shoulders"], secondary: [] }, active: true, gif_url: null, video_main_url: null, tutorial_video_url: null,
      short_label: "Front Raise (Dumbbell)", family_id: "front_raise",
    }]);

    // Re-running changes nothing.
    const catalog = () => db.query("SELECT * FROM exercise_catalog ORDER BY mode,id").then(r => r.rows);
    const before = await catalog();
    await db.exec(migrations[index].sql.join("\n"));
    assert.deepEqual(await catalog(), before);

    // API: template name; equipment scan ready with dumbbell + bench, bench missing with dumbbell only.
    for (const migration of migrations.slice(index + 1)) await db.exec(migration.sql.join("\n"));
    globals.musmoveDatabase = drizzle(db, { schema }) as unknown as Database;
    const detail = await getExerciseDetail({ mode: "gym", id: added });
    assert.deepEqual({ shortLabel: detail.exercise.shortLabel, family: detail.exercise.family },
      { shortLabel: "Front Raise (Dumbbell)", family: { id: "front_raise", label: "Front Raise" } });
    const complete = await getEquipmentExercises(["dumbbell", "bench"], "gym");
    const dumbbellOnly = await getEquipmentExercises(["dumbbell"], "gym");
    assert.ok(complete.ready.some(e => e.id === added));
    assert.ok(!dumbbellOnly.ready.some(e => e.id === added));
    assert.deepEqual(dumbbellOnly.needsMoreEquipment.find(e => e.id === added)?.missingEquipmentOptions, [["bench"]]);
  } finally {
    globals.musmoveDatabase = previousDb; globals.musmovePool = previousPool;
    await db.close();
  }
});
