import { NextRequest, NextResponse } from "next/server";
import zlib from "node:zlib";
import { fetchMutation, fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { reportErrorToSentry } from "@/lib/sentry";
import {
  extractDocxText,
  extractPdfLegacy,
  extractRtfText,
  type InflateFn,
} from "@/lib/docParsers";
import {
  checkUploadRateLimit,
  MAX_EXTRACT_BYTES,
  validateUploadMagicBytes,
} from "@/lib/uploadSecurity";

export const runtime = "nodejs";

const nodeInflate: InflateFn = async (bytes, encoding, formats = ["deflate", "deflate-raw"]) => {
  for (const format of formats) {
    try {
      const out =
        format === "deflate-raw"
          ? zlib.inflateRawSync(Buffer.from(bytes))
          : zlib.inflateSync(Buffer.from(bytes));
      return out.toString(encoding === "latin1" ? "latin1" : "utf8");
    } catch {
      // try next format
    }
  }
  return "";
};

function resolveTrustedClientIp(req: NextRequest): string {
  const vercelIp = req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelIp) return vercelIp;
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  // Take rightmost forwarded hop if present (harder to spoof behind reverse proxy than first hop)
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return "local-client";
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const token = bearerMatch?.[1]?.trim();

    if (!token) {
      return NextResponse.json(
        { error: "Authentication required to extract documents." },
        { status: 401 },
      );
    }

    let verifiedUserId: string | null = null;
    if (process.env.NEXT_PUBLIC_CONVEX_URL) {
      try {
        verifiedUserId = await fetchQuery(api.accounts.verifySessionToken, {}, { token });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        if (/Could not find public function|verifySessionToken/i.test(msg)) {
          try {
            const ctxObj = await fetchQuery(api.accounts.getPendingOnboardingContext, {}, { token });
            verifiedUserId = ctxObj?.userId ?? null;
          } catch {
            verifiedUserId = null;
          }
        } else {
          verifiedUserId = null;
        }
      }
    }

    if (!verifiedUserId) {
      return NextResponse.json(
        { error: "Session expired or invalid. Please sign in again to extract documents." },
        { status: 401 },
      );
    }

    const clientIp = resolveTrustedClientIp(req);

    // 1) Shared persistent Convex rate limit keyed by cryptographically verified userId + IP
    let distributedChecked = false;
    if (process.env.NEXT_PUBLIC_CONVEX_URL) {
      try {
        const distRate = await fetchMutation(
          api.rateLimits.consumeExtractUploadRateLimit,
          {
            clientIp,
            userHint: verifiedUserId,
            sharedSecret: process.env.RATE_LIMIT_SHARED_SECRET?.trim() || undefined,
          },
          { token },
        );
        distributedChecked = true;
        if (!distRate.allowed) {
          return NextResponse.json(
            { error: "Too many document extraction requests. Please wait a moment and try again." },
            {
              status: 429,
              headers: {
                "Retry-After": String(distRate.retryAfterSeconds),
                "X-RateLimit-Remaining": "0",
              },
            },
          );
        }
      } catch (distErr) {
        if (
          distErr instanceof Error &&
          /Unauthorized rate-limit verification|Forbidden/i.test(distErr.message)
        ) {
          return NextResponse.json({ error: "Service authorization error." }, { status: 500 });
        }
      }
    }

    // 2) Fast per-instance sliding window defense keyed by verified userId (immune to x-forwarded-for spoofing)
    if (!distributedChecked) {
      const rateKey = `user:${verifiedUserId}`;
      const rate = checkUploadRateLimit(rateKey);
      if (!rate.allowed) {
        return NextResponse.json(
          { error: "Too many document extraction requests. Please wait a moment and try again." },
          {
            status: 429,
            headers: {
              "Retry-After": String(rate.retryAfterSeconds),
              "X-RateLimit-Remaining": "0",
            },
          },
        );
      }
    }

    const form = await req.formData();
    const entry = form.get("file");
    if (!(entry instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }
    if (entry.size > MAX_EXTRACT_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 12 MB limit for extraction." },
        { status: 413 },
      );
    }

    const rawBytes = new Uint8Array(await entry.arrayBuffer());
    const validation = validateUploadMagicBytes(rawBytes, entry.name, entry.type);
    if (!validation.ok) {
      return NextResponse.json(
        { error: validation.error || "Unsupported or invalid file." },
        { status: validation.status || 415 },
      );
    }

    if (validation.kind === "text") {
      const text = new TextDecoder("utf-8").decode(rawBytes).trim();
      return NextResponse.json({ text });
    }

    if (validation.kind === "rtf") {
      const text = extractRtfText(new TextDecoder("latin1").decode(rawBytes));
      return NextResponse.json({ text });
    }

    if (validation.kind === "docx") {
      const text = await extractDocxText(rawBytes, nodeInflate);
      return NextResponse.json({ text });
    }

    if (validation.kind === "pdf") {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        const loadingTask = pdfjs.getDocument({
          data: rawBytes,
          useSystemFonts: true,
        });
        const pdf = await loadingTask.promise;
        if (pdf.numPages > 1000) {
          return NextResponse.json(
            { error: "PDF exceeds maximum 1,000-page limit." },
            { status: 400 },
          );
        }
        const maxPages = Math.min(pdf.numPages, 1000);
        const pages: string[] = [];

        for (let p = 1; p <= maxPages; p++) {
          const page = await pdf.getPage(p);
          const content = await page.getTextContent();
          let pageText = "";
          let lastY: number | null = null;

          for (const item of content.items) {
            if (!("str" in item)) continue;
            const y = Array.isArray(item.transform) ? item.transform[5] : null;
            if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
              pageText += "\n";
            } else if (pageText && !pageText.endsWith("\n") && !pageText.endsWith(" ")) {
              pageText += " ";
            }
            pageText += item.str;
            if ("hasEOL" in item && item.hasEOL) {
              pageText += "\n";
            }
            if (y !== null) lastY = y;
          }
          if (pageText.trim()) pages.push(pageText.trim());
        }

        const extracted = pages.join("\n\n").replace(/[ \t]+\n/g, "\n").trim();
        if (extracted.length >= 20) {
          return NextResponse.json({ text: extracted });
        }
        const legacy = await extractPdfLegacy(rawBytes, nodeInflate);
        return NextResponse.json({ text: legacy.length > extracted.length ? legacy : extracted });
      } catch {
        const legacy = await extractPdfLegacy(rawBytes, nodeInflate);
        return NextResponse.json({ text: legacy });
      }
    }

    return NextResponse.json({ text: "" });
  } catch (err) {
    void reportErrorToSentry(err, { route: "/api/extract-document" });
    return NextResponse.json(
      { error: "Document extraction failed. Please upload a readable PDF, DOCX, TXT, or RTF file." },
      { status: 500 },
    );
  }
}
