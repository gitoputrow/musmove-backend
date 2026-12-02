import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getDatabase } from "@/src/db/client";
import { catalogState, equipmentCatalog, exerciseCatalog, exerciseFamilies } from "@/src/db/schema";
import { ApiError, badRequest } from "@/src/lib/api-error";
import { signToken, verifyToken } from "@/src/lib/signed-token";
import { canonicalRequestHash } from "@/src/modules/sync/encoding";
import type { DatabaseTransaction } from "@/src/modules/sync/entities";
import { matchesEquipmentCategory, matchesMuscleTargets, matchesSearch, searchWords, type ExerciseQuery } from "./exercise-query";

// Lists and history expose only the GIF; the detail endpoint adds the videos.

// Select fragment for the template name; join exerciseFamilies on familyId.
export const exerciseNameColumns = {
  shortLabel: exerciseCatalog.shortLabel,
  familyId: exerciseFamilies.id,
  familyLabel: exerciseFamilies.label,
};
export const familyJoin = eq(exerciseFamilies.id, exerciseCatalog.familyId);
export function withFamily<T extends { familyId: string; familyLabel: string }>(row: T) {
  const { familyId, familyLabel, ...rest } = row;
  return { ...rest, family: { id: familyId, label: familyLabel } };
}

export const defaultCatalogPageSize = 15;
const cursorPurpose = "catalog-exercises";
const catalogCursorSchema = z.object({
  after: z.object({ mode: z.enum(["gym", "calisthenics"]), id: z.string().regex(/^[a-z][a-z0-9_]{0,254}$/) }).strict(),
  binding: z.string(),
}).strict();

export async function getExerciseCatalog(query: ExerciseQuery = {}) {
  const { limit, cursor: token, ...filters } = query;
  const pageSize = limit ?? (token ? defaultCatalogPageSize : undefined);
  const words = filters.q === undefined ? [] : searchWords(filters.q);
  // A cursor only continues the list it was issued for (same filters, any page size).
  const binding = canonicalRequestHash({
    mode: filters.mode ?? null, equipment: filters.equipment ?? null, equipmentIds: filters.equipmentIds ?? null, bodyPart: filters.bodyPart ?? null,
    muscle: filters.muscle ?? null, muscles: filters.muscles ?? null, muscleRole: filters.muscleRole ?? null,
    q: words.length ? words.join(" ") : null,
  });
  const cursor = token ? catalogCursorSchema.parse(verifyToken(cursorPurpose, token)) : null;
  if (cursor && cursor.binding !== binding) throw badRequest("INVALID_CURSOR", "The cursor belongs to a different exercise filter");
  return getDatabase().transaction(async (transaction) => {
    const [state] = await transaction.select({ version: catalogState.version })
      .from(catalogState).where(eq(catalogState.name, "exercises"));
    if (!state) throw new Error("Exercise catalog migration has not been applied");
    if (query.equipmentIds) {
      const equipment = await transaction.select({ id: equipmentCatalog.id }).from(equipmentCatalog).where(eq(equipmentCatalog.active, true));
      const known = new Set(equipment.map(item => item.id));
      if (query.equipmentIds.some(id => !known.has(id))) throw badRequest("UNKNOWN_EQUIPMENT", "Use active IDs from the equipment catalog");
    }
    const rows = await transaction.select({
      id: exerciseCatalog.id,
      mode: exerciseCatalog.mode,
      idLabel: exerciseCatalog.idLabel,
      enLabel: exerciseCatalog.enLabel,
      ...exerciseNameColumns,
      defaultSets: exerciseCatalog.defaultSets,
      defaultReps: exerciseCatalog.defaultReps,
      trackingType: exerciseCatalog.trackingType,
      defaultDurationSeconds: exerciseCatalog.defaultDurationSeconds,
      muscleTargets: exerciseCatalog.muscleTargets,
      requirements: exerciseCatalog.requirements,
      primaryMediaUrl: exerciseCatalog.gifUrl,
    }).from(exerciseCatalog).innerJoin(exerciseFamilies, familyJoin)
      .where(and(eq(exerciseCatalog.active, true), query.mode ? eq(exerciseCatalog.mode, query.mode) : undefined,
        // Keyset in SQL so the comparison uses the same collation as the ORDER BY.
        cursor ? sql`(${exerciseCatalog.mode}, ${exerciseCatalog.id}) > (${cursor.after.mode}, ${cursor.after.id})` : undefined))
      .orderBy(asc(exerciseCatalog.mode), asc(exerciseCatalog.id));
    const ids = query.equipmentIds && new Set(query.equipmentIds);
    const matching = rows.filter(row => matchesEquipmentCategory(row.requirements, query.equipment) && matchesMuscleTargets(row.muscleTargets, query) &&
      (!ids || row.requirements.some(group => group.some(id => ids.has(id)))) &&
      matchesSearch([row.enLabel, row.idLabel, row.shortLabel, row.familyLabel], words));
    const page = pageSize === undefined ? matching : matching.slice(0, pageSize);
    const last = page.at(-1);
    const nextCursor = pageSize !== undefined && matching.length > pageSize && last
      ? signToken(cursorPurpose, { after: { mode: last.mode, id: last.id }, binding }) : null;
    return { catalogVersion: state.version.toString(), exercises: page.map(withFamily), nextCursor };
  }, { accessMode: "read only", isolationLevel: "repeatable read" });
}

export const exerciseDetailParamsSchema = z.object({
  mode: z.enum(["gym", "calisthenics"]),
  id: z.string().regex(/^[a-z][a-z0-9_]{0,254}$/),
}).strict();

