-- Standing bent-over dumbbell triceps kickback: both arms at once, hinged at
-- the hips with soft knees, no bench. The bench-supported
-- dumbbell_triceps_kickback (0044) is a separate exercise and is left
-- untouched, as are saved programs, workout snapshots, logs and receipts.
-- Existing matching IDs/names are left untouched, including their active state.
WITH requested(id, id_label, en_label, reps, tags, primary_muscles, secondary_muscles) AS (VALUES
  ('bent_over_dumbbell_triceps_kickback', 'Bent-Over Triceps Kickback (Dumbbell)', 'Bent-Over Triceps Kickback (Dumbbell)', 12, ARRAY['shoulder','elbow','wrist','back','hip','knee'], ARRAY['triceps'], ARRAY[]::text[])
)
INSERT INTO exercise_catalog (id, mode, id_label, en_label, default_sets, default_reps, requirements, movement_tags, tracking_type, muscle_targets)
SELECT requested.id, 'gym', requested.id_label, requested.en_label, 3, requested.reps,
  '[["dumbbell"]]'::jsonb, requested.tags, 'repetitions',
  jsonb_build_object('version','1','primary',requested.primary_muscles,'secondary',requested.secondary_muscles)
FROM requested
WHERE NOT EXISTS (
  SELECT 1 FROM exercise_catalog existing WHERE existing.mode = 'gym'
    AND (existing.id = requested.id OR lower(trim(existing.en_label)) = lower(trim(requested.en_label)))
)
ON CONFLICT (mode, id) DO NOTHING;
