-- Barbell bicep curl: standing, barbell (straight or EZ bar) held with an
-- underhand grip and curled with the elbows kept at the sides. Belongs to the
-- existing "Bicep Curl" family. The dumbbell curls, saved programs, workout
-- snapshots, logs and receipts are untouched. Existing matching IDs/names are
-- left untouched, including their active state.
WITH requested(id, id_label, en_label, reps, tags, primary_muscles, secondary_muscles, family_id, short_label) AS (VALUES
  ('barbell_curl', 'Bicep Curl (Barbell)', 'Bicep Curl (Barbell)', 10, ARRAY['elbow','wrist'], ARRAY['biceps'], ARRAY['forearms'], 'curl', 'Bicep Curl (Barbell)')
)
INSERT INTO exercise_catalog (id, mode, id_label, en_label, default_sets, default_reps, requirements, movement_tags, tracking_type, muscle_targets, family_id, short_label)
SELECT requested.id, 'gym', requested.id_label, requested.en_label, 3, requested.reps,
  '[["barbell"]]'::jsonb, requested.tags, 'repetitions',
  jsonb_build_object('version','1','primary',requested.primary_muscles,'secondary',requested.secondary_muscles),
  requested.family_id, requested.short_label
FROM requested
WHERE EXISTS (SELECT 1 FROM exercise_families family WHERE family.id = requested.family_id)
  AND NOT EXISTS (
  SELECT 1 FROM exercise_catalog existing WHERE existing.mode = 'gym'
    AND (existing.id = requested.id OR lower(trim(existing.en_label)) = lower(trim(requested.en_label)))
)
ON CONFLICT (mode, id) DO NOTHING;
