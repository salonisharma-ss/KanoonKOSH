import { beforeEach, describe, expect, test } from "vitest";
import {
  checkUploadRateLimit,
  MAX_EXTRACT_BYTES,
  resetUploadRateLimiter,
  validateUploadMagicBytes,
} from "./uploadSecurity";

describe("Document upload magic-byte verification & rate limiting", () => {
  beforeEach(() => {
    resetUploadRateLimiter();
  });

  test("accepts valid PDF, DOCX, RTF, and UTF-8 TXT magic headers", () => {
    const pdfBytes = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj");
    expect(validateUploadMagicBytes(pdfBytes, "petition.pdf", "application/pdf")).toEqual({
      ok: true,
      kind: "pdf",
    });

    const docxBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    expect(
      validateUploadMagicBytes(
        docxBytes,
        "affidavit.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ),
    ).toEqual({
      ok: true,
      kind: "docx",
    });

    const rtfBytes = new TextEncoder().encode("{\\rtf1\\ansi Legal Notice");
    expect(validateUploadMagicBytes(rtfBytes, "notice.rtf", "application/rtf")).toEqual({
      ok: true,
      kind: "rtf",
    });

    const txtBytes = new TextEncoder().encode("Agreement under Section 10 of Indian Contract Act.");
    expect(validateUploadMagicBytes(txtBytes, "notes.txt", "text/plain")).toEqual({
      ok: true,
      kind: "text",
    });
  });

  test("rejects spoofed executables, mismatched headers, empty payloads, and unsupported extensions", () => {
    const exeDisguisedAsPdf = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    const pdfRes = validateUploadMagicBytes(exeDisguisedAsPdf, "notice.pdf", "application/pdf");
    expect(pdfRes.ok).toBe(false);
    expect(pdfRes.status).toBe(415);

    const exeDisguisedAsTxt = new Uint8Array([0x4d, 0x5a, 0x00, 0x00, 0x50, 0x45]);
    const txtRes = validateUploadMagicBytes(exeDisguisedAsTxt, "payload.txt", "text/plain");
    expect(txtRes.ok).toBe(false);
    expect(txtRes.status).toBe(415);

    const plainTextAsDocx = new TextEncoder().encode("Not actually a zip archive");
    const docxRes = validateUploadMagicBytes(
      plainTextAsDocx,
      "fake.docx",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    expect(docxRes.ok).toBe(false);
    expect(docxRes.status).toBe(415);

    const unsupported = validateUploadMagicBytes(
      new TextEncoder().encode("#!/bin/sh\nrm -rf /"),
      "exploit.sh",
      "application/x-sh",
    );
    expect(unsupported.ok).toBe(false);
    expect(unsupported.status).toBe(415);

    const emptyRes = validateUploadMagicBytes(new Uint8Array(0), "empty.txt", "text/plain");
    expect(emptyRes.ok).toBe(false);
    expect(emptyRes.status).toBe(400);

    const oversized = new Uint8Array(MAX_EXTRACT_BYTES + 1);
    oversized.set([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
    const oversizedRes = validateUploadMagicBytes(oversized, "huge.pdf", "application/pdf");
    expect(oversizedRes.ok).toBe(false);
    expect(oversizedRes.status).toBe(413);

    expect(MAX_EXTRACT_BYTES).toBe(12 * 1024 * 1024);
  });

  test("enforces sliding-window upload rate limiting per IP", () => {
    const t0 = 1_700_000_000_000;
    for (let i = 0; i < 20; i++) {
      const r = checkUploadRateLimit("10.0.0.5", t0 + i * 100);
      expect(r.allowed).toBe(true);
    }
    const blocked = checkUploadRateLimit("10.0.0.5", t0 + 5_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Different IP stays unaffected
    expect(checkUploadRateLimit("10.0.0.99", t0 + 5_000).allowed).toBe(true);

    // Window clears after 60s
    expect(checkUploadRateLimit("10.0.0.5", t0 + 61_000).allowed).toBe(true);
  });
});
