-- Standing dumbbell front raise: both dumbbells raised forward together to
-- shoulder height. Adds the "Front Raise" family it belongs to; the family is
-- only created together with the exercise, so no family is left unused.
-- Lateral raise variations, saved programs, workout snapshots, logs and
-- receipts are untouched. Existing matching IDs/names are left untouched,
-- including their active state.
WITH requested(id, id_label, en_label, reps, tags, primary_muscles, secondary_muscles, family_id, family_label, short_label) AS (VALUES
  ('dumbbell_front_raise', 'Front Raise (Dumbbell)', 'Front Raise (Dumbbell)', 10, ARRAY['shoulder','elbow','wrist'], ARRAY['shoulders'], ARRAY[]::text[], 'front_raise', 'Front Raise', 'Front Raise (Dumbbell)')
), missing AS (
  SELECT requested.* FROM requested
  WHERE NOT EXISTS (
    SELECT 1 FROM exercise_catalog existing WHERE existing.mode = 'gym'
      AND (existing.id = requested.id OR lower(trim(existing.en_label)) = lower(trim(requested.en_label)))
  )
), family AS (
  INSERT INTO exercise_families (id, label)
  SELECT missing.family_id, missing.family_label FROM missing
  ON CONFLICT (id) DO NOTHING
)
INSERT INTO exercise_catalog (id, mode, id_label, en_label, default_sets, default_reps, requirements, movement_tags, tracking_type, muscle_targets, family_id, short_label)
SELECT missing.id, 'gym', missing.id_label, missing.en_label, 3, missing.reps,
  '[["dumbbell"]]'::jsonb, missing.tags, 'repetitions',
  jsonb_build_object('version','1','primary',missing.primary_muscles,'secondary',missing.secondary_muscles),
  missing.family_id, missing.short_label
FROM missing
ON CONFLICT (mode, id) DO NOTHING;
