import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import { parseSciUpdatesHtml } from "./updates";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

async function createOnboardedUser(t: ReturnType<typeof convexTest>, email: string) {
  const userId = await t.run(async (ctx) => {
    return await ctx.db.insert("users", { email, name: "Feed Tester" });
  });
  const asUser = t.withIdentity({ subject: `${userId}|f1` });
  await asUser.mutation(api.accounts.completeRegistration, {
    accountType: "citizen",
    displayName: "Feed Tester",
    phone: "9811001100",
    city: "Delhi",
  });
  return asUser;
}

describe("legal updates feed", () => {
  test("enforces auth on full feed/practiceAreas while keeping tickerPreview public", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "feed-test-admin-key";

    await expect(t.query(api.updates.feed, {})).rejects.toThrow(/Not authenticated|Sign in/i);
    await expect(t.query(api.updates.practiceAreas, {})).rejects.toThrow(/Not authenticated|Sign in/i);
    await expect(t.query(api.updates.getSyncStatus, {})).rejects.toThrow(/Not authenticated|Sign in/i);

    const incompleteId = await t.run(async (ctx) =>
      ctx.db.insert("users", { email: "inc.feed@example.com", name: "Incomplete Feed User" }),
    );
    const asIncomplete = t.withIdentity({ subject: `${incompleteId}|inc1` });
    await expect(asIncomplete.query(api.updates.feed, {})).rejects.toThrow(/Account setup incomplete/i);
    await expect(asIncomplete.query(api.updates.practiceAreas, {})).rejects.toThrow(
      /Account setup incomplete/i,
    );
    await expect(asIncomplete.query(api.updates.getSyncStatus, {})).rejects.toThrow(
      /Account setup incomplete/i,
    );

    const previewEmpty = await t.query(api.updates.tickerPreview, { limit: 4 });
    expect(previewEmpty).toEqual([]);

    const seeded = await t.mutation(api.updates.seedDemoUpdates, {
      adminKey: "feed-test-admin-key",
    });
    expect(seeded.inserted).toBeGreaterThan(0);

    const asUser = await createOnboardedUser(t, "feed.reader@example.com");
    const all = await asUser.query(api.updates.feed, {});
    expect(all.length).toBeGreaterThan(0);

    const judgments = await asUser.query(api.updates.feed, { kind: "judgment" });
    expect(judgments.every((i: any) => i.kind === "judgment")).toBe(true);

    const areas = await asUser.query(api.updates.practiceAreas, {});
    expect(Array.isArray(areas)).toBe(true);
    expect(areas.length).toBeGreaterThan(0);

    const filtered = await asUser.query(api.updates.feed, { practiceArea: areas[0] });
    expect(filtered.every((i: any) => i.practiceAreas.includes(areas[0]))).toBe(true);

    const preview = await t.query(api.updates.tickerPreview, { limit: 3 });
    expect(preview.length).toBeGreaterThan(0);
    expect(preview.length).toBeLessThanOrEqual(3);
  });

  test("feed is empty (not error) before seeding for authenticated onboarded user", async () => {
    const t = convexTest(schema, modules);
    const asUser = await createOnboardedUser(t, "feed.empty@example.com");
    const all = await asUser.query(api.updates.feed, {});
    expect(all).toEqual([]);
    const areas = await asUser.query(api.updates.practiceAreas, {});
    expect(areas).toEqual([]);
  });

  test("parses official Supreme Court of India updates HTML and deduplicates PDF links", () => {
    const sampleHtml = `
      <ul>
        <li>
          <a class="content-view-sci" href="https://cdnbbsr.s3waas.gov.in/s3ec0490f1f4972d133619a60c30f3559e/uploads/2026/04/20260410123456.pdf">
            Circular regarding e-Filing Mentioning Protocol — 10.04.2026
          </a>
        </li>
        <li>
          <a class="content-view-sci" href="https://cdnbbsr.s3waas.gov.in/s3ec0490f1f4972d133619a60c30f3559e/uploads/2026/04/20260410123456.pdf">
            Duplicate link should be skipped
          </a>
        </li>
        <li>
          <a class="content-view-sci" href="/uploads/2026/04/20260409999999.pdf">
            Constitution Bench Cause List Notice
          </a>
        </li>
      </ul>
    `;
    const parsed = parseSciUpdatesHtml(sampleHtml);
    expect(parsed.length).toBe(2);
    expect(parsed[0].title).toContain("Circular regarding e-Filing");
    expect(parsed[0].source).toBe("Supreme Court of India");
    expect(parsed[0].url).toContain("20260410123456.pdf");
    expect(new Date(parsed[0].publishedAt).getUTCFullYear()).toBe(2026);
    expect(parsed[1].url).toBe("https://www.sci.gov.in/uploads/2026/04/20260409999999.pdf");
  });
});

describe("advocate directory", () => {
  test("enforces auth, then seed sample lawyers + search + city filter (admin-seeded)", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "feed-test-admin-key";

    await expect(t.query(api.marketplace.searchDirectory, {})).rejects.toThrow(/Not authenticated|Sign in/i);

    const seeded = await t.mutation(api.marketplace.seedSampleLawyers, {
      adminKey: "feed-test-admin-key",
    });
    expect(seeded.inserted).toBeGreaterThan(0);

    const asUser = await createOnboardedUser(t, "dir.reader@example.com");
    const all = await asUser.query(api.marketplace.searchDirectory, {});
    expect(all.length).toBeGreaterThan(0);
    expect(all[0]).toHaveProperty("displayName");

    const delhi = await asUser.query(api.marketplace.searchDirectory, { city: "Delhi" });
    expect(delhi.every((p: any) => p.city === "Delhi")).toBe(true);

    const byArea = await asUser.query(api.marketplace.searchDirectory, {
      practiceArea: "Motor Vehicle",
    });
    expect(byArea.every((p: any) => p.practiceAreas.includes("Motor Vehicle"))).toBe(true);
  });

  test("empty directory returns [] for authenticated onboarded user", async () => {
    const t = convexTest(schema, modules);
    const asUser = await createOnboardedUser(t, "dir.empty@example.com");
    expect(await asUser.query(api.marketplace.searchDirectory, {})).toEqual([]);
  });
});
