import { sql } from "drizzle-orm";
import { bigint, boolean, check, integer, jsonb, pgTable, primaryKey, smallint, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { trainingModeEnum } from "./enums";
import type { MovementTag } from "@/src/modules/catalog/movement-tags";

// Master name shared by variations that differ only by position or arm/leg
// count (seated, single-arm, lying, ...). English for every locale.
export const exerciseFamilies = pgTable("exercise_families", {
  id: varchar("id", { length: 80 }).primaryKey(),
  label: varchar("label", { length: 80 }).notNull(),
}, (table) => [
  check("exercise_families_id_format", sql`${table.id} ~ '^[a-z][a-z0-9_]{0,79}$'`),
  check("exercise_families_label_not_blank", sql`length(trim(${table.label})) > 0`),
]);

export const exerciseCatalog = pgTable("exercise_catalog", {
  id: varchar("id", { length: 255 }).notNull(),
  mode: trainingModeEnum("mode").notNull(),
  idLabel: varchar("id_label", { length: 80 }).notNull(),
  enLabel: varchar("en_label", { length: 80 }).notNull(),
  // Family label plus the equipment from the full label, for templates,
  // e.g. "Triceps Extension (Dumbbell)". Not unique across variations.
  familyId: varchar("family_id", { length: 80 }).notNull().references(() => exerciseFamilies.id),
  shortLabel: varchar("short_label", { length: 80 }).notNull(),
  defaultSets: smallint("default_sets").notNull(),
  defaultReps: smallint("default_reps"),
  trackingType: text("tracking_type").$type<"repetitions" | "duration">().notNull().default("repetitions"),
  defaultDurationSeconds: integer("default_duration_seconds"),
  muscleTargets: jsonb("muscle_targets").$type<import("@/src/modules/workouts/measurement").MuscleTargets>(),
  requirements: jsonb("requirements").$type<string[][]>().notNull(),
  movementTags: text("movement_tags").array().$type<MovementTag[]>().notNull(),
  // Retired by 0042 (always empty); kept until a later migration drops it.
  mediaUrls: text("media_urls").array().notNull().default(sql`'{}'::text[]`),
  // URL text only; files live in object storage. The GIF (primary angle) is
  // shown in lists and history; the three looping videos only in detail.
  gifUrl: text("gif_url"),
  videoMainUrl: text("video_main_url"),
  videoTopUrl: text("video_top_url"),
  videoSideUrl: text("video_side_url"),
  tutorialVideoUrl: text("tutorial_video_url"),
  active: boolean("active").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  primaryKey({ columns: [table.mode, table.id] }),
  check("exercise_catalog_sets_range", sql`${table.defaultSets} between 1 and 10`),
  check("exercise_catalog_reps_range", sql`${table.defaultReps} between 1 and 100`),
  check("exercise_catalog_muscles_object", sql`${table.muscleTargets} is null or jsonb_typeof(${table.muscleTargets}) = 'object'`),
  check("exercise_catalog_measurement", sql`(${table.trackingType}='repetitions' and ${table.defaultReps} is not null and ${table.defaultDurationSeconds} is null) or (${table.trackingType}='duration' and ${table.defaultReps} is null and ${table.defaultDurationSeconds} between 1 and 3600 and ${table.defaultDurationSeconds} is not null)`),
  check("exercise_catalog_requirements_array", sql`jsonb_typeof(${table.requirements}) = 'array' and jsonb_array_length(${table.requirements}) > 0`),
  check("exercise_catalog_media_urls", sql`exercise_media_urls_valid(${table.mediaUrls})`),
  ...([["gif_url", table.gifUrl], ["video_main_url", table.videoMainUrl], ["video_top_url", table.videoTopUrl], ["video_side_url", table.videoSideUrl]] as const)
    .map(([name, column]) => check(`exercise_catalog_${name}`, sql`${column} is null or (${column} ~ '^https://[^[:space:]]+$' and length(${column}) <= 2048)`)),
  check("exercise_catalog_short_label_not_blank", sql`length(trim(${table.shortLabel})) > 0`),
  check("exercise_catalog_tutorial_video_url", sql`${table.tutorialVideoUrl} is null or ${table.tutorialVideoUrl} ~ '^https://www\\.youtube\\.com/watch\\?v=[A-Za-z0-9_-]{11}$'`),
  check("exercise_catalog_movement_tags_valid", sql`array_ndims(${table.movementTags}) = 1 and cardinality(${table.movementTags}) between 1 and 11 and array_position(${table.movementTags}, NULL) is null and ${table.movementTags} <@ ARRAY['shoulder', 'elbow', 'wrist', 'back', 'hip', 'knee', 'ankle', 'floor_transfer', 'overhead_reach', 'deep_knee_bend', 'balance_challenge']::text[]`),
]);

export const catalogState = pgTable("catalog_state", {
  name: varchar("name", { length: 80 }).primaryKey(),
  version: bigint("version", { mode: "bigint" }).notNull().default(sql`1`),
}, (table) => [check("catalog_state_version_positive", sql`${table.version} > 0`)]);
