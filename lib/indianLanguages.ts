export interface SupportedIndianLanguage {
  code: string;
  legacyCode?: "EN" | "HI" | "BOTH";
  name: string;
  nativeName: string;
  bcp47: string;
  rtl?: boolean;
  offlineFallbackSupported: boolean;
  scriptRegex?: RegExp;
}

export const INDIAN_SUMMARY_LANGUAGES: SupportedIndianLanguage[] = [
  {
    code: "en",
    legacyCode: "EN",
    name: "English",
    nativeName: "English",
    bcp47: "en-IN",
    offlineFallbackSupported: true,
  },
  {
    code: "hi",
    legacyCode: "HI",
    name: "Hindi",
    nativeName: "हिन्दी",
    bcp47: "hi-IN",
    offlineFallbackSupported: true,
    scriptRegex: /[\u0900-\u097F]/,
  },
  {
    code: "en+hi",
    legacyCode: "BOTH",
    name: "Bilingual (English + Hindi)",
    nativeName: "English + हिन्दी",
    bcp47: "en-IN",
    offlineFallbackSupported: true,
    scriptRegex: /[\u0900-\u097F]/,
  },
  {
    code: "bn",
    name: "Bengali",
    nativeName: "বাংলা",
    bcp47: "bn-IN",
    offlineFallbackSupported: false,
    scriptRegex: /[\u0980-\u09FF]/,
  },
  {
    code: "ta",
    name: "Tamil",
    nativeName: "தமிழ்",
    bcp47: "ta-IN",
    offlineFallbackSupported: false,
    scriptRegex: /[\u0B80-\u0BFF]/,
  },
  {
    code: "te",
    name: "Telugu",
    nativeName: "తెలుగు",
    bcp47: "te-IN",
    offlineFallbackSupported: false,
    scriptRegex: /[\u0C00-\u0C7F]/,
  },
  {
    code: "mr",
    name: "Marathi",
    nativeName: "मराठी",
    bcp47: "mr-IN",
    offlineFallbackSupported: false,
    scriptRegex: /[\u0900-\u097F]/,
  },
  {
    code: "gu",
    name: "Gujarati",
    nativeName: "ગુજરાતી",
    bcp47: "gu-IN",
    offlineFallbackSupported: false,
    scriptRegex: /[\u0A80-\u0AFF]/,
  },
  {
    code: "kn",
    name: "Kannada",
    nativeName: "ಕನ್ನಡ",
    bcp47: "kn-IN",
    offlineFallbackSupported: false,
    scriptRegex: /[\u0C80-\u0CFF]/,
  },
  {
    code: "ml",
    name: "Malayalam",
    nativeName: "മലയാളം",
    bcp47: "ml-IN",
    offlineFallbackSupported: false,
    scriptRegex: /[\u0D00-\u0D7F]/,
  },
  {
    code: "pa",
    name: "Punjabi",
    nativeName: "ਪੰਜਾਬੀ",
    bcp47: "pa-IN",
    offlineFallbackSupported: false,
    scriptRegex: /[\u0A00-\u0A7F]/,
  },
  {
    code: "or",
    name: "Odia",
    nativeName: "ଓଡ଼ିଆ",
    bcp47: "or-IN",
    offlineFallbackSupported: false,
    scriptRegex: /[\u0B00-\u0B7F]/,
  },
  {
    code: "as",
    name: "Assamese",
    nativeName: "অসমীয়া",
    bcp47: "as-IN",
    offlineFallbackSupported: false,
    scriptRegex: /[\u0980-\u09FF]/,
  },
  {
    code: "ur",
    name: "Urdu",
    nativeName: "اردو",
    bcp47: "ur-IN",
    rtl: true,
    offlineFallbackSupported: false,
    scriptRegex: /[\u0600-\u06FF]/,
  },
  {
    code: "sa",
    name: "Sanskrit",
    nativeName: "संस्कृतम्",
    bcp47: "sa-IN",
    offlineFallbackSupported: false,
    scriptRegex: /[\u0900-\u097F]/,
  },
];

export function normalizeLanguageCode(raw?: string | null): string {
  const clean = (raw || "").trim();
  if (!clean) return "en";
  if (clean === "EN" || clean.toLowerCase() === "english") return "en";
  if (clean === "HI" || clean.toLowerCase() === "hindi") return "hi";
  if (clean === "BOTH" || clean.toLowerCase() === "en+hi") return "en+hi";
  const lower = clean.toLowerCase();
  const byCode = INDIAN_SUMMARY_LANGUAGES.find(
    (l) => l.code === lower || l.name.toLowerCase() === lower,
  );
  return byCode?.code ?? lower;
}

export function getLanguageMeta(raw?: string | null): SupportedIndianLanguage | null {
  const code = normalizeLanguageCode(raw);
  return INDIAN_SUMMARY_LANGUAGES.find((l) => l.code === code) ?? null;
}

/**
 * Verifies that AI output genuinely contains characters of the requested regional script
 * so we never silently label an English fallback response as Tamil/Bengali/Marathi/etc.
 */
export function hasExpectedScriptCharacters(text: string, rawCode: string): boolean {
  const meta = getLanguageMeta(rawCode);
  if (!meta) return false;
  if (meta.code === "en") return /[A-Za-z]/.test(text);
  if (!meta.scriptRegex) return true;
  const matches = text.match(new RegExp(meta.scriptRegex.source, "g")) ?? [];
  return matches.length >= 12;
}
