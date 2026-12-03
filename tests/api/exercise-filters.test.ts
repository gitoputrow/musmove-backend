import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Database } from "../../src/db/client";
import * as schema from "../../src/db/schema";
import { matchesEquipmentCategory, matchesMuscleTargets, matchesSearch, musclesByBodyPart, normalizeSearchText, searchWords } from "../../src/modules/catalog/exercise-query";
import { muscleAreas } from "../../src/modules/workouts/measurement";
import * as route from "../../app/api/v1/catalog/exercises/route";
import * as muscleRoute from "../../app/api/v1/catalog/muscles/route";

test("equipment category checks alternatives and matches mobile categories", () => {
  const groups = [["dumbbell", "bench"], ["cable_machine"], []];
  for (const category of ["all", "dumbbell", "cable", "no_equipment"] as const) assert.equal(matchesEquipmentCategory(groups, category), true);
  assert.equal(matchesEquipmentCategory(groups, "machine"), false);
  assert.equal(matchesEquipmentCategory([["lat_pulldown_machine"]], "cable"), true);
  assert.equal(matchesEquipmentCategory([["lat_pulldown_standard_machine"]], "machine"), true);
  assert.equal(matchesEquipmentCategory([["lat_pulldown_plate_loaded_machine"]], "plate"), true);
  assert.equal(matchesEquipmentCategory([["lat_pulldown_plate_loaded_machine"]], "machine"), false);
  assert.equal(matchesEquipmentCategory([["barbell", "bench"]], "barbell"), true);
  assert.equal(matchesEquipmentCategory([["barbell", "landmine"]], "barbell"), true);
  for (const requirements of [[["dumbbell"]], [["smith_machine"]], [["plate_loaded_chest_press_machine"]], [[]]]) {
    assert.equal(matchesEquipmentCategory(requirements, "barbell"), false);
  }
});

test("muscle grouping is exhaustive and filtering respects primary and secondary targets", () => {
  const allAreas = [...musclesByBodyPart.upper_body, ...musclesByBodyPart.lower_body];
  assert.equal(new Set(allAreas).size, muscleAreas.length);
  assert.deepEqual([...allAreas].sort(), [...muscleAreas].sort());
  const targets = { version: "1" as const, primary: ["chest" as const], secondary: ["triceps" as const, "glutes" as const] };
  assert.ok(matchesMuscleTargets(targets, { bodyPart: "upper_body", muscle: "chest" }));
  assert.equal(matchesMuscleTargets(targets, { muscle: "triceps" }), false);
  assert.ok(matchesMuscleTargets(targets, { muscle: "triceps", muscleRole: "any" }));
  assert.ok(matchesMuscleTargets(targets, { muscles: ["chest", "glutes"] }));
  assert.equal(matchesMuscleTargets(targets, { muscles: ["glutes", "biceps"] }), false);
  assert.ok(matchesMuscleTargets(targets, { bodyPart: "lower_body", muscleRole: "secondary" }));
  assert.equal(matchesMuscleTargets(targets, { bodyPart: "lower_body" }), false);
  assert.equal(matchesMuscleTargets(null, { muscle: "chest" }), false);
  assert.equal(matchesMuscleTargets(null, {}), true);
});

test("muscle catalog exposes all canonical areas grouped with localized labels", async () => {
  const response = await muscleRoute.GET(new Request("http://localhost/api/v1/catalog/muscles"));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.catalogVersion, "1");
  assert.deepEqual(body.groups.map((group: { id: string }) => group.id), ["upper_body", "lower_body"]);
  for (const group of body.groups) {
    assert.deepEqual(group.muscles.map((muscle: { id: string }) => muscle.id), musclesByBodyPart[group.id as keyof typeof musclesByBodyPart]);
    assert.ok(group.idLabel && group.enLabel);
    assert.ok(group.muscles.every((muscle: { id: string; idLabel: string; enLabel: string }) => muscle.idLabel && muscle.enLabel && muscleAreas.includes(muscle.id as typeof muscleAreas[number])));
  }
  assert.equal((await muscleRoute.GET(new Request("http://localhost/api/v1/catalog/muscles?unknown=1"))).status, 400);
});

