-- Barbell preacher curl: seated, upper arms braced on a preacher pad, barbell
-- (straight or EZ bar) curled with an underhand grip. The preacher pad is
-- treated as a bench, like the dumbbell preacher curl. Belongs to the existing
-- "Preacher Curl" family. The other curls, saved programs, workout snapshots,
-- logs and receipts are untouched. Existing matching IDs/names are left
-- untouched, including their active state.
WITH requested(id, id_label, en_label, reps, tags, primary_muscles, secondary_muscles, family_id, short_label) AS (VALUES
  ('barbell_preacher_curl', 'Preacher Curl (Barbell)', 'Preacher Curl (Barbell)', 10, ARRAY['elbow','wrist'], ARRAY['biceps'], ARRAY['forearms'], 'preacher_curl', 'Preacher Curl (Barbell)')
)
INSERT INTO exercise_catalog (id, mode, id_label, en_label, default_sets, default_reps, requirements, movement_tags, tracking_type, muscle_targets, family_id, short_label)
SELECT requested.id, 'gym', requested.id_label, requested.en_label, 3, requested.reps,
  '[["barbell","bench"]]'::jsonb, requested.tags, 'repetitions',
  jsonb_build_object('version','1','primary',requested.primary_muscles,'secondary',requested.secondary_muscles),
  requested.family_id, requested.short_label
FROM requested
WHERE EXISTS (SELECT 1 FROM exercise_families family WHERE family.id = requested.family_id)
  AND NOT EXISTS (
  SELECT 1 FROM exercise_catalog existing WHERE existing.mode = 'gym'
    AND (existing.id = requested.id OR lower(trim(existing.en_label)) = lower(trim(requested.en_label)))
)
ON CONFLICT (mode, id) DO NOTHING;
