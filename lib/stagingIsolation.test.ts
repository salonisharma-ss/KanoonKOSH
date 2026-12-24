import { describe, expect, test } from "vitest";
import {
  extractConvexSlug,
  extractConvexUrlsFromBundleText,
  parseEnvFileContent,
  validateStagingTarget,
} from "./stagingIsolation.mjs";

describe("Staging Deployment Isolation Guard", () => {
  test("extracts normalized slugs from standard, regional Convex URLs, and deployment names", () => {
    expect(extractConvexSlug("https://confident-tiger-448.convex.cloud")).toBe("confident-tiger-448");
    expect(extractConvexSlug("https://flexible-cow-983.ap-southeast-2.convex.cloud")).toBe(
      "flexible-cow-983",
    );
    expect(extractConvexSlug("https://flexible-cow-983.ap-southeast-2.convex.site/")).toBe(
      "flexible-cow-983",
    );
    expect(extractConvexSlug("https://Staging-App-99.convex.site/")).toBe("staging-app-99");
    expect(extractConvexSlug("dev:confident-tiger-448 # team: owner, project: nyayasetu")).toBe(
      "confident-tiger-448",
    );
    expect(extractConvexSlug("prod:my-live-prod")).toBe("my-live-prod");
    expect(extractConvexSlug("https://not-convex.example.com")).toBeNull();
    expect(extractConvexSlug("")).toBeNull();
  });

  test("rejects production, placeholders, malformed, HTTP, mismatched slugs, and leaked bundles", () => {
    const missingUrl = validateStagingTarget({});
    expect(missingUrl.ok).toBe(false);
    expect(missingUrl.code).toBe("MISSING_E2E_CONVEX_URL");

    const malformedUrl = validateStagingTarget({
      e2eConvexUrl: "not-a-valid-url",
    });
    expect(malformedUrl.ok).toBe(false);
    expect(malformedUrl.code).toBe("INVALID_E2E_CONVEX_URL");

    const nonConvexDomain = validateStagingTarget({
      e2eConvexUrl: "https://staging.example.com",
    });
    expect(nonConvexDomain.ok).toBe(false);
    expect(nonConvexDomain.code).toBe("INVALID_E2E_CONVEX_URL");

    const httpUrl = validateStagingTarget({
      e2eConvexUrl: "http://flexible-cow-983.ap-southeast-2.convex.cloud",
    });
    expect(httpUrl.ok).toBe(false);
    expect(httpUrl.code).toBe("INSECURE_E2E_CONVEX_URL");

    const placeholderUrl = validateStagingTarget({
      e2eConvexUrl: "https://placeholder.convex.cloud",
    });
    expect(placeholderUrl.ok).toBe(false);
    expect(placeholderUrl.code).toBe("PLACEHOLDER_E2E_URL");

    const placeholderRegionalUrl = validateStagingTarget({
      e2eConvexUrl: "https://your-staging.ap-southeast-2.convex.cloud",
    });
    expect(placeholderRegionalUrl.ok).toBe(false);
    expect(placeholderRegionalUrl.code).toBe("PLACEHOLDER_E2E_URL");

    const sameAsProd = validateStagingTarget({
      e2eConvexUrl: "https://confident-tiger-448.convex.cloud",
      e2eDeployment: "dev:confident-tiger-448",
    });
    expect(sameAsProd.ok).toBe(false);
    expect(sameAsProd.code).toBe("PRODUCTION_CONVEX_MATCH");

    const prodRegional = validateStagingTarget({
      e2eConvexUrl: "https://confident-tiger-448.ap-southeast-2.convex.cloud",
    });
    expect(prodRegional.ok).toBe(false);
    expect(prodRegional.code).toBe("PRODUCTION_CONVEX_MATCH");

    const prodPrefix = validateStagingTarget({
      e2eConvexUrl: "https://flexible-cow-983.ap-southeast-2.convex.cloud",
      e2eDeployment: "prod:flexible-cow-983",
    });
    expect(prodPrefix.ok).toBe(false);
    expect(prodPrefix.code).toBe("PROD_DEPLOYMENT_PREFIX");

    const mismatchDeployment = validateStagingTarget({
      e2eConvexUrl: "https://flexible-cow-983.ap-southeast-2.convex.cloud",
      e2eDeployment: "dev:other-staging-111",
    });
    expect(mismatchDeployment.ok).toBe(false);
    expect(mismatchDeployment.code).toBe("DEPLOYMENT_IDENTITY_MISMATCH");

    const mismatchNext = validateStagingTarget({
      e2eConvexUrl: "https://flexible-cow-983.ap-southeast-2.convex.cloud",
      e2eDeployment: "dev:flexible-cow-983",
      nextPublicConvexUrl: "https://confident-tiger-448.convex.cloud",
    });
    expect(mismatchNext.ok).toBe(false);
    expect(mismatchNext.code).toBe("NEXT_PUBLIC_CONVEX_MISMATCH");

    const staleBundle = validateStagingTarget({
      e2eConvexUrl: "https://flexible-cow-983.ap-southeast-2.convex.cloud",
      e2eDeployment: "dev:flexible-cow-983",
      nextPublicConvexUrl: "https://flexible-cow-983.ap-southeast-2.convex.cloud",
      nextPublicConvexSiteUrl: "https://flexible-cow-983.ap-southeast-2.convex.site",
      builtBundleUrls: ["https://confident-tiger-448.convex.cloud"],
    });
    expect(staleBundle.ok).toBe(false);
    expect(staleBundle.code).toBe("BUILT_BUNDLE_PRODUCTION_LEAK");

    const prodWebTarget = validateStagingTarget({
      e2eConvexUrl: "https://flexible-cow-983.ap-southeast-2.convex.cloud",
      e2eBaseUrl: "https://nyaya-setu-henna.vercel.app",
    });
    expect(prodWebTarget.ok).toBe(false);
    expect(prodWebTarget.code).toBe("PRODUCTION_WEB_TARGET");
  });

  test("accepts standard and regional staging URLs and extracts regional bundle URLs cleanly", () => {
    const standardBundleUrls = extractConvexUrlsFromBundleText(
      `var e="https://staging-kanoonkosh-123.convex.cloud";throw Error("requires https://happy-otter-123.convex.cloud");`,
    );
    expect(standardBundleUrls).toEqual(["https://staging-kanoonkosh-123.convex.cloud"]);

    const standardOk = validateStagingTarget({
      e2eConvexUrl: "https://staging-kanoonkosh-123.convex.cloud",
      e2eDeployment: "dev:staging-kanoonkosh-123",
      nextPublicConvexUrl: "https://staging-kanoonkosh-123.convex.cloud",
      nextPublicConvexSiteUrl: "https://staging-kanoonkosh-123.convex.site",
      builtBundleUrls: standardBundleUrls,
      e2eBaseUrl: "http://127.0.0.1:3100",
    });
    expect(standardOk.ok).toBe(true);
    expect(standardOk.stagingSlug).toBe("staging-kanoonkosh-123");

    const regionalBundleUrls = extractConvexUrlsFromBundleText(
      `var e="https://flexible-cow-983.ap-southeast-2.convex.cloud";throw Error("requires https://happy-otter-123.convex.cloud");`,
    );
    expect(regionalBundleUrls).toEqual([
      "https://flexible-cow-983.ap-southeast-2.convex.cloud",
    ]);

    const regionalOk = validateStagingTarget({
      e2eConvexUrl: "https://flexible-cow-983.ap-southeast-2.convex.cloud",
      e2eDeployment: "dev:flexible-cow-983",
      nextPublicConvexUrl: "https://flexible-cow-983.ap-southeast-2.convex.cloud",
      nextPublicConvexSiteUrl: "https://flexible-cow-983.ap-southeast-2.convex.site",
      builtBundleUrls: regionalBundleUrls,
      e2eBaseUrl: "http://127.0.0.1:3100",
    });
    expect(regionalOk.ok).toBe(true);
    expect(regionalOk.stagingSlug).toBe("flexible-cow-983");

    const parsed = parseEnvFileContent(
      'CONVEX_DEPLOYMENT=dev:flexible-cow-983 # comment\nE2E_CITIZEN_EMAIL="citizen.e2e@kanoonkosh.test"\n',
    );
    expect(parsed.CONVEX_DEPLOYMENT).toBe("dev:flexible-cow-983");
    expect(parsed.E2E_CITIZEN_EMAIL).toBe("citizen.e2e@kanoonkosh.test");
  });
});
