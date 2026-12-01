import { z } from "zod";
import { activityRoutineSchema } from "@/src/modules/nutrition/activity";
import { focusAreasSchema, validateFocusPair } from "@/src/modules/programs/focus";
import { assertSafeJson } from "@/src/lib/body";
import { holdSecondsSchema, muscleTargetsSchema, resultMetricsSchema, trackingTypeSchema, validPrescription } from "@/src/modules/workouts/measurement";
import { runLogSchema } from "@/src/modules/workouts/run";

export const boundedJsonPayload = z.unknown().superRefine((value, context) => {
  try { assertSafeJson(value); }
  catch { context.addIssue({ code: "custom", message: "Payload must be bounded JSON (64 KiB, depth 32) without reserved keys" }); }
});

const nullableString = (max: number) => z.string().trim().min(1).max(max).nullable();
const nullableFiniteNumber = z.number().finite().nullable();
const modeSchema = z.enum(["gym", "calisthenics"]);
const safeDisplayString = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine(
    (value) =>
      !Array.from(value).some((character) => {
        const code = character.charCodeAt(0);
        return code < 32 || code === 127;
      }),
    { message: "Control characters are not allowed" },
  );
const decimalVersionSchema = z
  .union([z.string().max(19).regex(/^(0|[1-9][0-9]*)$/), z.number().int().safe().nonnegative()])
  .transform((value) => value.toString())
  .refine((value) => BigInt(value) <= BigInt("9223372036854775807"), {
    message: "Version exceeds the supported range",
  });

export const trainingContextSchema = z.object({
  pregnancyStatus: z.enum(["not_applicable", "not_pregnant", "pregnant", "postpartum", "prefer_not_to_say"]).nullable().optional(),
  healthStatus: z.enum(["no_known_restrictions", "needs_professional_guidance", "prefer_not_to_say"]).nullable().optional(),
  painAreas: z.array(z.enum(["shoulder", "elbow", "wrist", "back", "hip", "knee", "ankle"])).max(7).optional(),
  mobilityLimitations: z.array(z.enum(["floor_transfer", "overhead_reach", "deep_knee_bend"])).max(3).optional(),
  balanceConfidence: z.enum(["stable", "needs_support"]).nullable().optional(),
  recoveryStatus: z.enum(["recovered", "tired", "very_tired"]).nullable().optional(),
  trainingBreakWeeks: z.number().int().min(0).max(520).nullable().optional(),
  equipmentHeightLimits: z.array(z.object({
    equipment: z.string().trim().min(1).max(80),
    minHeightCm: z.number().finite().min(1).max(300),
    maxHeightCm: z.number().finite().min(1).max(300),
  }).strict().refine((value) => value.minHeightCm <= value.maxHeightCm, { message: "Invalid equipment height range" }))
    .max(50).refine((items) => new Set(items.map((item) => item.equipment)).size === items.length, { message: "Duplicate equipment height range" }).optional(),
}).strict();

export const exerciseSchema = z
  .object({
    enLabel: z.string().trim().min(1).max(80),
    id: z.string().trim().min(1).max(255),
    idLabel: z.string().trim().min(1).max(80),
    reps: z.number().int().min(1).max(100).nullable(),
    requirements: z.array(z.array(z.string().trim().min(1).max(80)).max(20)).min(1).max(20),
    sets: z.number().int().min(1).max(10),
    targetWeightKg: z.number().finite().min(0).max(500).nullable(),
    trackingType: trackingTypeSchema.optional(),
    targetDurationSeconds: holdSecondsSchema.nullable().optional(),
    muscleTargets: muscleTargetsSchema.nullable().optional(),
    // Read-only template names echoed from program responses. Accepted so a
    // client can send a program's exercises back unchanged; never stored.
    shortLabel: z.string().max(80).nullable().optional(),
    family: z.object({ id: z.string().max(80), label: z.string().max(80) }).strict().nullable().optional(),
  })
  .strict().refine(validPrescription, "Repetition targets require reps and no time; duration targets require seconds and null reps");

