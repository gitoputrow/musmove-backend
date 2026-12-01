// Prints a deterministic OpenAPI fragment. No env, DB, auth or network access.
// Regenerate docs/openapi-online.json from stdout; keep the primary YAML's refs.
import { z } from "zod";
import { entityPayloadSchemas, exerciseSchema } from "../src/modules/sync/dto";
import { currentResultMetricsSchema, legacyResultMetricsSchema, muscleTargetsSchema, runResultMetricsSchema } from "../src/modules/workouts/measurement";
import { workoutComparisonSchema } from "../src/modules/workouts/comparison-schema";
import { workoutSetLogGroupSchema, workoutSetLogOutputSchema, workoutSetResultSchema } from "../src/modules/workouts/set-log";
import { accountPatchSchema, completedWorkoutSchema, dashboardQuerySchema, deleteSchema, idSchema, keySchema,
  newExercisesSchema, resourceSchemas, summaryQuerySchema, versionSchema } from "../src/modules/online/dto";

type ObjectSchema = Record<string, unknown>;
const base = "./openapi.yaml#/components/schemas/";
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const original = (name: string) => ({ $ref: `${base}${name}` });
const nullable = (value: ObjectSchema) => ({ anyOf: [value, { type: "null" }] });
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", required, properties });
const array = (items: ObjectSchema) => ({ type: "array", items });
const json = (schema: ObjectSchema) => ({ "application/json": { schema } });
function fromZod(schema: z.ZodType): ObjectSchema {
  const value = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  const { $schema: _dialect, ...rest } = value; void _dialect; return rest;
}
const schemas: Record<string, ObjectSchema> = {
  Version: fromZod(versionSchema), Id: fromZod(idSchema), DeleteInput: fromZod(deleteSchema), AccountPatchInput: fromZod(accountPatchSchema),
  CompletedWorkoutInput: fromZod(completedWorkoutSchema),
  WorkoutSetResult: fromZod(workoutSetResultSchema),
  WorkoutSetLogGroup: fromZod(workoutSetLogGroupSchema),
  ExercisePrescription: fromZod(exerciseSchema),
  MuscleTargets: fromZod(muscleTargetsSchema),
  CurrentWorkoutResultMetrics: { ...fromZod(currentResultMetricsSchema), description: "Version2: elapsed session duration and canonical muscle coverage only. No calorie/MET estimate or bodyweight snapshot." },
  LegacyWorkoutResultMetrics: { ...fromZod(legacyResultMetricsSchema), deprecated: true, description: "Version1 immutable historical snapshot only. Ignore retired energy in the UI. Original reads/receipts are preserved, never recalculated." },
  RunWorkoutResultMetrics: { ...fromZod(runResultMetricsSchema), description: "Version3: running sessions only. duration.seconds is elapsed (timer) or user-reported (past run). Pace/speed are server-computed from distanceMeters and movingSeconds (gps) or duration seconds (manual); clients never send them." },
  WorkoutResultMetrics: { oneOf: [ref("CurrentWorkoutResultMetrics"), ref("LegacyWorkoutResultMetrics"), ref("RunWorkoutResultMetrics")], discriminator: { propertyName: "version" } },
  WorkoutComparison: { ...fromZod(workoutComparisonSchema), readOnly: true, description: "Per-exercise comparison with the account's latest completed, non-deleted session containing a completed matching (mode,id) set. Previous session must start earlier and finish no later than the current start and server time. Pair equal set numbers; never targets or another account. Deltas are current minus previous, null when actuals/sets are missing, incomplete, or tracking differs. Load rounded to six decimals. POST saves the comparison in its idempotency receipt; GET detail computes against currently available history, so deletion/backfill can change the comparison without changing the workout. Not added to list or legacy sync payloads. Running sessions return exercises [] plus run: distance, pace and duration against the latest earlier completed run." },
  UserPreferences: fromZod(entityPayloadSchemas.user_preferences.extend({ version: versionSchema, updatedAt: z.iso.datetime({ offset: true }) })),
  Setup: object({ setupCompleted: { type: "boolean" }, profile: nullable(original("SetupProfile")),
    trainingPreferences: nullable(original("SetupTrainingPreferences")), userPreferences: nullable(ref("UserPreferences")), versions: original("SetupVersions") }),
  Account: object({ user: object({ id: { type: "string", format: "uuid" }, email: { type: ["string", "null"] }, status: { const: "active" } }),
    setupCompleted: { type: "boolean" }, profile: nullable(original("SetupProfile")), trainingPreferences: nullable(original("SetupTrainingPreferences")),
    userPreferences: nullable(ref("UserPreferences")), versions: original("SetupVersions") }),
  AccountPatchResponse: { allOf: [ref("Setup"), object({ nutritionTargets: original("NutritionTargets") })] },
  Deleted: object({ id: ref("Id"), deleted: { const: true }, version: ref("Version") }),
  Favorite: object({ placeId: ref("Id"), isFavorite: { type: "boolean" }, favoriteVersion: ref("Version") }),
  WorkoutDay: object({ date: { type: "string", format: "date" }, completed: { type: "integer" }, aborted: { type: "integer" }, active: { type: "integer" }, durationMinutes: { type: ["number", "null"] }, knownDurationMinutes: { type: "number" }, workoutsMissingDuration: { type: "integer" } }),
  ScheduledProgram: object({ id: ref("Id"), mode: { enum: ["gym", "calisthenics"] }, name: { type: "string" }, weekday: { type: "integer", minimum: 1, maximum: 7 }, version: ref("Version") }),
};
const patchProfile = (schemas.AccountPatchInput.properties as Record<string, ObjectSchema>).profile;
(patchProfile.properties as Record<string, ObjectSchema>).focusAreas = original("FocusAreas");
patchProfile.allOf = [original("FocusInputCompatibility")];
const meta = { id: idSchema, version: versionSchema, updatedAt: z.iso.datetime({ offset: true }) };
const resourceNames = { custom_program: "CustomProgram", user_exercise: "CustomExercise", social_draft: "SocialDraft" } as const;
schemas.Workout = fromZod(z.object(entityPayloadSchemas.workout_session.shape).extend(meta));
(schemas.Workout.properties as Record<string, unknown>).resultMetrics = { ...nullable(ref("WorkoutResultMetrics")), readOnly: true, description: "Persisted at final submit only; null for old history. Never regenerated from today's profile/catalog." };
schemas.LegacyWorkout = { ...structuredClone(schemas.Workout), deprecated: true, description: "Historical idempotency receipts may replay this flat setLog unchanged. GET detail/list always project stored history into grouped setLog without rewriting rows or receipts." };
(schemas.Workout.properties as Record<string, unknown>).setLog = { ...fromZod(workoutSetLogOutputSchema), description: "Results grouped by (exerciseMode,exerciseId), with set values inside sets. Group order follows first logged appearance; set order is preserved. Mode is inferred from single-mode legacy sessions; null only for an unresolved malformed legacy mixed reference. Empty log returns []." };
schemas.CompletedWorkoutInput.description = "Prefer grouped setLog with at most12 unique exerciseId/exerciseMode groups and at most10 nested sets each; do not repeat identity inside sets. Single-mode groups may omit mode or specify the matching workout mode. Free manual groups require exerciseMode matching their snapshot item. Unknown references, mixed flat/grouped arrays, duplicate groups/sets and out-of-range set numbers reject400. Empty groups normalize away. Legacy flat log bodies remain accepted. Measurement defaults to legacy repetitions when trackingType is absent. duration requires null target reps and targetDurationSeconds1–3600; actual setLog durationSeconds1–3600 or null/omitted unknown, null actual reps. Zero hold seconds is invalid, zero repetition count/extra load is valid. Completed may have unknown actuals; not proof all target sets were done. Session timing is retained: manual sessionTiming user_reported requires1–43200 seconds including rest; timer derives positive elapsed seconds from timestamps and forbids supplied seconds. Program timing may only use timer. No timing means unknown duration, never sum holds. Workout calorie estimation has been removed. energyActivityCode and workoutBodyweightKg are no longer accepted (400, even if null). New resultMetrics version2 contains duration and muscles only, without energy; historical version1 reads/receipts are preserved. No profile weight/age is needed to calculate workout metrics. Snapshot muscleTargets supplied by client are not authoritative and are replaced by canonical data or null. resultMetrics is server-only and rejected as input. See frontend-follow-up-workout-without-calories.md and frontend-follow-up-workout-result-metrics.md; migration0024 remains required for result_metrics storage and nullable readers.";
schemas.WorkoutResponse = object({ item: ref("Workout"), comparison: ref("WorkoutComparison") });
schemas.CompletedWorkoutResponse = object({ item: { anyOf: [ref("Workout"), ref("LegacyWorkout")] }, exercises: {
  ...array(ref("CustomExercise")),
  description: "Canonical newly created exercises in request order, with string versions; empty for fresh submissions without newExercises. Optional only because pre-upgrade saved receipts replay the original item-only response unchanged.",
}, comparison: { ...ref("WorkoutComparison"), description: "Present for fresh successful submissions; optional because historical idempotency receipts replay their original response unchanged." } }, ["item"]);
schemas.CompletedWorkoutInput.allOf = [{ if: { required: ["newExercises"] }, then: { properties: { source: { enum: ["manual", "record"] } } } }];
// Zod superRefine is runtime-only: express the structural branches explicitly.
(schemas.CompletedWorkoutInput.allOf as unknown[]).push({
  if: { properties: { source: { enum: ["manual", "record", "run"] } }, required: ["source"] },
  then: { not: { required: ["programId"] } }, else: { required: ["programId", "mode"] },
});
(schemas.CompletedWorkoutInput.allOf as unknown[]).push({
  if: { properties: { source: { const: "run" } }, required: ["source"] },
  then: { required: ["mode", "run", "sessionTiming"], properties: { mode: { const: "running" }, exerciseSnapshot: { maxItems: 0 }, setLog: { maxItems: 0 } }, not: { required: ["newExercises"] } },
  else: { not: { required: ["run"] }, properties: { mode: { enum: ["gym", "calisthenics"] }, exerciseSnapshot: { minItems: 1 } } },
});
schemas.CompletedWorkoutInput.oneOf = [
  { required: ["mode"], properties: {
    exerciseSnapshot: { items: { not: { required: ["mode"] } } },
    setLog: { items: { anyOf: [{ required: ["sets"] }, { not: { required: ["exerciseMode"] } }] } },
  } },
  { properties: { source: { enum: ["manual", "record"] },
    exerciseSnapshot: { items: { required: ["mode"] } }, setLog: { items: { required: ["exerciseMode"] } },
  }, not: { required: ["mode"] } },
];
schemas.Workout.description = "POST fresh responses and GET detail/list expose setLog grouped by exerciseId/exerciseMode with nested sets; flat request bodies remain accepted for compatibility. Database and legacy sync logs remain flat. Legacy/program snapshots retain their original shape. New free manual snapshots carry exercise.mode and setLog.exerciseMode throughout; their session mode is derived, mixed only when both modes occur. mixed is completed manual only. Identity is the (mode,id) pair, including each log reference and duplicate-set check. Read-only compatibility streams preserve this shape; legacy sync/demo writes cannot create it. Older two-value enum readers must be upgraded before mixed data is enabled. running is a completed run (source run) with empty exerciseSnapshot/setLog and a runLog; runLog is null for every other mode. Detail/POST include runLog.route (encoded polyline) and routeBounds; GET /workouts list omits runLog.route but keeps hasRoute. Legacy sync bootstrap/pull/snapshots never include running sessions.";
schemas.WorkoutList = object({ items: array(ref("Workout")), nextCursor: { type: ["string", "null"] } });
schemas.Schedule = object({ from: { type: "string", format: "date" }, to: { type: "string", format: "date" }, weekdayConvention: { const: "ISO_MONDAY_1_SUNDAY_7" },
  weeklyPrograms: array(ref("ScheduledProgram")), workoutDays: array(ref("WorkoutDay")) });
