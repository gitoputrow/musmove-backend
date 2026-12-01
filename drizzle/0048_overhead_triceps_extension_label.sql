-- Name the generic dumbbell triceps extension after its overhead variation.
-- The stable ID is kept, so programs, media and links keep working; workout
-- snapshots, logs and receipts keep the labels they were recorded with and are
-- never rewritten. The row is only renamed from its exact reviewed prior labels.
UPDATE exercise_catalog
SET id_label = 'Overhead Triceps Extension (Dumbbell)', en_label = 'Overhead Triceps Extension (Dumbbell)', updated_at = now()
WHERE mode = 'gym' AND id = 'triceps_extension'
  AND id_label = 'Ekstensi Trisep (Dumbbell)' AND en_label = 'Triceps Extension (Dumbbell)';
