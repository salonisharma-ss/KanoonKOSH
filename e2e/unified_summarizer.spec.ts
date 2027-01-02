import { expect, test, type Page } from "@playwright/test";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";

const CITIZEN_EMAIL = process.env.E2E_CITIZEN_EMAIL?.trim() || "";
const CITIZEN_PASSWORD = process.env.E2E_CITIZEN_PASSWORD || "";
const ADVOCATE_EMAIL = process.env.E2E_ADVOCATE_EMAIL?.trim() || "";
const ADVOCATE_PASSWORD = process.env.E2E_ADVOCATE_PASSWORD || "";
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

const hasCitizenCredentials = Boolean(
  CITIZEN_EMAIL && CITIZEN_PASSWORD && isIsolatedTestEmail(CITIZEN_EMAIL),
);
const hasAdvocateCredentials = Boolean(
  ADVOCATE_EMAIL && ADVOCATE_PASSWORD && isIsolatedTestEmail(ADVOCATE_EMAIL),
);
const hasBothRoles = hasCitizenCredentials && hasAdvocateCredentials;

function getConfiguredE2eConvexUrl(): string {
  return (process.env.E2E_CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL || "").trim();
}

async function signInViaUi(
  page: Page,
  opts: { email: string; password: string; role: "citizen" | "advocate" },
) {
  await page.goto(`/login?role=${opts.role}`, { waitUntil: "domcontentloaded" });
  if (opts.role === "advocate") {
    const lawyerTab = page
      .getByRole("button", { name: /Lawyer \/ Advocate|वकील/i })
      .locator("visible=true")
      .first();
    await lawyerTab.click();
  }
  await page.locator("#auth-email:visible").first().fill(opts.email);
  await page.locator("#auth-password:visible").first().fill(opts.password);
  await page.locator("form button[type='submit']:visible").first().click();
  const targetPattern = opts.role === "advocate" ? /\/dashboard/ : /\/user-dashboard/;
  await page.waitForURL(targetPattern, { timeout: 25_000 });
}

async function extractSessionJwt(page: Page): Promise<string> {
  const token = await page.evaluate(() => {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith("__convexAuthJWT_")) {
        return window.localStorage.getItem(k);
      }
    }
    return null;
  });
  if (!token) {
    throw new Error("Authenticated Convex JWT token missing in localStorage.");
  }
  return token;
}

async function cleanupE2eAnalysesViaClient(token: string, prefix = "[E2E]") {
  const convexUrl = getConfiguredE2eConvexUrl();
  if (!convexUrl) return;
  const client = new ConvexHttpClient(convexUrl);
  client.setAuth(token);
  const analyses = await client.query(api.summarizer.listMyAnalyses, {});
  for (const item of analyses) {
    if (String(item.title || "").includes(prefix) || String(item.title || "").includes("Tenancy Eviction & Rent Demand Notice")) {
      await client.mutation(api.summarizer.deleteAnalysis, { analysisId: item._id }).catch(() => {});
    }
  }
}

async function cleanupE2eCasesViaClient(token: string, prefix = "[E2E]") {
  const convexUrl = getConfiguredE2eConvexUrl();
  if (!convexUrl) return;
  const client = new ConvexHttpClient(convexUrl);
  client.setAuth(token);
  const cases = await client.query(api.citizenCases.listMyCases, {});
  for (const c of cases) {
    if (String(c.title || "").includes(prefix)) {
      await client.mutation(api.citizenCases.deleteCase, { caseId: c._id }).catch(() => {});
    }
  }
}

async function pasteAndSubmitDocument(
  page: Page,
  opts: { title: string; text: string; preCategory?: string },
) {
  await page.locator("#unified-doc-title").fill(opts.title);
  if (opts.preCategory) {
    await page.locator("#unified-cat-select").selectOption(opts.preCategory);
  }
  const textarea = page.locator("form textarea").first();
  if (!(await textarea.isVisible())) {
    await page
      .getByRole("button", { name: /Or paste document text manually|या दस्तावेज़ का पाठ यहाँ पेस्ट करें/i })
      .click();
  }
  await textarea.fill(opts.text);
  await page.locator("form").first().locator("button[type='submit']").click();
}