schemas.Statistics = object({ from: { type: "string", format: "date" }, to: { type: "string", format: "date" }, workoutDays: array(ref("WorkoutDay")),
  totals: object({ completedWorkouts: { type: "integer" }, abortedWorkouts: { type: "integer" }, durationMinutes: { type: ["number", "null"] }, knownDurationMinutes: { type: "number" }, workoutsMissingDuration: { type: "integer" },
    completedSets: { type: "integer" }, reportedReps: { type: ["number", "null"] }, reportedExternalVolumeKg: { type: ["number", "null"] }, totalHoldSeconds: { type: ["number", "null"] }, setsMissingLoad: { type: "integer" },
    setsMissingReps: { type: "integer" }, setsMissingDuration: { type: "integer" }, unmatchedCompletedSets: { type: "integer" }, repetitionSets: { type: "integer" }, durationSets: { type: "integer" },
    runningWorkouts: { type: "integer", description: "Completed running sessions in range; also counted in completedWorkouts." }, runningDistanceMeters: { type: "number", description: "Sum of reported run distances, rounded to 0.1 m." } }), warnings: array({ type: "string" }) });
schemas.Dashboard = object({ date: { type: "string", format: "date" }, setupCompleted: { type: "boolean" },
  scheduledPrograms: array(ref("ScheduledProgram")), workoutDays: array(ref("WorkoutDay")),
  nutritionTargets: nullable(original("NutritionTargets")) });

