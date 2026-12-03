import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { MovementTag } from "../../src/modules/catalog/movement-tags";

// The reviewed SQL is the single data source, not another duplicated seed.
const sql = readFileSync(fileURLToPath(new URL("../../drizzle/0011_complete_exercise_movement_tags.sql", import.meta.url)), "utf8");
export const reviewedMovementTags = [...sql.matchAll(/\('(gym|calisthenics)', '([^']+)', '\{([^}]+)\}'::text\[\]\)/g)]
  .map((match) => ({ mode: match[1] as "gym" | "calisthenics", id: match[2], tags: match[3].split(",") as MovementTag[] }));
// New explicitly timed entries introduced in0024; do not alter0011 history.
for (const mode of ["gym", "calisthenics"] as const) reviewedMovementTags.push({ mode, id: "plank", tags: ["shoulder", "elbow", "back", "hip", "floor_transfer"] });
// Read the new explicit IDs and their shared tags from migration0025.
const plateSql = readFileSync(fileURLToPath(new URL("../../drizzle/0025_plate_loaded_chest_press.sql", import.meta.url)), "utf8");
const plateTags = plateSql.match(/ARRAY\['shoulder','elbow','wrist'\]/)?.[0];
if (!plateTags) throw new Error("Missing reviewed plate-loaded movement tags");
for (const match of plateSql.matchAll(/\('([a-z_]+_plate_loaded)',\s*'[^']+',\s*'[^']+'\)/g)) {
  reviewedMovementTags.push({ mode: "gym", id: match[1], tags: ["shoulder", "elbow", "wrist"] });
}
// Explicit per-exercise annotations in0026; parse the migration as the source.
const backSql = readFileSync(fileURLToPath(new URL("../../drizzle/0026_lat_pulldown_plate_rows.sql", import.meta.url)), "utf8");
for (const match of backSql.matchAll(/\('([a-z_]+)',\s*'[^']+',\s*'[^']+',\s*ARRAY\[([^\]]+)\],\s*ARRAY\[/g)) {
  reviewedMovementTags.push({ mode: "gym", id: match[1], tags: [...match[2].matchAll(/'([^']+)'/g)].map(tag => tag[1] as MovementTag) });
}
const tricepsSql = readFileSync(fileURLToPath(new URL("../../drizzle/0027_triceps_lateral_tbar.sql", import.meta.url)), "utf8");
for (const match of tricepsSql.matchAll(/\('([a-z_]+)',\s*'[^']+',\s*'[^']+',\s*ARRAY\[([^\]]+)\],\s*ARRAY\[/g)) {
  reviewedMovementTags.push({ mode: "gym", id: match[1], tags: [...match[2].matchAll(/'([^']+)'/g)].map(tag => tag[1] as MovementTag) });
}
// Explicit seated pec deck / reverse fly annotations in 0040.
const pecDeckSql = readFileSync(fileURLToPath(new URL("../../drizzle/0040_seated_pec_deck_fly.sql", import.meta.url)), "utf8");
for (const match of pecDeckSql.matchAll(/\('([a-z_]+)',\s*'[^']+',\s*'[^']+',\s*'[a-z_]+',\s*\d+,\s*ARRAY\[([^\]]+)\],\s*ARRAY\[/g)) {
  reviewedMovementTags.push({ mode: "gym", id: match[1], tags: [...match[2].matchAll(/'([^']+)'/g)].map(tag => tag[1] as MovementTag) });
}

// Explicit annotations in 0043 (seated dumbbell shoulder press), 0044
// (dumbbell triceps kickback and lying triceps extension), 0046 (standing
// bent-over dumbbell triceps kickback), 0047 (seated dumbbell lateral raise),
// 0049 (single-arm overhead dumbbell triceps extension), 0050 (seated
// overhead dumbbell triceps extension), 0051 (seated single-arm overhead
// dumbbell triceps extension), 0052 (single-arm lying dumbbell triceps
// extension), 0054 (dumbbell front raise), 0055 (seated dumbbell front
// raise), 0056 (seated dumbbell curl), 0057 (seated dumbbell hammer
// curl), 0058 (single-arm dumbbell preacher curl), 0061 (barbell bicep
// curl) and 0062 (barbell preacher curl).
const benchDumbbellSql = ["0043_seated_dumbbell_shoulder_press", "0044_dumbbell_triceps_bench", "0046_bent_over_dumbbell_triceps_kickback", "0047_seated_dumbbell_lateral_raise", "0049_single_arm_overhead_dumbbell_triceps_extension", "0050_seated_overhead_dumbbell_triceps_extension", "0051_seated_single_arm_overhead_dumbbell_triceps_extension", "0052_single_arm_lying_dumbbell_triceps_extension", "0054_dumbbell_front_raise", "0055_seated_dumbbell_front_raise", "0056_seated_dumbbell_curl", "0057_seated_dumbbell_hammer_curl", "0058_single_arm_dumbbell_preacher_curl", "0061_barbell_bicep_curl", "0062_barbell_preacher_curl"]
  .map(tag => readFileSync(fileURLToPath(new URL(`../../drizzle/${tag}.sql`, import.meta.url)), "utf8")).join("\n");
for (const match of benchDumbbellSql.matchAll(/\('([a-z_]+)',\s*'[^']+',\s*'[^']+',\s*\d+,\s*ARRAY\[([^\]]+)\],\s*ARRAY\[/g)) {
  reviewedMovementTags.push({ mode: "gym", id: match[1], tags: [...match[2].matchAll(/'([^']+)'/g)].map(tag => tag[1] as MovementTag) });
}
