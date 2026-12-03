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

const changed = ["curl", "seated_dumbbell_curl", "single_arm_dumbbell_preacher_curl"];
type Row = Record<string, unknown> & { id: string };

test("0060 names the dumbbell curls Bicep Curl, gives the preacher curl its own family and changes nothing else", async () => {
  const db = new PGlite();
  const globals = globalThis as unknown as { musmoveDatabase?: Database; musmovePool?: unknown };
  const previousDb = globals.musmoveDatabase, previousPool = globals.musmovePool;
  globals.musmovePool = { query() { throw new Error("Live database forbidden in isolated test"); } };
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const timestamp = journal.entries.find(e => e.tag === "0060_bicep_curl_labels")!.when;
    const index = migrations.findIndex(m => m.folderMillis === timestamp); assert.ok(index > 0);
    for (const migration of migrations.slice(0, index)) await db.exec(migration.sql.join("\n"));

    const userId = randomUUID();
    await db.query("INSERT INTO users(id,issuer,subject) VALUES($1::uuid,$2,$1::text)", [userId, "synthetic"]);
    const snapshot = [{ id: "curl", idLabel: "Curl (Dumbbell)", enLabel: "Curl (Dumbbell)", requirements: [["dumbbell"]], sets: 1, reps: 12, targetWeightKg: null }];
    const logs = [{ exerciseId: "curl", setNumber: 1, completed: true, reps: 12, weightKg: 10 }];
    await db.query(`INSERT INTO workout_sessions(user_id,id,plan_id,mode,status,started_at,finished_at,recorded_on,exercise_snapshot,set_log,legacy_metadata,version)
      VALUES($1,'old-session','manual','gym','completed','2026-10-20T00:00:00Z','2026-10-20T00:30:00Z','2026-10-20',$2::jsonb,$3::jsonb,$4::jsonb,7)`,
    [userId, JSON.stringify(snapshot), JSON.stringify(logs), JSON.stringify({ source: "manual" })]);
    // Media already attached to the curl must be kept.
    await db.query("UPDATE exercise_catalog SET gif_url='https://storage.example.test/a/gif-00000001.gif', video_main_url='https://storage.example.test/a/video-main-00000002.mp4', tutorial_video_url='https://www.youtube.com/watch?v=ykJmrZ5v0Oo' WHERE mode='gym' AND id='curl'");

    const history = () => db.query("SELECT exercise_snapshot,set_log,version,updated_at FROM workout_sessions").then(r => r.rows);
    const programs = () => db.query("SELECT * FROM workout_program_exercises ORDER BY program_id,position").then(r => r.rows);
    const version = () => db.query<{ v: string }>("SELECT version::text v FROM catalog_state WHERE name='exercises'").then(r => BigInt(r.rows[0].v));
    const others = () => db.query("SELECT * FROM exercise_catalog WHERE NOT (mode='gym' AND id = ANY($1)) ORDER BY mode,id", [changed]).then(r => r.rows);
    const rows = () => db.query<Row>("SELECT * FROM exercise_catalog WHERE mode='gym' AND id = ANY($1) ORDER BY id", [changed]).then(r => r.rows);
    const families = () => db.query<{ id: string; label: string }>("SELECT * FROM exercise_families ORDER BY id").then(r => r.rows);
    const historyBefore = await history(), programsBefore = await programs(), versionBefore = await version();
    const othersBefore = await others(), rowsBefore = await rows(), familiesBefore = await families();
    assert.equal(familiesBefore.length, 98);
    assert.ok(programsBefore.some(p => (p as { exercise_id: string }).exercise_id === "curl"));
    const pick = (row: Row) => [row.id, row.id_label, row.en_label, row.short_label, row.family_id];
    assert.deepEqual(rowsBefore.map(pick), [
      ["curl", "Curl (Dumbbell)", "Curl (Dumbbell)", "Curl (Dumbbell)", "curl"],
      ["seated_dumbbell_curl", "Seated Curl (Dumbbell)", "Seated Curl (Dumbbell)", "Curl (Dumbbell)", "curl"],
      ["single_arm_dumbbell_preacher_curl", "Single-Arm Preacher Curl (Dumbbell)", "Single-Arm Preacher Curl (Dumbbell)", "Curl (Dumbbell)", "curl"],
    ]);

    await db.exec("BEGIN"); await db.exec(migrations[index].sql.join("\n")); await db.exec("COMMIT");

    const rowsAfter = await rows();
    assert.deepEqual(rowsAfter.map(pick), [
      ["curl", "Bicep Curl (Dumbbell)", "Bicep Curl (Dumbbell)", "Bicep Curl (Dumbbell)", "curl"],
      ["seated_dumbbell_curl", "Seated Bicep Curl (Dumbbell)", "Seated Bicep Curl (Dumbbell)", "Bicep Curl (Dumbbell)", "curl"],
      ["single_arm_dumbbell_preacher_curl", "Single-Arm Preacher Curl (Dumbbell)", "Single-Arm Preacher Curl (Dumbbell)", "Preacher Curl (Dumbbell)", "preacher_curl"],
    ]);
    const strip = (row: Row) => { const { id_label: _i, en_label: _e, short_label: _s, family_id: _f, updated_at: _u, ...rest } = row; void _i; void _e; void _s; void _f; void _u; return rest; };
    assert.deepEqual(rowsAfter.map(strip), rowsBefore.map(strip), "IDs, equipment, muscles, tags, media and active state are kept");
    assert.deepEqual(await others(), othersBefore, "every other exercise, including the hammer curls and leg curl, is unchanged");
    const familiesAfter = await families();
    assert.deepEqual(familiesAfter.filter(f => !["curl", "preacher_curl"].includes(f.id)), familiesBefore.filter(f => f.id !== "curl"));
    assert.deepEqual(familiesAfter.filter(f => ["curl", "preacher_curl", "hammer_curl"].includes(f.id)),
      [{ id: "curl", label: "Bicep Curl" }, { id: "hammer_curl", label: "Hammer Curl" }, { id: "preacher_curl", label: "Preacher Curl" }]);
    assert.deepEqual(await programs(), programsBefore);
    assert.deepEqual(await history(), historyBefore, "snapshots keep the recorded label");
    assert.ok(await version() > versionBefore);

    // Re-running changes nothing.
    const catalog = () => db.query("SELECT * FROM exercise_catalog ORDER BY mode,id").then(r => r.rows);
    const again = await catalog();
    await db.exec(migrations[index].sql.join("\n"));
    assert.deepEqual(await catalog(), again);
    assert.deepEqual(await families(), familiesAfter);

    // API: names, families and search.
    for (const migration of migrations.slice(index + 1)) await db.exec(migration.sql.join("\n"));
    globals.musmoveDatabase = drizzle(db, { schema }) as unknown as Database;
    const name = async (id: string) => {
      const { exercise } = await getExerciseDetail({ mode: "gym", id });
      return { enLabel: exercise.enLabel, shortLabel: exercise.shortLabel, family: exercise.family };
    };
    assert.deepEqual(await name("curl"), { enLabel: "Bicep Curl (Dumbbell)", shortLabel: "Bicep Curl (Dumbbell)", family: { id: "curl", label: "Bicep Curl" } });
    assert.deepEqual(await name("single_arm_dumbbell_preacher_curl"),
      { enLabel: "Single-Arm Preacher Curl (Dumbbell)", shortLabel: "Preacher Curl (Dumbbell)", family: { id: "preacher_curl", label: "Preacher Curl" } });
    assert.deepEqual(await name("hammer_curl"), { enLabel: "Hammer Curl (Dumbbell)", shortLabel: "Hammer Curl (Dumbbell)", family: { id: "hammer_curl", label: "Hammer Curl" } });
    assert.deepEqual((await getExerciseCatalog({ q: "bicep" })).exercises.map(e => e.id), ["barbell_curl", "curl", "seated_dumbbell_curl"]);
    assert.deepEqual((await getExerciseCatalog({ q: "curl" })).exercises.map(e => e.id),
      ["barbell_curl", "barbell_preacher_curl", "curl", "hammer_curl", "leg_curl", "seated_dumbbell_curl", "seated_dumbbell_hammer_curl", "single_arm_dumbbell_preacher_curl"]);
  } finally {
    globals.musmoveDatabase = previousDb; globals.musmovePool = previousPool;
    await db.close();
  }
});

