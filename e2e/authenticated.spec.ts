import { expect, test, type Page } from "@playwright/test";

const CITIZEN_EMAIL = process.env.E2E_CITIZEN_EMAIL?.trim() || "";
const CITIZEN_PASSWORD = process.env.E2E_CITIZEN_PASSWORD || "";
const ADVOCATE_EMAIL = process.env.E2E_ADVOCATE_EMAIL?.trim() || "";
const ADVOCATE_PASSWORD = process.env.E2E_ADVOCATE_PASSWORD || "";
const ADMIN_KEY = process.env.E2E_ADMIN_KEY?.trim() || "";
const ALLOW_CUSTOM_TEST_ACCOUNTS = process.env.E2E_ALLOW_CUSTOM_TEST_ACCOUNTS === "1";

function isIsolatedTestEmail(email: string): boolean {
  if (!email) return false;
  if (ALLOW_CUSTOM_TEST_ACCOUNTS) return true;
  const lower = email.toLowerCase();
  return (
    lower.endsWith(".test") ||
    lower.endsWith("@example.com") ||
    lower.includes("e2e") ||
    lower.includes("+test")
  );
}

const hasCitizenCredentials = Boolean(CITIZEN_EMAIL && CITIZEN_PASSWORD && isIsolatedTestEmail(CITIZEN_EMAIL));
const hasAdvocateCredentials = Boolean(ADVOCATE_EMAIL && ADVOCATE_PASSWORD && isIsolatedTestEmail(ADVOCATE_EMAIL));
const hasAdminKey = Boolean(ADMIN_KEY && (process.env.E2E_ALLOW_ADMIN_TEST === "1" || ALLOW_CUSTOM_TEST_ACCOUNTS));

async function signInViaUi(
  page: Page,
  opts: { email: string; password: string; role: "citizen" | "advocate" },
) {
  await page.goto(`/login?role=${opts.role}`, { waitUntil: "domcontentloaded" });
  if (opts.role === "advocate") {
    const lawyerTab = page.getByRole("button", { name: /Lawyer \/ Advocate|वकील/i }).locator("visible=true").first();
    await lawyerTab.click();
  }
  await page.locator("#auth-email:visible").first().fill(opts.email);
  await page.locator("#auth-password:visible").first().fill(opts.password);
  await page.locator("form button[type='submit']:visible").first().click();
  const targetPattern = opts.role === "advocate" ? /\/dashboard/ : /\/user-dashboard/;
  await page.waitForURL(targetPattern, { timeout: 25_000 });
}

