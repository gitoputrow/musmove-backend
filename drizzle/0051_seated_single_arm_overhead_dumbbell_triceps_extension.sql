-- Seated single-arm overhead dumbbell triceps extension: one dumbbell in one
-- hand, sitting upright on a bench with the free hand on the thigh. The
-- standing and two-handed overhead extensions are separate exercises and are
-- left untouched, as are saved programs, workout snapshots, logs and receipts.
-- Existing matching IDs/names are left untouched, including their active state.
WITH requested(id, id_label, en_label, reps, tags, primary_muscles, secondary_muscles) AS (VALUES
  ('seated_single_arm_overhead_dumbbell_triceps_extension', 'Seated Single-Arm Overhead Triceps Extension (Dumbbell)', 'Seated Single-Arm Overhead Triceps Extension (Dumbbell)', 10, ARRAY['shoulder','elbow','wrist','back','overhead_reach'], ARRAY['triceps'], ARRAY[]::text[])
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
