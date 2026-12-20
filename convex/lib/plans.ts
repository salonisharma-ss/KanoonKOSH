export type CanonicalPlanId = "free" | "professional" | "enterprise";
export type BillingInterval = "monthly" | "annual";

export interface PlanQuotas {
  aiQueriesPerMonth: number;
  docAnalysesPerMonth: number;
  researchOpsPerMonth: number;
  multiDocOpsPerMonth: number;
  ocrPagesPerMonth: number;
  storageMb: number;
  seatLimit: number;
}

export interface PlanDefinition {
  id: CanonicalPlanId;
  firmPlanAlias: "basic" | "professional" | "enterprise";
  name: string;
  tagline: string;
  badge?: string;
  /** Indicative configurable base price in INR paise before owner override / tax. 0 for Free. */
  monthlyInrPaise: number;
  annualInrPaise: number;
  trialDays: number;
  isConfigurableDraftRate: boolean;
  quotas: PlanQuotas;
  features: {
    priorityOcrQueue: boolean;
    firmBillingAndSeats: boolean;
    auditLogsExport: boolean;
    dedicatedDraftingStudio: boolean;
    judgmentCompareAndMultiDoc: boolean;
  };
  highlights: string[];
}

export interface TaxSettings {
  gstEnabled: boolean;
  gstRatePercent: number;
  sacCode: string;
  sellerLegalName: string;
  sellerGstin: string;
  sellerAddress: string;
  sellerStateCode: string;
  ownerApprovedPricing: boolean;
}

export const DEFAULT_TAX_SETTINGS: TaxSettings = {
  gstEnabled: true,
  gstRatePercent: 18,
  sacCode: "998314",
  sellerLegalName: "KanoonKOSH LegalTech SaaS (Configurable Legal Entity)",
  sellerGstin: "CONFIG_PENDING_GSTIN",
  sellerAddress: "India (Update Registered Address in Admin Billing Settings)",
  sellerStateCode: "07",
  ownerApprovedPricing: false,
};

/**
 * Centralized, configurable plan catalogue.
 * Commercial pricing and quotas stay configurable via `SAAS_PLAN_OVERRIDES` env JSON
 * or Admin `planCatalogueConfigs` DB records until final business-model sign-off.
 */
export const BASE_PLAN_CATALOGUE: Record<CanonicalPlanId, PlanDefinition> = {
  free: {
    id: "free",
    firmPlanAlias: "basic",
    name: "Starter / Free",
    tagline: "For everyday citizens and solo advocates evaluating core AI & case tracking",
    monthlyInrPaise: 0,
    annualInrPaise: 0,
    trialDays: 0,
    isConfigurableDraftRate: false,
    quotas: {
      aiQueriesPerMonth: 25,
      docAnalysesPerMonth: 10,
      researchOpsPerMonth: 10,
      multiDocOpsPerMonth: 5,
      ocrPagesPerMonth: 15,
      storageMb: 250,
      seatLimit: 3,
    },
    features: {
      priorityOcrQueue: false,
      firmBillingAndSeats: false,
      auditLogsExport: false,
      dedicatedDraftingStudio: true,
      judgmentCompareAndMultiDoc: true,
    },
    highlights: [
      "Bilingual EN ↔ HI Legal AI Assistant (monthly quota)",
      "Document Summarizer (up to 1,000-page PDF extraction)",
      "Citizen Cases, Hearing Calendar & Document Vault",
      "Advocate CRM & up to 3 firm seats",
      "Verified Marketplace Discovery & 2FA Security",
    ],
  },
  professional: {
    id: "professional",
    firmPlanAlias: "professional",
    name: "Professional Chambers",
    tagline: "For practicing Indian advocates and boutique chambers needing high-volume AI & drafting",
    badge: "Most Popular",
    monthlyInrPaise: 149900,
    annualInrPaise: 1439000,
    trialDays: 7,
    isConfigurableDraftRate: true,
    quotas: {
      aiQueriesPerMonth: 300,
      docAnalysesPerMonth: 100,
      researchOpsPerMonth: 150,
      multiDocOpsPerMonth: 40,
      ocrPagesPerMonth: 300,
      storageMb: 5120,
      seatLimit: 10,
    },
    features: {
      priorityOcrQueue: true,
      firmBillingAndSeats: true,
      auditLogsExport: true,
      dedicatedDraftingStudio: true,
      judgmentCompareAndMultiDoc: true,
    },
    highlights: [
      "High-volume Citation-Locked Precedent Research & Memos",
      "Legal Drafting Studio with Version History & Clause Library",
      "Background OCR Queue for large scanned court filings",
      "Multi-seat Chambers CRM & Client Portal (up to 10 seats)",
      "GST-ready Practice Invoices & Time Tracking",
    ],
  },
  enterprise: {
    id: "enterprise",
    firmPlanAlias: "enterprise",
    name: "Law Firm / Enterprise",
    tagline: "For multi-partner law firms requiring organization-wide governance, audit & scale",
    badge: "Law Firm SaaS",
    monthlyInrPaise: 499900,
    annualInrPaise: 4799000,
    trialDays: 14,
    isConfigurableDraftRate: true,
    quotas: {
      aiQueriesPerMonth: 2500,
      docAnalysesPerMonth: 800,
      researchOpsPerMonth: 1000,
      multiDocOpsPerMonth: 300,
      ocrPagesPerMonth: 2500,
      storageMb: 51200,
      seatLimit: 50,
    },
    features: {
      priorityOcrQueue: true,
      firmBillingAndSeats: true,
      auditLogsExport: true,
      dedicatedDraftingStudio: true,
      judgmentCompareAndMultiDoc: true,
    },
    highlights: [
      "Up to 50 advocate seats with formal invitations & RBAC",
      "Priority Background OCR Pipeline & 50 GB Document Storage",
      "Full Firm Activity Audit Trail & Workload Analytics",
      "Organization-scoped Shared Research Memos & DMS",
      "Dedicated GST Billing & Priority Support SLA",
    ],
  },
};

