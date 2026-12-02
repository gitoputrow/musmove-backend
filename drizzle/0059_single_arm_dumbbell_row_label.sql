-- Name the generic dumbbell row after its single-arm variation, as intended
-- since 0002 ("Single-Arm Dumbbell Row"); the two-arm version is
-- bent_over_dumbbell_row. The stable ID, equipment, family and short label are
-- kept, so programs, media and links keep working; workout snapshots, logs and
-- receipts keep the labels they were recorded with and are never rewritten.
-- The row is only renamed from its exact reviewed prior labels.
UPDATE exercise_catalog
SET id_label = 'Single-Arm Row (Dumbbell)', en_label = 'Single-Arm Row (Dumbbell)', updated_at = now()
WHERE mode = 'gym' AND id = 'row'
  AND id_label = 'Row (Dumbbell)' AND en_label = 'Row (Dumbbell)';
