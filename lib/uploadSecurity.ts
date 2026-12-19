export const MAX_EXTRACT_BYTES = 12 * 1024 * 1024; // 12 MB preserved

export type SupportedUploadKind = "text" | "rtf" | "docx" | "pdf";

export interface MagicByteValidationResult {
  ok: boolean;
  kind?: SupportedUploadKind;
  status?: number;
  error?: string;
}

const TEXT_EXTENSIONS = new Set([".txt", ".md", ".csv", ".json", ".log"]);

function startsWithBytes(bytes: Uint8Array, sig: number[]): boolean {
  if (bytes.length < sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[i] !== sig[i]) return false;
  }
  return true;
}

function hasPdfHeader(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, 1024);
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, limit));
  return head.includes("%PDF-");
}

function hasDisallowedBinaryHeaderForText(bytes: Uint8Array): boolean {
  // Reject Windows PE ("MZ"), ELF ("\x7fELF"), Mach-O, ZIP ("PK\x03\x04"), PDF, PNG, JPEG, or NUL bytes.
  if (startsWithBytes(bytes, [0x4d, 0x5a])) return true; // MZ
  if (startsWithBytes(bytes, [0x7f, 0x45, 0x4c, 0x46])) return true; // ELF
  if (startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04])) return true; // ZIP/DOCX disguised as TXT
  if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47])) return true; // PNG
  if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) return true; // JPEG
  if (hasPdfHeader(bytes)) return true;

  const sampleLen = Math.min(bytes.length, 4096);
  for (let i = 0; i < sampleLen; i++) {
    if (bytes[i] === 0x00) return true;
  }
  return false;
}

export function resolveSupportedKind(
  fileName: string,
  mimeType: string,
): SupportedUploadKind | null {
  const lower = fileName.trim().toLowerCase();
  const mime = mimeType.trim().toLowerCase();

  if (lower.endsWith(".pdf") || mime === "application/pdf") return "pdf";
  if (
    lower.endsWith(".docx") ||
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }
  if (lower.endsWith(".rtf") || mime === "application/rtf" || mime === "text/rtf") return "rtf";

  for (const ext of TEXT_EXTENSIONS) {
    if (lower.endsWith(ext)) return "text";
  }
  if (mime.startsWith("text/")) return "text";

  return null;
}

export function validateUploadMagicBytes(
  bytes: Uint8Array,
  fileName: string,
  mimeType: string,
): MagicByteValidationResult {
  if (bytes.length === 0) {
    return { ok: false, status: 400, error: "Uploaded document is empty." };
  }
  if (bytes.length > MAX_EXTRACT_BYTES) {
    return { ok: false, status: 413, error: "File exceeds 12 MB limit for extraction." };
  }

  const kind = resolveSupportedKind(fileName, mimeType);
  if (!kind) {
    return {
      ok: false,
      status: 415,
      error: "Unsupported file format. Upload PDF, DOCX, RTF, TXT, MD, CSV, or JSON.",
    };
  }

  if (kind === "pdf") {
    if (!hasPdfHeader(bytes)) {
      return {
        ok: false,
        status: 415,
        error: "Invalid PDF signature: file content does not match PDF format.",
      };
    }
    return { ok: true, kind };
  }

  if (kind === "docx") {
    const isZip =
      startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04]) ||
      startsWithBytes(bytes, [0x50, 0x4b, 0x05, 0x06]);
    if (!isZip) {
      return {
        ok: false,
        status: 415,
        error: "Invalid DOCX signature: expected compressed OpenXML archive header.",
      };
    }
    return { ok: true, kind };
  }

  if (kind === "rtf") {
    const isRtf = startsWithBytes(bytes, [0x7b, 0x5c, 0x72, 0x74, 0x66]); // "{\rtf"
    if (!isRtf) {
      return {
        ok: false,
        status: 415,
        error: "Invalid RTF signature: file does not start with RTF header.",
      };
    }
    return { ok: true, kind };
  }

  // kind === "text"
  if (hasDisallowedBinaryHeaderForText(bytes)) {
    return {
      ok: false,
      status: 415,
      error: "Invalid text document: binary or executable signature detected.",
    };
  }
  return { ok: true, kind };
}

const rateBuckets = new Map<string, number[]>();

export function checkUploadRateLimit(
  clientKey: string,
  now = Date.now(),
  maxRequests = 20,
  windowMs = 60_000,
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const key = clientKey || "anonymous";
  const windowStart = now - windowMs;
  const recent = (rateBuckets.get(key) ?? []).filter((ts) => ts > windowStart);

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(now);
  if (rateBuckets.size > 1000) {
    // Evict stale keys when map grows large in long-lived server processes
    for (const [k, list] of rateBuckets.entries()) {
      if (list.every((ts) => ts <= windowStart)) {
        rateBuckets.delete(k);
      }
    }
  }
  rateBuckets.set(key, recent);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSeconds: 0,
  };
}

export function resetUploadRateLimiter(): void {
  rateBuckets.clear();
}
