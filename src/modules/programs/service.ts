import { and, asc, desc, eq, gte, isNull, lte } from "drizzle-orm";
import { getDatabase } from "@/src/db/client";
import { catalogState, exerciseCatalog, exerciseFamilies, profiles, trainingPreferences, workoutProgramCatalog, workoutProgramExercises, workoutSessions } from "@/src/db/schema";
import { conflict } from "@/src/lib/api-error";
import { personalizePrograms } from "./personalization";
import type { DatabaseTransaction } from "@/src/modules/sync/entities";
import { distributeFocusPrograms, readFocusAreas, resolveFocusFields, type FocusArea } from "./focus";
import { validPrescription } from "@/src/modules/workouts/measurement";
import { exerciseNameColumns, exerciseNamesByExercise, familyJoin, withExerciseNames } from "@/src/modules/catalog/exercises";

export interface ProgramPreferences {
  mode: "gym" | "calisthenics";
  focus: string | null;
  focusAreas?: FocusArea[];
  equipment: string[];
}

export function matchesProgram(
  program: { mode: string; focus: string; exercises: { requirements: string[][] }[] },
  preferences: ProgramPreferences,
) {
  const equipment = new Set(preferences.equipment);
  return program.mode === preferences.mode && readFocusAreas(preferences).some(area => area === program.focus) &&
    program.exercises.length > 0 &&
    program.exercises.every((exercise) => exercise.requirements.some((group) => group.every((item) => equipment.has(item))));
}

export async function getProgramCatalog(userId?: string) {
  return getDatabase().transaction(transaction => readProgramCatalog(transaction, userId), { accessMode: "read only", isolationLevel: "repeatable read" });
}

export async function readProgramCatalog(transaction: DatabaseTransaction, userId?: string) {
    const states = await transaction.select().from(catalogState);
    const templates = await transaction.select().from(workoutProgramCatalog)
      .where(eq(workoutProgramCatalog.active, true)).orderBy(asc(workoutProgramCatalog.id));
    const entries = await transaction.select({
      programId: workoutProgramExercises.programId,
      position: workoutProgramExercises.position,
      id: exerciseCatalog.id,
      idLabel: exerciseCatalog.idLabel,
      enLabel: exerciseCatalog.enLabel,
      ...exerciseNameColumns,
      sets: workoutProgramExercises.sets,
      reps: workoutProgramExercises.reps,
      trackingType: exerciseCatalog.trackingType,
      targetDurationSeconds: workoutProgramExercises.targetDurationSeconds,
      muscleTargets: exerciseCatalog.muscleTargets,
      requirements: exerciseCatalog.requirements,
      active: exerciseCatalog.active,
    }).from(workoutProgramExercises).innerJoin(exerciseCatalog, and(
      eq(workoutProgramExercises.mode, exerciseCatalog.mode),
      eq(workoutProgramExercises.exerciseId, exerciseCatalog.id),
    )).innerJoin(exerciseFamilies, familyJoin).orderBy(asc(workoutProgramExercises.position));
    const programs = templates.flatMap((template) => {
      const items = entries.filter((entry) => entry.programId === template.id);
      if (!items.length || items.some((entry) => !entry.active || !validPrescription(entry))) return [];
      return [{
        id: template.id,
        name: template.name,
        mode: template.mode,
        focus: template.focus,
        exercises: items.map((entry) => ({
          id: entry.id, idLabel: entry.idLabel, enLabel: entry.enLabel,
          shortLabel: entry.shortLabel as string | null, family: { id: entry.familyId, label: entry.familyLabel } as { id: string; label: string } | null,
          sets: entry.sets, reps: entry.reps, targetWeightKg: null as number | null,
          requirements: entry.requirements,
          trackingType: entry.trackingType as "repetitions" | "duration", targetDurationSeconds: entry.targetDurationSeconds, muscleTargets: entry.muscleTargets,
        })),
      }];
    });
    const versions = {
      catalogVersion: states.find((state) => state.name === "programs")?.version.toString(),
      exerciseCatalogVersion: states.find((state) => state.name === "exercises")?.version.toString(),
    };
    if (!versions.catalogVersion) throw new Error("Program catalog migration has not been applied");
    if (!userId) return { ...versions, programs };

    const [profile] = await transaction.select().from(profiles).where(and(eq(profiles.userId, userId), isNull(profiles.deletedAt)));
    const [training] = await transaction.select().from(trainingPreferences).where(and(eq(trainingPreferences.userId, userId), isNull(trainingPreferences.deletedAt)));
    if (!profile || !training || !readFocusAreas(profile).length) {
      throw conflict("PREFERENCES_REQUIRED", "Save training preferences and valid focusAreas before requesting programs", { reason: "VALID_TRAINING_PREFERENCES_REQUIRED" });
    }
    const preferences = {
      mode: training.mode, ...resolveFocusFields(profile),
      equipment: training.noEquipment ? [] : training.equipment,
    } satisfies ProgramPreferences;
    const catalog = await transaction.select().from(exerciseCatalog).where(eq(exerciseCatalog.active, true));
    const history = await transaction.select().from(workoutSessions).where(and(
      eq(workoutSessions.userId, userId), eq(workoutSessions.mode, training.mode),
      eq(workoutSessions.status, "completed"), isNull(workoutSessions.deletedAt),
      gte(workoutSessions.finishedAt, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)),
      lte(workoutSessions.finishedAt, new Date()),
    )).orderBy(desc(workoutSessions.finishedAt), desc(workoutSessions.id)).limit(20);
    const candidates = programs.filter((program) => program.mode === training.mode && preferences.focusAreas.some(area => area === program.focus));
    const raw = personalizePrograms(candidates, catalog, profile, preferences.equipment, history);
    // Personalization may substitute exercises; name them after the substitution.
    const names = await exerciseNamesByExercise(transaction, raw.programs.flatMap(p => p.exercises.map(e => ({ mode: p.mode, id: e.id }))));
    const personalized = { ...raw, programs: raw.programs.map(p => ({ ...p, exercises: withExerciseNames(p.exercises, p.mode, names) })) };
    // Include inactive historical templates in focus rotation, not in candidates.
    // Custom/manual sessions and ambiguous legacy provenance must not pretend to
    // be completion of a public recommendation with an accidentally matching ID.
    const knownPrograms = await transaction.select({ id: workoutProgramCatalog.id, focus: workoutProgramCatalog.focus })
      .from(workoutProgramCatalog).where(eq(workoutProgramCatalog.mode, training.mode));
    const recommendedUses = history.filter(session => session.legacyMetadata?.source === "recommended" && session.finishedAt)
      .map(session => ({ programId: session.planId, finishedAt: session.finishedAt! }));
    // Preserve focus credit from an old/filtered variant using its catalog tag;
    // exact variant usage remains scoped to the original public ID.
    const focusHistory = recommendedUses.map(use => ({ ...use, focus: knownPrograms.find(p => p.id === use.programId)?.focus }));
    return { ...versions, preferences, ...personalized,
      ...distributeFocusPrograms(personalized.programs, preferences.focusAreas, personalized.personalization.suggestedWeeklySessions, focusHistory) };
}
