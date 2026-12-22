import { describe, expect, test } from "vitest";
import {
  extractConvexSlug,
  extractConvexUrlsFromBundleText,
  parseEnvFileContent,
  validateStagingTarget,
} from "./stagingIsolation.mjs";

describe("Staging Deployment Isolation Guard", () => {
  test("extracts normalized slugs from Convex URLs and deployment names cleanly", () => {
    expect(extractConvexSlug("https://confident-tiger-448.convex.cloud")).toBe("confident-tiger-448");
    expect(extractConvexSlug("https://Staging-App-99.convex.site/")).toBe("staging-app-99");
    expect(extractConvexSlug("dev:confident-tiger-448 # team: owner, project: nyayasetu")).toBe(
      "confident-tiger-448",
    );
    expect(extractConvexSlug("prod:my-live-prod")).toBe("my-live-prod");
    expect(extractConvexSlug("")).toBeNull();
  });

  test("refuses protected production deployment, prod: prefixes, and mismatched Next.js builds", () => {
    const missingUrl = validateStagingTarget({});
    expect(missingUrl.ok).toBe(false);
    expect(missingUrl.code).toBe("MISSING_E2E_CONVEX_URL");

    const sameAsProd = validateStagingTarget({
      e2eConvexUrl: "https://confident-tiger-448.convex.cloud",
      e2eDeployment: "dev:confident-tiger-448",
    });
    expect(sameAsProd.ok).toBe(false);
    expect(sameAsProd.code).toBe("PRODUCTION_CONVEX_MATCH");

    const prodPrefix = validateStagingTarget({
      e2eConvexUrl: "https://staging-kanoonkosh-123.convex.cloud",
      e2eDeployment: "prod:staging-kanoonkosh-123",
    });
    expect(prodPrefix.ok).toBe(false);
    expect(prodPrefix.code).toBe("PROD_DEPLOYMENT_PREFIX");

    const mismatchNext = validateStagingTarget({
      e2eConvexUrl: "https://staging-kanoonkosh-123.convex.cloud",
      e2eDeployment: "dev:staging-kanoonkosh-123",
      nextPublicConvexUrl: "https://confident-tiger-448.convex.cloud",
    });
    expect(mismatchNext.ok).toBe(false);
    expect(mismatchNext.code).toBe("NEXT_PUBLIC_CONVEX_MISMATCH");

    const staleBundle = validateStagingTarget({
      e2eConvexUrl: "https://staging-kanoonkosh-123.convex.cloud",
      e2eDeployment: "dev:staging-kanoonkosh-123",
      nextPublicConvexUrl: "https://staging-kanoonkosh-123.convex.cloud",
      nextPublicConvexSiteUrl: "https://staging-kanoonkosh-123.convex.site",
      builtBundleUrls: ["https://confident-tiger-448.convex.cloud"],
    });
    expect(staleBundle.ok).toBe(false);
    expect(staleBundle.code).toBe("BUILT_BUNDLE_PRODUCTION_LEAK");

    const prodWebTarget = validateStagingTarget({
      e2eConvexUrl: "https://staging-kanoonkosh-123.convex.cloud",
      e2eBaseUrl: "https://nyaya-setu-henna.vercel.app",
    });
    expect(prodWebTarget.ok).toBe(false);
    expect(prodWebTarget.code).toBe("PRODUCTION_WEB_TARGET");
  });

  test("accepts genuinely isolated staging target and ignores Convex SDK example URL in bundle scan", () => {
    const bundleUrls = extractConvexUrlsFromBundleText(
      `var e="https://staging-kanoonkosh-123.convex.cloud";throw Error("requires https://happy-otter-123.convex.cloud");`,
    );
    expect(bundleUrls).toEqual(["https://staging-kanoonkosh-123.convex.cloud"]);

    const okResult = validateStagingTarget({
      e2eConvexUrl: "https://staging-kanoonkosh-123.convex.cloud",
      e2eDeployment: "dev:staging-kanoonkosh-123",
      nextPublicConvexUrl: "https://staging-kanoonkosh-123.convex.cloud",
      nextPublicConvexSiteUrl: "https://staging-kanoonkosh-123.convex.site",
      builtBundleUrls: bundleUrls,
      e2eBaseUrl: "http://127.0.0.1:3100",
    });
    expect(okResult.ok).toBe(true);
    expect(okResult.stagingSlug).toBe("staging-kanoonkosh-123");

    const parsed = parseEnvFileContent(
      'CONVEX_DEPLOYMENT=dev:staging-123 # comment\nE2E_CITIZEN_EMAIL="citizen.e2e@kanoonkosh.test"\n',
    );
    expect(parsed.CONVEX_DEPLOYMENT).toBe("dev:staging-123");
    expect(parsed.E2E_CITIZEN_EMAIL).toBe("citizen.e2e@kanoonkosh.test");
  });
});