const SEVEN_CATEGORY_FIXTURES = [
  {
    id: "legal_notice",
    headingPattern: /Legal Notice Breakdown|कानूनी नोटिस का संरचित विवरण/i,
    title: "[E2E] Consumer Notice",
    text:
      "LEGAL NOTICE UNDER SECTION 35 OF THE CONSUMER PROTECTION ACT, 2019\n\n" +
      "To: Apex Electronics Pvt Ltd\n" +
      "Demand is hereby made to refund INR 45,000 with 12% interest within 7 days, failing which a complaint before the District Consumer Disputes Redressal Commission will be filed.\n" +
      "Dated 12 October 2026.",
  },
  {
    id: "court_judgment",
    headingPattern: /Court Judgment Breakdown|न्यायालय निर्णय/i,
    title: "[E2E] High Court Judgment",
    text:
      "IN THE HIGH COURT OF DELHI\nFINAL JUDGMENT\nCORAM: Hon'ble Mr. Justice A. K. Rao\n" +
      "Issues for consideration: Whether suit is barred by limitation. Ratio decidendi applied from (2020) 4 SCC 12. Appeal is allowed and impugned decree set aside.",
  },
  {
    id: "court_order",
    headingPattern: /Court Order Breakdown|न्यायालय आदेश/i,
    title: "[E2E] Interim Stay Order",
    text:
      "IN THE HIGH COURT OF DELHI\nORDER DATED 18.02.2026\n" +
      "Ad-interim stay granted subject to deposit of INR 50,000. Personal bond and surety bond accepted. List the matter on 24.04.2026 as next date of hearing.",
  },
  {
    id: "agreement_contract",
    headingPattern: /Agreement & Contract Breakdown|अनुबंध एवं समझौते/i,
    title: "[E2E] Lease Agreement",
    text:
      "THIS LEASE AGREEMENT AND CONTRACT is executed on 01 March 2026 between Mr. Suresh Verma (Lessor) and Ms. Ananya Roy (Lessee). " +
      "Security deposit INR 1,00,000. Arbitration clause seated at New Delhi. Termination upon 30 days written notice.",
  },
  {
    id: "petition",
    headingPattern: /Petition & Pleading Breakdown|याचिका एवं वाद-पत्र/i,
    title: "[E2E] Writ Petition",
    text:
      "IN THE HIGH COURT OF BOMBAY\nWRIT PETITION W.P.(C) No. 2201 of 2026\n" +
      "MOST RESPECTFULLY SHOWETH:\nGrounds urged under Article 226. PRAYER: It is most respectfully prayed that this Hon'ble Court grant interim relief prayed.",
  },
  {
    id: "act_regulation",
    headingPattern: /Act & Regulation Breakdown|अधिनियम एवं नियम/i,
    title: "[E2E] Digital Rules Act",
    text:
      "THE GAZETTE OF INDIA\nAn Act to regulate personal data compliance. Be it enacted by Parliament: Short title and commencement — Rules, 2026. " +
      "Notwithstanding anything contained in sub-section (2), provided that penalties apply.",
  },
  {
    id: "other_legal",
    headingPattern: /Legal Document Breakdown|कानूनी दस्तावेज़ का संरचित विवरण/i,
    title: "[E2E] General Affidavit",
    text:
      "AFFIDAVIT BEFORE NOTARY PUBLIC\nI, Rajesh Verma, do hereby solemnly affirm and declare on oath that my residential address statement is true and correct.",
  },
] as const;

