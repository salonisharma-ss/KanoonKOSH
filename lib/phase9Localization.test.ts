import { describe, expect, test } from "vitest";
import { TRANSLATIONS } from "./i18n";
import {
  getOAuthErrorMessage,
  scrubInternalDetails,
  toStructuredFriendlyError,
} from "./errorMessage";
import {
  getAdminWorkspaceNav,
  getAdvocateWorkspaceNav,
  getCitizenWorkspaceNav,
} from "./workspaceNav";

function collectLeafPaths(obj: Record<string, any>, prefix = ""): string[] {
  const paths: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      paths.push(...collectLeafPaths(v, next));
    } else {
      paths.push(next);
    }
  }
  return paths.sort();
}

describe("Phase 9 Complete Bilingual Localization, Navigation & Friendly Error Recovery", () => {
  test("TRANSLATIONS.EN and TRANSLATIONS.HI maintain 100% structural key parity and non-empty values", () => {
    const enPaths = collectLeafPaths(TRANSLATIONS.EN);
    const hiPaths = collectLeafPaths(TRANSLATIONS.HI);
    expect(enPaths).toEqual(hiPaths);
    expect(enPaths.length).toBeGreaterThan(100);

    // Ensure Hindi translations for core UI chrome actually contain Devanagari script
    expect(TRANSLATIONS.HI.bookingChat.send).toMatch(/[\u0900-\u097F]/);
    expect(TRANSLATIONS.HI.chatSidebar.conversations).toMatch(/[\u0900-\u097F]/);
    expect(TRANSLATIONS.HI.common.setupIncompleteTitle).toMatch(/[\u0900-\u097F]/);
    expect(TRANSLATIONS.HI.dashboards.userTabs.hearings).toMatch(/[\u0900-\u097F]/);
    expect(TRANSLATIONS.HI.dashboards.userTabs.vault).toMatch(/[\u0900-\u097F]/);
  });

  test("Citizen, Advocate, and Admin workspace navigations return localized EN and HI items", () => {
    const citizenEn = getCitizenWorkspaceNav(TRANSLATIONS.EN, 2);
    const citizenHi = getCitizenWorkspaceNav(TRANSLATIONS.HI, 2);
    expect(citizenEn).toHaveLength(14);
    expect(citizenHi).toHaveLength(14);
    expect(citizenHi.every((item) => /[\u0900-\u097F]/.test(item.label))).toBe(true);
    expect(citizenHi.every((item) => Boolean(item.group && /[\u0900-\u097F]/.test(item.group)))).toBe(true);

    const advocateEn = getAdvocateWorkspaceNav(TRANSLATIONS.EN, { pendingRequests: 1 });
    const advocateHi = getAdvocateWorkspaceNav(TRANSLATIONS.HI, { pendingRequests: 1 });
    expect(advocateEn).toHaveLength(10);
    expect(advocateHi).toHaveLength(10);
    expect(advocateHi.every((item) => /[\u0900-\u097F]/.test(item.label))).toBe(true);
    expect(advocateHi.every((item) => Boolean(item.group && /[\u0900-\u097F]/.test(item.group)))).toBe(true);

    const adminEn = getAdminWorkspaceNav("EN", { lawyers: 3 });
    const adminHi = getAdminWorkspaceNav("HI", { lawyers: 3 });
    expect(adminEn).toHaveLength(10);
    expect(adminHi).toHaveLength(10);
    expect(adminHi.every((item) => /[\u0900-\u097F]/.test(item.label))).toBe(true);
    expect(adminHi.every((item) => Boolean(item.group && /[\u0900-\u097F]/.test(item.group)))).toBe(true);
  });

  test("Friendly error messages and OAuth recovery render natural Hindi and strip internal secrets", () => {
    const cancelledHi = getOAuthErrorMessage("cancelled", "HI");
    expect(cancelledHi).toMatch(/रद्द कर दिया गया/);

    const existsEn = getOAuthErrorMessage("account_exists", "EN");
    expect(existsEn).toMatch(/already exists/i);

    const leakedErr = new Error(
      "Uncaught Error: RESEND_API_KEY missing in /var/task/convex/accounts.ts for convex scrypt",
    );
    const structuredHi = toStructuredFriendlyError(leakedErr, { lang: "HI" });
    expect(structuredHi.title).toMatch(/सेवा अस्थायी रूप से अनुपलब्ध/);
    expect(structuredHi.message).not.toMatch(/RESEND_API_KEY|scrypt|convex/i);
    expect(scrubInternalDetails(leakedErr.message)).not.toMatch(/RESEND_API_KEY|scrypt|\bconvex\b/i);
  });
});
