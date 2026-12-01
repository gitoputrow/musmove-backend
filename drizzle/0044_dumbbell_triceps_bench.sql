-- Two bench-supported dumbbell triceps isolation exercises. The generic
-- triceps_extension (overhead, dumbbell only) is a separate exercise and is
-- left untouched, as are saved programs, workout snapshots, logs and receipts.
-- Kickback: one knee and one hand on the bench, torso hinged forward.
-- Lying extension ("skull crusher"): lying flat on the bench, fully supported.
-- Existing matching IDs/names are left untouched, including their active state.
WITH requested(id, id_label, en_label, reps, tags, primary_muscles, secondary_muscles) AS (VALUES
  ('dumbbell_triceps_kickback', 'Triceps Kickback (Dumbbell)', 'Triceps Kickback (Dumbbell)', 12, ARRAY['shoulder','elbow','wrist','back','hip','knee'], ARRAY['triceps'], ARRAY[]::text[]),
  ('lying_dumbbell_triceps_extension', 'Lying Triceps Extension (Dumbbell)', 'Lying Triceps Extension (Dumbbell)', 12, ARRAY['shoulder','elbow','wrist'], ARRAY['triceps'], ARRAY[]::text[])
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