const error = { $ref: "./openapi.yaml#/components/responses/Error" };
const errors = Object.fromEntries([400, 401, 403, 404, 409, 413, 415, 429, 500, 503].map(code => [String(code), error]));
const key = { in: "header", name: "Idempotency-Key", required: true, schema: fromZod(keySchema) };
const id = { in: "path", name: "id", required: true, schema: ref("Id") };
const limit = { in: "query", name: "limit", schema: { type: "integer", minimum: 1, maximum: 100, default: 25 } };
const cursor = { in: "query", name: "cursor", schema: { type: "string", maxLength: 2048 } };
const mode = { in: "query", name: "mode", schema: { type: "string", enum: ["gym", "calisthenics"] } };
function operation(operationId: string, response: ObjectSchema, parameters: unknown[] = [], input?: string, created = false, description?: string) {
  return { operationId, description, parameters: [...parameters, ...(input ? [key] : [])],
    ...(input ? { requestBody: { required: true, content: json(ref(input)) } } : {}),
    responses: { [created ? "201" : "200"]: { description: "Canonical account-owned state, or original successful response on exact idempotent replay.", content: json(response) }, ...errors } };
}
const paths: Record<string, Record<string, unknown>> = {
  "/me": {
    get: operation("getMe", ref("Account"), [], undefined, false, "Read identity, binary setup state, profile, training preferences, user preferences and all three versions without saving a draft."),
    patch: operation("patchMe", ref("AccountPatchResponse"), [], "AccountPatchInput", false,
      "One atomic PATCH for changed resources only. Include exactly their baseVersions. Omission preserves, nullable null clears, nested trainingContext merges; arrays replace. setupCompleted cannot be patched. Profile/training editor requires completed onboarding; area preferences may be saved independently. Optional nutrition can remain unavailable. No query parameters."),
  },
  "/workouts": {
    get: operation("listWorkouts", ref("WorkoutList"), [{ in: "query", name: "from", schema: { type: "string", format: "date" } }, { in: "query", name: "to", schema: { type: "string", format: "date" } }, { in: "query", name: "mode", schema: { type: "string", enum: ["gym", "calisthenics", "mixed", "running"] } }, limit, { ...cursor, schema: { type: "string", maxLength: 256 } }], undefined, false, "Owned history; from <= to. Optional mode is exact session classification: gym/calisthenics exclude mixed; omit for all modes. Preserve the same filters while paginating; reset cursor when filters change. Legacy bounded offset cursor, not a snapshot or signed collection cursor. All modes count once in unfiltered calendar/dashboard/statistics."),
    post: operation("recordCompletedWorkout", ref("CompletedWorkoutResponse"), [], "CompletedWorkoutInput", true, "Submit once after finishing; never start/resume or per-set writes. custom/recommended require programId plus one gym/calisthenics mode and retain strict single-mode references. manual must omit programId. New free manual format omits top-level mode and requires mode per exerciseSnapshot item and exerciseMode per setLog entry; backend derives gym/calisthenics/mixed from verified references, independently of profile/setup. Legacy manual format with top-level mode and no per-exercise modes remains accepted; do not mix formats. Identity is (mode,id), never ID alone; two mode-qualified public IDs can coexist, but duplicate same-mode IDs or duplicate (mode,id,setNumber) reject400. Local/catalog shadow in the same mode rejects400 AMBIGUOUS_EXERCISE_REFERENCE rather than guessing. Canonicalize labels/requirements and verify ownership; historical owned/catalog references may be deleted/inactive. Keep actual reps/load per set unchanged. Manual-only optional newExercises: <=12 unique account-local IDs, explicit gym/calisthenics classification per new exercise matching its snapshot reference; no inference from profile/name. Existing own/tombstone/catalog ID conflicts409; foreign IDs never provide references, but a separately declared new local ID is independently owned. All exercises/workout/events/receipt commit or roll back together. <=12 exercises, <=120 logs, <=10 sets per exercise; frontend starts new selections at1 set, backend accepts1–10 and does not overwrite it with defaults. Fresh responses return item plus canonical created exercises; exact retry replays saved response, including legacy item-only receipts, with no duplicate writes. Changed body/key reuse409. completed only; full performed snapshots are immutable, not rebuilt from a program. finishedAt>=startedAt, recordedOn>=1900-01-01 and within1 day of UTC start day. New mixed shape requires migration0023 and upgraded readers before activation; see frontend-follow-up-record-workout-free-mode.md. Running: source run + mode running, empty exerciseSnapshot/setLog, no programId/newExercises, plus run. Current (live) run: run.distanceSource gps with movingSeconds, route (polyline5, 2–20000 points, <=200000 chars) and optional consecutive splits, sessionTiming timer. Past run: distanceSource manual without route/splits/movingSeconds, sessionTiming user_reported. Distance 1–200000 m, duration 1–43200 s; decoded route length must be within 25% (+50 m) of distanceMeters. Body limit for this endpoint is 256KiB. The idempotency receipt stores the run without the polyline and an exact retry restores it from the stored workout. Requires migration0039; see frontend-follow-up-running-workout.md."),
  },
  "/workouts/{id}": { parameters: [id], get: operation("getWorkout", ref("WorkoutResponse")), delete: operation("deleteWorkout", ref("Deleted"), [], "DeleteInput", false, "Soft-delete only, retaining immutable history payload; owner/version required.") },
  "/places/{id}/favorite": { parameters: [id], put: operation("addPlaceFavorite", ref("Favorite"), [], "DeleteInput", false, "Set favorite using favoriteVersion from GET /places as baseVersion. Active public place required when adding. Same-state requests do not bump versions."),
    delete: operation("removePlaceFavorite", ref("Favorite"), [], "DeleteInput", false, "Remove only this place. Tombstone favoriteVersion remains readable via GET /places for re-add; absence is version0.") },
  "/dashboard": { get: operation("getDashboard", ref("Dashboard"), [{ in: "query", name: "date", required: true, schema: fromZod(dashboardQuerySchema.shape.date) }], undefined, false, "Bounded current-page data only. No recommendation call. nutritionTargets is null when setup is incomplete; no SETUP_REQUIRED guard.") },
};
for (const path of ["/schedule", "/statistics"] as const) {
  paths[path] = { get: operation(path === "/schedule" ? "getSchedule" : "getStatistics", ref(path === "/schedule" ? "Schedule" : "Statistics"),
    ["from", "to"].map(name => ({ in: "query", name, required: true, schema: { type: "string", format: "date" } })), undefined, false,
    "Inclusive user-local date range with 0..366 days between endpoints. SQL summaries, not full history. Weekly custom schedule uses ISO Monday1..Sunday7. Statistics exclude undated records and do not infer bodyweight load or calories burned. Figures are user-reported.") };
}
void summaryQuerySchema;
for (const [type, name] of Object.entries(resourceNames) as [keyof typeof resourceNames, string][]) {
  const data = resourceSchemas[type];
  schemas[`${name}Create`] = fromZod(z.object({ id: idSchema, data, ...(type === "custom_program" ? { newExercises: newExercisesSchema.optional() } : {}) }).strict());
  schemas[`${name}Patch`] = fromZod(z.object({ baseVersion: versionSchema, changes: z.object(data.shape as z.ZodRawShape).partial().strict(), ...(type === "custom_program" ? { newExercises: newExercisesSchema.optional() } : {}) }).strict());
  const outputShape = { ...data.shape } as Record<string, z.ZodType>;
  if (type === "custom_program") delete outputShape.durationMinutes;
  schemas[name] = fromZod(z.object(outputShape).extend(meta));
  schemas[`${name}Response`] = object({ item: ref(name), ...(type === "custom_program" ? { exercises: array(ref("CustomExercise")) } : {}) }, ["item"]);
  const path = { custom_program: "/programs/custom", user_exercise: "/exercises/custom", social_draft: "/social/drafts" }[type];
  paths[path] = {
    get: operation(`list${name}`, object({ items: array(ref(name)), nextCursor: { type: ["string", "null"] } }), [limit, cursor, ...(["custom_program", "user_exercise"].includes(type) ? [mode] : [])], undefined, false,
        "Signed ID-keyset cursor bound to account, resource and mode filter. Omit mode to list both modes (including owned exercises for free manual selection); follow nextCursor until null. Changing the filter requires a fresh cursor. No disk cache or full-account bootstrap. Private draft list never publishes content."),
    post: operation(`create${name}`, ref(`${name}Response`), [], `${name}Create`, true,
      "Strict final create with client-generated stable ID; IDs (including deleted IDs) cannot be reused. Program may atomically create newExercises; exercise references must be owned or active catalog and support its mode. Exercise labels/requirements are server-canonical, not client-authoritative. Exercise mode is immutable. Drafts remain private."),
  };
  paths[`${path}/{id}`] = { parameters: [id],
    get: operation(`get${name}`, object({ item: ref(name) })),
    patch: operation(`patch${name}`, ref(`${name}Response`), [], `${name}Patch`, false,
      "Non-empty changed fields only; merge with persisted data before validation. Only declared nullable fields accept null. Preserve untouched metadata and versions. Program schedule slot conflicts return409; newExercises and program write are one transaction. History snapshots never change when program/exercise changes."),
    delete: operation(`delete${name}`, ref("Deleted"), [], "DeleteInput", false, "Account-owned versioned soft-delete. Same successful key/body replays without another delete; new keys for absent/deleted rows return404."),
  };
}
// Conditional measurement rules are runtime refinements; expose them to codegen.
function measurementRules(schema: ObjectSchema | undefined, defaults = false) {
  if (!schema) return;
  const reps = defaults ? "defaultReps" : "reps", seconds = defaults ? "defaultDurationSeconds" : "targetDurationSeconds";
  schema.allOf = [...(schema.allOf as unknown[] ?? []), {
    if: { required: ["trackingType"], properties: { trackingType: { const: "duration" } } },
    then: { required: [seconds], properties: { [reps]: { type: "null" }, [seconds]: { type: "integer", minimum: 1, maximum: 3600 } } },
    else: { properties: { [reps]: { type: "integer", minimum: 1, maximum: 100 }, [seconds]: { type: "null" } } },
  }];
}
const props = (s: ObjectSchema) => s.properties as Record<string, ObjectSchema>;
measurementRules(schemas.ExercisePrescription);
measurementRules((props(schemas.Workout).exerciseSnapshot.items as ObjectSchema));
// Read-time projection from the exercise catalog, never stored in the snapshot.
props(props(schemas.Workout).exerciseSnapshot.items as ObjectSchema).primaryMediaUrl = { type: ["string", "null"], format: "uri", readOnly: true,
  description: "GIF (primary angle) of the catalog exercise, resolved when read so later media also appears in old history. null for custom exercises or exercises without a GIF. Absent only in replayed pre-upgrade receipts. The videos and the tutorial are in GET /catalog/exercises/{mode}/{id}." };