export const workoutSetLogSchema = z
  .object({
    completed: z.boolean(),
    exerciseId: z.string().trim().min(1).max(255),
    reps: z.number().int().min(0).max(100).nullable(),
    setNumber: z.number().int().min(1).max(10),
    weightKg: z.number().finite().min(0).max(500).nullable(),
    durationSeconds: holdSecondsSchema.nullable().optional(),
  })
  .strict();

// Workout-only extensions. Program prescriptions keep the strict legacy schema.
export const workoutExerciseSchema = exerciseSchema.safeExtend({ mode: modeSchema.optional() });
export const explicitWorkoutSetLogSchema = workoutSetLogSchema.extend({ exerciseMode: modeSchema.optional() });

export const entityPayloadSchemas = {
  profile: z
    .object({
      ageYears: z.number().int().min(1).max(150).nullable().optional(),
      dailyActivity: z.enum(["light", "moderate", "vigorous"]).nullable().optional(),
      activityRoutine: activityRoutineSchema.nullable().optional(),
      displayName: nullableString(80).optional(),
      focus: nullableString(50).optional(),
      focusAreas: focusAreasSchema.optional(),
      formulaSex: z.enum(["male", "female"]).nullable().optional(),
      gender: z.enum(["male", "female", "non_binary", "self_described", "prefer_not_to_say"]).nullable().optional(),
      trainingContext: trainingContextSchema.nullable().optional(),
      goal: nullableString(50).optional(),
      heightCm: z.number().finite().positive().max(999.99).nullable().optional(),
      motivationEnabled: z.boolean().default(true),
      motivationReason: nullableString(80).optional(),
      programSource: z.enum(["app", "custom"]).nullable().optional(),
      sessionMinutes: z.number().int().min(10).max(180).nullable().optional(),
      setupCompleted: z.boolean().default(false),
      trainingFrequency: z.number().int().min(1).max(7).nullable().optional(),
      trainingLevel: z.enum(["beginner", "intermediate", "advanced"]).nullable().optional(),
      exerciseCapabilities: z.array(z.object({
        exerciseId: z.string().trim().min(1).max(255),
        mode: modeSchema,
        maxReps: z.number().int().min(0).max(100).nullable(),
        trackingType: trackingTypeSchema.optional(),
        maxDurationSeconds: z.number().int().min(0).max(3600).nullable().optional(),
        weightKg: z.number().finite().min(0).max(500).nullable(),
        bodyweightKg: z.number().finite().positive().max(9999.99).nullable().optional(),
      }).strict().refine(v => v.trackingType === "duration" ? v.maxReps === null && v.maxDurationSeconds != null : v.maxReps !== null && v.maxDurationSeconds == null, "Assessment must match its measurement type")).max(100).refine((items) => new Set(items.map((item) => `${item.mode}:${item.exerciseId}`)).size === items.length, { message: "Duplicate exercise capability" }).nullable().optional(),
      excludedExerciseIds: z.array(z.string().trim().min(1).max(255)).max(100).nullable().optional(),
      weightKg: z.number().finite().positive().max(9999.99).nullable().optional(),
    })
    .strict(),
  training_preferences: z
    .object({
      equipment: z.array(z.string().trim().min(1).max(80)).max(50),
      mode: modeSchema,
      noEquipment: z.boolean(),
    })
    .strict()
    .refine(
      (value) =>
        (value.noEquipment && value.equipment.length === 0) ||
        (!value.noEquipment && value.equipment.length > 0),
      { message: "Choose equipment or explicitly select no equipment" },
    ),
  custom_program: z
    .object({
      // Deprecated input accepted for older clients; new program writes ignore it.
      durationMinutes: z.number().int().min(10).max(180).optional(),
      exercisePrescriptions: z.array(exerciseSchema).min(1).max(12),
      mode: modeSchema,
      name: z.string().trim().min(1).max(60),
      weekday: z.number().int().min(1).max(7).nullable(),
    })
    .strict()
    .refine(
      (value) =>
        new Set(value.exercisePrescriptions.map((exercise) => exercise.id)).size ===
        value.exercisePrescriptions.length,
      { message: "Exercise IDs must be unique within a program" },
    ),
  user_exercise: z
    .object({
      defaultReps: z.number().int().min(1).max(100).nullable(),
      defaultSets: z.number().int().min(1).max(10),
      mode: modeSchema,
      name: safeDisplayString,
      trackingType: trackingTypeSchema.optional(),
      defaultDurationSeconds: holdSecondsSchema.nullable().optional(),
    })
    .strict().refine(v => validPrescription({ trackingType: v.trackingType, reps: v.defaultReps, targetDurationSeconds: v.defaultDurationSeconds }), "Default must match trackingType"),
  workout_session: z
    .object({
      // Empty only for running sessions (refined below); otherwise 1–12.
      exerciseSnapshot: z.array(workoutExerciseSchema).max(12),
      finishedAt: z.iso.datetime({ offset: true }).nullable(),
      legacyMetadata: z.record(z.string(), z.unknown()).nullable(),
      resultMetrics: resultMetricsSchema.nullable().optional(),
      mode: z.enum(["gym", "calisthenics", "mixed", "running"]),
      runLog: runLogSchema.nullable().optional(),
      planId: z.string().trim().min(1).max(255),
      recordedOn: z.iso.date().nullable(),
      setLog: z.array(explicitWorkoutSetLogSchema).max(120),
      startedAt: z.iso.datetime({ offset: true }),
      status: z.enum(["active", "completed", "aborted"]),
    })
    .strict()
    .refine(
      (value) =>
        (value.status === "active" && value.finishedAt === null) ||
        (value.status !== "active" && value.finishedAt !== null),
      { message: "Active sessions cannot have finishedAt; final sessions require it" },
    )
    .superRefine((value, ctx) => {
      if (value.mode !== "running") {
        if (value.runLog != null) ctx.addIssue({ code: "custom", path: ["runLog"], message: "runLog is only for running sessions" });
        if (value.exerciseSnapshot.length < 1) ctx.addIssue({ code: "custom", path: ["exerciseSnapshot"], message: "A workout requires 1–12 exercises" });
        return;
      }
      // Running sessions are completed GPS/manual runs created only by POST /workouts.
      if (value.runLog == null) ctx.addIssue({ code: "custom", path: ["runLog"], message: "A running session requires runLog" });
      if (value.status !== "completed") ctx.addIssue({ code: "custom", path: ["status"], message: "A running session must be completed" });
      if (value.legacyMetadata?.source !== "run") ctx.addIssue({ code: "custom", path: ["legacyMetadata"], message: "A running session must have source run" });
      if (value.exerciseSnapshot.length || value.setLog.length) ctx.addIssue({ code: "custom", message: "A running session has no exercises or set logs" });
    })
    .refine(
      (value) =>
        new Set(value.exerciseSnapshot.map((exercise) => JSON.stringify([exercise.mode ?? value.mode, exercise.id]))).size ===
        value.exerciseSnapshot.length,
      { message: "Exercise IDs must be unique within a workout snapshot" },
    )
    .refine(
      (value) => {
        const exercises = new Map(
          value.exerciseSnapshot.map((exercise) => [JSON.stringify([exercise.mode ?? value.mode, exercise.id]), exercise.sets]),
        );
        const setKeys = new Set<string>();
        return value.setLog.every((entry) => {
          const reference = JSON.stringify([entry.exerciseMode ?? value.mode, entry.exerciseId]);
          const key = `${reference}\u0000${entry.setNumber}`;
          const valid =
            exercises.has(reference) &&
            entry.setNumber <= (exercises.get(reference) ?? 0) &&
            !setKeys.has(key);
          setKeys.add(key);
          return valid;
        });
      },
      { message: "Set logs must uniquely reference a set in the exercise snapshot" },
    ).superRefine((value, ctx) => {
      for (const [index, log] of value.setLog.entries()) {
        const exercise = value.exerciseSnapshot.find(e => e.id === log.exerciseId && (e.mode ?? value.mode) === (log.exerciseMode ?? value.mode));
        if (!exercise) continue;
        if (exercise.trackingType === "duration" ? log.reps !== null : log.durationSeconds != null) ctx.addIssue({ code: "custom", path: ["setLog", index], message: "Duration results require null reps; repetition results must not carry duration" });
      }
      const explicit = value.mode === "mixed" || value.exerciseSnapshot.some(e => e.mode !== undefined) || value.setLog.some(e => e.exerciseMode !== undefined);
      if (!explicit) return;
      const isManual = value.legacyMetadata?.source === "manual" || value.legacyMetadata?.source === "record";
      if (!isManual || value.status !== "completed") ctx.addIssue({ code: "custom", message: "Explicit exercise modes are for completed manual workouts only" });
      if (value.exerciseSnapshot.some(e => e.mode === undefined) || value.setLog.some(e => e.exerciseMode === undefined)) ctx.addIssue({ code: "custom", message: "Provide mode on every exercise and exerciseMode on every set log" });
      const modes = new Set(value.exerciseSnapshot.map(e => e.mode));
      const derived = modes.size === 1 ? value.exerciseSnapshot[0].mode : "mixed";
      if (derived !== value.mode) ctx.addIssue({ code: "custom", path: ["mode"], message: "Workout mode must match its exercise modes" });
    }),
  user_preferences: z
    .object({
      placesArea: nullableString(120),
    })
    .strict(),
  place_favorite: z.object({}).strict(),
  social_draft: z
    .object({
      body: z.string().trim().min(1).max(2000),
      metadata: z.record(z.string(), z.unknown()).nullable(),
    })
    .strict(),
  legacy_user_metadata: z
    .object({
      joinedIds: z.array(z.string().trim().min(1).max(255)).max(500),
      metadata: z.record(z.string(), z.unknown()),
    })
    .strict(),
} as const;

