-- Exercise media is now one primary-angle GIF (lists, history, detail) plus
-- three looping MP4 videos (main, top and side angles; detail only). URL text
-- only; the files live in object storage. media_urls from 0041 is emptied
-- because its files are deleted, but the column is kept until every deployed
-- backend stops reading it; a later migration drops it.
ALTER TABLE exercise_catalog ADD COLUMN gif_url text;
--> statement-breakpoint
ALTER TABLE exercise_catalog ADD COLUMN video_main_url text;
--> statement-breakpoint
ALTER TABLE exercise_catalog ADD COLUMN video_top_url text;
--> statement-breakpoint
ALTER TABLE exercise_catalog ADD COLUMN video_side_url text;
--> statement-breakpoint
ALTER TABLE exercise_catalog ADD CONSTRAINT exercise_catalog_gif_url CHECK (
  gif_url IS NULL OR (gif_url ~ '^https://[^[:space:]]+$' AND length(gif_url) <= 2048)
);
--> statement-breakpoint
ALTER TABLE exercise_catalog ADD CONSTRAINT exercise_catalog_video_main_url CHECK (
  video_main_url IS NULL OR (video_main_url ~ '^https://[^[:space:]]+$' AND length(video_main_url) <= 2048)
);
--> statement-breakpoint
ALTER TABLE exercise_catalog ADD CONSTRAINT exercise_catalog_video_top_url CHECK (
  video_top_url IS NULL OR (video_top_url ~ '^https://[^[:space:]]+$' AND length(video_top_url) <= 2048)
);
--> statement-breakpoint
ALTER TABLE exercise_catalog ADD CONSTRAINT exercise_catalog_video_side_url CHECK (
  video_side_url IS NULL OR (video_side_url ~ '^https://[^[:space:]]+$' AND length(video_side_url) <= 2048)
);
--> statement-breakpoint
UPDATE exercise_catalog SET media_urls = '{}'::text[], updated_at = now() WHERE cardinality(media_urls) > 0;
