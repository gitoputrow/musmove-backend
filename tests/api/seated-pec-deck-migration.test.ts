import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import journal from "../../drizzle/meta/_journal.json";

test("0040 splits butterfly and pec deck, adds reverse fly, and preserves history and programs", async () => {
  const db = new PGlite();
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const timestamp = journal.entries.find(e => e.tag === "0040_seated_pec_deck_fly")!.when;
    const index = migrations.findIndex(m => m.folderMillis === timestamp); assert.ok(index > 0);
    for (const migration of migrations.slice(0, index)) await db.exec(migration.sql.join("\n"));

    const userId = randomUUID();
    await db.query("INSERT INTO users(id,issuer,subject) VALUES($1::uuid,$2,$1::text)", [userId, "synthetic"]);
    const snapshot = [{ id: "pec_deck_butterfly_machine", idLabel: "Pec Deck / Butterfly (Mesin)", enLabel: "Pec Deck / Butterfly (Machine)",
      requirements: [["pec_deck_machine"]], sets: 1, reps: 10, targetWeightKg: null }];
    const logs = [{ exerciseId: "pec_deck_butterfly_machine", setNumber: 1, completed: true, reps: 10, weightKg: 30 }];
    await db.query(`INSERT INTO workout_sessions(user_id,id,plan_id,mode,status,started_at,finished_at,recorded_on,exercise_snapshot,set_log,legacy_metadata,version)
      VALUES($1,'old-session','manual','gym','completed','2026-10-20T00:00:00Z','2026-10-20T00:30:00Z','2026-10-20',$2::jsonb,$3::jsonb,$4::jsonb,7)`,
    [userId, JSON.stringify(snapshot), JSON.stringify(logs), JSON.stringify({ source: "manual" })]);

    const history = () => db.query("SELECT exercise_snapshot,set_log,version,updated_at FROM workout_sessions").then(r => r.rows);
    const programs = () => db.query("SELECT * FROM workout_program_exercises ORDER BY program_id,position").then(r => r.rows);
    const versions = () => db.query<{ name: string; version: string }>("SELECT name,version::text FROM catalog_state WHERE name IN ('exercises','equipment') ORDER BY name").then(r => r.rows);
    const butterfly = () => db.query("SELECT default_sets,default_reps,requirements,movement_tags,muscle_targets,active FROM exercise_catalog WHERE mode='gym' AND id='pec_deck_butterfly_machine'").then(r => r.rows);
    const historyBefore = await history(), programsBefore = await programs(), versionsBefore = await versions(), butterflyBefore = await butterfly();
    const counts = () => db.query<{ exercises: number; equipment: number }>("SELECT (SELECT count(*)::int FROM exercise_catalog) exercises, (SELECT count(*)::int FROM equipment_catalog) equipment").then(r => r.rows[0]);
    assert.deepEqual(await counts(), { exercises: 143, equipment: 39 });

    await db.exec("BEGIN"); await db.exec(migrations[index].sql.join("\n")); await db.exec("COMMIT");

    assert.deepEqual(await history(), historyBefore);
    assert.deepEqual(await programs(), programsBefore);
    assert.ok(programsBefore.some(p => (p as { exercise_id: string }).exercise_id === "pec_deck_butterfly_machine"));
    assert.deepEqual(await butterfly(), butterflyBefore);
    assert.deepEqual(await counts(), { exercises: 145, equipment: 40 });

    const exercises = (await db.query<{ id: string; id_label: string; en_label: string; default_sets: number; default_reps: number; requirements: string[][]; movement_tags: string[]; muscle_targets: unknown; active: boolean; tracking_type: string }>(
      `SELECT id,id_label,en_label,default_sets,default_reps,requirements,movement_tags,muscle_targets,active,tracking_type FROM exercise_catalog
       WHERE mode='gym' AND id IN ('pec_deck_butterfly_machine','seated_pec_deck_fly_machine','seated_reverse_fly_machine') ORDER BY id`)).rows;
    assert.deepEqual(exercises.map(e => [e.id, e.id_label, e.en_label]), [
      ["pec_deck_butterfly_machine", "Seated Butterfly (Mesin)", "Seated Butterfly (Machine)"],
      ["seated_pec_deck_fly_machine", "Seated Pec Deck Fly (Mesin)", "Seated Pec Deck Fly (Machine)"],
      ["seated_reverse_fly_machine", "Seated Reverse Fly (Mesin)", "Seated Reverse Fly (Machine)"],
    ]);
    const pecDeck = exercises[1], reverse = exercises[2];
    assert.deepEqual([pecDeck.default_sets, pecDeck.default_reps, pecDeck.tracking_type, pecDeck.active], [3, 10, "repetitions", true]);
    assert.deepEqual(pecDeck.requirements, [["seated_pec_deck_fly_machine"]]);
    assert.deepEqual(pecDeck.movement_tags, ["shoulder", "elbow", "wrist"]);
    assert.deepEqual(pecDeck.muscle_targets, { version: "1", primary: ["chest"], secondary: ["shoulders"] });
    assert.deepEqual([reverse.default_sets, reverse.default_reps, reverse.tracking_type, reverse.active], [3, 12, "repetitions", true]);
    assert.deepEqual(reverse.requirements, [["pec_deck_machine"]]);
    assert.deepEqual(reverse.movement_tags, ["shoulder", "elbow", "wrist", "back"]);
    assert.deepEqual(reverse.muscle_targets, { version: "1", primary: ["shoulders", "upperBack"], secondary: [] });

    const equipment = (await db.query<{ id: string; name: string; aliases: string[]; modes: string[]; active: boolean }>(
      "SELECT id,name,aliases,modes,active FROM equipment_catalog WHERE id IN ('pec_deck_machine','seated_pec_deck_fly_machine') ORDER BY id")).rows;
    assert.deepEqual(equipment, [
      { id: "pec_deck_machine", name: "Butterfly Machine (Chest/Rear Delt)", aliases: ["butterfly machine", "mesin butterfly", "rear delt fly machine"], modes: ["gym"], active: true },
      { id: "seated_pec_deck_fly_machine", name: "Seated Pec Deck Fly Machine", aliases: ["pec deck", "pec deck fly", "mesin pec deck", "seated pec deck"], modes: ["gym"], active: true },
    ]);
    // "pec deck" now resolves to exactly one tool.
    assert.equal((await db.query<{ n: number }>("SELECT count(*)::int n FROM equipment_catalog WHERE 'pec deck' = ANY(aliases)")).rows[0].n, 1);

    const versionsAfter = await versions();
    for (const [i, row] of versionsAfter.entries()) assert.ok(BigInt(row.version) > BigInt(versionsBefore[i].version), row.name);

    const catalogAfter = () => db.query("SELECT id,mode,id_label,en_label,active,requirements,movement_tags,muscle_targets,default_sets,default_reps FROM exercise_catalog ORDER BY mode,id").then(r => r.rows);
    const equipmentAfter = () => db.query("SELECT id,name,aliases,modes,active FROM equipment_catalog ORDER BY id").then(r => r.rows);
    const snapshotAfter = { catalog: await catalogAfter(), equipment: await equipmentAfter() };
    await db.exec(migrations[index].sql.join("\n"));
    assert.deepEqual({ catalog: await catalogAfter(), equipment: await equipmentAfter() }, snapshotAfter);
    assert.deepEqual(await history(), historyBefore);
  } finally { await db.close(); }
});
