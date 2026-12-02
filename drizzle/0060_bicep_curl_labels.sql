-- Name the dumbbell curls after the muscle they train: "Bicep Curl". The
-- "Curl" family becomes "Bicep Curl"; curl and seated_dumbbell_curl get the
-- new full and short labels. The single-arm preacher curl keeps its full name
-- and moves to its own "Preacher Curl" family so its short label stays
-- "Preacher Curl (Dumbbell)" (technique stays part of the name, as in 0053).
-- Hammer curls, leg curl, IDs, equipment, muscles, tags, media and saved
-- programs are unchanged; workout snapshots, logs and receipts keep the labels
-- they were recorded with. Each row is only changed from its exact prior values.
UPDATE exercise_families SET label = 'Bicep Curl' WHERE id = 'curl' AND label = 'Curl';
--> statement-breakpoint
UPDATE exercise_catalog
SET id_label = 'Bicep Curl (Dumbbell)', en_label = 'Bicep Curl (Dumbbell)', short_label = 'Bicep Curl (Dumbbell)', updated_at = now()
WHERE mode = 'gym' AND id = 'curl' AND family_id = 'curl'
  AND id_label = 'Curl (Dumbbell)' AND en_label = 'Curl (Dumbbell)' AND short_label = 'Curl (Dumbbell)';
--> statement-breakpoint
UPDATE exercise_catalog
SET id_label = 'Seated Bicep Curl (Dumbbell)', en_label = 'Seated Bicep Curl (Dumbbell)', short_label = 'Bicep Curl (Dumbbell)', updated_at = now()
WHERE mode = 'gym' AND id = 'seated_dumbbell_curl' AND family_id = 'curl'
  AND id_label = 'Seated Curl (Dumbbell)' AND en_label = 'Seated Curl (Dumbbell)' AND short_label = 'Curl (Dumbbell)';
--> statement-breakpoint
-- The family is only created together with the move, so no family is left unused.
WITH preacher AS (
  SELECT id FROM exercise_catalog
  WHERE mode = 'gym' AND id = 'single_arm_dumbbell_preacher_curl' AND family_id = 'curl' AND short_label = 'Curl (Dumbbell)'
), family AS (
  INSERT INTO exercise_families (id, label)
  SELECT 'preacher_curl', 'Preacher Curl' WHERE EXISTS (SELECT 1 FROM preacher)
  ON CONFLICT (id) DO NOTHING
)
UPDATE exercise_catalog
SET family_id = 'preacher_curl', short_label = 'Preacher Curl (Dumbbell)', updated_at = now()
WHERE mode = 'gym' AND id IN (SELECT id FROM preacher);
