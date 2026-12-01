import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import journal from "../../drizzle/meta/_journal.json";

const renamed: Record<string, [string, string]> = {
  dumbbell_fly: ["Fly (Dumbbell)", "Chest Fly (Dumbbell)"],
  incline_dumbbell_fly: ["Incline Fly (Dumbbell)", "Incline Chest Fly (Dumbbell)"],
  decline_dumbbell_fly: ["Decline Fly (Dumbbell)", "Decline Chest Fly (Dumbbell)"],
  dumbbell_floor_fly: ["Floor Fly (Dumbbell)", "Floor Chest Fly (Dumbbell)"],
};
const ids = Object.keys(renamed);

test("0045 renames the dumbbell flies to chest flies and changes nothing else", async () => {
  const db = new PGlite();
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const timestamp = journal.entries.find(e => e.tag === "0045_chest_fly_labels")!.when;
    const index = migrations.findIndex(m => m.folderMillis === timestamp); assert.ok(index > 0);
    for (const migration of migrations.slice(0, index)) await db.exec(migration.sql.join("\n"));

    const userId = randomUUID();
    await db.query("INSERT INTO users(id,issuer,subject) VALUES($1::uuid,$2,$1::text)", [userId, "synthetic"]);
    const snapshot = [{ id: "dumbbell_fly", idLabel: "Fly (Dumbbell)", enLabel: "Fly (Dumbbell)", requirements: [["dumbbell", "bench"]], sets: 1, reps: 10, targetWeightKg: null }];
    const logs = [{ exerciseId: "dumbbell_fly", setNumber: 1, completed: true, reps: 10, weightKg: 10 }];
    await db.query(`INSERT INTO workout_sessions(user_id,id,plan_id,mode,status,started_at,finished_at,recorded_on,exercise_snapshot,set_log,legacy_metadata,version)
      VALUES($1,'old-session','manual','gym','completed','2026-10-20T00:00:00Z','2026-10-20T00:30:00Z','2026-10-20',$2::jsonb,$3::jsonb,$4::jsonb,7)`,
    [userId, JSON.stringify(snapshot), JSON.stringify(logs), JSON.stringify({ source: "manual" })]);
    // A fly with media must keep it.
    await db.query("UPDATE exercise_catalog SET gif_url='https://storage.example.test/a/gif-00000001.gif', video_main_url='https://storage.example.test/a/video-main-00000002.mp4' WHERE mode='gym' AND id='incline_dumbbell_fly'");

    const history = () => db.query("SELECT exercise_snapshot,set_log,version,updated_at FROM workout_sessions").then(r => r.rows);
    const programs = () => db.query("SELECT * FROM workout_program_exercises ORDER BY program_id,position").then(r => r.rows);
    const version = () => db.query<{ v: string }>("SELECT version::text v FROM catalog_state WHERE name='exercises'").then(r => BigInt(r.rows[0].v));
    const others = () => db.query("SELECT * FROM exercise_catalog WHERE NOT (mode='gym' AND id = ANY($1)) ORDER BY mode,id", [ids]).then(r => r.rows);
    const flies = () => db.query<Record<string, unknown>>("SELECT * FROM exercise_catalog WHERE mode='gym' AND id = ANY($1) ORDER BY id", [ids]).then(r => r.rows);
    const historyBefore = await history(), programsBefore = await programs(), versionBefore = await version(), othersBefore = await others(), fliesBefore = await flies();
    assert.ok(programsBefore.some(p => (p as { exercise_id: string }).exercise_id === "dumbbell_fly"));
    for (const row of fliesBefore) assert.deepEqual([row.id_label, row.en_label], [renamed[row.id as string][0], renamed[row.id as string][0]]);

    await db.exec("BEGIN"); await db.exec(migrations[index].sql.join("\n")); await db.exec("COMMIT");

    const fliesAfter = await flies();
    assert.equal(fliesAfter.length, 4);
    for (const [i, row] of fliesAfter.entries()) {
      const { id_label, en_label, updated_at: _a, ...rest } = row; void _a;
      const { id_label: _i, en_label: _e, updated_at: _b, ...before } = fliesBefore[i]; void _i; void _e; void _b;
      assert.deepEqual([id_label, en_label], [renamed[row.id as string][1], renamed[row.id as string][1]], row.id as string);
      assert.deepEqual(rest, before, `${row.id} keeps ID, equipment, muscles, tags, media and active state`);
    }
    assert.deepEqual(await others(), othersBefore);
    assert.deepEqual(await programs(), programsBefore);
    assert.deepEqual(await history(), historyBefore, "snapshots keep the recorded label");
    const versionAfter = await version();
    assert.ok(versionAfter > versionBefore);

    // Re-running leaves every catalog row unchanged.
    const catalog = () => db.query("SELECT * FROM exercise_catalog ORDER BY mode,id").then(r => r.rows);
    const before = await catalog();
    await db.exec(migrations[index].sql.join("\n"));
    assert.deepEqual(await catalog(), before);
  } finally { await db.close(); }
});