test("0060 leaves curls that were already renamed untouched and creates no unused family", async () => {
  const db = new PGlite();
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const timestamp = journal.entries.find(e => e.tag === "0060_bicep_curl_labels")!.when;
    const index = migrations.findIndex(m => m.folderMillis === timestamp); assert.ok(index > 0);
    for (const migration of migrations.slice(0, index)) await db.exec(migration.sql.join("\n"));
    await db.exec(`UPDATE exercise_catalog SET en_label='Custom Curl (Dumbbell)' WHERE mode='gym' AND id='curl';
      UPDATE exercise_catalog SET short_label='Preacher (Dumbbell)' WHERE mode='gym' AND id='single_arm_dumbbell_preacher_curl'`);
    const snapshot = () => Promise.all([
      db.query("SELECT id,id_label,en_label,short_label,family_id FROM exercise_catalog WHERE mode='gym' AND id IN ('curl','single_arm_dumbbell_preacher_curl') ORDER BY id").then(r => r.rows),
      db.query("SELECT * FROM exercise_families WHERE id <> 'curl' ORDER BY id").then(r => r.rows),
    ]);
    const before = await snapshot();
    await db.exec(migrations[index].sql.join("\n"));
    assert.deepEqual(await snapshot(), before);
  } finally {
    await db.close();
  }
});
