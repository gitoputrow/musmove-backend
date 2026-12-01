import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import journal from "../../drizzle/meta/_journal.json";

const label = "Overhead Triceps Extension (Dumbbell)";

test("0048 renames triceps_extension to the overhead triceps extension and changes nothing else", async () => {
  const db = new PGlite();
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const timestamp = journal.entries.find(e => e.tag === "0048_overhead_triceps_extension_label")!.when;
    const index = migrations.findIndex(m => m.folderMillis === timestamp); assert.ok(index > 0);
    for (const migration of migrations.slice(0, index)) await db.exec(migration.sql.join("\n"));

    const userId = randomUUID();
    await db.query("INSERT INTO users(id,issuer,subject) VALUES($1::uuid,$2,$1::text)", [userId, "synthetic"]);
    const snapshot = [{ id: "triceps_extension", idLabel: "Ekstensi Trisep (Dumbbell)", enLabel: "Triceps Extension (Dumbbell)", requirements: [["dumbbell"]], sets: 1, reps: 10, targetWeightKg: null }];
    const logs = [{ exerciseId: "triceps_extension", setNumber: 1, completed: true, reps: 10, weightKg: 8 }];
    await db.query(`INSERT INTO workout_sessions(user_id,id,plan_id,mode,status,started_at,finished_at,recorded_on,exercise_snapshot,set_log,legacy_metadata,version)
      VALUES($1,'old-session','manual','gym','completed','2026-10-20T00:00:00Z','2026-10-20T00:30:00Z','2026-10-20',$2::jsonb,$3::jsonb,$4::jsonb,7)`,
    [userId, JSON.stringify(snapshot), JSON.stringify(logs), JSON.stringify({ source: "manual" })]);
    // Media already attached to the exercise must be kept.
    await db.query("UPDATE exercise_catalog SET gif_url='https://storage.example.test/a/gif-00000001.gif', video_main_url='https://storage.example.test/a/video-main-00000002.mp4', tutorial_video_url='https://www.youtube.com/watch?v=-Vyt2QdsR7E' WHERE mode='gym' AND id='triceps_extension'");

    const history = () => db.query("SELECT exercise_snapshot,set_log,version,updated_at FROM workout_sessions").then(r => r.rows);
    const programs = () => db.query("SELECT * FROM workout_program_exercises ORDER BY program_id,position").then(r => r.rows);
    const version = () => db.query<{ v: string }>("SELECT version::text v FROM catalog_state WHERE name='exercises'").then(r => BigInt(r.rows[0].v));
    const others = () => db.query("SELECT * FROM exercise_catalog WHERE NOT (mode='gym' AND id='triceps_extension') ORDER BY mode,id").then(r => r.rows);
    const row = () => db.query<Record<string, unknown>>("SELECT * FROM exercise_catalog WHERE mode='gym' AND id='triceps_extension'").then(r => r.rows[0]);
    const historyBefore = await history(), programsBefore = await programs(), versionBefore = await version(), othersBefore = await others(), rowBefore = await row();
    assert.ok(programsBefore.filter(p => (p as { exercise_id: string }).exercise_id === "triceps_extension").length >= 3);
    assert.deepEqual([rowBefore.id_label, rowBefore.en_label], ["Ekstensi Trisep (Dumbbell)", "Triceps Extension (Dumbbell)"]);

    await db.exec("BEGIN"); await db.exec(migrations[index].sql.join("\n")); await db.exec("COMMIT");

    const { id_label, en_label, updated_at: _a, ...rest } = await row(); void _a;
    const { id_label: _i, en_label: _e, updated_at: _b, ...before } = rowBefore; void _i; void _e; void _b;
    assert.deepEqual([id_label, en_label], [label, label]);
    assert.deepEqual(rest, before, "ID, equipment, muscles, tags, media and active state are kept");
    assert.deepEqual(await others(), othersBefore);
    assert.deepEqual(await programs(), programsBefore);
    assert.deepEqual(await history(), historyBefore, "snapshots keep the recorded label");
    assert.ok(await version() > versionBefore);

    // Re-running leaves every catalog row unchanged.
    const catalog = () => db.query("SELECT * FROM exercise_catalog ORDER BY mode,id").then(r => r.rows);
    const again = await catalog();
    await db.exec(migrations[index].sql.join("\n"));
    assert.deepEqual(await catalog(), again);
  } finally { await db.close(); }
});
