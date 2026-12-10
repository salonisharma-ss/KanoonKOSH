/**
 * Converts internal/technical errors into calm, user-friendly NyayaSetu messages
 * without exposing database, authentication provider, or server implementation details.
 */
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
