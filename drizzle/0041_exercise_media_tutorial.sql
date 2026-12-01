-- Exercise media is stored as URL text only; the files live in object storage.
-- media_urls[1] is the primary GIF shown in lists and history; the detail
-- endpoint returns every URL in order. tutorial_video_url links to YouTube.
-- Existing rows, workout snapshots, logs and receipts are not rewritten.
CREATE FUNCTION exercise_media_urls_valid(urls text[]) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT cardinality(urls) <= 4
    AND (cardinality(urls) = 0 OR array_ndims(urls) = 1)
    AND array_position(urls, NULL) IS NULL
    AND NOT EXISTS (SELECT 1 FROM unnest(urls) AS url WHERE url !~ '^https://[^[:space:]]+$' OR length(url) > 2048)
    AND (SELECT count(DISTINCT url) FROM unnest(urls) AS url) = cardinality(urls)
$$;
--> statement-breakpoint
ALTER TABLE exercise_catalog ADD COLUMN media_urls text[] NOT NULL DEFAULT '{}'::text[];
--> statement-breakpoint
ALTER TABLE exercise_catalog ADD COLUMN tutorial_video_url text;
--> statement-breakpoint
ALTER TABLE exercise_catalog ADD CONSTRAINT exercise_catalog_media_urls CHECK (exercise_media_urls_valid(media_urls));
--> statement-breakpoint
ALTER TABLE exercise_catalog ADD CONSTRAINT exercise_catalog_tutorial_video_url CHECK (
  tutorial_video_url IS NULL OR tutorial_video_url ~ '^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$'
);
--> statement-breakpoint
-- Reviewed tutorial: "How To: Dumbbell Chest Press" (ScottHermanFitness).
UPDATE exercise_catalog SET tutorial_video_url = 'https://www.youtube.com/watch?v=VmB1G1K7v94', updated_at = now()
WHERE mode = 'gym' AND id = 'flat_dumbbell_bench_press' AND tutorial_video_url IS NULL;
