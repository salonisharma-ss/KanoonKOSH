import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { complete } from "./lib/llm";
import { normalizeChatReply } from "./lib/sanitizeReply";
import { requireAdvocate, requireFirmMember } from "./model/access";

const DRAFT_SYS =
  "You are an experienced Indian advocate drafting a formal legal instrument. Use ONLY the facts, " +
  "statutes, and verified authorities provided. Insert exact Indian Acts/Sections clearly; mark any missing factual particulars " +
  "like [DATE] or [AMOUNT TO CONFIRM] instead of inventing facts or fake case citations. Output clean, ready-to-edit legal prose " +
  "without HTML tags or markdown pipe tables.";

export const briefBundle = internalQuery({
  args: { briefId: v.id("researchBriefs") },
  handler: async (ctx, { briefId }) => {
    const brief = await ctx.db.get(briefId);
    if (!brief) throw new Error("Brief not found");
    await requireFirmMember(ctx, brief.firmId);
    const authorities = await ctx.db
      .query("citations")
      .withIndex("by_brief", (q) => q.eq("briefId", briefId))
      .collect();
    return { brief, authorities };
  },
});

export const saveDraft = internalMutation({
  args: {
    firmId: v.id("firms"),
    matterId: v.id("matters"),
    briefId: v.optional(v.id("researchBriefs")),
    docType: v.string(),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    await requireFirmMember(ctx, args.firmId);
    const matter = await ctx.db.get(args.matterId);
    if (!matter || matter.firmId !== args.firmId) {
      throw new Error("Matter does not belong to your firm workspace.");
    }
    const id = await ctx.db.insert("drafts", {
      firmId: args.firmId,
      matterId: args.matterId,
      briefId: args.briefId,
      docType: args.docType,
      content: args.content,
      status: "draft",
      updatedAt: Date.now(),
    });
    await ctx.db.patch(args.matterId, { status: "drafting" });
    return id;
  },
});

export const generateDraft = action({
  args: {
    briefId: v.id("researchBriefs"),
    docType: v.string(),
    facts: v.string(),
    sensitivity: v.optional(v.union(v.literal("privileged"), v.literal("general"))),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ draftId: Id<"drafts">; content: string; modelUsed: string }> => {
    const sensitivity = args.sensitivity ?? "privileged";
    const { brief, authorities } = await ctx.runQuery(internal.drafting.briefBundle, {
      briefId: args.briefId,
    });

    const ctxLines = [`ISSUE: ${brief.queryText}`, "", "VERIFIED AUTHORITIES:"];
    if (authorities.length === 0) {
      ctxLines.push("(none verified — draft on facts only, mark legal points [TO CONFIRM])");
    }
    for (const a of authorities) {
      const cite = a.citationString ? ` (${a.citationString})` : "";
      ctxLines.push(`- ${a.caseName}${cite}: ${a.relevancePassage.slice(0, 200)}`);
    }

    const instruction = `Draft a ${args.docType.replace(/_/g, " ")}.`;
    const prompt =
      `${instruction}\n\nFACTS:\n${args.facts}\n\nCONTEXT:\n${ctxLines.join("\n")}\n\n` +
      "Produce the full document text.";
    const res = await complete(sensitivity, DRAFT_SYS, prompt, { maxTokens: 2600 });

    const draftId = await ctx.runMutation(internal.drafting.saveDraft, {
      firmId: brief.firmId,
      matterId: brief.matterId,
      briefId: args.briefId,
      docType: args.docType,
      content: normalizeChatReply(res.text.trim()),
    });
    return { draftId, content: normalizeChatReply(res.text.trim()), modelUsed: `${res.provider}:${res.model}` };
  },
});

// ── Full Chambers Legal Drafting Workspace ───────────────────────────────────

export const listMyDrafts = query({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireAdvocate(ctx);
    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (!membership) return [];

    const drafts = await ctx.db
      .query("drafts")
      .withIndex("by_firm", (q) => q.eq("firmId", membership.firmId))
      .order("desc")
      .collect();

    return Promise.all(
      drafts.map(async (d) => {
        const matter = d.matterId ? await ctx.db.get(d.matterId) : null;
        return {
          ...d,
          title: d.title ?? d.docType,
          matterTitle: matter?.title ?? null,
        };
      }),
    );
  },
});

export const getFirmContextForDrafting = internalQuery({
  args: { matterId: v.optional(v.id("matters")) },
  handler: async (ctx, { matterId }) => {
    const { userId } = await requireAdvocate(ctx);
    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (!membership) throw new Error("Advocate firm workspace not found.");

    let matterSummary = "";
    if (matterId) {
      const m = await ctx.db.get(matterId);
      if (m && m.firmId === membership.firmId) {
        const client = await ctx.db.get(m.clientId);
        const docs = await ctx.db
          .query("documents")
          .withIndex("by_matter", (q) => q.eq("matterId", m._id))
          .take(4);
        matterSummary =
          `MATTER: ${m.title} (${m.category} / ${m.subcategory})\n` +
          `CLIENT: ${client?.name ?? "Client"}\n` +
          `SUMMARY: ${m.summaryText}\n` +
          (docs.length ? `CASE DOCS: ${docs.map((doc) => doc.type).join(", ")}` : "");
      }
    }
    return { userId, firmId: membership.firmId, matterSummary };
  },
});

