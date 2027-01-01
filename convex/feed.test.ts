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
  test("enforces auth, excludes demo advocates, and returns only genuine approved consented advocates", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "feed-test-admin-key";
    delete process.env.PRODUCTION_STRICT;
    delete process.env.NEXT_PUBLIC_PRODUCTION_STRICT;

    await expect(t.query(api.marketplace.searchDirectory, {})).rejects.toThrow(/Not authenticated|Sign in/i);

    // Even if sample advocates exist in non-strict environments, they must NEVER appear in directory
    const seeded = await t.mutation(api.marketplace.seedSampleLawyers, {
      adminKey: "feed-test-admin-key",
    });
    expect(seeded.inserted).toBeGreaterThan(0);

    const { advDelhiId, advMumbaiId } = await t.run(async (ctx) => {
      const a1 = await ctx.db.insert("users", { email: "real.delhi@example.com", name: "Adv. Real Delhi" });
      const a2 = await ctx.db.insert("users", { email: "real.mumbai@example.com", name: "Adv. Real Mumbai" });
      return { advDelhiId: a1, advMumbaiId: a2 };
    });

    const asAdv1 = t.withIdentity({ subject: `${advDelhiId}|d1` });
    const asAdv2 = t.withIdentity({ subject: `${advMumbaiId}|d2` });

    await asAdv1.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Adv. Real Delhi",
      city: "Delhi",
      bciEnrolmentNo: "D/9001/2020",
      stateBarCouncil: "Bar Council of Delhi",
      practiceAreas: ["Motor Vehicle"],
    });
    await asAdv2.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Adv. Real Mumbai",
      city: "Mumbai",
      bciEnrolmentNo: "MAH/9002/2019",
      stateBarCouncil: "Bar Council of Maharashtra & Goa",
      practiceAreas: ["Consumer Dispute"],
    });

    const lp1 = await asAdv1.query(api.marketplace.myLawyerProfile, {});
    const lp2 = await asAdv2.query(api.marketplace.myLawyerProfile, {});
    await t.mutation(api.admin.reviewLawyerProfile, {
      adminKey: "feed-test-admin-key",
      lawyerProfileId: lp1!._id,
      decision: "approved",
    });
    await t.mutation(api.admin.reviewLawyerProfile, {
      adminKey: "feed-test-admin-key",
      lawyerProfileId: lp2!._id,
      decision: "approved",
    });

    const asUser = await createOnboardedUser(t, "dir.reader@example.com");
    const all = await asUser.query(api.marketplace.searchDirectory, {});
    expect(all.length).toBe(2);
    expect(all.some((p: any) => /\(demo\)|^DEMO\//i.test(`${p.displayName} ${p.bciEnrolmentNo}`))).toBe(false);

    const delhi = await asUser.query(api.marketplace.searchDirectory, { city: "Delhi" });
    expect(delhi.length).toBe(1);
    expect(delhi[0].displayName).toBe("Adv. Real Delhi");

    const byArea = await asUser.query(api.marketplace.searchDirectory, {
      practiceArea: "Motor Vehicle",
    });
    expect(byArea.length).toBe(1);
    expect(byArea[0].displayName).toBe("Adv. Real Delhi");

    // Assistant fallback must also exclude demo profiles and return genuine advocates only
    const fallback = await asUser.action(api.advocates.findAdvocates, {
      practiceArea: "Motor Vehicle",
      city: "Delhi",
    });
    expect(fallback.advocates.length).toBe(1);
    expect(fallback.advocates[0].name).toBe("Adv. Real Delhi");
  });

  test("empty directory returns [] for authenticated onboarded user", async () => {
    const t = convexTest(schema, modules);
    const asUser = await createOnboardedUser(t, "dir.empty@example.com");
    expect(await asUser.query(api.marketplace.searchDirectory, {})).toEqual([]);
  });
});
