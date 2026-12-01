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
import { getProgramCatalog } from "../../src/modules/programs/service";

// Modifiers removed from the template name; bench angle, grip and technique stay.
const dropped = /(^|\s)(Seated|Standing|Single-Arm|Single-Leg|Lying|Bent-Over)(?=\s)/g;

test("0053 gives every exercise a family and a short template label and changes nothing else", async () => {
  const db = new PGlite();
  const globals = globalThis as unknown as { musmoveDatabase?: Database; musmovePool?: unknown };
  const previousDb = globals.musmoveDatabase, previousPool = globals.musmovePool;
  globals.musmovePool = { query() { throw new Error("Live database forbidden in isolated test"); } };
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const timestamp = journal.entries.find(e => e.tag === "0053_exercise_families")!.when;
    const index = migrations.findIndex(m => m.folderMillis === timestamp); assert.ok(index > 0);
    for (const migration of migrations.slice(0, index)) await db.exec(migration.sql.join("\n"));

    const userId = randomUUID();
    await db.query("INSERT INTO users(id,issuer,subject) VALUES($1::uuid,$2,$1::text)", [userId, "synthetic"]);
    const snapshot = [{ id: "single_arm_lying_dumbbell_triceps_extension", idLabel: "Single-Arm Lying Triceps Extension (Dumbbell)",
      enLabel: "Single-Arm Lying Triceps Extension (Dumbbell)", requirements: [["dumbbell", "bench"]], sets: 1, reps: 12, targetWeightKg: null }];
    await db.query(`INSERT INTO workout_sessions(user_id,id,plan_id,mode,status,started_at,finished_at,recorded_on,exercise_snapshot,set_log,legacy_metadata,version)
      VALUES($1,'old-session','manual','gym','completed','2026-10-20T00:00:00Z','2026-10-20T00:30:00Z','2026-10-20',$2::jsonb,'[]'::jsonb,$3::jsonb,7)`,
    [userId, JSON.stringify(snapshot), JSON.stringify({ source: "manual" })]);

    const history = () => db.query("SELECT exercise_snapshot,set_log,version,updated_at FROM workout_sessions").then(r => r.rows);
    const programs = () => db.query("SELECT * FROM workout_program_exercises ORDER BY program_id,position").then(r => r.rows);
    const version = () => db.query<{ v: string }>("SELECT version::text v FROM catalog_state WHERE name='exercises'").then(r => BigInt(r.rows[0].v));
    const catalog = () => db.query<Record<string, unknown>>("SELECT * FROM exercise_catalog ORDER BY mode,id").then(r => r.rows);
    const historyBefore = await history(), programsBefore = await programs(), versionBefore = await version(), catalogBefore = await catalog();

    await db.exec("BEGIN"); await db.exec(migrations[index].sql.join("\n")); await db.exec("COMMIT");

    // Every row is mapped; nothing but the two new columns (and updated_at) changes.
    const catalogAfter = await catalog();
    assert.equal(catalogAfter.length, 154);
    for (const [i, row] of catalogAfter.entries()) {
      const { family_id, short_label, updated_at: _a, ...rest } = row; void _a;
      const { updated_at: _b, ...before } = catalogBefore[i]; void _b;
      assert.deepEqual(rest, before, String(row.id));
      assert.equal(typeof family_id, "string"); assert.equal(typeof short_label, "string");
    }
    assert.deepEqual(await history(), historyBefore);
    assert.deepEqual(await programs(), programsBefore);
    assert.ok(await version() > versionBefore);

    // short_label = family label + the equipment of the full label, and follows the reviewed rules.
    const rows = (await db.query<{ mode: string; id: string; en_label: string; short_label: string; family_id: string; family: string }>(
      "SELECT e.mode,e.id,e.en_label,e.short_label,e.family_id,f.label family FROM exercise_catalog e JOIN exercise_families f ON f.id=e.family_id")).rows;
    const families = (await db.query<{ id: string; label: string }>("SELECT id,label FROM exercise_families")).rows;
    assert.equal(families.length, 97);
    assert.ok(families.every(f => rows.some(r => r.family_id === f.id)), "no unused family");
    for (const row of rows) {
      const [, base, equipment] = row.en_label.match(/^(.*) \(([^)]+)\)$/)!;
      assert.equal(row.short_label, `${row.family} (${equipment})`, row.id);
      assert.equal(row.family_id, row.family.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""), row.id);
      let expected = base.replace(dropped, "$1").replace(/\s+/g, " ").trim();
      if (expected.startsWith("Overhead Triceps Extension")) expected = expected.replace("Overhead ", "");
      // Accepted spelling unification for the inactive machine variation.
      if (row.id === "iso_lateral_row_machine") expected = "Iso Lateral Row";
      assert.equal(row.family, expected, row.id);
    }
    const short = (id: string) => rows.find(r => r.mode === "gym" && r.id === id)!.short_label;
    assert.equal(short("single_arm_lying_dumbbell_triceps_extension"), "Triceps Extension (Dumbbell)");
    assert.equal(short("seated_dumbbell_lateral_raise"), "Lateral Raise (Dumbbell)");
    assert.equal(short("incline_barbell_bench_press"), "Incline Bench Press (Barbell)");
    assert.equal(short("close_grip_lat_pulldown"), "Close-Grip Lat Pulldown (Cable)");
    assert.equal(short("overhead_press"), "Overhead Press (Barbell)");

    // Constraints: every exercise needs an existing family and a non-blank short label.
    await assert.rejects(db.exec("UPDATE exercise_catalog SET family_id='missing_family' WHERE mode='gym' AND id='raise'"));
    await assert.rejects(db.exec("UPDATE exercise_catalog SET short_label=' ' WHERE mode='gym' AND id='raise'"));
    await assert.rejects(db.exec("UPDATE exercise_catalog SET family_id=NULL WHERE mode='gym' AND id='raise'"));

    // API projections.
    for (const migration of migrations.slice(index + 1)) await db.exec(migration.sql.join("\n"));
    globals.musmoveDatabase = drizzle(db, { schema }) as unknown as Database;
    const name = { shortLabel: "Triceps Extension (Dumbbell)", family: { id: "triceps_extension", label: "Triceps Extension" } };
    const pick = (v: { shortLabel?: unknown; family?: unknown }) => ({ shortLabel: v.shortLabel, family: v.family });
    const list = await getExerciseCatalog({ mode: "gym" });
    assert.deepEqual(pick(list.exercises.find(e => e.id === "single_arm_lying_dumbbell_triceps_extension")!), name);
    assert.ok(list.exercises.every(e => typeof e.shortLabel === "string" && typeof e.family.id === "string" && !("familyId" in e)));
    const detail = await getExerciseDetail({ mode: "gym", id: "single_arm_lying_dumbbell_triceps_extension" });
    assert.deepEqual(pick(detail.exercise), name);
    assert.equal(detail.exercise.enLabel, "Single-Arm Lying Triceps Extension (Dumbbell)", "full label is kept");
    const equipment = await getEquipmentExercises(["dumbbell", "bench"], "gym");
    assert.deepEqual(pick(equipment.ready.find(e => e.id === "single_arm_lying_dumbbell_triceps_extension")!), name);
    const programCatalog = await getProgramCatalog();
    const programExercises = programCatalog.programs.flatMap(p => p.exercises);
    assert.ok(programExercises.length > 0 && programExercises.every(e => typeof e.shortLabel === "string" && typeof e.family?.label === "string"));
  } finally {
    globals.musmoveDatabase = previousDb; globals.musmovePool = previousPool;
    await db.close();
  }
});