export const entityTypeSchema = z.enum([
  "profile",
  "training_preferences",
  "custom_program",
  "user_exercise",
  "workout_session",
  "user_preferences",
  "place_favorite",
  "social_draft",
  "legacy_user_metadata",
]);

export type EntityType = z.infer<typeof entityTypeSchema>;

export const syncOperationSchema = z
  .object({
    action: z.enum(["upsert", "delete"]),
    baseVersion: decimalVersionSchema,
    entityId: z.string().trim().min(1).max(255),
    entityType: entityTypeSchema,
    operationId: z.uuid(),
    payload: boundedJsonPayload.optional(),
  })
  .strict();

export const syncPushSchema = z
  .object({
    deviceId: z.string().trim().min(1).max(255),
    operations: z.array(syncOperationSchema).min(1).max(50),
    schemaVersion: z.literal(1),
  })
  .strict();

export type SyncOperation = z.infer<typeof syncOperationSchema>;

export function parseEntityPayload(entityType: EntityType, payload: unknown) {
  if (entityType === "profile") return entityPayloadSchemas.profile.superRefine((profile, ctx) => {
    validateFocusPair(profile, ctx);
    if (profile.programSource === "app" && profile.focusAreas?.length === 0) {
      ctx.addIssue({ code: "custom", path: ["focusAreas"], message: "Choose focus areas for app-generated programs" });
    }
  }).parse(payload);
  // New workout representation may only be created through the canonicalizing
  // final-submit API, never via unchecked legacy sync or demo imports. Reads of
  // new snapshots/changes remain lossless for upgraded clients.
  if (entityType === "workout_session") return entityPayloadSchemas.workout_session.superRefine((workout, ctx) => {
    if (workout.resultMetrics != null || workout.mode === "mixed" || workout.mode === "running" || workout.runLog != null || workout.exerciseSnapshot.some(e => e.mode !== undefined || e.trackingType === "duration" || e.muscleTargets !== undefined) || workout.setLog.some(e => e.exerciseMode !== undefined || e.durationSeconds !== undefined)) {
      ctx.addIssue({ code: "custom", message: "Explicit manual workouts must be submitted through POST /api/v1/workouts" });
    }
  }).parse(payload);
  return entityPayloadSchemas[entityType].parse(payload);
}

export const pullQuerySchema = z.object({
  cursor: z.string().min(1).max(2048),
  limit: z.coerce.number().int().min(1).max(200).default(100),
}).strict();

export const nullableNumber = nullableFiniteNumber;
