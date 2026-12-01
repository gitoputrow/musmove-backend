import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type { Database } from "../../src/db/client";
import * as schema from "../../src/db/schema";
import journal from "../../drizzle/meta/_journal.json";
import * as listRoute from "../../app/api/v1/catalog/exercises/route";
import { getEquipmentExercises } from "../../src/modules/equipment/service";

test("0043 adds the seated dumbbell shoulder press and leaves the standing one, programs and history untouched", async () => {
  const db = new PGlite();
  const globals = globalThis as unknown as { musmoveDatabase?: Database; musmovePool?: unknown };
  const previousDb = globals.musmoveDatabase, previousPool = globals.musmovePool;
  globals.musmovePool = { query() { throw new Error("Live database forbidden in isolated test"); } };
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const timestamp = journal.entries.find(e => e.tag === "0043_seated_dumbbell_shoulder_press")!.when;
    const index = migrations.findIndex(m => m.folderMillis === timestamp); assert.ok(index > 0);
    for (const migration of migrations.slice(0, index)) await db.exec(migration.sql.join("\n"));

    const userId = randomUUID();
    await db.query("INSERT INTO users(id,issuer,subject) VALUES($1::uuid,$2,$1::text)", [userId, "synthetic"]);
    const snapshot = [{ id: "dumbbell_shoulder_press", idLabel: "Press Bahu (Dumbbell)", enLabel: "Shoulder Press (Dumbbell)",
      requirements: [["dumbbell"]], sets: 1, reps: 10, targetWeightKg: null }];
    const logs = [{ exerciseId: "dumbbell_shoulder_press", setNumber: 1, completed: true, reps: 10, weightKg: 12 }];
    await db.query(`INSERT INTO workout_sessions(user_id,id,plan_id,mode,status,started_at,finished_at,recorded_on,exercise_snapshot,set_log,legacy_metadata,version)
      VALUES($1,'old-session','manual','gym','completed','2026-10-20T00:00:00Z','2026-10-20T00:30:00Z','2026-10-20',$2::jsonb,$3::jsonb,$4::jsonb,7)`,
    [userId, JSON.stringify(snapshot), JSON.stringify(logs), JSON.stringify({ source: "manual" })]);

    const history = () => db.query("SELECT exercise_snapshot,set_log,version,updated_at FROM workout_sessions").then(r => r.rows);
    const programs = () => db.query("SELECT * FROM workout_program_exercises ORDER BY program_id,position").then(r => r.rows);
    const version = () => db.query<{ v: string }>("SELECT version::text v FROM catalog_state WHERE name='exercises'").then(r => BigInt(r.rows[0].v));
    const standing = () => db.query("SELECT * FROM exercise_catalog WHERE mode='gym' AND id='dumbbell_shoulder_press'").then(r => r.rows);
    const counts = () => db.query<{ exercises: number; equipment: number }>("SELECT (SELECT count(*)::int FROM exercise_catalog) exercises, (SELECT count(*)::int FROM equipment_catalog) equipment").then(r => r.rows[0]);
    const historyBefore = await history(), programsBefore = await programs(), versionBefore = await version(), standingBefore = await standing();
    assert.ok(programsBefore.some(p => (p as { exercise_id: string }).exercise_id === "dumbbell_shoulder_press"));
    assert.deepEqual(await counts(), { exercises: 145, equipment: 40 });

    await db.exec("BEGIN"); await db.exec(migrations[index].sql.join("\n")); await db.exec("COMMIT");

    assert.deepEqual(await counts(), { exercises: 146, equipment: 40 });
    assert.deepEqual(await history(), historyBefore);
    assert.deepEqual(await programs(), programsBefore);
    assert.deepEqual(await standing(), standingBefore);
    assert.ok(await version() > versionBefore);
    const [seated] = (await db.query("SELECT id,id_label,en_label,default_sets,default_reps,tracking_type,default_duration_seconds,requirements,movement_tags,muscle_targets,active,gif_url,video_main_url,tutorial_video_url FROM exercise_catalog WHERE mode='gym' AND id='seated_dumbbell_shoulder_press'")).rows;
    assert.deepEqual(seated, {
      id: "seated_dumbbell_shoulder_press", id_label: "Press Bahu Duduk (Dumbbell)", en_label: "Seated Shoulder Press (Dumbbell)",
      default_sets: 3, default_reps: 10, tracking_type: "repetitions", default_duration_seconds: null,
      requirements: [["dumbbell", "bench"]], movement_tags: ["shoulder", "elbow", "wrist", "back", "overhead_reach"],
      muscle_targets: { version: "1", primary: ["shoulders"], secondary: ["triceps"] }, active: true,
      gif_url: null, video_main_url: null, tutorial_video_url: null,
    });

    // Re-running changes nothing.
    const catalogAfter = () => db.query("SELECT * FROM exercise_catalog ORDER BY mode,id").then(r => r.rows);
    const before = await catalogAfter();
    await db.exec(migrations[index].sql.join("\n"));
    assert.deepEqual(await catalogAfter(), before);

    for (const migration of migrations.slice(index + 1)) await db.exec(migration.sql.join("\n"));
    globals.musmoveDatabase = drizzle(db, { schema }) as unknown as Database;
    // equipmentIds on the catalog matches any listed tool; the equipment scan
    // separates complete equipment (ready) from missing tools.
    const list = async (query: string) => {
      const body = await (await listRoute.GET(new Request(`http://localhost/api/v1/catalog/exercises${query}`))).json();
      return (body.exercises as { id: string }[]).map(e => e.id);
    };
    assert.ok((await list("?mode=gym&equipmentIds=bench")).includes("seated_dumbbell_shoulder_press"));
    assert.ok((await list("?equipment=dumbbell&muscle=shoulders")).includes("seated_dumbbell_shoulder_press"));
    const ids = (items: { id: string }[]) => items.map(e => e.id);
    const complete = await getEquipmentExercises(["dumbbell", "bench"], "gym");
    assert.ok(ids(complete.ready).includes("seated_dumbbell_shoulder_press"));
    const dumbbellOnly = await getEquipmentExercises(["dumbbell"], "gym");
    assert.ok(ids(dumbbellOnly.ready).includes("dumbbell_shoulder_press"));
    assert.ok(!ids(dumbbellOnly.ready).includes("seated_dumbbell_shoulder_press"));
    assert.deepEqual(dumbbellOnly.needsMoreEquipment.find(e => e.id === "seated_dumbbell_shoulder_press")?.missingEquipmentOptions, [["bench"]]);
  } finally {
    globals.musmoveDatabase = previousDb; globals.musmovePool = previousPool;
    await db.close();
  }
});