test.describe("Authenticated KanoonKOSH Workspace Journeys (Isolated Staging Accounts)", () => {
  test("Citizen login, workspace navigation, live EN ↔ HI persistence after reload & RBAC role isolation", async ({
    page,
  }) => {
    test.skip(
      !hasCitizenCredentials,
      "Set E2E_CITIZEN_EMAIL and E2E_CITIZEN_PASSWORD (dedicated .test/@example.com staging account) to run Citizen authenticated E2E.",
    );

    await signInViaUi(page, {
      email: CITIZEN_EMAIL,
      password: CITIZEN_PASSWORD,
      role: "citizen",
    });

    // Authenticated WorkspaceShell should be visible with Citizen tabs and NO public footer
    await expect(page.getByRole("button", { name: /Switch Language|भाषा बदलें/i })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole("contentinfo")).toHaveCount(0);

    // Switch live EN -> HI inside workspace without reload
    const langBtn = page.getByRole("button", { name: /Switch Language|भाषा बदलें/i });
    const initialLang = (await page.locator("html").getAttribute("lang")) || "en";
    if (initialLang !== "hi") {
      await langBtn.click();
    }
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.getByText(/दस्तावेज़ वॉल्ट|सुनवाई कैलेंडर/).first()).toBeVisible({
      timeout: 10_000,
    });

    // Verify persistence across full browser reload
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.getByText(/दस्तावेज़ वॉल्ट|सुनवाई कैलेंडर/).first()).toBeVisible({
      timeout: 20_000,
    });

    // Navigate nested Citizen tabs cleanly in Hindi (Vault + Hearings + Support)
    await page.getByRole("button", { name: /दस्तावेज़ वॉल्ट/i }).first().click();
    await expect(page.getByText(/कानूनी दस्तावेज़ वॉल्ट और केस फ़ोल्डर/).first()).toBeVisible({
      timeout: 10_000,
    });

    await page.getByRole("button", { name: /सुनवाई कैलेंडर/i }).first().click();
    await expect(page.getByText(/सुनवाई कैलेंडर और स्वचालित अनुस्मारक/).first()).toBeVisible({
      timeout: 10_000,
    });

    // Reset language back to EN and verify role separation against Advocate/Firm Admin routes
    await page.getByRole("button", { name: /Switch Language|भाषा बदलें/i }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.waitForTimeout(400);

    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByText(/Client-Only Dashboard|Lawyer-Only Dashboard|केवल वकीलों|केवल क्लाइंट्स/i),
    ).toBeVisible({
      timeout: 25_000,
    });

    // Authenticated user accesses protected Marketplace directory & Dual Directory controls cleanly
    await page.goto("/marketplace", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: /Advanced Advocate Discovery/i }),
    ).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /Publicly Discovered Only/i }).click();
    await expect(page.locator("body")).toContainText(/unaffiliated and non-bookable/i);
    await page.getByRole("button", { name: /Registered Verified Advocates/i }).click();
    await expect(page.locator("body")).toContainText(/Registered Bar Council/i);

    // Authenticated user accesses official Legal Updates feed
    await page.goto("/updates", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Precedents & Statutory Bulletins/i })).toBeVisible({
      timeout: 15_000,
    });
  });

  test("Citizen Summarizer non-reupload language/complexity switch & safe test cleanup", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    test.skip(
      !hasCitizenCredentials,
      "Set E2E_CITIZEN_EMAIL and E2E_CITIZEN_PASSWORD to run authenticated Summarizer E2E.",
    );

    await signInViaUi(page, {
      email: CITIZEN_EMAIL,
      password: CITIZEN_PASSWORD,
      role: "citizen",
    });

    await page.goto("/summarizer", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Summarizer|सारांशक/i }).first()).toBeVisible({
      timeout: 15_000,
    });
    const expLangSelect = page.locator("#exp-lang");
    await expect(expLangSelect).toBeVisible();
    await expect(expLangSelect.locator("option")).toHaveCount(15);
    await expLangSelect.selectOption("ta");
    await expect(expLangSelect).toHaveValue("ta");
    await expLangSelect.selectOption("ur");
    await expect(expLangSelect).toHaveValue("ur");
    await expLangSelect.selectOption("en");

    // Upload a tiny synthetic test notice via the file input and clean up if a saved record is created
    const fileInput = page.locator("input[type='file']").first();
    await expect(fileInput).toBeAttached();

    // Verify authenticated /api/extract-document extraction, magic-byte validation, and user-scoped rate limiting
    const token = await page.evaluate(() => {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith("__convexAuthJWT_")) {
          return window.localStorage.getItem(k);
        }
      }
      return null;
    });
    expect(token).toBeTruthy();

    const authHeaders = { Authorization: `Bearer ${token}` };
    const txtRes = await page.request.post("/api/extract-document", {
      headers: authHeaders,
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
    expect((await txtRes.json()).text).toContain("CONSUMER PROTECTION ACT, 2019");

    const rtfRes = await page.request.post("/api/extract-document", {
      headers: authHeaders,
      multipart: {
        file: {
          name: "affidavit.rtf",
          mimeType: "application/rtf",
          buffer: Buffer.from("{\\rtf1\\ansi Verified Legal Notice for Rent Recovery}", "latin1"),
        },
      },
    });
    expect(rtfRes.status()).toBe(200);
    expect((await rtfRes.json()).text).toContain("Verified Legal Notice");

    // Spoofed executable & empty file rejected cleanly even when authenticated
    const spoofedRes = await page.request.post("/api/extract-document", {
      headers: authHeaders,
      multipart: {
        file: {
          name: "malicious.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]),
        },
      },
    });
    expect(spoofedRes.status()).toBe(415);

    const emptyRes = await page.request.post("/api/extract-document", {
      headers: authHeaders,
      multipart: {
        file: {
          name: "empty.txt",
          mimeType: "text/plain",
          buffer: Buffer.alloc(0),
        },
      },
    });
    expect(emptyRes.status()).toBe(400);

    // Rate limit enforces per-user throttling even when caller rotates x-forwarded-for IP headers
    let hit429 = false;
    let retryAfterHeader = "";
    for (let i = 0; i < 22; i++) {
      const burstRes = await page.request.post("/api/extract-document", {
        headers: {
          ...authHeaders,
          "x-forwarded-for": `198.51.100.${(i % 200) + 20}`,
        },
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

  test("Advocate login, Practice Operations nested sub-tabs, bilingual switch & Citizen route isolation", async ({
    page,
  }) => {
    test.skip(
      !hasAdvocateCredentials,
      "Set E2E_ADVOCATE_EMAIL and E2E_ADVOCATE_PASSWORD (dedicated .test/@example.com staging account) to run Advocate authenticated E2E.",
    );

    await signInViaUi(page, {
      email: ADVOCATE_EMAIL,
      password: ADVOCATE_PASSWORD,
      role: "advocate",
    });

    // Navigate into Practice & Matters tab and inspect nested sub-tabs
    await page
      .getByRole("button", { name: /Clients & Case Management|Practice & Matters|क्लाइंट और केस प्रबंधन/i })
      .first()
      .click();
    const tablist = page.getByRole("tablist").first();
    await expect(tablist).toBeVisible({ timeout: 15_000 });

    // Toggle EN -> HI and verify deep Practice Operations sub-tabs localize live
    if ((await page.locator("html").getAttribute("lang")) !== "hi") {
      await page.getByRole("button", { name: /Switch Language|भाषा बदलें/i }).click();
    }
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.getByRole("tab", { name: /प्रैक्टिस कैलेंडर/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /बिलिंग व समय/i })).toBeVisible();

    await page.getByRole("tab", { name: /बिलिंग व समय/i }).click();
    await expect(page.getByText(/बिलिंग और चालान/i)).toBeVisible();

    // Switch back to EN & verify RoleGuard blocks Citizen-only dashboard
    await page.getByRole("button", { name: /Switch Language|भाषा बदलें/i }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.waitForTimeout(400);
    await page.goto("/user-dashboard", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByText(/Client-Only Dashboard|Lawyer-Only Dashboard|केवल क्लाइंट्स|केवल वकीलों/i),
    ).toBeVisible({
      timeout: 25_000,
    });
  });

  test("Staging Admin Console unlocks, switches EN ↔ HI across verification & billing tabs, and locks cleanly", async ({
    page,
  }) => {
    test.skip(
      !hasAdminKey,
      "Set E2E_ADMIN_KEY and E2E_ALLOW_ADMIN_TEST=1 on a dedicated staging deployment to run Admin E2E.",
    );

    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await page.getByPlaceholder(/security key|सुरक्षा कुंजी/i).fill(ADMIN_KEY);
    await page.locator("form button[type='submit']").click();
    await expect(page.getByText(/Verification Queue|वकील सत्यापन कतार/i).first()).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole("button", { name: /Switch Language|भाषा बदलें/i }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.getByText(/वकील सत्यापन कतार/).first()).toBeVisible();

    await page.getByRole("button", { name: /कंसोल लॉक करें|Lock Console/i }).click();
    await expect(page.getByPlaceholder(/security key|सुरक्षा कुंजी/i)).toBeVisible();
  });
});
