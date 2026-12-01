import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type { Database } from "../../src/db/client";
import * as schema from "../../src/db/schema";
import journal from "../../drizzle/meta/_journal.json";
import { getEquipmentExercises } from "../../src/modules/equipment/service";

const added = ["dumbbell_triceps_kickback", "lying_dumbbell_triceps_extension"];

test("0044 adds the dumbbell triceps kickback and lying triceps extension and leaves the existing extension, programs and history untouched", async () => {
  const db = new PGlite();
  const globals = globalThis as unknown as { musmoveDatabase?: Database; musmovePool?: unknown };
  const previousDb = globals.musmoveDatabase, previousPool = globals.musmovePool;
  globals.musmovePool = { query() { throw new Error("Live database forbidden in isolated test"); } };
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const timestamp = journal.entries.find(e => e.tag === "0044_dumbbell_triceps_bench")!.when;
    const index = migrations.findIndex(m => m.folderMillis === timestamp); assert.ok(index > 0);
    for (const migration of migrations.slice(0, index)) await db.exec(migration.sql.join("\n"));

    const userId = randomUUID();
    await db.query("INSERT INTO users(id,issuer,subject) VALUES($1::uuid,$2,$1::text)", [userId, "synthetic"]);
    const snapshot = [{ id: "triceps_extension", idLabel: "Ekstensi Trisep (Dumbbell)", enLabel: "Triceps Extension (Dumbbell)",
      requirements: [["dumbbell"]], sets: 1, reps: 12, targetWeightKg: null }];
    const logs = [{ exerciseId: "triceps_extension", setNumber: 1, completed: true, reps: 12, weightKg: 8 }];
    await db.query(`INSERT INTO workout_sessions(user_id,id,plan_id,mode,status,started_at,finished_at,recorded_on,exercise_snapshot,set_log,legacy_metadata,version)
      VALUES($1,'old-session','manual','gym','completed','2026-10-20T00:00:00Z','2026-10-20T00:30:00Z','2026-10-20',$2::jsonb,$3::jsonb,$4::jsonb,7)`,
    [userId, JSON.stringify(snapshot), JSON.stringify(logs), JSON.stringify({ source: "manual" })]);

    const history = () => db.query("SELECT exercise_snapshot,set_log,version,updated_at FROM workout_sessions").then(r => r.rows);
    const programs = () => db.query("SELECT * FROM workout_program_exercises ORDER BY program_id,position").then(r => r.rows);
    const version = () => db.query<{ v: string }>("SELECT version::text v FROM catalog_state WHERE name='exercises'").then(r => BigInt(r.rows[0].v));
    const existing = () => db.query("SELECT * FROM exercise_catalog WHERE NOT (mode='gym' AND id = ANY($1)) ORDER BY mode,id", [added]).then(r => r.rows);
    const counts = () => db.query<{ exercises: number; equipment: number }>("SELECT (SELECT count(*)::int FROM exercise_catalog) exercises, (SELECT count(*)::int FROM equipment_catalog) equipment").then(r => r.rows[0]);
    const historyBefore = await history(), programsBefore = await programs(), versionBefore = await version(), existingBefore = await existing();
    assert.deepEqual(await counts(), { exercises: 146, equipment: 40 });

    await db.exec("BEGIN"); await db.exec(migrations[index].sql.join("\n")); await db.exec("COMMIT");

    assert.deepEqual(await counts(), { exercises: 148, equipment: 40 });
    assert.deepEqual(await history(), historyBefore);
    assert.deepEqual(await programs(), programsBefore);
    assert.deepEqual(await existing(), existingBefore, "every other exercise, including triceps_extension, is unchanged");
    assert.ok(await version() > versionBefore);
    const rows = (await db.query("SELECT id,id_label,en_label,default_sets,default_reps,tracking_type,default_duration_seconds,requirements,movement_tags,muscle_targets,active,gif_url,video_main_url,tutorial_video_url FROM exercise_catalog WHERE mode='gym' AND id = ANY($1) ORDER BY id", [added])).rows;
    const common = { default_sets: 3, default_reps: 12, tracking_type: "repetitions", default_duration_seconds: null, requirements: [["dumbbell", "bench"]],
      muscle_targets: { version: "1", primary: ["triceps"], secondary: [] }, active: true, gif_url: null, video_main_url: null, tutorial_video_url: null };
    assert.deepEqual(rows, [
      { id: "dumbbell_triceps_kickback", id_label: "Triceps Kickback (Dumbbell)", en_label: "Triceps Kickback (Dumbbell)", ...common,
        movement_tags: ["shoulder", "elbow", "wrist", "back", "hip", "knee"] },
      { id: "lying_dumbbell_triceps_extension", id_label: "Lying Triceps Extension (Dumbbell)", en_label: "Lying Triceps Extension (Dumbbell)", ...common,
        movement_tags: ["shoulder", "elbow", "wrist"] },
    ]);

    // Re-running changes nothing.
    const catalog = () => db.query("SELECT * FROM exercise_catalog ORDER BY mode,id").then(r => r.rows);
    const before = await catalog();
    await db.exec(migrations[index].sql.join("\n"));
    assert.deepEqual(await catalog(), before);

    // Equipment scan: ready with dumbbell + bench; bench missing with dumbbell only.
    for (const migration of migrations.slice(index + 1)) await db.exec(migration.sql.join("\n"));
    globals.musmoveDatabase = drizzle(db, { schema }) as unknown as Database;
    const ids = (items: { id: string }[]) => items.map(e => e.id);
    const complete = await getEquipmentExercises(["dumbbell", "bench"], "gym");
    const dumbbellOnly = await getEquipmentExercises(["dumbbell"], "gym");
    assert.ok(ids(dumbbellOnly.ready).includes("triceps_extension"));
    for (const id of added) {
      assert.ok(ids(complete.ready).includes(id), id);
      assert.ok(!ids(dumbbellOnly.ready).includes(id), id);
      assert.deepEqual(dumbbellOnly.needsMoreEquipment.find(e => e.id === id)?.missingEquipmentOptions, [["bench"]], id);
    }
  } finally {
    globals.musmoveDatabase = previousDb; globals.musmovePool = previousPool;
    await db.close();
  }
});
