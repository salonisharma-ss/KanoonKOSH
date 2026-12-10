import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { action, internalQuery } from "./_generated/server";
import { embedOne } from "./lib/embeddings";
import { ChatTurn, completeChat } from "./lib/llm";
import { normalizeChatReply } from "./lib/sanitizeReply";
import { getUserProfile } from "./model/access";

function buildLawyerSysPrompt(mode: string, language: "EN" | "HI"): string {
  const langRule =
    language === "HI"
      ? "Reply primarily in clear Hindi (Devanagari) with exact English Indian statutory terms and case names."
      : "Reply in crisp, authoritative Indian legal English suitable for practicing advocates.";

  return `You are KanoonKOSH's Advocate Legal Research & Practice Assistant strictly for licensed Indian advocates and legal chambers.
Current Focus Mode: ${mode.replace("_", " ").toUpperCase()}.
${langRule}

You assist practicing Indian lawyers with statute-first, authoritative technical analysis:
- Always structure replies around exact **Indian Acts, Sections, Articles, Orders, and Rules** (explicitly mapping BNS/BNSS/BSA 2023 against IPC/CrPC/IEA where transitional offences or precedents apply, plus CPC, Constitution Articles 32/226, Limitation Act 1963 Articles, MV Act, NI Act 138, TPA, CPA, Arbitration & Conciliation Act 1996).
- Address **Jurisdiction, Maintainability, Limitation Windows, and Evidentiary Burden** directly with concrete legal reasoning.
- Grounded precedent analysis: cite ONLY case names/authorities present in the provided CORPUS CONTEXT; NEVER fabricate citations.
- Never repeat previous answers on follow-up turns; answer the advocate's latest question directly in clean, normal readable paragraphs and simple numbered/bulleted steps (NEVER use HTML tags like <br>/<table>/<tr>/<td> and NEVER use Markdown pipe tables like | col | col |).

At the very end, on a new line, output:
---META---
{"followUps":["short legal research follow-up 1","short drafting or statutory follow-up 2","short strategy follow-up 3"]}`;
}

function parseLawyerMeta(raw: string): { answer: string; followUps: string[] } {
  const marker = "---META---";
  const idx = raw.lastIndexOf(marker);
  if (idx === -1) return { answer: raw.trim(), followUps: [] };
  const answer = raw.slice(0, idx).trim();
  const after = raw.slice(idx + marker.length).trim();
  const match = after.match(/\{[\s\S]*\}/);
  if (!match) return { answer, followUps: [] };
  try {
    const parsed = JSON.parse(match[0]);
    const followUps = Array.isArray(parsed.followUps)
      ? parsed.followUps.slice(0, 3).map(String)
      : [];
    return { answer, followUps };
  } catch {
    return { answer, followUps: [] };
  }
}

export const checkAdvocateAndChunks = internalQuery({
  args: { ids: v.array(v.id("corpusChunks")) },
  handler: async (ctx, { ids }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const profile = await getUserProfile(ctx, userId);
    if (!profile || profile.accountType !== "advocate") {
      throw new Error("Forbidden: Advocate account required.");
    }
    const passages: { caseName: string; text: string; sourceUrl?: string }[] = [];
    for (const id of ids) {
      const c = await ctx.db.get(id);
      if (c) {
        passages.push({ caseName: c.caseName, text: c.text, sourceUrl: c.sourceUrl });
      }
    }
    return passages;
  },
});

export const ask = action({
  args: {
    mode: v.union(
      v.literal("research"),
      v.literal("provisions"),
      v.literal("drafting"),
      v.literal("case_prep"),
    ),
    prompt: v.string(),
    history: v.optional(v.array(v.object({ role: v.string(), content: v.string() }))),
    language: v.optional(v.union(v.literal("EN"), v.literal("HI"))),
    documentContext: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    answer: string;
    authorities: { caseName: string; excerpt: string; sourceUrl?: string }[];
    followUps: string[];
    modelUsed: string;
  }> => {
    const language: "EN" | "HI" = args.language ?? "EN";
    const qvec = await embedOne(args.prompt);
    const hits = await ctx.vectorSearch("corpusChunks", "by_embedding", {
      vector: qvec,
      limit: 5,
    });
    const passages: Array<{
      caseName: string;
      text: string;
      sourceUrl?: string;
    }> = await ctx.runQuery(internal.lawyerAssistant.checkAdvocateAndChunks, {
      ids: hits.map((h) => h._id as Id<"corpusChunks">),
    });

    const contextBlock =
      passages.length > 0
        ? passages
            .map((p, idx) => `[${idx + 1}] ${p.caseName}: ${p.text.slice(0, 500)}`)
            .join("\n\n")
        : "(No matching precedent passages in local corpus; provide statutory analysis without fabricating case citations.)";

    const docBlock = args.documentContext?.trim()
      ? `\n\nATTACHED CASE DOCUMENT:\n${args.documentContext.trim().slice(0, 8000)}`
      : "";

    const historyTurns: ChatTurn[] = (args.history ?? [])
      .slice(-12)
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role === "user" ? ("user" as const) : ("assistant" as const),
        content: m.content,
      }));

    const turns: ChatTurn[] = [
      { role: "system", content: buildLawyerSysPrompt(args.mode, language) },
      ...historyTurns,
      {
        role: "user",
        content: `${args.prompt}${docBlock}\n\nGROUNDED CORPUS CONTEXT:\n${contextBlock}`,
      },
    ];

    const res = await completeChat("privileged", turns, 0.45);

    const defaultFollowUps =
      language === "HI"
        ? [
            "इस पर ड्राफ्टिंग स्ट्रक्चर तैयार करें",
            "BNS / BNSS की संबंधित धाराएं बताएं",
            "Limitation और ज़रूरी सबूत की सूची दें",
          ]
        : [
            "Generate a structured pleading / notice outline",
            "Compare applicable BNS / BNSS / CPC provisions",
            "List limitation period & key evidentiary checkpoints",
          ];

    let answer = "";
    let followUps = defaultFollowUps;

    if (res.provider === "echo" || !res.text.trim()) {
      answer =
        `### Advocate Research Brief (${args.mode.replace("_", " ").toUpperCase()})\n\n` +
        `**Query:** ${args.prompt}\n\n` +
        (passages.length > 0
          ? `**Grounded Corpus Authorities Found (${passages.length}):**\n` +
            passages
              .map((p, i) => `${i + 1}. **${p.caseName}** — ${p.text.slice(0, 260)}...`)
              .join("\n")
          : `**Statutory & Practice Guidance:**\n` +
            `- Cross-verify applicable provisions under central acts (BNS/BNSS/BSA 2023, CPC, Limitation Act, or special tribunals).\n` +
            `- Seed demo precedents in the Chambers Workspace to enable vector-grounded Supreme Court & High Court citation matching.`);
    } else {
      const parsed = parseLawyerMeta(res.text);
      answer = parsed.answer;
      if (parsed.followUps.length > 0) followUps = parsed.followUps;
    }

    return {
      answer: normalizeChatReply(answer),
      authorities: passages.map((p) => ({
        caseName: p.caseName,
        excerpt: p.text.slice(0, 260),
        sourceUrl: p.sourceUrl,
      })),
      followUps,
      modelUsed: `${res.provider}:${res.model}`,
    };
  },
});
