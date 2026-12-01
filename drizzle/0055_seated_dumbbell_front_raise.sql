-- Seated dumbbell front raise: seated on a flat bench, both dumbbells raised
-- forward together to shoulder height. Belongs to the existing "Front Raise"
-- family (0054). The standing dumbbell_front_raise, saved programs, workout
-- snapshots, logs and receipts are untouched. Existing matching IDs/names are
-- left untouched, including their active state.
WITH requested(id, id_label, en_label, reps, tags, primary_muscles, secondary_muscles, family_id, short_label) AS (VALUES
  ('seated_dumbbell_front_raise', 'Seated Front Raise (Dumbbell)', 'Seated Front Raise (Dumbbell)', 10, ARRAY['shoulder','elbow','wrist'], ARRAY['shoulders'], ARRAY[]::text[], 'front_raise', 'Front Raise (Dumbbell)')
)
INSERT INTO exercise_catalog (id, mode, id_label, en_label, default_sets, default_reps, requirements, movement_tags, tracking_type, muscle_targets, family_id, short_label)
SELECT requested.id, 'gym', requested.id_label, requested.en_label, 3, requested.reps,
  '[["dumbbell","bench"]]'::jsonb, requested.tags, 'repetitions',
  jsonb_build_object('version','1','primary',requested.primary_muscles,'secondary',requested.secondary_muscles),
  requested.family_id, requested.short_label
FROM requested
WHERE NOT EXISTS (
  SELECT 1 FROM exercise_catalog existing WHERE existing.mode = 'gym'
    AND (existing.id = requested.id OR lower(trim(existing.en_label)) = lower(trim(requested.en_label)))
)
ON CONFLICT (mode, id) DO NOTHING;
