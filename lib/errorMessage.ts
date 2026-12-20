/**
 * Converts internal/technical errors into calm, user-friendly NyayaSetu messages
 * without exposing database, authentication provider, or server implementation details.
 */
export function getOAuthErrorMessage(code?: string | null): string | null {
  if (!code) return null;
  switch (code) {
    case "cancelled":
    case "access_denied":
      return "Google sign-in was cancelled. No changes were made to your account.";
    case "account_exists":
      return "An account with this email already exists. Please sign in with your email and password first, then link Google securely from Profile → Security.";
    case "email_unverified":
      return "Your Google account must have a verified primary email address before signing in.";
    case "invalid_callback":
      return "Your Google sign-in verification link is missing, invalid, or expired. Please try again.";
    case "provider_error":
    case "callback_failed":
      return "Unable to complete Google sign-in right now. Please try again or use your email and password.";
    default:
      return "Google authentication did not complete. Please try again.";
  }
}

export function toUserFriendlyError(
  error: unknown,
  fallback = "Something went wrong while completing your request. Please try again.",
): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  const lower = raw.toLowerCase();

  if (!raw) return fallback;

  if (lower.includes("email_account_exists_link_required")) {
    return "An account with this email already exists. Please sign in with your email and password first, then link Google from Profile → Security.";
  }
  if (lower.includes("google_email_unverified")) {
    return "Your Google account must have a verified primary email address before signing in.";
  }
  if (lower.includes("role mismatch")) {
    return raw.replace(/\[[^\]]+\]\s*/g, "").trim();
  }
  if (
    lower.includes("not authenticated") ||
    lower.includes("unauthenticated") ||
    lower.includes("session")
  ) {
    return "Your session has expired or you are signed out. Please sign in again to continue.";
  }
  if (lower.includes("forbidden")) {
    return raw
      .replace(/^.*?forbidden:\s*/i, "")
      .replace(/\s*\[[^\]]+\]/g, "")
      .trim() || "You do not have permission to view this section.";
  }
  if (
    lower.includes("already exists") ||
    lower.includes("already registered") ||
    lower.includes("account exists")
  ) {
    return "An account with this email already exists. Please sign in or use Forgot Password.";
  }
  if (lower.includes("invalid credentials") || lower.includes("invalidsecret")) {
    return "Incorrect email or password. Please check your details and try again.";
  }
  if (
    lower.includes("network") ||
    lower.includes("failed to fetch") ||
    lower.includes("websocket") ||
    lower.includes("timeout")
  ) {
    return "Unable to reach KanoonKOSH services right now. Please check your internet connection and retry.";
  }

  // Strip Convex stack traces or bracketed Request IDs if present
  const cleaned = raw
    .replace(/\[Request ID:[^\]]+\]\s*/gi, "")
    .replace(/Server Error\s*/gi, "")
    .replace(/Uncaught Error:\s*/gi, "")
    .replace(/Called by client.*$/is, "")
    .replace(/at handler.*$/is, "")
    .replace(/convex/gi, "KanoonKOSH")
    .trim();

  if (!cleaned || cleaned.length > 220) {
    return fallback;
  }
  return cleaned;
}
