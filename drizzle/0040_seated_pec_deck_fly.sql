-- The existing pec_deck_machine is the dual-purpose butterfly machine (chest fly
-- and rear-delt reverse fly). A chest-only seated pec deck is a different tool.
-- Stable IDs are kept; saved programs, workout snapshots, logs and receipts are
-- never rewritten. Each statement only acts on the exact reviewed prior state.
UPDATE equipment_catalog
SET name = 'Butterfly Machine (Chest/Rear Delt)',
  aliases = ARRAY['butterfly machine','mesin butterfly','rear delt fly machine']
WHERE id = 'pec_deck_machine' AND name = 'Pec Deck Machine'
  AND aliases = ARRAY['pec deck','mesin butterfly','butterfly machine'];
--> statement-breakpoint
INSERT INTO equipment_catalog (id, name, aliases, modes) VALUES
  ('seated_pec_deck_fly_machine', 'Seated Pec Deck Fly Machine', ARRAY['pec deck','pec deck fly','mesin pec deck','seated pec deck'], ARRAY['gym'])
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
UPDATE exercise_catalog
SET id_label = 'Seated Butterfly (Mesin)', en_label = 'Seated Butterfly (Machine)', updated_at = now()
WHERE mode = 'gym' AND id = 'pec_deck_butterfly_machine'
  AND id_label = 'Pec Deck / Butterfly (Mesin)' AND en_label = 'Pec Deck / Butterfly (Machine)'
  AND requirements = '[["pec_deck_machine"]]'::jsonb;
--> statement-breakpoint
-- Existing matching IDs/names are left untouched, including their active state.
WITH requested(id, id_label, en_label, equipment_id, reps, tags, primary_muscles, secondary_muscles) AS (VALUES
  ('seated_pec_deck_fly_machine', 'Seated Pec Deck Fly (Mesin)', 'Seated Pec Deck Fly (Machine)', 'seated_pec_deck_fly_machine', 10, ARRAY['shoulder','elbow','wrist'], ARRAY['chest'], ARRAY['shoulders']),
  ('seated_reverse_fly_machine', 'Seated Reverse Fly (Mesin)', 'Seated Reverse Fly (Machine)', 'pec_deck_machine', 12, ARRAY['shoulder','elbow','wrist','back'], ARRAY['shoulders','upperBack'], ARRAY[]::text[])
)
INSERT INTO exercise_catalog (id, mode, id_label, en_label, default_sets, default_reps, requirements, movement_tags, tracking_type, muscle_targets)
SELECT requested.id, 'gym', requested.id_label, requested.en_label, 3, requested.reps,
  jsonb_build_array(jsonb_build_array(requested.equipment_id)), requested.tags, 'repetitions',
  jsonb_build_object('version','1','primary',requested.primary_muscles,'secondary',requested.secondary_muscles)
FROM requested
WHERE NOT EXISTS (
  SELECT 1 FROM exercise_catalog existing WHERE existing.mode = 'gym'
    AND (existing.id = requested.id OR lower(trim(existing.en_label)) = lower(trim(requested.en_label)))
)
ON CONFLICT (mode, id) DO NOTHING;