test("exercise endpoint filters category, mode and equipment IDs, validates query and keeps response shape", async () => {
  const local = new PGlite();
  const db = drizzle(local, { schema });
  const globals = globalThis as unknown as { musmoveDatabase?: Database };
  const previous = globals.musmoveDatabase;
  try {
    await migrate(db, { migrationsFolder: "drizzle", migrationsSchema: "drizzle", migrationsTable: "migrations" });
    globals.musmoveDatabase = db as unknown as Database;
    async function get(query = "") { const response = await route.GET(new Request(`http://localhost/api/v1/catalog/exercises${query}`)); return { response, body: await response.json() }; }
    const all = await get();
    assert.equal(all.response.status, 200);
    assert.equal(all.body.exercises.length, 159);
    assert.deepEqual((await get("?equipment=all")).body, all.body);
    for (const [category, id] of [["dumbbell", "flat_dumbbell_bench_press"], ["barbell", "bench_press"], ["cable", "lat_pulldown_cable_machine"], ["machine", "lat_pulldown_machine"], ["plate", "lat_pulldown_plate_loaded"], ["no_equipment", "pushup"]]) {
      const result = await get(`?equipment=${category}`);
      assert.equal(result.response.status, 200);
      assert.ok(result.body.exercises.some((item: { id: string }) => item.id === id), `${category} ${id}`);
      assert.equal(result.body.catalogVersion, all.body.catalogVersion);
    }
    const combined = await get("?equipment=plate&mode=gym&equipmentIds=lat_pulldown_plate_loaded_machine");
    assert.deepEqual(combined.body.exercises.map((item: { id: string }) => item.id), ["lat_pulldown_plate_loaded"]);
    const barbell = await get("?equipment=barbell&mode=gym&bodyPart=upper_body&muscle=chest");
    assert.equal(barbell.response.status, 200);
    assert.ok(barbell.body.exercises.some((item: { id: string; enLabel: string }) => item.id === "bench_press" && item.enLabel === "Bench Press (Barbell)"));
    assert.ok(barbell.body.exercises.every((item: { mode: string; requirements: string[][] }) => item.mode === "gym" && item.requirements.some(group => group.includes("barbell"))));
    assert.deepEqual((await get("?equipment=barbell&equipmentIds=dumbbell")).body.exercises, []);
    const cable = await get("?equipment=cable");
    assert.ok(!cable.body.exercises.some((item: { id: string }) => item.id === "lat_pulldown_machine"));
    for (const part of ["upper_body", "lower_body"] as const) {
      const body = await get(`?bodyPart=${part}`);
      const expected = all.body.exercises.filter((item: { muscleTargets: { primary: string[] } | null }) => item.muscleTargets?.primary.some(muscle => (musclesByBodyPart[part] as readonly string[]).includes(muscle)));
      assert.deepEqual(body.body.exercises, expected);
      assert.ok(expected.length > 0);
    }
    const chest = await get("?bodyPart=upper_body&muscle=chest&equipment=dumbbell&mode=gym");
    assert.ok(chest.body.exercises.some((item: { id: string }) => item.id === "flat_dumbbell_bench_press"));
    assert.ok(chest.body.exercises.every((item: { muscleTargets: { primary: string[] }; mode: string; requirements: string[][] }) => item.mode === "gym" && item.muscleTargets.primary.includes("chest") && item.requirements.some(group => group.includes("dumbbell"))));
    const primary = await get("?muscle=triceps");
    const any = await get("?muscle=triceps&muscleRole=any");
    const secondary = await get("?muscle=triceps&muscleRole=secondary");
    assert.ok(any.body.exercises.length > primary.body.exercises.length);
    assert.ok(secondary.body.exercises.some((item: { id: string }) => item.id === "flat_dumbbell_bench_press"));
    assert.equal((await get("?bodyPart=lower_body&muscle=calves")).response.status, 200);
    const multi = await get("?muscles=chest,quadriceps");
    const expectedMulti = all.body.exercises.filter((item: { muscleTargets: { primary: string[] } | null }) => item.muscleTargets?.primary.some(muscle => ["chest", "quadriceps"].includes(muscle)));
    assert.deepEqual(multi.body.exercises, expectedMulti);
    assert.ok(multi.body.exercises.some((item: { id: string }) => item.id === "flat_dumbbell_bench_press"));
    assert.ok((await get("?bodyPart=upper_body&muscles=chest,triceps&equipment=dumbbell")).body.exercises.length > 0);
    assert.deepEqual((await get("?muscles=chest")).body, (await get("?muscle=chest")).body);
    for (const query of ["?equipment=barbel", "?equipment=", "?mode=bad", "?equipment=plate&equipment=cable", "?other=x", "?equipmentIds=dumbbell,dumbbell", "?equipmentIds=unknown", "?bodyPart=upper", "?muscle=unknown", "?muscleRole=all", "?bodyPart=upper_body&muscle=calves", "?muscle=chest&muscle=triceps", "?muscles=", "?muscles=chest,chest", "?muscles=chest,unknown", "?muscle=chest&muscles=chest", "?bodyPart=upper_body&muscles=chest,calves"]) {
      assert.equal((await get(query)).response.status, 400, query);
    }
  } finally { globals.musmoveDatabase = previous; await local.close(); }
});

