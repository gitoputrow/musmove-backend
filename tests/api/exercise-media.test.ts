import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type { Database } from "../../src/db/client";
import * as schema from "../../src/db/schema";
import journal from "../../drizzle/meta/_journal.json";
import * as listRoute from "../../app/api/v1/catalog/exercises/route";
import * as detailRoute from "../../app/api/v1/catalog/exercises/[mode]/[id]/route";
import { listWorkouts, workoutQuerySchema } from "../../src/modules/workouts/service";
import { recordCompletedWorkout, workoutDetail } from "../../src/modules/online/workouts";
import { completedWorkoutSchema } from "../../src/modules/online/dto";
import { gifInfo, mediaObjectKey, mp4Info, parseUploadArgs, publicObjectUrl } from "../../src/modules/catalog/media-upload";

const video = "https://www.youtube.com/watch?v=VmB1G1K7v94";
const base = "https://storage.example.test/muslectics-assets/exercises/gym/flat_dumbbell_bench_press";
const legacyUrls = [1, 2, 3, 4].map(n => `${base}/${n}-0000000${n}.gif`);
const media = { gif: `${base}/gif-00000001.gif`, main: `${base}/video-main-00000002.mp4`, top: `${base}/video-top-00000003.mp4`, side: `${base}/video-side-00000004.mp4` };
const gif = (width = 250, height = 250, extra = 32) => {
  const data = new Uint8Array(14 + extra); data.set(Buffer.from("GIF89a", "latin1"));
  data[6] = width & 255; data[7] = width >> 8; data[8] = height & 255; data[9] = height >> 8; return data;
};
const box = (type: string, payload = 0) => {
  const data = Buffer.alloc(8 + payload); data.writeUInt32BE(8 + payload); data.write(type, 4, "latin1"); return data;
};
const mp4 = (...types: string[]) => Buffer.concat(types.map(type => box(type, 8)));

test("upload helpers validate GIFs, MP4s, arguments, keys and public URLs without network", () => {
  const info = gifInfo(gif());
  assert.deepEqual([info.width, info.height, info.bytes, info.sha256.length], [250, 250, 46, 64]);
  assert.throws(() => gifInfo(Buffer.from("\x89PNG\r\n\x1a\n0000000000", "latin1")), /not a GIF/);
  assert.throws(() => gifInfo(gif(0, 250)), /empty logical screen/);
  assert.throws(() => gifInfo(new Uint8Array(2 * 1024 * 1024 + 1)), /exceeds/);

  const fast = mp4Info(mp4("ftyp", "moov", "mdat"));
  assert.deepEqual([fast.bytes, fast.faststart, fast.sha256.length], [48, true, 64]);
  assert.equal(mp4Info(mp4("ftyp", "mdat", "moov")).faststart, false);
  assert.throws(() => mp4Info(mp4("moov", "ftyp")), /not an MP4/);
  assert.throws(() => mp4Info(mp4("ftyp", "mdat")), /not an MP4/);
  assert.throws(() => mp4Info(Buffer.concat([mp4("ftyp", "moov"), Buffer.from([0, 0])]).subarray(0, 30)), /not an MP4/);
  assert.throws(() => mp4Info(gif()), /not an MP4/);
  assert.throws(() => mp4Info(new Uint8Array(10 * 1024 * 1024 + 1)), /exceeds/);

  const hash = "3f9a1c2e" + "0".repeat(56);
  assert.equal(mediaObjectKey("gym", "flat_dumbbell_bench_press", "gif", hash), "exercises/gym/flat_dumbbell_bench_press/gif-3f9a1c2e.gif");
  assert.equal(mediaObjectKey("gym", "x", "top", hash), "exercises/gym/x/video-top-3f9a1c2e.mp4");
  assert.throws(() => mediaObjectKey("gym", "x", "back" as "top", hash), /Invalid/);
  assert.throws(() => mediaObjectKey("gym", "x", "gif", "short"), /Invalid/);
  assert.equal(publicObjectUrl("https://br-x.storage.example.test/", "muslectics-assets", "a/b.gif"), "https://br-x.storage.example.test/muslectics-assets/a/b.gif");
  assert.throws(() => publicObjectUrl("http://insecure.test", "b", "k"), /https/);

  const args = parseUploadArgs(["--mode", "gym", "--id", "flat_dumbbell_bench_press", "--gif", "a.gif", "--top", "t.mp4", "--apply"]);
  assert.deepEqual(args, { mode: "gym", id: "flat_dumbbell_bench_press", bucket: "muslectics-assets", apply: true, files: { gif: "a.gif", top: "t.mp4" } });
  assert.equal(parseUploadArgs(["--mode", "gym", "--id", "x", "--side", "s.mp4"]).apply, false);
  assert.throws(() => parseUploadArgs(["--mode", "gym", "--id", "x"]), /at least one/);
  const tutorial = parseUploadArgs(["--mode", "gym", "--id", "x", "--tutorial", "https://www.youtube.com/watch?v=8iPEnn-ltC8"]);
  assert.deepEqual([tutorial.files, tutorial.tutorial], [{}, "https://www.youtube.com/watch?v=8iPEnn-ltC8"]);
  for (const bad of ["https://youtu.be/8iPEnn-ltC8", "https://www.youtube.com/watch?v=8iPEnn-ltC8&t=5", "http://www.youtube.com/watch?v=8iPEnn-ltC8", "https://www.youtube.com/shorts/8fXfwG4ftaQ"]) {
    assert.throws(() => parseUploadArgs(["--mode", "gym", "--id", "x", "--tutorial", bad]), /Tutorial must be/, bad);
  }
  assert.throws(() => parseUploadArgs(["--mode", "gym", "--id", "x", "a.gif"]), /Unexpected argument/);
  assert.throws(() => parseUploadArgs(["--mode", "running", "--id", "x", "--gif", "a.gif"]));
  assert.throws(() => parseUploadArgs(["--mode", "gym", "--id"]), /Missing value/);
  assert.throws(() => parseUploadArgs(["--mode", "gym", "--id", "x", "--force", "a.gif"]), /Unknown option/);
});

