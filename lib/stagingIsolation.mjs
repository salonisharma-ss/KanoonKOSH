/**
 * Multi-signal production vs. staging Convex isolation guard.
 *
 * Used by both `scripts/e2e_staging_fixtures.mjs` (before any fixture seeding
 * or cleanup) and `e2e/run_e2e.mjs` (before launching authenticated browser E2E)
 * so test credentials and dummy records can NEVER touch live Vercel's Convex
 * deployment (`confident-tiger-448`) or any `prod:` deployment.
 */

export const KNOWN_PRODUCTION_SLUGS = ["confident-tiger-448"];
export const KNOWN_PRODUCTION_WEB_ORIGINS = ["https://nyaya-setu-henna.vercel.app"];

/**
 * Parse a simple `.env` file string into key/value pairs without shell eval.
 * @param {string} raw
 * @returns {Record<string, string>}
 */
export function parseEnvFileContent(raw) {
  /** @type {Record<string, string>} */
  const out = {};
  if (!raw || typeof raw !== "string") return out;
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    // Strip unquoted trailing inline comments (e.g. `dev:foo # team: ...`)
    if (!val.startsWith('"') && !val.startsWith("'")) {
      const hashIdx = val.indexOf(" #");
      if (hashIdx >= 0) val = val.slice(0, hashIdx).trim();
    }
    val = val.replace(/^['"]|['"]$/g, "");
    out[key] = val;
  }
  return out;
}

/**
 * Extract normalized Convex deployment slug from either a URL
 * (`https://example-slug.convex.cloud`, `https://example-slug.<region>.convex.cloud`,
 * or `.convex.site`) or a deployment ref (`dev:example-slug` / `prod:example-slug`).
 */
export function extractConvexSlug(rawValue) {
  if (!rawValue || typeof rawValue !== "string") return null;
  const cleaned = rawValue.trim().split("#")[0].trim().replace(/^['"]|['"]$/g, "");
  if (!cleaned) return null;

  const depMatch = cleaned.match(/^(?:dev|prod):([a-z0-9-]+)$/i);
  if (depMatch) return depMatch[1].toLowerCase();

  try {
    const parsed = new URL(cleaned);
    const hostMatch = parsed.hostname.match(
      /^([a-z0-9][a-z0-9-]*)(?:\.[a-z0-9-]+)?\.convex\.(?:cloud|site)$/i,
    );
    if (hostMatch) return hostMatch[1].toLowerCase();
  } catch {
    // Try bare slug fallback only if alphanumeric-dash
    if (/^[a-z0-9-]+$/i.test(cleaned)) return cleaned.toLowerCase();
  }
  return null;
}

export function isProdDeploymentType(rawDeployment) {
  if (!rawDeployment || typeof rawDeployment !== "string") return false;
  return rawDeployment.trim().toLowerCase().startsWith("prod:");
}

export function extractConvexUrlsFromBundleText(bundleText) {
  if (!bundleText || typeof bundleText !== "string") return [];
  const matches =
    bundleText.match(/https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.convex\.(?:cloud|site)/gi) || [];
  return Array.from(new Set(matches.map((m) => m.toLowerCase()))).filter(
    // Ignore Convex SDK's built-in constructor example URL inside vendor chunks
    (u) => !u.includes("happy-otter-123.convex."),
  );
}

/**
 * Validate staging target across URL, deployment identity, local Next.js build
 * bundle, and Playwright base URL before permitting fixture writes or auth E2E.
 */
export function validateStagingTarget(opts = {}) {
  const {
    e2eConvexUrl = "",
    e2eDeployment = "",
    nextPublicConvexUrl = "",
    nextPublicConvexSiteUrl = "",
    localDeployment = "",
    builtBundleUrls = [],
    e2eBaseUrl = "",
    protectedProductionUrls = [],
    protectedProductionDeployments = [],
    protectedWebOrigins = [],
    requireBuiltBundleCheck = false,
  } = opts;

  const protectedSlugs = new Set(KNOWN_PRODUCTION_SLUGS.map((s) => s.toLowerCase()));
  for (const item of [...protectedProductionUrls, ...protectedProductionDeployments]) {
    const s = extractConvexSlug(item);
    if (s) protectedSlugs.add(s);
  }

  const protectedOrigins = new Set(
    [...KNOWN_PRODUCTION_WEB_ORIGINS, ...protectedWebOrigins]
      .filter(Boolean)
      .map((u) => {
        try {
          return new URL(u).origin.toLowerCase();
        } catch {
          return String(u).trim().toLowerCase();
        }
      }),
  );

  if (e2eBaseUrl) {
    try {
      const origin = new URL(e2eBaseUrl).origin.toLowerCase();
      if (protectedOrigins.has(origin)) {
        return {
          ok: false,
          code: "PRODUCTION_WEB_TARGET",
          reason: `Refusing to target production web origin (${origin}) for authenticated E2E.`,
          stagingSlug: null,
        };
      }
    } catch {
      return {
        ok: false,
        code: "INVALID_BASE_URL",
        reason: `E2E_BASE_URL is not a valid URL.`,
        stagingSlug: null,
      };
    }
  }

  if (!e2eConvexUrl || !String(e2eConvexUrl).trim()) {
    return {
      ok: false,
      code: "MISSING_E2E_CONVEX_URL",
      reason:
        "E2E_CONVEX_URL is not set in .env.e2e. Refusing to fall back to .env.local so live production/shared deployments cannot be seeded accidentally.",
      stagingSlug: null,
    };
  }

  let parsedE2eUrl;
  try {
    parsedE2eUrl = new URL(String(e2eConvexUrl).trim());
  } catch {
    return {
      ok: false,
      code: "INVALID_E2E_CONVEX_URL",
      reason: "E2E_CONVEX_URL is not a valid https://<staging-slug>.convex.cloud URL.",
      stagingSlug: null,
    };
  }

  if (parsedE2eUrl.protocol !== "https:") {
    return {
      ok: false,
      code: "INSECURE_E2E_CONVEX_URL",
      reason: "E2E_CONVEX_URL must use https:// targeting an isolated *.convex.cloud deployment.",
      stagingSlug: null,
    };
  }

  if (!parsedE2eUrl.hostname.toLowerCase().endsWith(".convex.cloud")) {
    return {
      ok: false,
      code: "INVALID_E2E_CONVEX_URL",
      reason: "E2E_CONVEX_URL must target a valid https://<slug>[.<region>].convex.cloud host.",
      stagingSlug: null,
    };
  }

  const e2eSlug = extractConvexSlug(parsedE2eUrl.origin);
  if (!e2eSlug || e2eSlug === "placeholder" || e2eSlug.startsWith("your-")) {
    return {
      ok: false,
      code: "PLACEHOLDER_E2E_URL",
      reason: "E2E_CONVEX_URL must point to a real isolated staging *.convex.cloud deployment.",
      stagingSlug: e2eSlug,
    };
  }

  if (protectedSlugs.has(e2eSlug)) {
    return {
      ok: false,
      code: "PRODUCTION_CONVEX_MATCH",
      reason: `Safety block: "${e2eSlug}" matches a protected production Convex deployment. Create and use a separate staging deployment before seeding.`,
      stagingSlug: e2eSlug,
    };
  }

  if (isProdDeploymentType(e2eDeployment) || isProdDeploymentType(localDeployment)) {
    return {
      ok: false,
      code: "PROD_DEPLOYMENT_PREFIX",
      reason: "Safety block: deployment identifier uses `prod:` prefix. Only `dev:` staging deployments are allowed.",
      stagingSlug: e2eSlug,
    };
  }

  if (e2eDeployment) {
    const depSlug = extractConvexSlug(e2eDeployment);
    if (!depSlug || depSlug !== e2eSlug || protectedSlugs.has(depSlug)) {
      return {
        ok: false,
        code: "DEPLOYMENT_IDENTITY_MISMATCH",
        reason: `E2E_CONVEX_DEPLOYMENT ("${e2eDeployment}") does not match E2E_CONVEX_URL slug ("${e2eSlug}").`,
        stagingSlug: e2eSlug,
      };
    }
  }

  if (nextPublicConvexUrl) {
    const nextSlug = extractConvexSlug(nextPublicConvexUrl);
    if (nextSlug && (protectedSlugs.has(nextSlug) || nextSlug !== e2eSlug)) {
      return {
        ok: false,
        code: "NEXT_PUBLIC_CONVEX_MISMATCH",
        reason: `NEXT_PUBLIC_CONVEX_URL ("${nextSlug}") does not match isolated E2E staging target ("${e2eSlug}"). Update .env.local to staging before building Next.js.`,
        stagingSlug: e2eSlug,
      };
    }
  }

  if (nextPublicConvexSiteUrl) {
    const siteSlug = extractConvexSlug(nextPublicConvexSiteUrl);
    if (siteSlug && (protectedSlugs.has(siteSlug) || siteSlug !== e2eSlug)) {
      return {
        ok: false,
        code: "NEXT_PUBLIC_SITE_MISMATCH",
        reason: `NEXT_PUBLIC_CONVEX_SITE_URL ("${siteSlug}") does not match isolated E2E staging target ("${e2eSlug}").`,
        stagingSlug: e2eSlug,
      };
    }
  }

  if (builtBundleUrls.length > 0) {
    const bundleSlugs = builtBundleUrls.map((u) => extractConvexSlug(u)).filter(Boolean);
    if (bundleSlugs.some((s) => protectedSlugs.has(s))) {
      return {
        ok: false,
        code: "BUILT_BUNDLE_PRODUCTION_LEAK",
        reason:
          "Compiled .next/ client bundle embeds the protected production Convex URL. Rebuild Next.js (`npm run build`) with staging .env.local before running browser E2E.",
        stagingSlug: e2eSlug,
      };
    }
    if (!bundleSlugs.includes(e2eSlug)) {
      return {
        ok: false,
        code: "BUILT_BUNDLE_STAGING_MISMATCH",
        reason: `Compiled .next/ client bundle does not target staging "${e2eSlug}". Run \`npm run build\` after pointing .env.local to staging.`,
        stagingSlug: e2eSlug,
      };
    }
  } else if (requireBuiltBundleCheck) {
    return {
      ok: false,
      code: "MISSING_BUILT_BUNDLE",
      reason: "Next.js production build (.next/) not found. Run `npm run build` with staging env before `npm run test:e2e`.",
      stagingSlug: e2eSlug,
    };
  }

  return {
    ok: true,
    code: "ISOLATED_STAGING",
    reason: `Verified isolated staging deployment "${e2eSlug}".`,
    stagingSlug: e2eSlug,
  };
}