test("exercise endpoint paginates optionally with filter-bound cursors", async () => {
  const local = new PGlite();
  const db = drizzle(local, { schema });
  const globals = globalThis as unknown as { musmoveDatabase?: Database };
  const previous = globals.musmoveDatabase, previousSecret = process.env.SYNC_CURSOR_SECRET;
  process.env.SYNC_CURSOR_SECRET = randomBytes(32).toString("hex");
  try {
    await migrate(db, { migrationsFolder: "drizzle", migrationsSchema: "drizzle", migrationsTable: "migrations" });
    globals.musmoveDatabase = db as unknown as Database;
    type Item = { mode: string; id: string };
    type Page = { catalogVersion: string; exercises: Item[]; nextCursor: string | null };
    async function get(query = "") { const response = await route.GET(new Request(`http://localhost/api/v1/catalog/exercises${query}`)); return { response, body: await response.json() as Page }; }
    const key = (item: Item) => `${item.mode}/${item.id}`;
    async function walk(filter: string, limit?: number) {
      const items: Item[] = []; let cursor: string | null = null, pages = 0;
      do {
        const params = new URLSearchParams(filter);
        if (limit !== undefined) params.set("limit", String(limit));
        if (cursor) params.set("cursor", cursor);
        const page = await get(`?${params}`);
        assert.equal(page.response.status, 200);
        if (limit !== undefined || cursor) assert.ok(page.body.exercises.length <= (limit ?? 15));
        items.push(...page.body.exercises); cursor = page.body.nextCursor; pages++;
      } while (cursor);
      return { items, pages };
    }

    // Without limit/cursor the whole list is returned, as before.
    const all = await get();
    assert.equal(all.body.exercises.length, 159);
    assert.equal(all.body.nextCursor, null);

    // Walking every page reproduces the full (filtered) list in order, without duplicates.
    for (const [filter, limit] of [["", 15], ["", 1], ["", 100], ["mode=gym", 7], ["equipment=dumbbell", 4], ["muscle=triceps&muscleRole=any", 5], ["equipmentIds=dumbbell,bench&mode=gym", 3]] as const) {
      const full = (await get(filter ? `?${filter}` : "")).body.exercises;
      const { items, pages } = await walk(filter, limit);
      assert.deepEqual(items, full, `${filter} limit=${limit}`);
      assert.equal(new Set(items.map(key)).size, items.length);
      assert.equal(pages, Math.max(1, Math.ceil(full.length / limit)));
    }

    // Exact fit: the last page has no cursor; an empty result has no cursor.
    const calisthenics = (await get("?mode=calisthenics")).body.exercises;
    assert.equal(calisthenics.length, 30);
    const exact = await get(`?mode=calisthenics&limit=${calisthenics.length}`);
    assert.deepEqual([exact.body.exercises, exact.body.nextCursor], [calisthenics, null]);
    const none = await get("?equipment=barbell&equipmentIds=dumbbell&limit=5");
    assert.deepEqual([none.body.exercises, none.body.nextCursor], [[], null]);

    // The first page matches the head of the full list; a cursor without limit uses the default of 15.
    const first = await get("?limit=15");
    assert.deepEqual(first.body.exercises, all.body.exercises.slice(0, 15));
    assert.equal(first.body.catalogVersion, all.body.catalogVersion);
    const second = await get(`?cursor=${first.body.nextCursor}`);
    assert.deepEqual(second.body.exercises, all.body.exercises.slice(15, 30));
    const resized = await get(`?limit=40&cursor=${first.body.nextCursor}`);
    assert.deepEqual(resized.body.exercises, all.body.exercises.slice(15, 55), "page size may change between pages");

    // Cursors are bound to the filter and signed.
    const gym = await get("?mode=gym&limit=2");
    for (const query of [`?mode=calisthenics&cursor=${gym.body.nextCursor}`, `?cursor=${gym.body.nextCursor}`, `?mode=gym&equipment=dumbbell&cursor=${gym.body.nextCursor}`]) {
      const result = await get(query);
      assert.equal(result.response.status, 400, query);
    }
    const [body, mac] = gym.body.nextCursor!.split(".");
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), after: { mode: "gym", id: "a" } })).toString("base64url");
    for (const cursor of [`${forged}.${mac}`, "garbage", `${body}.${mac}x`]) {
      assert.equal((await get(`?mode=gym&cursor=${encodeURIComponent(cursor)}`)).response.status, 400, cursor);
    }
    assert.equal((await get(`?mode=gym&cursor=${gym.body.nextCursor}`)).response.status, 200);

    for (const query of ["?limit=0", "?limit=101", "?limit=1.5", "?limit=abc", "?limit=", "?cursor=", "?limit=5&limit=6"]) {
      assert.equal((await get(query)).response.status, 400, query);
    }
  } finally {
    globals.musmoveDatabase = previous;
    if (previousSecret === undefined) delete process.env.SYNC_CURSOR_SECRET; else process.env.SYNC_CURSOR_SECRET = previousSecret;
    await local.close();
  }
});