export function normalizePlanId(rawPlan?: string | null): CanonicalPlanId {
  const lower = (rawPlan || "").trim().toLowerCase();
  if (lower === "enterprise") return "enterprise";
  if (lower === "professional" || lower === "pro") return "professional";
  return "free";
}

export function mapPlanToFirmPlanAlias(
  planId: CanonicalPlanId,
): "basic" | "professional" | "enterprise" {
  return BASE_PLAN_CATALOGUE[planId].firmPlanAlias;
}

export function resolvePlanDefinition(
  planId: CanonicalPlanId,
  override?: Partial<{
    name: string;
    monthlyInrPaise: number;
    annualInrPaise: number;
    trialDays: number;
    aiQueriesPerMonth: number;
    docAnalysesPerMonth: number;
    researchOpsPerMonth: number;
    multiDocOpsPerMonth: number;
    ocrPagesPerMonth: number;
    storageMb: number;
    seatLimit: number;
    ownerApproved: boolean;
  }> | null,
): PlanDefinition {
  const base = BASE_PLAN_CATALOGUE[planId];
  let merged: PlanDefinition = {
    ...base,
    quotas: { ...base.quotas },
    features: { ...base.features },
  };

  if (typeof process !== "undefined" && process.env?.SAAS_PLAN_OVERRIDES) {
    try {
      const envParsed = JSON.parse(process.env.SAAS_PLAN_OVERRIDES) as Record<string, any>;
      const planOv = envParsed?.[planId];
      if (planOv && typeof planOv === "object") {
        merged = {
          ...merged,
          monthlyInrPaise: Number(planOv.monthlyInrPaise ?? merged.monthlyInrPaise),
          annualInrPaise: Number(planOv.annualInrPaise ?? merged.annualInrPaise),
          trialDays: Number(planOv.trialDays ?? merged.trialDays),
          isConfigurableDraftRate:
            typeof planOv.ownerApproved === "boolean"
              ? !planOv.ownerApproved
              : merged.isConfigurableDraftRate,
          quotas: {
            ...merged.quotas,
            ...(planOv.quotas || {}),
          },
        };
      }
    } catch {
      // Ignore malformed env JSON and keep safe defaults
    }
  }

  if (override) {
    merged = {
      ...merged,
      name: override.name?.trim() || merged.name,
      monthlyInrPaise: override.monthlyInrPaise ?? merged.monthlyInrPaise,
      annualInrPaise: override.annualInrPaise ?? merged.annualInrPaise,
      trialDays: override.trialDays ?? merged.trialDays,
      isConfigurableDraftRate:
        override.ownerApproved !== undefined
          ? !override.ownerApproved
          : merged.isConfigurableDraftRate,
      quotas: {
        aiQueriesPerMonth: override.aiQueriesPerMonth ?? merged.quotas.aiQueriesPerMonth,
        docAnalysesPerMonth: override.docAnalysesPerMonth ?? merged.quotas.docAnalysesPerMonth,
        researchOpsPerMonth: override.researchOpsPerMonth ?? merged.quotas.researchOpsPerMonth,
        multiDocOpsPerMonth: override.multiDocOpsPerMonth ?? merged.quotas.multiDocOpsPerMonth,
        ocrPagesPerMonth: override.ocrPagesPerMonth ?? merged.quotas.ocrPagesPerMonth,
        storageMb: override.storageMb ?? merged.quotas.storageMb,
        seatLimit: override.seatLimit ?? merged.quotas.seatLimit,
      },
    };
  }

  return merged;
}

export function computeCheckoutTotals(args: {
  baseAmountPaise: number;
  taxSettings: TaxSettings;
  customerGstin?: string;
}): {
  taxablePaise: number;
  gstPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
  taxRatePercent: number;
} {
  const taxablePaise = Math.max(0, Math.round(args.baseAmountPaise));
  if (!args.taxSettings.gstEnabled || taxablePaise === 0 || args.taxSettings.gstRatePercent <= 0) {
    return {
      taxablePaise,
      gstPaise: 0,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalPaise: taxablePaise,
      taxRatePercent: 0,
    };
  }

  const rate = args.taxSettings.gstRatePercent;
  const gstPaise = Math.round((taxablePaise * rate) / 100);
  const custState = args.customerGstin?.trim().slice(0, 2);
  const isInterState =
    Boolean(custState) &&
    /^\d{2}$/.test(custState || "") &&
    custState !== args.taxSettings.sellerStateCode;

  const cgstPaise = isInterState ? 0 : Math.floor(gstPaise / 2);
  const sgstPaise = isInterState ? 0 : gstPaise - cgstPaise;
  const igstPaise = isInterState ? gstPaise : 0;

  return {
    taxablePaise,
    gstPaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalPaise: taxablePaise + gstPaise,
    taxRatePercent: rate,
  };
}

export function currentBillingPeriodKey(now = Date.now()): string {
  const d = new Date(now);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function formatInrFromPaise(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
