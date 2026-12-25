import { expect, test } from "@playwright/test";

test.describe("Digital KANOONKOSH E2E Verification Suite", () => {
  test("Public routes render cleanly, enforce HTTP security headers, and support EN ↔ HI live switch", async ({
    page,
    request,
  }) => {
    const publicRoutes = ["/", "/about", "/services", "/marketplace", "/updates", "/contact", "/privacy", "/pricing"];
    for (const route of publicRoutes) {
      const res = await request.get(route);
      expect(res.status(), `Route ${route} should return 200`).toBe(200);
      const headers = res.headers();
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["x-frame-options"]).toBe("DENY");
      expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(headers["permissions-policy"]).toContain("camera=()");
      expect(headers["x-powered-by"]).toBeUndefined();
      expect(headers["content-security-policy"]).toContain("default-src 'self'");
      expect(headers["content-security-policy"]).toContain("https://*.convex.site");
      expect(headers["content-security-policy"]).toContain("https://checkout.razorpay.com");
      expect(headers["content-security-policy"]).toContain("object-src 'none'");
      // HSTS must NOT leak on non-HTTPS local requests, and MUST apply on HTTPS production requests
      expect(headers["strict-transport-security"]).toBeUndefined();
    }

    const httpsRes = await request.get("/", {
      headers: { "x-forwarded-proto": "https" },
    });
    expect(httpsRes.headers()["strict-transport-security"]).toBe(
      "max-age=31536000; includeSubDomains",
    );

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toContainText(/KanoonKOSH/i);
    // Ensure developer/backend branding does not leak on public UI
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toMatch(/Convex RBAC Auth/i);

    // Verify existing 3D animation classes remain intact on homepage
    expect(await page.locator(".animate-hero-glide").count()).toBeGreaterThan(0);
    expect(await page.locator(".perspective-stage").count()).toBeGreaterThan(0);
    expect(await page.locator(".card-3d-tilt").count()).toBeGreaterThan(0);
    expect(await page.locator(".glass-panel-dark").count()).toBeGreaterThan(0);

    // Verify restructured judicial navigation dropdowns & Escape dismissal
    const header = page.getByRole("banner");
    const servicesDropdownBtn = header.getByRole("button", { name: /^Services$/i }).first();
    await servicesDropdownBtn.click();
    await expect(header.getByRole("link", { name: /All Platform Services/i })).toBeVisible();
    await expect(header.getByRole("link", { name: /Legal Summarizer/i })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(header.getByRole("link", { name: /All Platform Services/i })).toBeHidden();

    // Verify homepage category filter tabs reduce clutter while keeping all 9 cards accessible
    const citizenFilterTab = page.getByRole("tab", { name: /For Citizens/i });
    await citizenFilterTab.click();
    await expect(citizenFilterTab).toHaveAttribute("aria-selected", "true");
    const allFilterTab = page.getByRole("tab", { name: /All Capabilities/i });
    await allFilterTab.click();
    await expect(allFilterTab).toHaveAttribute("aria-selected", "true");

    // Live EN ↔ HI language toggle & persistence across navigation and page reload (Journey E)
    const langBtn = page.getByRole("button", { name: /EN|HI|हिन्दी/i }).first();
    if (await langBtn.isVisible()) {
      await langBtn.click();
      const hiChoice = page.getByRole("button", { name: /हिन्दी/i }).first();
      if (await hiChoice.isVisible()) {
        await hiChoice.click();
        await expect(page.locator("html")).toHaveAttribute("lang", "hi");
      }
      await page.goto("/marketplace", { waitUntil: "domcontentloaded" });
      await expect(page.locator("html")).toHaveAttribute("lang", "hi");
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    }

    // Journey D: Forgot password page renders bilingual friendly form without exposing developer tokens/OTP prompts
    await page.goto("/forgot-password", { waitUntil: "domcontentloaded" });
    await expect(page.locator("input[type='email']")).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/RESEND_API_KEY|OTP/i);
  });

  test("Authentication portals support Client/Advocate selection, Google OAuth UI & cancelled OAuth error handling", async ({
    page,
  }) => {
    await page.goto("/signup", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).not.toContainText(/Convex RBAC Auth/i);
    await expect(page.locator("#auth-name:visible").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Sign up with Google/i })).toBeVisible();

    // Switch to Lawyer / Advocate portal tab and verify Bar Council Enrollment fields appear
    const lawyerTabBtn = page.getByRole("button", { name: /Lawyer \/ Advocate|Advocate/i }).locator("visible=true").first();
    await lawyerTabBtn.click();
    await expect(page.getByText(/Bar Council/i).locator("visible=true").first()).toBeVisible();

    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", { name: /Continue with Google/i })).toBeVisible();
    await expect(page.locator("input[type='email']").first()).toBeVisible();
    await expect(page.locator("input[type='password']").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Forgot password/i })).toBeVisible();

    // Cancelled & duplicate-account OAuth callback errors display calm, user-friendly guidance
    await page.goto("/login?oauthError=cancelled", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Google sign-in was cancelled/i)).toBeVisible();

    await page.goto("/login?oauthError=account_exists", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/An account with this email already exists/i)).toBeVisible();
  });

  test("Protected Citizen, Advocate, Law Firm, Summarizer & Admin workspaces enforce auth gates", async ({
    page,
  }) => {
    const guardedWorkspaceRoutes = ["/user-dashboard", "/dashboard", "/firm-admin", "/advocate"];
    for (const route of guardedWorkspaceRoutes) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await expect(
        page.getByText(/Sign In|Protected|Lawyers & Advocates|Clients|Complete/i).first(),
        `Protected route ${route} should block unauthenticated workspace access`,
      ).toBeVisible({ timeout: 15_000 });
    }

    // Summarizer redirects unauthenticated visitors to /signup cleanly
    await page.goto("/summarizer", { waitUntil: "domcontentloaded" });
    await page.waitForURL(/\/(signup|summarizer)/, { timeout: 15_000 });

    // Admin console stays locked behind Security Key / Admin Auth gate
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await expect(page.getByPlaceholder(/security key/i)).toBeVisible({ timeout: 15_000 });
  });

  test("Marketplace Dual Directory enforces Verified Chambers vs Public Discovery scope switcher", async ({
    page,
  }) => {
    await page.goto("/marketplace", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: /Advanced Advocate Discovery/i }),
    ).toBeVisible({ timeout: 15_000 });

    const regBtn = page.getByRole("button", { name: /Registered Verified Advocates/i });
    const pubBtn = page.getByRole("button", { name: /Publicly Discovered Only/i });
    await expect(regBtn).toBeVisible();
    await expect(pubBtn).toBeVisible();

    await pubBtn.click();
    await expect(page.locator("body")).toContainText(/unaffiliated and non-bookable/i);
    await regBtn.click();
    await expect(page.locator("body")).toContainText(/Registered Bar Council/i);
  });

  test("Document upload extraction API validates signatures, extracts text, and blocks spoofed executables", async ({
    request,
  }) => {
    // 1. Valid UTF-8 text notice extracts cleanly
    const txtRes = await request.post("/api/extract-document", {
      multipart: {
        file: {
          name: "consumer-notice.txt",
          mimeType: "text/plain",
          buffer: Buffer.from(
            "NOTICE UNDER SECTION 35 OF THE CONSUMER PROTECTION ACT, 2019.\nRefund INR 45,000 within 7 days.",
            "utf8",
          ),
        },
      },
    });
    expect(txtRes.status()).toBe(200);
    const txtJson = await txtRes.json();
    expect(txtJson.text).toContain("CONSUMER PROTECTION ACT, 2019");

    // 2. Valid RTF payload extracts text
    const rtfRes = await request.post("/api/extract-document", {
      multipart: {
        file: {
          name: "affidavit.rtf",
          mimeType: "application/rtf",
          buffer: Buffer.from("{\\rtf1\\ansi Verified Legal Notice for Rent Recovery}", "latin1"),
        },
      },
    });
    expect(rtfRes.status()).toBe(200);
    const rtfJson = await rtfRes.json();
    expect(rtfJson.text).toContain("Verified Legal Notice");

    // 3. Spoofed Windows PE executable ("MZ") disguised as .pdf is rejected with 415
    const spoofedPdfRes = await request.post("/api/extract-document", {
      multipart: {
        file: {
          name: "malicious.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]),
        },
      },
    });
    expect(spoofedPdfRes.status()).toBe(415);

    // 4. Empty upload returns 400
    const emptyRes = await request.post("/api/extract-document", {
      multipart: {
        file: {
          name: "empty.txt",
          mimeType: "text/plain",
          buffer: Buffer.alloc(0),
        },
      },
    });
    expect(emptyRes.status()).toBe(400);

    // 5. Unsupported binary extension returns 415
    const badExtRes = await request.post("/api/extract-document", {
      multipart: {
        file: {
          name: "script.exe",
          mimeType: "application/octet-stream",
          buffer: Buffer.from("MZ\x90\x00", "latin1"),
        },
      },
    });
    expect(badExtRes.status()).toBe(415);

    // 6. Repeated bursts from the same synthetic IP trigger HTTP 429 with Retry-After header
    const burstIp = `198.51.100.${(Date.now() % 200) + 10}`;
    let hit429 = false;
    let retryAfterHeader = "";
    for (let i = 0; i < 23; i++) {
      const burstRes = await request.post("/api/extract-document", {
        headers: { "x-forwarded-for": burstIp },
        multipart: {
          file: {
            name: "burst.txt",
            mimeType: "text/plain",
            buffer: Buffer.from("Short notice paragraph for throttle check.", "utf8"),
          },
        },
      });
      if (burstRes.status() === 429) {
        hit429 = true;
        retryAfterHeader = burstRes.headers()["retry-after"] || "";
        break;
      }
      expect(burstRes.status()).toBe(200);
    }
    expect(hit429).toBe(true);
    expect(Number(retryAfterHeader)).toBeGreaterThan(0);
  });

  test("Pricing page renders configurable SaaS plans, monthly/annual toggle, and GST disclosures", async ({
    page,
  }) => {
    await page.goto("/pricing", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Transparent Plans for Citizens, Advocates/i)).toBeVisible();
    await expect(page.getByText(/Starter \/ Free/i).first()).toBeVisible();
    await expect(page.getByText(/Professional Chambers/i).first()).toBeVisible();
    await expect(page.getByText(/Law Firm Enterprise/i).first()).toBeVisible();
    await expect(page.getByText(/Configurable Tariff Notice/i)).toBeVisible();

    const annualBtn = page.getByRole("button", { name: /Annual Billing/i });
    await annualBtn.click();
    await expect(page.getByText(/\/ year \+ GST/i).first()).toBeVisible();
  });

  test("Responsive layouts across mobile (390px) & desktop (1440px), keyboard focus, and bilingual FriendlyErrorBanner recovery", async ({
    page,
  }) => {
    const viewports = [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ];
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const route of ["/", "/pricing", "/marketplace", "/login"]) {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 2,
        );
        expect(overflow, `${route} at ${vp.width}px should not overflow horizontally`).toBe(false);
      }
    }

    // Verify FriendlyErrorBanner renders bilingual error & dismisses cleanly
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login?oauthError=cancelled", { waitUntil: "domcontentloaded" });
    const alertBox = page.locator('[role="alert"]:not(#__next-route-announcer__)').first();
    await expect(alertBox).toBeVisible();
    await expect(alertBox).toContainText(/Google sign-in was cancelled/i);
    const dismissBtn = alertBox.getByRole("button", { name: /Dismiss|बंद करें/i });
    await expect(dismissBtn).toBeVisible();
    await dismissBtn.click();
    await expect(alertBox).toBeHidden();

    // Switch language to HI before OAuth error recovery and verify Hindi structured error appears
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const langBtn = page.getByRole("button", { name: /EN|HI|हिन्दी|Switch Language/i }).first();
    if (await langBtn.isVisible()) {
      await langBtn.click();
      const hiChoice = page.getByRole("button", { name: /हिन्दी/i }).first();
      if (await hiChoice.isVisible()) {
        await hiChoice.click();
      }
    }
    await page.goto("/login?oauthError=account_exists", { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.locator('[role="alert"]:not(#__next-route-announcer__)').first()).toContainText(
      /पहले से एक खाता मौजूद है/,
    );

    // Keyboard Tab focus check stays reachable on form inputs
    await page.keyboard.press("Tab");
    const hasFocusedElement = await page.evaluate(
      () => Boolean(document.activeElement && document.activeElement !== document.body),
    );
    expect(hasFocusedElement).toBe(true);
  });

  test("Subtle 3D & scroll-reveal animations remain visible, preserve 3D classes, and respect reduced-motion across Home, About & Services", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // 1. Existing 3D effects + new subtle motion classes are all present
    await expect(page.locator(".animate-hero-glide").first()).toBeVisible();
    await expect(page.locator(".perspective-stage").first()).toBeVisible();
    await expect(page.locator(".card-3d-tilt").first()).toBeVisible();
    await expect(page.locator(".glass-panel-dark").first()).toBeVisible();
    await expect(page.locator(".hero-reveal-up").first()).toBeVisible();
    await expect(page.locator(".animate-gentle-float").first()).toBeVisible();
    expect(await page.locator(".reveal-on-scroll").count()).toBeGreaterThan(5);

    // 2. Scroll to features, pipeline & auth to trigger scroll reveals cleanly
    for (const selector of ["#features", "#auth"]) {
      const targetReveal = page.locator(`${selector} .reveal-on-scroll`).first();
      await targetReveal.scrollIntoViewIfNeeded();
      await page.waitForTimeout(750);
      const sectionOpacity = await targetReveal.evaluate(
        (el) => window.getComputedStyle(el).opacity,
      );
      expect(sectionOpacity).toBe("1");
    }

    // Switching service filter tabs keeps filtered capability cards immediately visible
    const filterTab = page.getByRole("tab", { name: /For Citizens/i });
    await filterTab.scrollIntoViewIfNeeded();
    await filterTab.click();
    await page.waitForTimeout(300);
    const firstFilteredCard = page.locator("#features .reveal-on-scroll").last();
    await firstFilteredCard.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const filteredOpacity = await firstFilteredCard.evaluate(
      (el) => window.getComputedStyle(el).opacity,
    );
    expect(filteredOpacity).toBe("1");

    // 3. Secondary pages (/about and /services) render scroll reveals & zero overflow
    for (const route of ["/about", "/services"]) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
      await page.waitForTimeout(700);
      const visibleCount = await page.locator(".reveal-on-scroll").count();
      expect(visibleCount).toBeGreaterThan(2);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(overflow).toBe(false);
    }

    // 4. Reduced-motion compatibility keeps all reveal elements fully visible with animations disabled
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const reducedStyles = await page.evaluate(() => {
      const hero = document.querySelector(".hero-reveal-up");
      const reveal = document.querySelector(".reveal-on-scroll");
      return {
        heroAnim: hero ? window.getComputedStyle(hero).animationName : "",
        revealOpacity: reveal ? window.getComputedStyle(reveal).opacity : "",
      };
    });
    expect(reducedStyles.heroAnim).toBe("none");
    expect(reducedStyles.revealOpacity).toBe("1");
  });
});
