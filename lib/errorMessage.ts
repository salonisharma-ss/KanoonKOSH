export type ErrorLang = "EN" | "HI";

export interface FriendlyErrorInfo {
  title: string;
  message: string;
  nextStep: string;
  code: string;
  retryable: boolean;
  referenceId?: string;
}

const SENSITIVE_ENV_OR_INTERNAL_PATTERNS = [
  /RESEND_API_KEY/gi,
  /TWILIO_[A-Z0-9_]+/gi,
  /RAZORPAY_[A-Z0-9_]+/gi,
  /GROQ_API_KEY/gi,
  /GEMINI_[A-Z0-9_]+/gi,
  /AUTH_GOOGLE_[A-Z0-9_]+/gi,
  /ADMIN_ACCESS_KEY/gi,
  /SENTRY_DSN/gi,
  /BACKUP_[A-Z0-9_]+/gi,
  /RATE_LIMIT_SHARED_SECRET/gi,
  /OTP_PROVIDER_ENABLED/gi,
  /NEXT_PUBLIC_[A-Z0-9_]+/gi,
  /CONVEX_[A-Z0-9_]+/gi,
  /\b(?:eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+)\b/g, // JWT tokens
  /\b(?:re_[A-Za-z0-9_]{8,}|rzp_(?:live|test)_[A-Za-z0-9]{6,}|gsk_[A-Za-z0-9]{8,}|AIza[A-Za-z0-9_-]{16,})\b/g,
  /(?:[A-Za-z]:)?(?:\/|\\)(?:Users|home|var|srv|app|convex|node_modules)(?:\/|\\)[^\s:'")]+/g,
  /at\s+[A-Za-z0-9_$.]+\s+\([^)]+\)/g,
];

function extractReferenceId(raw: string): string | undefined {
  const m = raw.match(/\[Request ID:\s*([^\]]+)\]/i);
  if (m && m[1]) {
    return `REF-${m[1].trim().slice(0, 10).toUpperCase()}`;
  }
  return undefined;
}

export function scrubInternalDetails(text: string): string {
  let clean = text;
  for (const re of SENSITIVE_ENV_OR_INTERNAL_PATTERNS) {
    clean = clean.replace(re, "");
  }
  clean = clean
    .replace(/\[Request ID:[^\]]+\]\s*/gi, "")
    .replace(/Server Error\s*/gi, "")
    .replace(/Uncaught Error:\s*/gi, "")
    .replace(/Called by client.*$/is, "")
    .replace(/at handler.*$/is, "")
    .replace(/\bconvex(?:-dev)?\b/gi, "KanoonKOSH")
    .replace(/\b(?:resend|twilio|lucia|scrypt|pbkdf2)\b/gi, "verification service")
    .replace(/\s{2,}/g, " ")
    .trim();
  return clean;
}

export function getOAuthErrorMessage(code?: string | null, lang: ErrorLang = "EN"): string | null {
  if (!code) return null;
  const hi = lang === "HI";
  switch (code) {
    case "cancelled":
    case "access_denied":
      return hi
        ? "Google लॉगिन रद्द कर दिया गया। आपके खाते में कोई बदलाव नहीं हुआ है।"
        : "Google sign-in was cancelled. No changes were made to your account.";
    case "account_exists":
      return hi
        ? "इस ईमेल से पहले से एक खाता मौजूद है। कृपया पासवर्ड से लॉगिन करें या दोबारा Google से साइन इन करें।"
        : "An account with this email already exists. Please sign in with Google again or use your email and password.";
    case "email_unverified":
      return hi
        ? "साइन इन करने से पहले आपके Google खाते का मुख्य ईमेल सत्यापित होना आवश्यक है।"
        : "Your Google account must have a verified primary email address before signing in.";
    case "invalid_callback":
      return hi
        ? "Google साइन-इन लिंक अमान्य या समाप्त हो गया है। कृपया दोबारा प्रयास करें।"
        : "Your Google sign-in verification link is missing, invalid, or expired. Please try again.";
    case "provider_error":
    case "callback_failed":
    default:
      return hi
        ? "अभी Google लॉगिन पूरा नहीं हो सका। कृपया दोबारा प्रयास करें या ईमेल व पासवर्ड का उपयोग करें।"
        : "Unable to complete Google sign-in right now. Please try again or use your email and password.";
  }
}

