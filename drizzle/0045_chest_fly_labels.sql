-- Name the dumbbell fly variations as chest flies. Stable IDs are kept, so
-- programs, media and links keep working; workout snapshots, logs and receipts
-- keep the labels they were recorded with and are never rewritten. Each row is
-- only renamed from its exact reviewed prior labels.
UPDATE exercise_catalog AS exercise
SET id_label = renamed.new_label, en_label = renamed.new_label, updated_at = now()
FROM (VALUES
  ('dumbbell_fly', 'Fly (Dumbbell)', 'Chest Fly (Dumbbell)'),
  ('incline_dumbbell_fly', 'Incline Fly (Dumbbell)', 'Incline Chest Fly (Dumbbell)'),
  ('decline_dumbbell_fly', 'Decline Fly (Dumbbell)', 'Decline Chest Fly (Dumbbell)'),
  ('dumbbell_floor_fly', 'Floor Fly (Dumbbell)', 'Floor Chest Fly (Dumbbell)')
) AS renamed(id, old_label, new_label)
WHERE exercise.mode = 'gym' AND exercise.id = renamed.id
  AND exercise.id_label = renamed.old_label AND exercise.en_label = renamed.old_label;
