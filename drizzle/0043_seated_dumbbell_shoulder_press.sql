-- Seated dumbbell shoulder press on an upright bench. The existing
-- dumbbell_shoulder_press (dumbbell only) is a separate exercise and is left
-- untouched, as are saved programs, workout snapshots, logs and receipts.
-- Existing matching IDs/names are left untouched, including their active state.
WITH requested(id, id_label, en_label, reps, tags, primary_muscles, secondary_muscles) AS (VALUES
  ('seated_dumbbell_shoulder_press', 'Press Bahu Duduk (Dumbbell)', 'Seated Shoulder Press (Dumbbell)', 10, ARRAY['shoulder','elbow','wrist','back','overhead_reach'], ARRAY['shoulders'], ARRAY['triceps'])
)
INSERT INTO exercise_catalog (id, mode, id_label, en_label, default_sets, default_reps, requirements, movement_tags, tracking_type, muscle_targets)
SELECT requested.id, 'gym', requested.id_label, requested.en_label, 3, requested.reps,
  '[["dumbbell","bench"]]'::jsonb, requested.tags, 'repetitions',
  jsonb_build_object('version','1','primary',requested.primary_muscles,'secondary',requested.secondary_muscles)
FROM requested
WHERE NOT EXISTS (
  SELECT 1 FROM exercise_catalog existing WHERE existing.mode = 'gym'
    AND (existing.id = requested.id OR lower(trim(existing.en_label)) = lower(trim(requested.en_label)))
)
ON CONFLICT (mode, id) DO NOTHING;
