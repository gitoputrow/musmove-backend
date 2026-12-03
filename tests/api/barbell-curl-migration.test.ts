import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type { Database } from "../../src/db/client";
import * as schema from "../../src/db/schema";
import journal from "../../drizzle/meta/_journal.json";
import { getExerciseCatalog, getExerciseDetail } from "../../src/modules/catalog/exercises";
import { getEquipmentExercises } from "../../src/modules/equipment/service";

const added = "barbell_curl";

test("0061 adds the barbell bicep curl to the Bicep Curl family and leaves the other curls, programs and history untouched", async () => {
  const db = new PGlite();
  const globals = globalThis as unknown as { musmoveDatabase?: Database; musmovePool?: unknown };
  const previousDb = globals.musmoveDatabase, previousPool = globals.musmovePool;
  globals.musmovePool = { query() { throw new Error("Live database forbidden in isolated test"); } };
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const timestamp = journal.entries.find(e => e.tag === "0061_barbell_bicep_curl")!.when;
    const index = migrations.findIndex(m => m.folderMillis === timestamp); assert.ok(index > 0);
    for (const migration of migrations.slice(0, index)) await db.exec(migration.sql.join("\n"));

    const userId = randomUUID();
    await db.query("INSERT INTO users(id,issuer,subject) VALUES($1::uuid,$2,$1::text)", [userId, "synthetic"]);
    const snapshot = [{ id: "curl", idLabel: "Bicep Curl (Dumbbell)", enLabel: "Bicep Curl (Dumbbell)",
      requirements: [["dumbbell"]], sets: 1, reps: 12, targetWeightKg: null }];
    const logs = [{ exerciseId: "curl", setNumber: 1, completed: true, reps: 12, weightKg: 10 }];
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
    assert.deepEqual(await counts(), { exercises: 159, families: 99, equipment: 40 });

    await db.exec("BEGIN"); await db.exec(migrations[index].sql.join("\n")); await db.exec("COMMIT");

    assert.deepEqual(await counts(), { exercises: 160, families: 99, equipment: 40 });
    assert.deepEqual(await history(), historyBefore);
    assert.deepEqual(await programs(), programsBefore);
    assert.deepEqual(await existing(), existingBefore, "every other exercise, including the dumbbell curls, is unchanged");
    assert.deepEqual(await families(), familiesBefore, "no family is added or changed");
    assert.ok(await version() > versionBefore);
    const rows = (await db.query(`SELECT id,id_label,en_label,default_sets,default_reps,tracking_type,default_duration_seconds,requirements,movement_tags,
        muscle_targets,active,gif_url,video_main_url,tutorial_video_url,short_label,family_id
      FROM exercise_catalog WHERE mode='gym' AND id = $1`, [added])).rows;
    assert.deepEqual(rows, [{
      id: added, id_label: "Bicep Curl (Barbell)", en_label: "Bicep Curl (Barbell)",
      default_sets: 3, default_reps: 10, tracking_type: "repetitions", default_duration_seconds: null, requirements: [["barbell"]],
      movement_tags: ["elbow", "wrist"],
      muscle_targets: { version: "1", primary: ["biceps"], secondary: ["forearms"] }, active: true, gif_url: null, video_main_url: null, tutorial_video_url: null,
      short_label: "Bicep Curl (Barbell)", family_id: "curl",
    }]);

    // Re-running changes nothing.
    const catalog = () => db.query("SELECT * FROM exercise_catalog ORDER BY mode,id").then(r => r.rows);
    const before = await catalog();
    await db.exec(migrations[index].sql.join("\n"));
    assert.deepEqual(await catalog(), before);

    // API after every later migration: family, search and equipment scan.
    for (const migration of migrations.slice(index + 1)) await db.exec(migration.sql.join("\n"));
    globals.musmoveDatabase = drizzle(db, { schema }) as unknown as Database;
    const detail = await getExerciseDetail({ mode: "gym", id: added });
    assert.deepEqual({ enLabel: detail.exercise.enLabel, shortLabel: detail.exercise.shortLabel, family: detail.exercise.family },
      { enLabel: "Bicep Curl (Barbell)", shortLabel: "Bicep Curl (Barbell)", family: { id: "curl", label: "Bicep Curl" } });
    assert.deepEqual((await getExerciseCatalog({ q: "bicep" })).exercises.map(e => e.id), ["barbell_curl", "curl", "seated_dumbbell_curl"]);
    const barbell = await getEquipmentExercises(["barbell"], "gym");
    const dumbbell = await getEquipmentExercises(["dumbbell"], "gym");
    assert.ok(barbell.ready.some(e => e.id === added));
    assert.ok(!dumbbell.ready.some(e => e.id === added));
  } finally {
    globals.musmoveDatabase = previousDb; globals.musmovePool = previousPool;
    await db.close();
  }
});

test("0061 leaves an existing exercise with the same name untouched", async () => {
  const db = new PGlite();
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const timestamp = journal.entries.find(e => e.tag === "0061_barbell_bicep_curl")!.when;
    const index = migrations.findIndex(m => m.folderMillis === timestamp); assert.ok(index > 0);
    for (const migration of migrations.slice(0, index)) await db.exec(migration.sql.join("\n"));
    await db.exec("UPDATE exercise_catalog SET en_label='Bicep Curl (Barbell)' WHERE mode='gym' AND id='hammer_curl'");
    const catalog = () => db.query("SELECT * FROM exercise_catalog ORDER BY mode,id").then(r => r.rows);
    const before = await catalog();
    await db.exec(migrations[index].sql.join("\n"));
    assert.deepEqual(await catalog(), before);
  } finally {
    await db.close();
  }
});