// Inactive exercises stay readable so detail links from old history still work.
export async function getExerciseDetail(params: z.infer<typeof exerciseDetailParamsSchema>) {
  return getDatabase().transaction(async (transaction) => {
    const [state] = await transaction.select({ version: catalogState.version })
      .from(catalogState).where(eq(catalogState.name, "exercises"));
    if (!state) throw new Error("Exercise catalog migration has not been applied");
    const [row] = await transaction.select({
      id: exerciseCatalog.id,
      mode: exerciseCatalog.mode,
      active: exerciseCatalog.active,
      idLabel: exerciseCatalog.idLabel,
      enLabel: exerciseCatalog.enLabel,
      ...exerciseNameColumns,
      defaultSets: exerciseCatalog.defaultSets,
      defaultReps: exerciseCatalog.defaultReps,
      trackingType: exerciseCatalog.trackingType,
      defaultDurationSeconds: exerciseCatalog.defaultDurationSeconds,
      muscleTargets: exerciseCatalog.muscleTargets,
      requirements: exerciseCatalog.requirements,
      primaryMediaUrl: exerciseCatalog.gifUrl,
      videoMainUrl: exerciseCatalog.videoMainUrl,
      videoTopUrl: exerciseCatalog.videoTopUrl,
      videoSideUrl: exerciseCatalog.videoSideUrl,
      tutorialVideoUrl: exerciseCatalog.tutorialVideoUrl,
    }).from(exerciseCatalog).innerJoin(exerciseFamilies, familyJoin)
      .where(and(eq(exerciseCatalog.mode, params.mode), eq(exerciseCatalog.id, params.id)));
    if (!row) throw new ApiError(404, "EXERCISE_NOT_FOUND", "Exercise not found in the catalog for this mode");
    const { videoMainUrl, videoTopUrl, videoSideUrl, ...exercise } = withFamily(row);
    return { catalogVersion: state.version.toString(), exercise: { ...exercise, videos: { main: videoMainUrl, top: videoTopUrl, side: videoSideUrl } } };
  }, { accessMode: "read only", isolationLevel: "repeatable read" });
}

type ExerciseName = { shortLabel: string; family: { id: string; label: string } };

// Read-time projection for stored or composed prescriptions (programs and
// custom programs): the template name follows the current catalog. Custom
// exercises and unknown references get null.
export async function exerciseNamesByExercise(transaction: Pick<DatabaseTransaction, "select">, pairs: { mode: string; id: string }[]) {
  const result = new Map<string, ExerciseName>();
  const ids = [...new Set(pairs.map(p => p.id))];
  if (!ids.length) return result;
  const rows = await transaction.select({ mode: exerciseCatalog.mode, id: exerciseCatalog.id, ...exerciseNameColumns })
    .from(exerciseCatalog).innerJoin(exerciseFamilies, familyJoin).where(inArray(exerciseCatalog.id, ids));
  const wanted = new Set(pairs.map(p => `${p.mode}/${p.id}`));
  for (const row of rows) if (wanted.has(`${row.mode}/${row.id}`)) {
    result.set(`${row.mode}/${row.id}`, { shortLabel: row.shortLabel, family: { id: row.familyId, label: row.familyLabel } });
  }
  return result;
}

export function withExerciseNames<T extends { id: string; mode?: string }>(exercises: T[], mode: string, names: Map<string, ExerciseName>) {
  return exercises.map(exercise => {
    const name = names.get(`${exercise.mode ?? mode}/${exercise.id}`);
    return { ...exercise, shortLabel: name?.shortLabel ?? null, family: name?.family ?? null };
  });
}

type SnapshotExercise = { id: string; mode?: string } & Record<string, unknown>;

// Read-time projection: snapshots are never rewritten, so a GIF added or
// replaced later also shows in old history. Custom exercises get null.
export async function primaryMediaByExercise(transaction: Pick<DatabaseTransaction, "select">, pairs: { mode: string; id: string }[]) {
  const keys = [...new Map(pairs.filter(p => p.mode === "gym" || p.mode === "calisthenics")
    .map(p => [`${p.mode}/${p.id}`, p])).values()];
  const result = new Map<string, string>();
  if (!keys.length) return result;
  const rows = await transaction.select({ mode: exerciseCatalog.mode, id: exerciseCatalog.id, url: exerciseCatalog.gifUrl })
    .from(exerciseCatalog)
    .where(and(inArray(exerciseCatalog.id, [...new Set(keys.map(k => k.id))]), isNotNull(exerciseCatalog.gifUrl)));
  const wanted = new Set(keys.map(k => `${k.mode}/${k.id}`));
  for (const row of rows) if (row.url && wanted.has(`${row.mode}/${row.id}`)) result.set(`${row.mode}/${row.id}`, row.url);
  return result;
}

export function withPrimaryMedia<T extends SnapshotExercise>(snapshot: T[], sessionMode: string, media: Map<string, string>) {
  return snapshot.map(exercise => ({ ...exercise, primaryMediaUrl: media.get(`${exercise.mode ?? sessionMode}/${exercise.id}`) ?? null }));
}

export function snapshotPairs(sessions: { mode: string; exerciseSnapshot: unknown }[]) {
  return sessions.flatMap(session => (session.exerciseSnapshot as SnapshotExercise[] ?? [])
    .map(exercise => ({ mode: exercise.mode ?? session.mode, id: exercise.id })));
}