test("search normalizes case and punctuation and requires every word", () => {
  assert.equal(normalizeSearchText("  Single-Arm Row (Dumbbell) "), "single arm row dumbbell");
  assert.deepEqual(searchWords("pull_up--ASSISTED"), ["pull", "up", "assisted"]);
  assert.deepEqual(searchWords(" -() "), []);
  const labels = ["Single-Arm Row (Dumbbell)", "Single-Arm Row (Dumbbell)", "Row (Dumbbell)", "Row"];
  assert.ok(matchesSearch(labels, searchWords("single arm row")));
  assert.ok(matchesSearch(labels, searchWords("DUMB row single-arm")));
  assert.equal(matchesSearch(labels, searchWords("row cable")), false);
  assert.ok(matchesSearch(labels, []));
  assert.ok(matchesSearch([null, "Curl"], ["curl"]));
});

test("exercise endpoint searches labels with q, combined with filters and pagination", async () => {
  const local = new PGlite();
  const db = drizzle(local, { schema });
  const globals = globalThis as unknown as { musmoveDatabase?: Database };
  const previous = globals.musmoveDatabase, previousSecret = process.env.SYNC_CURSOR_SECRET;
  process.env.SYNC_CURSOR_SECRET = randomBytes(32).toString("hex");
  try {
    await migrate(db, { migrationsFolder: "drizzle", migrationsSchema: "drizzle", migrationsTable: "migrations" });
    globals.musmoveDatabase = db as unknown as Database;
    type Item = { mode: string; id: string; idLabel: string; enLabel: string; shortLabel: string; family: { id: string; label: string }; requirements: string[][] };
    type Page = { catalogVersion: string; exercises: Item[]; nextCursor: string | null };
    async function get(query = "") { const response = await route.GET(new Request(`http://localhost/api/v1/catalog/exercises${query}`)); return { response, body: await response.json() as Page }; }
    const ids = (items: Item[]) => items.map(item => item.id);
    const all = (await get()).body.exercises;
    const expected = (q: string, items = all) => items.filter(item => matchesSearch([item.enLabel, item.idLabel, item.shortLabel, item.family.label], searchWords(q)));

    const curl = await get("?q=curl");
    assert.equal(curl.response.status, 200);
    for (const id of ["barbell_curl", "barbell_preacher_curl", "curl", "hammer_curl", "seated_dumbbell_curl", "seated_dumbbell_hammer_curl", "single_arm_dumbbell_preacher_curl", "leg_curl"]) assert.ok(ids(curl.body.exercises).includes(id), id);
    assert.deepEqual(curl.body.exercises, expected("curl"));
    assert.equal(curl.body.nextCursor, null);
    // Case, hyphens and word order do not matter.
    const singleArm = await get(`?q=${encodeURIComponent("single arm row")}`);
    assert.ok(ids(singleArm.body.exercises).includes("row"));
    assert.ok(singleArm.body.exercises.every(item => /single-arm/i.test(item.enLabel) && /row/i.test(item.enLabel)));
    for (const variant of ["SINGLE-ARM ROW", "row single_arm", "  Row   Single Arm  "]) {
      assert.deepEqual((await get(`?q=${encodeURIComponent(variant)}`)).body, singleArm.body, variant);
    }
    // Family label and short label are searched too.
    const viaFamily = all.find(item => !normalizeSearchText(item.enLabel).includes(normalizeSearchText(item.family.label)));
    assert.ok(viaFamily, "some exercise is named differently from its family");
    assert.ok(ids((await get(`?q=${encodeURIComponent(viaFamily.family.label)}`)).body.exercises).includes(viaFamily.id));
    assert.deepEqual((await get("?q=zzzz")).body.exercises, []);

    // Combined with filters (AND) and pagination; the cursor is bound to q.
    const dumbbellRows = await get("?q=row&equipment=dumbbell&mode=gym");
    assert.deepEqual(dumbbellRows.body.exercises, expected("row", all.filter(item => item.mode === "gym" && item.requirements.some(group => group.includes("dumbbell")))));
    assert.ok(ids(dumbbellRows.body.exercises).includes("bent_over_dumbbell_row"));
    const pages: Item[] = []; let cursor: string | null = null;
    do {
      const page = await get(`?q=curl&limit=2${cursor ? `&cursor=${cursor}` : ""}`);
      assert.equal(page.response.status, 200);
      pages.push(...page.body.exercises); cursor = page.body.nextCursor;
    } while (cursor);
    assert.deepEqual(pages, curl.body.exercises);
    const first = await get("?q=curl&limit=2");
    assert.equal((await get(`?q=CURL&limit=2&cursor=${first.body.nextCursor}`)).response.status, 200, "same normalized search");
    for (const query of [`?q=row&cursor=${first.body.nextCursor}`, `?cursor=${first.body.nextCursor}`]) {
      assert.equal((await get(query)).response.status, 400, query);
    }

    // Without q nothing changes; invalid searches are rejected.
    assert.equal(all.length, 159);
    for (const query of ["?q=", "?q=%20%20", "?q=-()", `?q=${"a".repeat(121)}`, "?q=a&q=b"]) {
      assert.equal((await get(query)).response.status, 400, query);
    }
    assert.equal((await get(`?q=${"a".repeat(120)}`)).response.status, 200);
  } finally {
    globals.musmoveDatabase = previous;
    if (previousSecret === undefined) delete process.env.SYNC_CURSOR_SECRET; else process.env.SYNC_CURSOR_SECRET = previousSecret;
    await local.close();
  }
});
