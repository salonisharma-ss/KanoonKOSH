import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

describe("citizen chatbot", () => {
  test("respond requires auth, returns structured answer, and shares consent with verified advocates only", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "chat-test-admin-key";

    const { citizenId, lawyerId } = await t.run(async (ctx) => {
      const cId = await ctx.db.insert("users", {
        email: "citizen.chat@example.com",
        name: "Test Citizen",
      });
      const lId = await ctx.db.insert("users", {
        email: "adv.chat@example.com",
        name: "Verified Adv",
      });
      return { citizenId: cId, lawyerId: lId };
    });

    const asCitizen = t.withIdentity({ subject: `${citizenId}|c1` });
    const asAdvocate = t.withIdentity({ subject: `${lawyerId}|a1` });

    await asCitizen.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Test Citizen",
    });
    await asAdvocate.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Verified Adv",
      bciEnrolmentNo: "D/7777/2020",
      stateBarCouncil: "Bar Council of Delhi",
    });

    // Anonymous respond rejected
    await expect(
      t.action(api.chat.respond, {
        history: [],
        message: "I had a bike accident",
      }),
    ).rejects.toThrow(/sign in/i);

    const r = await asCitizen.action(api.chat.respond, {
      history: [],
      message: "I had a bike accident and the other person won't pay for damages",
    });
    expect(r.answer.length).toBeGreaterThan(0);
    expect(typeof r.category).toBe("string");
    expect(r.sessionId).toBeTruthy();

    // session stored & bound to citizenId
    const sessions = await t.run((ctx) => ctx.db.query("chatSessions").collect());
    expect(sessions.length).toBe(1);
    expect(sessions[0].messages.length).toBe(2);
    expect(sessions[0].userId).toBe(citizenId);

    // consent flow: opt-in shares contact
    await asCitizen.action(api.chat.grantConsent, {
      sessionId: r.sessionId,
      contactName: "Test Citizen",
      contactPhone: "9876543210",
    });

    // Unverified advocate blocked from viewing leads
    await expect(asAdvocate.query(api.chat.leads, {})).rejects.toThrow(/verification approval/i);

    // Once approved by admin, verified advocate sees consented lead
    const lp = await asAdvocate.query(api.marketplace.myLawyerProfile, {});
    await t.mutation(api.admin.reviewLawyerProfile, {
      adminKey: "chat-test-admin-key",
      lawyerProfileId: lp!._id,
      decision: "approved",
    });
    const leads = await asAdvocate.query(api.chat.leads, {});
    expect(leads.length).toBe(1);
    expect(leads[0].contactName).toBe("Test Citizen");
  });
});

describe("advocate search", () => {
  test("falls back to the directory when Apify is not configured", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "chat-test-admin-key";
    delete process.env.PRODUCTION_STRICT;
    delete process.env.NEXT_PUBLIC_PRODUCTION_STRICT;
    await t.mutation(api.marketplace.seedSampleLawyers, { adminKey: "chat-test-admin-key" });

    const delhiAdvId = await t.run(async (ctx) =>
      ctx.db.insert("users", { email: "delhi.adv@example.com", name: "Adv. Delhi Genuine" }),
    );
    const asDelhiAdv = t.withIdentity({ subject: `${delhiAdvId}|da1` });
    await asDelhiAdv.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Adv. Delhi Genuine",
      city: "Delhi",
      bciEnrolmentNo: "D/7771/2018",
      stateBarCouncil: "Bar Council of Delhi",
      practiceAreas: ["Motor Vehicle"],
    });
    const lpDelhi = await asDelhiAdv.query(api.marketplace.myLawyerProfile, {});
    await t.mutation(api.admin.reviewLawyerProfile, {
      adminKey: "chat-test-admin-key",
      lawyerProfileId: lpDelhi!._id,
      decision: "approved",
    });

    // Anonymous search rejected
    await expect(
      t.action(api.advocates.findAdvocates, {
        practiceArea: "Motor Vehicle",
        city: "Delhi",
      }),
    ).rejects.toThrow(/Not authenticated|setup incomplete/i);

    const searcherId = await t.run(async (ctx) => {
      return await ctx.db.insert("users", {
        email: "searcher.chat@example.com",
        name: "Search Citizen",
      });
    });
    const asSearcher = t.withIdentity({ subject: `${searcherId}|sc1` });
    await asSearcher.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Search Citizen",
      phone: "9876543211",
    });

    const r = await asSearcher.action(api.advocates.findAdvocates, {
      practiceArea: "Motor Vehicle",
      city: "Delhi",
    });
    expect(r.source).toBe("directory");
    expect(r.advocates.length).toBeGreaterThan(0);
    expect(r.advocates.every((a: any) => a.city === "Delhi")).toBe(true);
  });
});
