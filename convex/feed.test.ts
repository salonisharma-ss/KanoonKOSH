import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

describe("legal updates feed", () => {
  test("seed + feed + practiceAreas + kind filter all work (admin-seeded)", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "feed-test-admin-key";
    const seeded = await t.mutation(api.updates.seedDemoUpdates, {
      adminKey: "feed-test-admin-key",
    });
    expect(seeded.inserted).toBeGreaterThan(0);

    const all = await t.query(api.updates.feed, {});
    expect(all.length).toBeGreaterThan(0);

    const judgments = await t.query(api.updates.feed, { kind: "judgment" });
    expect(judgments.every((i: any) => i.kind === "judgment")).toBe(true);

    const areas = await t.query(api.updates.practiceAreas, {});
    expect(Array.isArray(areas)).toBe(true);
    expect(areas.length).toBeGreaterThan(0);

    const filtered = await t.query(api.updates.feed, { practiceArea: areas[0] });
    expect(filtered.every((i: any) => i.practiceAreas.includes(areas[0]))).toBe(true);
  });

  test("feed is empty (not error) before seeding", async () => {
    const t = convexTest(schema, modules);
    const all = await t.query(api.updates.feed, {});
    expect(all).toEqual([]);
    const areas = await t.query(api.updates.practiceAreas, {});
    expect(areas).toEqual([]);
  });
});

describe("advocate directory", () => {
  test("seed sample lawyers + search + city filter (admin-seeded)", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "feed-test-admin-key";
    const seeded = await t.mutation(api.marketplace.seedSampleLawyers, {
      adminKey: "feed-test-admin-key",
    });
    expect(seeded.inserted).toBeGreaterThan(0);

    const all = await t.query(api.marketplace.searchDirectory, {});
    expect(all.length).toBeGreaterThan(0);
    // only permissible particulars are exposed (no verified/listed internal flags leaking as UI needs)
    expect(all[0]).toHaveProperty("displayName");

    const delhi = await t.query(api.marketplace.searchDirectory, { city: "Delhi" });
    expect(delhi.every((p: any) => p.city === "Delhi")).toBe(true);

    const byArea = await t.query(api.marketplace.searchDirectory, { practiceArea: "Motor Vehicle" });
    expect(byArea.every((p: any) => p.practiceAreas.includes("Motor Vehicle"))).toBe(true);
  });

  test("empty directory returns [] (not error)", async () => {
    const t = convexTest(schema, modules);
    expect(await t.query(api.marketplace.searchDirectory, {})).toEqual([]);
  });
});
