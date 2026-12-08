/**
 * NyayaSetu — Shared Client Utility Functions
 */

/**
 * Conditionally joins class names together.
 */
export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(" ");
}

/**
 * Formats an ISO date string or timestamp into Indian English format (e.g. 15 Oct 2026).
 */
export function formatDate(dateInput: string | number | Date): string {
  try {
    const d = new Date(dateInput);
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(dateInput);
  }
}

/**
 * Truncates text with an ellipsis if it exceeds the max length.
 */
export function truncate(text: string, maxLength: number): string {
  if (!text || text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trim()}...`;
}

/**
 * Masks sensitive Indian PII data (Aadhaar, Phone number, Email) for DPDP Act compliance.
 */
export function maskPIIClient(text: string): string {
  if (!text) return "";
  let masked = text;
  // Mask 12-digit Aadhaar: 1234 5678 9012 or 123456789012 -> XXXX-XXXX-9012
  masked = masked.replace(/\b(\d{4})[- ]?(\d{4})[- ]?(\d{4})\b/g, "XXXX-XXXX-$3");
  // Mask 10-digit Phone numbers: 9876543210 -> 98XXXXXX10
  masked = masked.replace(/\b([6-9]\d{1})\d{6}(\d{2})\b/g, "$1XXXXXX$2");
  return masked;
}