export const saveChamberDraft = internalMutation({
  args: {
    firmId: v.id("firms"),
    userId: v.id("users"),
    matterId: v.optional(v.id("matters")),
    title: v.string(),
    docType: v.string(),
    content: v.string(),
    status: v.string(),
  },
  handler: async (ctx, args) => {
    return ctx.db.insert("drafts", {
      firmId: args.firmId,
      matterId: args.matterId,
      title: args.title.trim(),
      docType: args.docType.trim(),
      content: args.content,
      status: args.status,
      createdBy: args.userId,
      updatedAt: Date.now(),
    });
  },
});

export const createOrGenerateChamberDraft = action({
  args: {
    title: v.string(),
    docType: v.string(),
    facts: v.string(),
    matterId: v.optional(v.id("matters")),
    mode: v.union(v.literal("ai"), v.literal("blank")),
    language: v.optional(v.union(v.literal("EN"), v.literal("HI"))),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ draftId: Id<"drafts">; content: string }> => {
    const { userId, firmId, matterSummary } = await ctx.runQuery(
      internal.drafting.getFirmContextForDrafting,
      { matterId: args.matterId },
    );

    const cleanTitle = args.title.trim() || `${args.docType} Draft`;
    let content = "";

    if (args.mode === "blank") {
      content =
        `${cleanTitle.toUpperCase()}\n\n` +
        `Document Type: ${args.docType}\n` +
        `Date: ${new Date().toLocaleDateString("en-IN")}\n\n` +
        (args.facts.trim() ? `Facts / Instructions:\n${args.facts.trim()}\n\n` : "") +
        `[Insert Parties, Statutory Jurisdiction, Material Facts, Prayer/Demand, and Verification Clause]`;
    } else {
      const langRule =
        args.language === "HI"
          ? "Draft in formal Indian legal Hindi (Devanagari script) keeping Indian Act/Section titles clear."
          : "Draft in formal Indian court/notice legal English.";
      const prompt =
        `${langRule}\nDOCUMENT TYPE: ${args.docType}\nTITLE: ${cleanTitle}\n` +
        (matterSummary ? `\n${matterSummary}\n` : "") +
        `\nFACTS & INSTRUCTIONS:\n${args.facts.trim() || "Prepare a comprehensive standard Indian legal template with clear placeholders."}`;

      const res = await complete("privileged", DRAFT_SYS, prompt, { maxTokens: 2800 });
      content =
        res.provider === "echo"
          ? `${cleanTitle.toUpperCase()}\n\nDRAFT OUTLINE (${args.docType})\n\nFacts Provided:\n${args.facts.trim() || "[Add party particulars and chronology]"}\n\n1. Jurisdictional & Statutory Basis: [Specify governing Indian Act & Section]\n2. Material Facts & Cause of Action\n3. Demand / Prayer & Relief Sought\n4. Schedule / Timeline & Verification`
          : normalizeChatReply(res.text.trim());
    }

    const draftId = await ctx.runMutation(internal.drafting.saveChamberDraft, {
      firmId,
      userId,
      matterId: args.matterId,
      title: cleanTitle,
      docType: args.docType,
      content,
      status: "draft",
    });

    return { draftId, content };
  },
});

export const updateChamberDraft = mutation({
  args: {
    draftId: v.id("drafts"),
    title: v.optional(v.string()),
    docType: v.optional(v.string()),
    content: v.optional(v.string()),
    status: v.optional(v.string()),
    matterId: v.optional(v.id("matters")),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireAdvocate(ctx);
    const draft = await ctx.db.get(args.draftId);
    if (!draft) throw new Error("Draft not found.");
    await requireFirmMember(ctx, draft.firmId);
    if (args.matterId !== undefined) {
      const targetMatter = await ctx.db.get(args.matterId);
      if (!targetMatter || targetMatter.firmId !== draft.firmId) {
        throw new Error("Referenced matter does not belong to your firm workspace.");
      }
    }

    await ctx.db.patch(args.draftId, {
      ...(args.title !== undefined ? { title: args.title.trim() || draft.title } : {}),
      ...(args.docType !== undefined ? { docType: args.docType.trim() } : {}),
      ...(args.content !== undefined ? { content: args.content } : {}),
      ...(args.status !== undefined ? { status: args.status } : {}),
      ...(args.matterId !== undefined ? { matterId: args.matterId } : {}),
      updatedAt: Date.now(),
    });
    return { ok: true, updatedBy: userId };
  },
});

export const deleteChamberDraft = mutation({
  args: { draftId: v.id("drafts") },
  handler: async (ctx, { draftId }) => {
    await requireAdvocate(ctx);
    const draft = await ctx.db.get(draftId);
    if (!draft) throw new Error("Draft not found.");
    await requireFirmMember(ctx, draft.firmId);
    await ctx.db.delete(draftId);
    return { ok: true };
  },
});