measurementRules((props(schemas.CompletedWorkoutInput).exerciseSnapshot.items as ObjectSchema));
// Read-time template names: added to program and custom program responses from
// the current catalog; accepted but ignored on input so a program's exercises
// can be sent back unchanged; never stored in programs or workout snapshots.
function templateNames(schema: ObjectSchema | undefined) {
  if (!schema) return;
  const p = props(schema);
  p.shortLabel = { ...p.shortLabel, description: "Template name: family label plus equipment, e.g. \"Triceps Extension (Dumbbell)\". Not unique across variations; English for every locale. Set in program and custom program responses (null for account-owned exercises); accepted but ignored on input and never stored." };
  p.family = { ...p.family, description: "Master name shared by variations that differ only by position or arm/leg count, e.g. { id: \"triceps_extension\", label: \"Triceps Extension\" }. Set in program and custom program responses (null for account-owned exercises); accepted but ignored on input and never stored." };
}
templateNames(schemas.ExercisePrescription);
templateNames(props(schemas.CompletedWorkoutInput).exerciseSnapshot.items as ObjectSchema);
for (const name of ["CustomProgram", "CustomProgramCreate", "CustomProgramPatch"]) {
  const root = name === "CustomProgram" ? schemas[name] : props(schemas[name])[name.endsWith("Create") ? "data" : "changes"];
  templateNames(props(root).exercisePrescriptions?.items as ObjectSchema);
}
measurementRules(schemas.CustomExercise, true);
measurementRules(props(schemas.CustomExerciseCreate).data, true);
schemas.CustomExercisePatch.description = "Measurement defaults are validated after merging changes with existing state; omitted trackingType preserves it. Measurement kind and mode are immutable for an existing exercise ID.";
for (const name of ["CustomProgram", "CustomProgramCreate", "CustomProgramPatch"]) {
  const root = name === "CustomProgram" ? schemas[name] : props(schemas[name])[name.endsWith("Create") ? "data" : "changes"];
  measurementRules(props(root).exercisePrescriptions?.items as ObjectSchema);
}
for (const name of ["CompletedWorkoutInput", "CustomProgramCreate", "CustomProgramPatch"]) {
  const additions = props(schemas[name]).newExercises?.items as ObjectSchema;
  if (additions) measurementRules(props(additions).data, true);
}
console.log(JSON.stringify({ openapi: "3.1.0", info: { title: "MusMove direct online APIs", version: "1.1.0", description:
  "Source contract, not proof of deployment. Primary spec is openapi.yaml, which references these path items. Every mutation requires a UUID Idempotency-Key plus resource versions for updates/deletes. Scope/hash/receipt and domain writes commit atomically; same account/key/normalized body replays the original successful JSON/status, different content/path rejects409. Failed transactions save no receipt. No TTL cleanup/discovery endpoint, no skip endpoint, no new SETUP_REQUIRED recommendation guard. All ownership from Bearer JWT. JSON <=64KiB (POST /workouts <=256KiB for run routes), depth32; mutation responses <=256KiB, reads <=3MiB. Account120/min and writes30/min;429 honors Retry-After; errors sanitized with requestId. Legacy writes/receipts/history shapes retained; new free manual snapshots require upgraded readers, cannot be created via legacy sync/demo imports. Migration0023 changes workout-only mode type, not training mode. No new tables, cloud deployment, production personal writes or deletion of legacy device data." },
  servers: [{ url: "/api/v1" }], security: [{ bearerAuth: [] }], paths,
  components: { securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } }, schemas } }, null, 2));