test.describe("Unified Legal Summarizer — Authenticated E2E Journeys", () => {
  test("1. Full Studio (/summarizer): upload, 7 categories, override, re-explanation, grounded facts, Q&A, history, OCR & exports", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    test.skip(
      !hasCitizenCredentials,
      "Set isolated E2E_CITIZEN_EMAIL and E2E_CITIZEN_PASSWORD (.test / @example.com) to run Full Studio E2E.",
    );

    await signInViaUi(page, {
      email: CITIZEN_EMAIL,
      password: CITIZEN_PASSWORD,
      role: "citizen",
    });
    const token = await extractSessionJwt(page);

    try {
      await page.goto("/summarizer", { waitUntil: "domcontentloaded" });
      await expect(page.locator("#unified-doc-title")).toBeVisible({ timeout: 20_000 });
      await expect(
        page.getByText(/Large Scanned-PDF OCR Queue/i).first(),
      ).toBeVisible();

      // Verify all 7 categories are selectable
      const catOptions = page.locator("#unified-cat-select option");
      expect(await catOptions.count()).toBe(8); // auto + 7 canonical categories

      // 1A. Upload real text file (.txt) cleanly
      const fileInput = page.locator("form").first().locator("input[type='file']");
      await page.locator("#unified-doc-title").fill("[E2E] Uploaded Sec 138 Notice");
      await fileInput.setInputFiles({
        name: "e2e-sec138-notice.txt",
        mimeType: "text/plain",
        buffer: Buffer.from(
          "LEGAL NOTICE UNDER SECTION 138 OF THE NEGOTIABLE INSTRUMENTS ACT, 1881\n\n" +
            "To: Mr. Vikram Mehta\n" +
            "Cheque No. 445512 for INR 1,50,000 drawn on SBI New Delhi was dishonoured on 10 January 2026.\n" +
            "You are called upon to pay within 15 days failing which legal proceedings will be instituted.",
          "utf8",
        ),
      });
      await expect(page.getByText(/Secured in Vault|वॉल्ट में सहेजा गया/i).first()).toBeVisible({
        timeout: 15_000,
      });
      await page.locator("form").first().locator("button[type='submit']").click();

      // Verify Extracted Facts vs AI Explanation separation + Para proof
      const factsRegion = page.getByRole("region", {
        name: /Extracted Document Facts|सत्यापित दस्तावेज़ तथ्य/i,
      });
      const aiRegion = page.getByRole("region", {
        name: /AI-Generated Explanation|AI-जनित व्याख्या/i,
      });
      await expect(factsRegion).toBeVisible({ timeout: 30_000 });
      await expect(aiRegion).toBeVisible({ timeout: 30_000 });
      await expect(factsRegion).toContainText(/1,50,000|10 January 2026|138/i);

      await page.getByRole("button", { name: /View \[Para\] Proof|\[Para\] मूल संदर्भ देखें/i }).click();
      await expect(factsRegion.getByText(/Para 1/).first()).toBeVisible();

      // Verify Original Excerpts drawer + Follow-Up Q&A
      await page.getByRole("button", { name: /View Original|मूल दस्तावेज़ देखें/i }).click();
      await expect(
        page.getByText(/Original Document Excerpts \(\[Para X\]\)|मूल दस्तावेज़ के संदर्भ अनुच्छेद/i),
      ).toBeVisible({ timeout: 15_000 });

      await page
        .getByPlaceholder(/How many days do I have to reply|मुझे कितने दिनों में जवाब/i)
        .fill("What is the cheque amount and notice period?");
      await page.getByRole("button", { name: /^Ask$|^पूछें$/i }).click();
      await expect(page.getByText(/Q: What is the cheque amount/i)).toBeVisible({
        timeout: 25_000,
      });

      // 1B. Override category WITHOUT re-uploading & verify original detected type preserved
      await page
        .locator('[aria-label="Correct document category"], [aria-label="दस्तावेज़ श्रेणी बदलें"]')
        .selectOption("court_order");
      await page.getByRole("button", { name: /Apply Category|बदलें और पुनः सारांश बनाएं/i }).click();
      await expect(
        page.getByText(/Original auto-detected type preserved|मूल स्वचालित पहचान संरक्षित/i),
      ).toBeVisible({ timeout: 25_000 });
      await expect(aiRegion).toContainText(/Court Order Breakdown|न्यायालय आदेश/i);

      // 1C. Re-explain language to HI & complexity without re-uploading
      await page
        .locator('[aria-label="Change explanation language"], [aria-label="व्याख्या की भाषा बदलें"]')
        .selectOption("hi");
      await expect(page.getByText(/हिंदी|कानूनी|दस्तावेज़/i).first()).toBeVisible({
        timeout: 25_000,
      });
      await page
        .locator('[aria-label="Change explanation language"], [aria-label="व्याख्या की भाषा बदलें"]')
        .selectOption("en");
      await expect(aiRegion).toContainText(/Court Order Breakdown/i, { timeout: 25_000 });

      // 1D. Verify TXT & DOCX downloads and PDF print trigger cleanly
      const txtDownloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: /UTF-8 \(\.txt\)/i }).click();
      const txtDownload = await txtDownloadPromise;
      expect(txtDownload.suggestedFilename()).toMatch(/\.txt$/);

      const docxDownloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: /Word \(\.docx\)/i }).first().click();
      const docxDownload = await docxDownloadPromise;
      expect(docxDownload.suggestedFilename()).toMatch(/\.docx$/);

      await page.evaluate(() => {
        (window as any).__e2ePrintPopupCalled = false;
        const origOpen = window.open;
        window.open = ((...args: any[]) => {
          (window as any).__e2ePrintPopupCalled = true;
          try {
            return origOpen.apply(window, args as any);
          } catch {
            return null;
          }
        }) as typeof window.open;
      });
      await page.getByRole("button", { name: /Export PDF|PDF डाउनलोड/i }).first().click();
      const pdfTriggered = await page.evaluate(() => Boolean((window as any).__e2ePrintPopupCalled));
      expect(pdfTriggered).toBe(true);

      // 1E. Auto-classify remaining 6 categories via paste & verify category-specific breakdowns
      for (const fixture of SEVEN_CATEGORY_FIXTURES.slice(1)) {
        await pasteAndSubmitDocument(page, {
          title: fixture.title,
          text: fixture.text,
          preCategory: "auto",
        });
        await expect(
          page.getByRole("region", { name: /AI-Generated Explanation|AI-जनित व्याख्या/i }),
        ).toContainText(fixture.headingPattern, { timeout: 30_000 });
      }

      // Verify Saved Document Summaries history renders cleanly
      await expect(page.getByText(/Saved Document Summaries|सहेजे गए दस्तावेज़ सारांश/i)).toBeVisible();
    } finally {
      await cleanupE2eAnalysesViaClient(token);
    }
  });

  test("2. Citizen Workspace (/citizen): Notice Summarizer tab, sample notices & saved history", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    test.skip(
      !hasCitizenCredentials,
      "Set isolated E2E_CITIZEN_EMAIL and E2E_CITIZEN_PASSWORD to run /citizen E2E.",
    );

    await signInViaUi(page, {
      email: CITIZEN_EMAIL,
      password: CITIZEN_PASSWORD,
      role: "citizen",
    });
    const token = await extractSessionJwt(page);

    try {
      await page.goto("/citizen", { waitUntil: "domcontentloaded" });
      await page
        .getByRole("button", { name: /Notice Summarizer|नोटिस सारांश/i })
        .first()
        .click();

      // Click built-in sample notice card and verify unified summarization flow
      await page
        .getByRole("button", { name: /Tenancy Eviction & Rent Demand Notice/i })
        .click();
      await page.locator("form").first().locator("button[type='submit']").click();

      await expect(
        page.getByRole("region", { name: /Extracted Document Facts|सत्यापित दस्तावेज़ तथ्य/i }),
      ).toContainText(/60,000|106/i, { timeout: 30_000 });
      await expect(
        page.getByRole("region", { name: /AI-Generated Explanation|AI-जनित व्याख्या/i }),
      ).toContainText(/Legal Notice Breakdown/i);
      await expect(page.getByText(/Saved Document Summaries|सहेजे गए दस्तावेज़ सारांश/i)).toBeVisible();
    } finally {
      await cleanupE2eAnalysesViaClient(token);
    }
  });

  test("3. Citizen Dashboard (/user-dashboard): caseId attachment, Case Vault link, comparison & exports", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    test.skip(
      !hasCitizenCredentials,
      "Set isolated E2E_CITIZEN_EMAIL and E2E_CITIZEN_PASSWORD to run Citizen Dashboard E2E.",
    );

    await signInViaUi(page, {
      email: CITIZEN_EMAIL,
      password: CITIZEN_PASSWORD,
      role: "citizen",
    });
    const token = await extractSessionJwt(page);

    try {
      // Create a disposable case under My Cases
      await page.goto("/user-dashboard?tab=cases", { waitUntil: "domcontentloaded" });
      await page
        .getByPlaceholder(/Case \/ Matter Title/i)
        .fill("[E2E] Tenancy Refund Matter");
      await page
        .getByPlaceholder(/Describe facts, dates, and current status/i)
        .fill("Dispute over security deposit INR 60,000 under lease deed.");
      await page.getByRole("button", { name: /Add Legal Matter/i }).click();
      await expect(page.getByText("[E2E] Tenancy Refund Matter").first()).toBeVisible({
        timeout: 15_000,
      });

      // Switch to Summarizer tab, attach to the created case, and summarize two docs
      await page.goto("/user-dashboard?tab=summarizer", { waitUntil: "domcontentloaded" });
      const caseOption = page.locator("#unified-case-select option", {
        hasText: "[E2E] Tenancy Refund Matter",
      });
      await expect(caseOption.first()).toBeAttached({ timeout: 15_000 });
      const caseValue = await caseOption.first().getAttribute("value");
      expect(caseValue).toBeTruthy();

      await page.locator("#unified-case-select").selectOption(caseValue!);
      await pasteAndSubmitDocument(page, {
        title: "[E2E] Case Demand Notice",
        text: "LEGAL NOTICE dated 05 February 2026 demanding INR 60,000 within 15 days under Section 106 TPA.",
      });
      await expect(
        page.getByRole("region", { name: /Extracted Document Facts|सत्यापित दस्तावेज़ तथ्य/i }),
      ).toContainText(/60,000/i, { timeout: 30_000 });

      await pasteAndSubmitDocument(page, {
        title: "[E2E] Case Lease Deed",
        text: "THIS LEASE AGREEMENT dated 01 January 2025 provides 30 days notice and INR 60,000 security deposit.",
      });
      await expect(
        page.getByRole("region", { name: /AI-Generated Explanation|AI-जनित व्याख्या/i }),
      ).toContainText(/Agreement & Contract Breakdown/i, { timeout: 30_000 });

      // Side-by-side Document Comparison
      await expect(
        page.getByText(/Compare Two Uploaded Documents/i),
      ).toBeVisible({ timeout: 15_000 });
      const selects = page
        .locator("div.kanoon-card", { hasText: "Compare Two Uploaded Documents" })
        .locator("select");
      await selects.nth(0).selectOption({ index: 1 });
      await selects.nth(1).selectOption({ index: 2 });
      await page.getByRole("button", { name: /Compare Documents/i }).click();
      await expect(page.getByText(/Key Differences/i)).toBeVisible({ timeout: 25_000 });

      // Export verification inside Citizen Dashboard
      const txtDownloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: /UTF-8 \(\.txt\)/i }).click();
      const txtFile = await txtDownloadPromise;
      expect(txtFile.suggestedFilename()).toMatch(/\.txt$/);

      // Confirm linked analysis shows inside Case Intelligence modal -> Case Vault
      await page.goto("/user-dashboard?tab=cases", { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: /Case Intelligence & Timeline/i }).first().click();
      await page.getByRole("tab", { name: /Case Vault|केस वॉल्ट/i }).click();
      await expect(page.getByText("[E2E] Case Demand Notice").first()).toBeVisible({
        timeout: 15_000,
      });
    } finally {
      await cleanupE2eAnalysesViaClient(token);
      await cleanupE2eCasesViaClient(token);
    }
  });

  test("4. Advocate Dashboard (/dashboard): statutory mode, annotation saving & Legal Intelligence integration", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    test.skip(
      !hasAdvocateCredentials,
      "Set isolated E2E_ADVOCATE_EMAIL and E2E_ADVOCATE_PASSWORD to run Advocate Dashboard E2E.",
    );

    await signInViaUi(page, {
      email: ADVOCATE_EMAIL,
      password: ADVOCATE_PASSWORD,
      role: "advocate",
    });
    const token = await extractSessionJwt(page);

    try {
      await page.goto("/dashboard?tab=summarizer", { waitUntil: "domcontentloaded" });
      await expect(page.locator("#unified-doc-title")).toBeVisible({ timeout: 20_000 });

      await pasteAndSubmitDocument(page, {
        title: "[E2E] Advocate Statutory Contract Brief",
        text:
          "THIS SERVICE AGREEMENT executed on 12 March 2026 between M/s. Alpha Legal Pvt Ltd and Mr. K. Sen.\n" +
          "Payment INR 2,00,000. Penalty 24% per annum for delay. Arbitration seated in New Delhi under Section 11 Arbitration Act, 1996.",
      });

      const aiRegion = page.getByRole("region", {
        name: /AI-Generated Explanation|AI-जनित व्याख्या/i,
      });
      await expect(aiRegion).toContainText(/Applicable Acts & Sections/i, { timeout: 30_000 });
      await expect(aiRegion).toContainText(/Material Facts & Arguments/i);

      // Advocate private annotation saving (`saveSummaryAnnotation`)
      await page
        .getByPlaceholder(/Add private chamber annotation/i)
        .fill("[E2E] Challenge 24% penalty interest clause as unconscionable.");
      await page.getByRole("button", { name: /Save Note|नोट सहेजें/i }).click();
      await expect(page.getByRole("button", { name: /Saved|सहेजा गया/i })).toBeVisible({
        timeout: 15_000,
      });

      // Verify LegalIntelWorkspace integration on the active document
      await expect(
        page.getByText(/Legal Intelligence & Document Analytics Studio/i),
      ).toBeVisible();
      await page.getByRole("button", { name: /Analyze Contract & Missing Clauses/i }).click();
      await expect(page.getByText(/Contract Risk:/i).first()).toBeVisible({
        timeout: 25_000,
      });
    } finally {
      await cleanupE2eAnalysesViaClient(token);
    }
  });

  test("5. Security & Isolation: role guards, cross-user document block & unauthorized caseId attachment rejection", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    test.skip(
      !hasBothRoles,
      "Set both isolated E2E_CITIZEN_* and E2E_ADVOCATE_* credentials to run cross-user isolation E2E.",
    );

    const convexUrl = getConfiguredE2eConvexUrl();
    expect(convexUrl).toBeTruthy();

    const citContext = await browser.newContext();
    const advContext = await browser.newContext();
    const citPage = await citContext.newPage();
    const advPage = await advContext.newPage();

    let citToken = "";

    try {
      await signInViaUi(citPage, {
        email: CITIZEN_EMAIL,
        password: CITIZEN_PASSWORD,
        role: "citizen",
      });
      await signInViaUi(advPage, {
        email: ADVOCATE_EMAIL,
        password: ADVOCATE_PASSWORD,
        role: "advocate",
      });

      // 5A. Role guard UI enforcement
      await citPage.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await expect(
        citPage.getByText(/Lawyer-Only Dashboard|Client-Only Dashboard|केवल वकीलों/i),
      ).toBeVisible({ timeout: 20_000 });

      await advPage.goto("/user-dashboard", { waitUntil: "domcontentloaded" });
      await expect(
        advPage.getByText(/Client-Only Dashboard|Lawyer-Only Dashboard|केवल क्लाइंट्स/i),
      ).toBeVisible({ timeout: 20_000 });

      // 5B. Cross-user document & caseId IDOR enforcement via real authenticated tokens
      citToken = await extractSessionJwt(citPage);
      const advToken = await extractSessionJwt(advPage);

      const citClient = new ConvexHttpClient(convexUrl);
      citClient.setAuth(citToken);
      const advClient = new ConvexHttpClient(convexUrl);
      advClient.setAuth(advToken);

      const createdCaseId: Id<"citizenCases"> = await citClient.mutation(api.citizenCases.createCase, {
        title: "[E2E] Private Citizen Case",
        category: "property",
        description: "Confidential E2E test matter.",
      });

      const createdSummary = await citClient.action(api.summarizer.analyzeDocument, {
        title: "[E2E] Confidential Notice",
        caseId: createdCaseId,
        text: "LEGAL NOTICE dated 12 Oct 2026 demanding INR 30,000 under Section 106 TPA.",
        mode: "citizen",
      });
      const analysisId = createdSummary.analysisId as Id<"documentAnalyses">;

      // Unauthorized user (Advocate not assigned to createdCaseId, not owner of analysisId) must be rejected
      await expect(
        advClient.action(api.summarizer.analyzeDocument, {
          title: "[E2E] Unauthorized Case Link",
          caseId: createdCaseId,
          text: "Attempted cross-user attachment.",
        }),
      ).rejects.toThrow(/Case not found or unauthorized/i);

      await expect(
        advClient.action(api.summarizer.getOriginalDocumentExcerpts, { analysisId }),
      ).rejects.toThrow(/not found|unauthorized/i);

      await expect(
        advClient.action(api.summarizer.reexplainSavedAnalysis, {
          analysisId,
          explanationLanguage: "EN",
          explanationLevel: "simple",
        }),
      ).rejects.toThrow(/not found|unauthorized/i);

      await expect(
        advClient.mutation(api.summarizer.deleteAnalysis, { analysisId }),
      ).rejects.toThrow(/not found|unauthorized/i);
    } finally {
      if (citToken) {
        await cleanupE2eAnalysesViaClient(citToken);
        await cleanupE2eCasesViaClient(citToken);
      }
      await citContext.close();
      await advContext.close();
    }
  });
});
