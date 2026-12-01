// Uploads the media of one catalog exercise: one GIF (primary angle, shown in
// lists and history), three looping MP4 videos (main, top, side; detail only)
// and optionally sets the YouTube tutorial link.
// Usage: npm run media:upload -- --mode gym --id flat_dumbbell_bench_press \
//   --gif main.gif --main main.mp4 --top top.mp4 --side side.mp4 \
//   --tutorial https://www.youtube.com/watch?v=<id> [--apply]
// Any subset may be passed; omitted slots and the tutorial keep their value.
// Without --apply this only prints the plan: no upload and no database write.
// Existing objects are never overwritten or deleted.
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Pool } from "pg";
import { normalizeDatabaseUrl } from "../src/db/connection";
import { loadMigrationEnvironment } from "../src/db/migration-env";
import { gifInfo, MEDIA_SLOTS, mediaObjectKey, mediaSlots, mp4Info, parseUploadArgs, publicObjectUrl } from "../src/modules/catalog/media-upload";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

function describe(info: ReturnType<typeof gifInfo> | ReturnType<typeof mp4Info>) {
  if ("width" in info) return `${info.width}x${info.height}`;
  return info.faststart ? "faststart" : "WARNING not faststart (re-encode with -movflags +faststart)";
}

async function main() {
  loadMigrationEnvironment();
  const args = parseUploadArgs(process.argv.slice(2));
  const endpoint = required("AWS_ENDPOINT_URL_S3");
  const files = mediaSlots.flatMap(slot => {
    const path = args.files[slot];
    if (!path) return [];
    const spec = MEDIA_SLOTS[slot], data = readFileSync(path);
    const info = spec.extension === "gif" ? gifInfo(data) : mp4Info(data);
    const key = mediaObjectKey(args.mode, args.id, slot, info.sha256);
    return [{ slot, spec, path, data, info, key, url: publicObjectUrl(endpoint, args.bucket, key) }];
  });
  if (new Set(files.map(item => item.info.sha256)).size !== files.length) throw new Error("The same file was passed for more than one slot");

  const database = process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;
  if (!database) throw new Error("DATABASE_URL_DIRECT or DATABASE_URL is required");
  const pool = new Pool({ connectionString: normalizeDatabaseUrl(database, { direct: true }), max: 1, connectionTimeoutMillis: 10_000 });
  try {
    const exercise = await pool.query<Record<string, string | null>>(
      "SELECT gif_url, video_main_url, video_top_url, video_side_url, tutorial_video_url FROM exercise_catalog WHERE mode = $1 AND id = $2", [args.mode, args.id]);
    const current = exercise.rows[0];
    if (!current) throw new Error(`Exercise ${args.mode}/${args.id} not found in the catalog`);
    const state = mediaSlots.map(slot => `${slot}=${current[MEDIA_SLOTS[slot].column] ? "set" : "empty"}`).join(", ");
    console.log(`exercise: ${args.mode}/${args.id} (current: ${state}, tutorial=${current.tutorial_video_url ?? "empty"})`);
    for (const item of files) console.log(`${item.slot}: ${basename(item.path)} ${describe(item.info)} ${item.info.bytes} B -> ${item.key}`);
    if (args.tutorial) console.log(`tutorial: ${args.tutorial}`);
    if (!args.apply) { console.log("Dry run only. Re-run with --apply to upload and update the catalog."); return; }

    // Path-style SigV4; skip optional SDK checksums that S3-compatible stores may reject.
    const s3 = files.length === 0 ? null : new S3Client({ endpoint, region: required("AWS_REGION"), forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED" });
    for (const item of files) {
      const exists = await s3!.send(new HeadObjectCommand({ Bucket: args.bucket, Key: item.key })).then(() => true, (error: { name?: string }) => {
        if (error.name === "NotFound" || error.name === "NoSuchKey") return false;
        throw error;
      });
      if (exists) { console.log(`exists, skipped: ${item.key}`); continue; }
      await s3!.send(new PutObjectCommand({ Bucket: args.bucket, Key: item.key, Body: item.data,
        ContentType: item.spec.contentType, CacheControl: "public, max-age=31536000, immutable" }));
      console.log(`uploaded: ${item.key}`);
    }
    // Column names come from the fixed MEDIA_SLOTS table, never from input.
    const columns: string[] = files.map(item => item.spec.column);
    const values = files.map(item => item.url);
    if (args.tutorial) { columns.push("tutorial_video_url"); values.push(args.tutorial); }
    const assignments = columns.map((column, i) => `${column} = $${i + 3}`).join(", ");
    const changed = columns.map((column, i) => `${column} IS DISTINCT FROM $${i + 3}`).join(" OR ");
    const updated = await pool.query(
      `UPDATE exercise_catalog SET ${assignments}, updated_at = now() WHERE mode = $1 AND id = $2 AND (${changed})`,
      [args.mode, args.id, ...values]);
    console.log(updated.rowCount ? "catalog updated" : "catalog already up to date");
  } finally { await pool.end(); }
}

main().catch(error => { console.error("upload failed:", error instanceof Error ? error.message : error); process.exitCode = 1; });