export function toStructuredFriendlyError(
  error: unknown,
  opts?: { lang?: ErrorLang; fallback?: string },
): FriendlyErrorInfo {
  const lang: ErrorLang = opts?.lang === "HI" ? "HI" : "EN";
  const hi = lang === "HI";
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  const lower = raw.toLowerCase();
  const referenceId = raw ? extractReferenceId(raw) : undefined;

  if (!raw.trim()) {
    return {
      title: hi ? "अनुरोध पूरा नहीं हो सका" : "Action Could Not Be Completed",
      message:
        opts?.fallback ||
        (hi
          ? "हम इस समय आपका अनुरोध पूरा नहीं कर सके।"
          : "Something went wrong while completing your request."),
      nextStep: hi
        ? "कृपया कुछ सेकंड बाद फिर प्रयास करें।"
        : "Please try again in a moment.",
      code: "UNKNOWN",
      retryable: true,
      referenceId,
    };
  }

  // 1. Environment / Missing API Credentials / Unconfigured Service
  if (
    /missing|not configured|api_key|api key|webhook secret|dsn|provider.*disabled|unavailable service/i.test(
      raw,
    ) &&
    /(?:key|secret|resend|twilio|razorpay|groq|gemini|google|sentry|backup|admin_access_key|provider)/i.test(
      raw,
    )
  ) {
    return {
      title: hi ? "सेवा अस्थायी रूप से अनुपलब्ध है" : "Service Temporarily Unavailable",
      message: hi
        ? "हम इस समय यह कार्य पूरा नहीं कर सके। आपकी सुरक्षित जानकारी में कोई बदलाव नहीं किया गया है।"
        : "We couldn't complete this action right now. Please try again later.",
      nextStep: hi
        ? "थोड़ी देर बाद पुनः प्रयास करें या उपलब्ध विकल्प का उपयोग करें।"
        : "Please wait a short while and retry, or contact support if the issue persists.",
      code: "SERVICE_UNCONFIGURED",
      retryable: true,
      referenceId,
    };
  }

  // 2. Authentication, Credentials & Rate Lockout
  if (lower.includes("invalid credentials") || lower.includes("invalidsecret")) {
    return {
      title: hi ? "गलत ईमेल या पासवर्ड" : "Incorrect Email or Password",
      message: hi
        ? "दर्ज किया गया ईमेल या पासवर्ड मेल नहीं खा रहा है।"
        : "The email address or password you entered did not match our records.",
      nextStep: hi
        ? "अपना ईमेल व पासवर्ड जांचें, 'Forgot Password' उपयोग करें, या Google से लॉगिन करें।"
        : "Check your spelling, use 'Forgot Password', or sign in with Google.",
      code: "INVALID_CREDENTIALS",
      retryable: false,
      referenceId,
    };
  }

  if (lower.includes("too many") || lower.includes("rate limit") || lower.includes("wait ")) {
    return {
      title: hi ? "कृपया थोड़ा रुककर प्रयास करें" : "Too Many Attempts",
      message: hi
        ? "सुरक्षा के कारण इस क्रिया को थोड़ी देर के लिए रोका गया है।"
        : "For your account's security, please pause briefly before trying again.",
      nextStep: hi
        ? "कृपया कुछ मिनट प्रतीक्षा करें और फिर दोबारा प्रयास करें।"
        : "Wait a few minutes and retry cleanly.",
      code: "RATE_LIMITED",
      retryable: true,
      referenceId,
    };
  }

  if (lower.includes("role mismatch")) {
    return {
      title: hi ? "गलत पोर्टल चुना गया" : "Wrong Login Portal Selected",
      message: scrubInternalDetails(raw),
      nextStep: hi
        ? "ऊपर दिए गए सही टैब (Client या Lawyer / Advocate) पर स्विच करके लॉगिन करें।"
        : "Switch to the matching portal tab above (Client or Lawyer / Advocate) and sign in.",
      code: "ROLE_MISMATCH",
      retryable: false,
      referenceId,
    };
  }

  if (lower.includes("email_account_exists_link_required")) {
    return {
      title: hi ? "खाता पहले से मौजूद है" : "Account Already Exists",
      message: hi
        ? "इस ईमेल से खाता पहले से पंजीकृत है।"
        : "An account with this email is already registered.",
      nextStep: hi
        ? "ईमेल और पासवर्ड से लॉगिन करें या Google साइन-इन दोबारा आज़माएं।"
        : "Sign in with your email and password or retry Google Sign-In.",
      code: "ACCOUNT_EXISTS",
      retryable: true,
      referenceId,
    };
  }

  if (lower.includes("google_email_unverified")) {
    return {
      title: hi ? "Google ईमेल सत्यापित नहीं है" : "Google Email Not Verified",
      message: hi
        ? "इस खाते का मुख्य Google ईमेल अभी सत्यापित नहीं है।"
        : "Your Google account must have a verified primary email address before signing in.",
      nextStep: hi
        ? "कृपया सत्यापित Gmail खाते से साइन इन करें।"
        : "Please sign in with a verified Google email address.",
      code: "GOOGLE_EMAIL_UNVERIFIED",
      retryable: false,
      referenceId,
    };
  }

  if (
    lower.includes("not authenticated") ||
    lower.includes("unauthenticated") ||
    lower.includes("session expired")
  ) {
    return {
      title: hi ? "सत्र समाप्त हो गया है" : "Session Expired",
      message: hi
        ? "सुरक्षा के कारण आपका लॉगिन सत्र समाप्त हो गया है।"
        : "Your sign-in session has expired or you are signed out.",
      nextStep: hi
        ? "जारी रखने के लिए कृपया फिर से लॉगिन करें।"
        : "Please sign in again to continue your work.",
      code: "SESSION_EXPIRED",
      retryable: false,
      referenceId,
    };
  }

  if (lower.includes("forbidden") || lower.includes("unauthorized") || lower.includes("permission")) {
    return {
      title: hi ? "अनुमति उपलब्ध नहीं है" : "Access Restricted",
      message: hi
        ? "आपके खाते के पास इस अनुभाग या कार्रवाई की अनुमति नहीं है।"
        : "Your current account role does not have permission for this action.",
      nextStep: hi
        ? "सुनिश्चित करें कि आप सही खाते (Client, Advocate, या Admin) से लॉगिन हैं।"
        : "Verify that you are signed in to the authorized account or contact your workspace admin.",
      code: "FORBIDDEN",
      retryable: false,
      referenceId,
    };
  }

  // 3. Subscription Quotas
  if (lower.includes("quota") || lower.includes("limit reached") || lower.includes("seat limit")) {
    return {
      title: hi ? "मासिक उपयोग सीमा पूरी हुई" : "Plan Allowance Reached",
      message: scrubInternalDetails(raw) || (hi
        ? "आपके वर्तमान प्लान की मासिक उपयोग सीमा पूरी हो चुकी है। आपके पुराने दस्तावेज़ और केस सुरक्षित हैं।"
        : "You have reached your current plan allowance. All existing documents and cases remain accessible."),
      nextStep: hi
        ? "नया विश्लेषण या सीट बढ़ाने के लिए Billing & Plans में जाकर प्लान अपग्रेड करें।"
        : "Open Billing & Plans or Pricing to upgrade your plan allowance.",
      code: "QUOTA_REACHED",
      retryable: false,
      referenceId,
    };
  }

  // 4. Document Upload / Extraction / OCR
  if (
    lower.includes("file") ||
    lower.includes("pdf") ||
    lower.includes("ocr") ||
    lower.includes("executable") ||
    lower.includes("415") ||
    lower.includes("413") ||
    lower.includes("too large") ||
    lower.includes("could not detect readable text")
  ) {
    const cleanDoc = scrubInternalDetails(raw);
    return {
      title: hi ? "दस्तावेज़ पढ़ा नहीं जा सका" : "Document Could Not Be Processed",
      message:
        cleanDoc && cleanDoc.length <= 200
          ? cleanDoc
          : hi
            ? "अपलोड की गई फ़ाइल पढ़ी नहीं जा सकी या आकार सीमा से अधिक है।"
            : "The uploaded file could not be read or exceeds allowed size limits.",
      nextStep: hi
        ? "स्पष्ट PDF (अधिकतम 1,000 पृष्ठ), DOCX, TXT या स्पष्ट फ़ोटो अपलोड करें, या स्कैन की गई फ़ाइल को OCR कतार में डालें।"
        : "Try a clearer PDF (up to 1,000 pages), DOCX, TXT, or use the Scanned-PDF OCR Queue.",
      code: "DOCUMENT_ERROR",
      retryable: true,
      referenceId,
    };
  }

  // 5. Network / Timeout
  if (
    lower.includes("network") ||
    lower.includes("failed to fetch") ||
    lower.includes("websocket") ||
    lower.includes("timeout") ||
    lower.includes("timed out")
  ) {
    return {
      title: hi ? "कनेक्शन की समस्या" : "Connection Interrupted",
      message: hi
        ? "अभी KanoonKOSH सर्वर से संपर्क करने में समस्या आ रही है।"
        : "Unable to reach KanoonKOSH services right now.",
      nextStep: hi
        ? "कृपया अपना इंटरनेट कनेक्शन जांचें और दोबारा प्रयास करें।"
        : "Check your internet connection and tap Try Again.",
      code: "NETWORK_ERROR",
      retryable: true,
      referenceId,
    };
  }

  if (
    lower.includes("already exists") ||
    lower.includes("already registered") ||
    lower.includes("account exists")
  ) {
    return {
      title: hi ? "खाता पहले से पंजीकृत है" : "Account Already Registered",
      message: hi
        ? "इस ईमेल पते के साथ पहले से एक खाता बना हुआ है।"
        : "An account with this email already exists.",
      nextStep: hi
        ? "लॉगिन पृष्ठ पर जाएं या 'Forgot Password' का उपयोग करें।"
        : "Sign in on the Login page or use Forgot Password.",
      code: "DUPLICATE_ACCOUNT",
      retryable: false,
      referenceId,
    };
  }

  // 6. Generic fallback scrubbing ALL internal traces / keys / database jargon
  const cleaned = scrubInternalDetails(raw);
  const looksInternalOrTooLong =
    !cleaned ||
    cleaned.length > 210 ||
    /mutation failed|internal server error|validationerror|argument|validator|table|index\s+`?by_|stack/i.test(
      raw,
    );

  if (looksInternalOrTooLong) {
    return {
      title: hi ? "कुछ तकनीकी त्रुटि हुई" : "Something Went Wrong",
      message:
        opts?.fallback ||
        (hi
          ? "जानकारी सहेजते या प्रोसेस करते समय समस्या आई। आपका पिछला डेटा जानबूझकर नहीं हटाया गया है।"
          : "Something went wrong while completing your request. Please try again."),
      nextStep: hi
        ? "कृपया दोबारा प्रयास करें। समस्या बनी रहने पर संदर्भ कोड के साथ सहायता लें।"
        : "Please try again in a moment, or share the reference code with support if it continues.",
      code: "INTERNAL_SANITIZED",
      retryable: true,
      referenceId,
    };
  }

  return {
    title: hi ? "सूचना" : "Request Notice",
    message: cleaned,
    nextStep: hi
      ? "कृपया विवरण जांचकर पुनः प्रयास करें।"
      : "Please review your details and try again.",
    code: "USER_ACTION_NEEDED",
    retryable: true,
    referenceId,
  };
}

export function toUserFriendlyError(
  error: unknown,
  fallback = "Something went wrong while completing your request. Please try again.",
  lang: ErrorLang = "EN",
): string {
  const info = toStructuredFriendlyError(error, { lang, fallback });
  return info.message;
}
