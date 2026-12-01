import { createHash } from "node:crypto";
import { z } from "zod";

// Pure helpers for scripts/upload-exercise-media.ts. No network, env or DB.
export const MEDIA_LIMITS = { gifBytes: 2 * 1024 * 1024, videoBytes: 10 * 1024 * 1024 } as const;
export const DEFAULT_MEDIA_BUCKET = "muslectics-assets";

// One GIF (primary angle) plus three looping MP4 videos per exercise.
export const MEDIA_SLOTS = {
  gif: { column: "gif_url", prefix: "gif", extension: "gif", contentType: "image/gif" },
  main: { column: "video_main_url", prefix: "video-main", extension: "mp4", contentType: "video/mp4" },
  top: { column: "video_top_url", prefix: "video-top", extension: "mp4", contentType: "video/mp4" },
  side: { column: "video_side_url", prefix: "video-side", extension: "mp4", contentType: "video/mp4" },
} as const;
export type MediaSlot = keyof typeof MEDIA_SLOTS;
export const mediaSlots = Object.keys(MEDIA_SLOTS) as MediaSlot[];

// Same rule as the exercise_catalog_tutorial_video_url check constraint.
export const TUTORIAL_URL_PATTERN = /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/;

const file = z.string().min(1);
export const uploadArgsSchema = z.object({
  mode: z.enum(["gym", "calisthenics"]),
  id: z.string().regex(/^[a-z][a-z0-9_]{0,254}$/),
  bucket: z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/),
  apply: z.boolean(),
  files: z.object({ gif: file, main: file, top: file, side: file }).partial().strict(),
  tutorial: z.string().regex(TUTORIAL_URL_PATTERN, "Tutorial must be https://www.youtube.com/watch?v=<11-character id>").optional(),
}).strict().refine(args => Object.keys(args.files).length > 0 || args.tutorial !== undefined,
  "Pass at least one of --gif, --main, --top, --side or --tutorial");

export function parseUploadArgs(argv: string[]) {
  const values: Record<string, unknown> = { bucket: DEFAULT_MEDIA_BUCKET, apply: false };
  const files: Record<string, string> = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--apply") { values.apply = true; continue; }
    if (!arg.startsWith("--")) throw new Error(`Unexpected argument ${arg}; name each file with --gif, --main, --top or --side`);
    const name = arg.slice(2), isSlot = (mediaSlots as string[]).includes(name);
    if (!isSlot && !["mode", "id", "bucket", "tutorial"].includes(name)) throw new Error(`Unknown option ${arg}`);
    const value = argv[++index];
    if (value === undefined || value.startsWith("--")) throw new Error(`Missing value for ${arg}`);
    if (isSlot) files[name] = value; else values[name] = value;
  }
  return uploadArgsSchema.parse({ ...values, files });
}

const sha256 = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

// GIF87a/GIF89a header plus a non-zero logical screen size.
export function gifInfo(data: Uint8Array) {
  if (data.byteLength > MEDIA_LIMITS.gifBytes) throw new Error(`GIF exceeds ${MEDIA_LIMITS.gifBytes} bytes`);
  const header = Buffer.from(data.subarray(0, 6)).toString("latin1");
  if (data.byteLength < 14 || (header !== "GIF87a" && header !== "GIF89a")) throw new Error("File is not a GIF");
  const width = data[6] | (data[7] << 8), height = data[8] | (data[9] << 8);
  if (!width || !height) throw new Error("GIF has an empty logical screen");
  return { width, height, bytes: data.byteLength, sha256: sha256(data) };
}

// MP4: walks the top-level boxes. Requires ftyp first and a moov box, and
// reports whether moov precedes mdat ("faststart"), which lets players start
// before the whole file has downloaded.
export function mp4Info(data: Uint8Array) {
  if (data.byteLength > MEDIA_LIMITS.videoBytes) throw new Error(`Video exceeds ${MEDIA_LIMITS.videoBytes} bytes`);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const boxes: string[] = [];
  for (let offset = 0; offset + 8 <= data.byteLength;) {
    let size = view.getUint32(offset);
    const type = Buffer.from(data.subarray(offset + 4, offset + 8)).toString("latin1");
    if (size === 1) {
      if (offset + 16 > data.byteLength) throw new Error("File is not an MP4");
      size = Number(view.getBigUint64(offset + 8));
    } else if (size === 0) size = data.byteLength - offset;
    if (size < 8 || offset + size > data.byteLength) throw new Error("File is not an MP4");
    boxes.push(type); offset += size;
  }
  if (boxes[0] !== "ftyp" || !boxes.includes("moov")) throw new Error("File is not an MP4");
  const mdat = boxes.indexOf("mdat");
  return { bytes: data.byteLength, sha256: sha256(data), faststart: mdat === -1 || boxes.indexOf("moov") < mdat };
}

// Content-addressed keys are never overwritten, so they can be cached forever.
export function mediaObjectKey(mode: string, id: string, slot: MediaSlot, hash: string) {
  const spec = MEDIA_SLOTS[slot];
  if (!spec || !/^[0-9a-f]{64}$/.test(hash)) throw new Error("Invalid media slot or hash");
  return `exercises/${mode}/${id}/${spec.prefix}-${hash.slice(0, 8)}.${spec.extension}`;
}

export function publicObjectUrl(endpoint: string, bucket: string, key: string) {
  const base = new URL(endpoint);
  if (base.protocol !== "https:") throw new Error("Storage endpoint must use https");
  return `${base.origin}/${bucket}/${key}`;
}
