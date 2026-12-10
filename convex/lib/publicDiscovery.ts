import { fnv1a } from "./hash";

export const OUTDATED_RECORD_THRESHOLD_MS = 180 * 24 * 60 * 60 * 1000;

export interface RawPublicAdvocateInput {
  fullName: string;
  state: string;
  city: string;
  courts?: string[];
  practiceAreas?: string[];
  enrolmentNo?: string;
  publicAddress?: string;
  publicPhone?: string;
  publicEmail?: string;
  originalListingUrl?: string;
  lastUpdatedAt?: number;
}

export interface NormalizedPublicAdvocate {
  fullName: string;
  normalizedName: string;
  state: string;
  city: string;
  courts: string[];
  practiceAreas: string[];
  enrolmentNo?: string;
  publicAddress?: string;
  publicPhone?: string;
  publicEmail?: string;
  originalListingUrl?: string;
  contentHash: string;
  lastUpdatedAt: number;
}

export function normalizePersonName(name: string): string {
  return name
    .replace(/\b(adv\.?|advocate|mr\.?|mrs\.?|ms\.?|dr\.?|shri|smt\.?)\b/gi, " ")
    .replace(/[^a-z0-9\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function normalizeEnrolmentNo(enrolmentNo?: string): string | undefined {
  const clean = enrolmentNo?.trim().toUpperCase().replace(/\s+/g, "");
  return clean && clean.length >= 3 ? clean : undefined;
}

function dedupeStrings(items?: string[]): string[] {
  if (!items) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = item.trim();
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

export function normalizePublicAdvocateRecord(
  raw: RawPublicAdvocateInput,
  nowMs: number = Date.now(),
): NormalizedPublicAdvocate {
  const fullName = raw.fullName.replace(/\s+/g, " ").trim();
  const normalizedName = normalizePersonName(fullName);
  const state = raw.state.replace(/\s+/g, " ").trim();
  const city = raw.city.replace(/\s+/g, " ").trim();
  const courts = dedupeStrings(raw.courts);
  const practiceAreas = dedupeStrings(raw.practiceAreas);
  const enrolmentNo = normalizeEnrolmentNo(raw.enrolmentNo);
  const publicAddress = raw.publicAddress?.replace(/\s+/g, " ").trim() || undefined;
  const publicPhone = raw.publicPhone?.trim() || undefined;
  const publicEmail = raw.publicEmail?.trim().toLowerCase() || undefined;
  const originalListingUrl = raw.originalListingUrl?.trim() || undefined;

  const contentHash = fnv1a(
    JSON.stringify({
      normalizedName,
      state: state.toLowerCase(),
      city: city.toLowerCase(),
      enrolmentNo: enrolmentNo ?? "",
      courts: courts.map((c) => c.toLowerCase()),
      practiceAreas: practiceAreas.map((p) => p.toLowerCase()),
      publicAddress: publicAddress?.toLowerCase() ?? "",
      publicPhone: publicPhone ?? "",
      publicEmail: publicEmail ?? "",
    }),
  );

  return {
    fullName,
    normalizedName,
    state,
    city,
    courts,
    practiceAreas,
    enrolmentNo,
    publicAddress,
    publicPhone,
    publicEmail,
    originalListingUrl,
    contentHash,
    lastUpdatedAt: raw.lastUpdatedAt ?? nowMs,
  };
}

export function isRecordOutdated(lastUpdatedAt: number, nowMs: number = Date.now()): boolean {
  return nowMs - lastUpdatedAt > OUTDATED_RECORD_THRESHOLD_MS;
}

export function classifyReliability(score: number): "high" | "medium" | "low" {
  if (score >= 80) return "high";
  if (score >= 50) return "medium";
  return "low";
}

export interface DuplicateCandidate {
  _id?: string;
  normalizedName: string;
  city: string;
  state: string;
  enrolmentNo?: string;
  status?: string;
}

export function detectDuplicatePublicListing<T extends DuplicateCandidate>(
  candidate: Pick<NormalizedPublicAdvocate, "normalizedName" | "city" | "state" | "enrolmentNo">,
  existingRecords: T[],
): T | null {
  const candEnrol = normalizeEnrolmentNo(candidate.enrolmentNo);
  const candCity = candidate.city.trim().toLowerCase();
  const candState = candidate.state.trim().toLowerCase();

  for (const existing of existingRecords) {
    if (existing.status === "removed") continue;
    const existEnrol = normalizeEnrolmentNo(existing.enrolmentNo);
    if (candEnrol && existEnrol && candEnrol === existEnrol) {
      return existing;
    }
    if (
      candidate.normalizedName &&
      candidate.normalizedName === existing.normalizedName &&
      candState === existing.state.trim().toLowerCase() &&
      candCity === existing.city.trim().toLowerCase()
    ) {
      return existing;
    }
  }
  return null;
}

export function parseApprovedSourcePayload(
  payloadText: string,
  defaults: { state: string; city?: string },
): { records: RawPublicAdvocateInput[]; errors: string[] } {
  const trimmed = payloadText.trim();
  if (!trimmed) return { records: [], errors: ["Empty source payload."] };

  const records: RawPublicAdvocateInput[] = [];
  const errors: string[] = [];

  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.records)
          ? parsed.records
          : Array.isArray(parsed?.advocates)
            ? parsed.advocates
            : [];
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const fullName = String(item?.fullName || item?.name || "").trim();
        const city = String(item?.city || defaults.city || "").trim();
        const state = String(item?.state || defaults.state || "").trim();
        if (!fullName || !state || !city) {
          errors.push(`Row ${i + 1}: missing required fullName, state, or city.`);
          continue;
        }
        records.push({
          fullName,
          state,
          city,
          courts: Array.isArray(item.courts)
            ? item.courts.map(String)
            : typeof item.court === "string"
              ? item.court.split(";")
              : [],
          practiceAreas: Array.isArray(item.practiceAreas)
            ? item.practiceAreas.map(String)
            : typeof item.practiceAreas === "string"
              ? item.practiceAreas.split(";")
              : [],
          enrolmentNo: item.enrolmentNo ? String(item.enrolmentNo) : undefined,
          publicAddress: item.publicAddress ? String(item.publicAddress) : undefined,
          publicPhone: item.publicPhone ? String(item.publicPhone) : undefined,
          publicEmail: item.publicEmail ? String(item.publicEmail) : undefined,
          originalListingUrl: item.originalListingUrl ? String(item.originalListingUrl) : undefined,
          lastUpdatedAt: typeof item.lastUpdatedAt === "number" ? item.lastUpdatedAt : undefined,
        });
      }
      return { records, errors };
    } catch {
      return { records: [], errors: ["Invalid JSON payload from approved source."] };
    }
  }

  // Pipe-delimited fallback: fullName | state | city | enrolmentNo | courts(;) | practiceAreas(;) | publicAddress | publicPhone | originalListingUrl
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith("#"));
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split("|").map((p) => p.trim());
    const [fullName, state, city, enrolmentNo, courtsStr, areasStr, publicAddress, publicPhone, originalListingUrl] =
      parts;
    if (!fullName || !(state || defaults.state) || !(city || defaults.city)) {
      errors.push(`Line ${i + 1}: expected fullName | state | city.`);
      continue;
    }
    records.push({
      fullName,
      state: state || defaults.state,
      city: city || defaults.city || "Delhi",
      enrolmentNo: enrolmentNo || undefined,
      courts: courtsStr ? courtsStr.split(";") : [],
      practiceAreas: areasStr ? areasStr.split(";") : [],
      publicAddress: publicAddress || undefined,
      publicPhone: publicPhone || undefined,
      originalListingUrl: originalListingUrl || undefined,
    });
  }
  return { records, errors };
}
