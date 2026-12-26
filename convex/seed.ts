import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action } from "./_generated/server";
import { DEMO_CORPUS, EXTRA_CORPUS } from "./lib/demoData";

// Load the demo judgment corpus into the shared vector index. Idempotent — safe to re-run.
// Restricted strictly to authorized platform Administrators and disabled in strict production mode.
export const loadDemoCorpus = action({
  args: { adminKey: v.optional(v.string()) },
  handler: async (
    ctx,
    { adminKey },
  ): Promise<{
    seen: number;
    ingested: number;
    skippedLowQuality: number;
    skippedDuplicate: number;
    chunks: number;
  }> => {
    await ctx.runQuery(internal.admin.assertAdminAccessInternal, {
      adminKey,
      requiredRoles: ["super_admin"],
    });
    if (process.env.PRODUCTION_STRICT === "true") {
      throw new Error("Demo corpus seeding is disabled in strict production mode.");
    }
    return ctx.runAction(internal.ingest.ingestRecordsInternal, {
      records: [...DEMO_CORPUS, ...EXTRA_CORPUS],
    });
  },
});