test("0042 replaces media_urls with a GIF and three videos; list, detail and history expose them", async () => {
  const env = { ...process.env };
  const globals = globalThis as unknown as { musmoveDatabase?: Database; musmovePool?: unknown };
  const previousDb = globals.musmoveDatabase, previousPool = globals.musmovePool;
  const local = new PGlite();
  Object.assign(process.env, { NODE_ENV: "test" }); delete process.env.VERCEL;
  globals.musmovePool = { query() { throw new Error("Live database forbidden in isolated test"); } };
  try {
    const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
    const at = (tag: string) => migrations.findIndex(m => m.folderMillis === journal.entries.find(e => e.tag === tag)!.when);
    const index = at("0042_exercise_media_videos");
    assert.equal(at("0041_exercise_media_tutorial"), index - 1);
    for (const migration of migrations.slice(0, index)) await local.exec(migration.sql.join("\n"));
    // Production state before 0042: four legacy GIFs on the reviewed exercise.
    await local.query("UPDATE exercise_catalog SET media_urls=$1::text[] WHERE mode='gym' AND id='flat_dumbbell_bench_press'", [legacyUrls]);
    const catalogBefore = (await local.query("SELECT * FROM exercise_catalog ORDER BY mode,id")).rows as Record<string, unknown>[];
    const versionBefore = BigInt((await local.query<{ v: string }>("SELECT version::text v FROM catalog_state WHERE name='exercises'")).rows[0].v);
    await local.exec(migrations[index].sql.join("\n"));

    // media_urls is emptied, the new columns start empty, everything else
    // (including the YouTube tutorial) is unchanged.
    const catalogAfter = (await local.query("SELECT * FROM exercise_catalog ORDER BY mode,id")).rows as Record<string, unknown>[];
    assert.equal(catalogAfter.length, catalogBefore.length);
    for (const [i, row] of catalogAfter.entries()) {
      const { media_urls, gif_url, video_main_url, video_top_url, video_side_url, updated_at: _u, ...rest } = row; void _u;
      const { media_urls: _m, updated_at: _b, ...before } = catalogBefore[i]; void _m; void _b;
      assert.deepEqual(rest, before);
      assert.deepEqual([media_urls, gif_url, video_main_url, video_top_url, video_side_url], [[], null, null, null, null]);
    }
    assert.equal(catalogAfter.find(r => r.id === "flat_dumbbell_bench_press" && r.mode === "gym")!.tutorial_video_url, video);
    assert.ok(BigInt((await local.query<{ v: string }>("SELECT version::text v FROM catalog_state WHERE name='exercises'")).rows[0].v) > versionBefore);

    // Constraints: each media column is null or one https URL without spaces,
    // at most 2048 characters; canonical YouTube URL only.
    // A rejected UPDATE changes nothing, so no wrapping transaction is needed.
    const set = (sql: string) => local.exec(sql);
    for (const bad of [
      ...["gif_url", "video_main_url", "video_top_url", "video_side_url"].flatMap(column => [
        `${column} = 'http://a.test/1.mp4'`, `${column} = 'https://a.test/has space.mp4'`, `${column} = ''`,
        `${column} = 'https://a.test/' || repeat('x', 2040)`]),
      "tutorial_video_url = 'https://youtu.be/VmB1G1K7v94'", "tutorial_video_url = 'https://www.youtube.com/watch?v=short'",
      "tutorial_video_url = 'https://www.youtube.com/watch?v=VmB1G1K7v94&t=10'",
    ]) await assert.rejects(set(`UPDATE exercise_catalog SET ${bad} WHERE mode='gym' AND id='bench_press'`), /check constraint/, bad);
    assert.deepEqual((await local.query("SELECT gif_url, video_main_url, tutorial_video_url FROM exercise_catalog WHERE mode='gym' AND id='bench_press'")).rows,
      [{ gif_url: null, video_main_url: null, tutorial_video_url: null }]);

    // Later migrations (e.g. new catalog exercises) run after the 0042 comparison.
    for (const migration of migrations.slice(index + 1)) await local.exec(migration.sql.join("\n"));
    const db = drizzle(local, { schema }); globals.musmoveDatabase = db as unknown as Database;
    await local.query("UPDATE exercise_catalog SET gif_url=$1, video_main_url=$2, video_top_url=$3, video_side_url=$4 WHERE mode='gym' AND id='flat_dumbbell_bench_press'",
      [media.gif, media.main, media.top, media.side]);
    // Partial media: only the top video, no GIF.
    await local.query("UPDATE exercise_catalog SET video_top_url=$1 WHERE mode='gym' AND id='dumbbell_fly'", [media.top]);
    await local.exec("UPDATE exercise_catalog SET active=false WHERE mode='gym' AND id='high_row_machine'");

    // List: the GIF only.
    const list = await (await listRoute.GET(new Request("http://localhost/api/v1/catalog/exercises?mode=gym"))).json();
    const press = list.exercises.find((e: { id: string }) => e.id === "flat_dumbbell_bench_press");
    assert.equal(press.primaryMediaUrl, media.gif);
    for (const field of ["mediaUrls", "videos", "tutorialVideoUrl", "gifUrl"]) assert.equal(press[field], undefined, field);
    assert.equal(list.exercises.find((e: { id: string }) => e.id === "bench_press").primaryMediaUrl, null);

    // Detail: the GIF, the three videos and the tutorial.
    const detail = async (mode: string, id: string, query = "") => {
      const response = await detailRoute.GET(new Request(`http://localhost/api/v1/catalog/exercises/${mode}/${id}${query}`), { params: Promise.resolve({ mode, id }) });
      return { status: response.status, body: await response.json(), cache: response.headers.get("cache-control") };
    };
    const full = await detail("gym", "flat_dumbbell_bench_press");
    assert.equal(full.status, 200); assert.equal(full.cache, "public, max-age=60, stale-while-revalidate=300");
    assert.equal(full.body.catalogVersion, list.catalogVersion);
    assert.deepEqual(full.body.exercise.videos, { main: media.main, top: media.top, side: media.side });
    assert.equal(full.body.exercise.primaryMediaUrl, media.gif);
    for (const field of ["mediaUrls", "videoMainUrl", "videoTopUrl", "videoSideUrl", "gifUrl"]) assert.equal(full.body.exercise[field], undefined, field);
    assert.equal(full.body.exercise.tutorialVideoUrl, video);
    assert.equal(full.body.exercise.active, true);
    assert.equal(full.body.exercise.enLabel, press.enLabel); assert.deepEqual(full.body.exercise.requirements, press.requirements);
    const empty = await detail("gym", "bench_press");
    assert.deepEqual([empty.body.exercise.videos, empty.body.exercise.primaryMediaUrl, empty.body.exercise.tutorialVideoUrl], [{ main: null, top: null, side: null }, null, null]);
    const partial = await detail("gym", "dumbbell_fly");
    assert.deepEqual([partial.body.exercise.videos, partial.body.exercise.primaryMediaUrl], [{ main: null, top: media.top, side: null }, null]);
    assert.equal((await detail("gym", "high_row_machine")).body.exercise.active, false);
    const plank = await detail("calisthenics", "plank"); assert.equal(plank.status, 200); assert.equal(plank.body.exercise.mode, "calisthenics");
    const missing = await detail("gym", "does_not_exist"); assert.equal(missing.status, 404); assert.equal(missing.body.error.code, "EXERCISE_NOT_FOUND");
    assert.equal((await detail("calisthenics", "flat_dumbbell_bench_press")).status, 404);
    for (const [mode, id, query] of [["running", "bench_press", ""], ["gym", "Bench-Press", ""], ["gym", "bench_press", "?x=1"]]) {
      assert.equal((await detail(mode, id, query)).status, 400, `${mode}/${id}${query}`);
    }

    // History: the GIF resolved at read time; custom exercises get null.
    const userId = randomUUID();
    await db.insert(schema.users).values({ id: userId, issuer: "synthetic", subject: userId });
    await db.insert(schema.syncState).values({ userId });
    await db.insert(schema.userExercises).values({ userId, id: "my-custom-press", mode: "gym", name: "My press", defaultSets: 3, defaultReps: 8 });
    const exercise = (id: string) => ({ id, mode: "gym" as const, idLabel: "x", enLabel: "x", requirements: [["x"]], sets: 1, reps: 8, targetWeightKg: null });
    const input = completedWorkoutSchema.parse({ id: "media-workout", source: "manual", startedAt: "2026-10-20T00:00:00Z", finishedAt: "2026-10-20T00:30:00Z",
      recordedOn: "2026-10-20", exerciseSnapshot: [exercise("flat_dumbbell_bench_press"), exercise("bench_press"), exercise("my-custom-press")],
      setLog: ["flat_dumbbell_bench_press", "bench_press", "my-custom-press"].map(id => ({ exerciseId: id, exerciseMode: "gym", setNumber: 1, completed: true, reps: 8, weightKg: 20 })) });
    const created = await recordCompletedWorkout(userId, randomUUID(), input) as { item: { exerciseSnapshot: { id: string; primaryMediaUrl: string | null }[] } };
    const expected = { flat_dumbbell_bench_press: media.gif, bench_press: null, "my-custom-press": null } as Record<string, string | null>;
    const check = (snapshot: { id: string; primaryMediaUrl?: string | null }[]) => {
      assert.equal(snapshot.length, 3);
      for (const item of snapshot) assert.equal(item.primaryMediaUrl, expected[item.id], item.id);
    };
    check(created.item.exerciseSnapshot);
    const stored = (await local.query<{ exercise_snapshot: Record<string, unknown>[] }>("SELECT exercise_snapshot FROM workout_sessions WHERE id='media-workout'")).rows[0];
    assert.ok(stored.exercise_snapshot.every(item => !("primaryMediaUrl" in item)), "never persisted in the snapshot");
    check((await workoutDetail(userId, "media-workout")).item.exerciseSnapshot as { id: string; primaryMediaUrl: string | null }[]);
    const listed = await listWorkouts(userId, workoutQuerySchema.parse({}));
    check(listed.items[0].exerciseSnapshot as { id: string; primaryMediaUrl: string | null }[]);

    // A GIF added later also appears in old history.
    const later = `${base}/gif-00000005.gif`;
    await local.query("UPDATE exercise_catalog SET gif_url=$1 WHERE mode='gym' AND id='bench_press'", [later]);
    expected.bench_press = later;
    check((await workoutDetail(userId, "media-workout")).item.exerciseSnapshot as { id: string; primaryMediaUrl: string | null }[]);
  } finally {
    globals.musmoveDatabase = previousDb; globals.musmovePool = previousPool;
    process.env = env; await local.close();
  }
});
