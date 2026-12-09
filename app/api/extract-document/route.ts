import { NextRequest, NextResponse } from "next/server";
import zlib from "node:zlib";
import {
  extractDocxText,
  extractPdfLegacy,
  extractRtfText,
  type InflateFn,
} from "@/lib/docParsers";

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

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const entry = form.get("file");
    if (!(entry instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }
    if (entry.size > 12 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File exceeds 12 MB limit for extraction." },
        { status: 413 },
      );
    }

    const lower = entry.name.toLowerCase();
    const rawBytes = new Uint8Array(await entry.arrayBuffer());

    if (
      lower.endsWith(".txt") ||
      lower.endsWith(".md") ||
      lower.endsWith(".csv") ||
      lower.endsWith(".json") ||
      lower.endsWith(".log") ||
      entry.type.startsWith("text/")
    ) {
      const text = new TextDecoder("utf-8").decode(rawBytes).trim();
      return NextResponse.json({ text });
    }

    if (lower.endsWith(".rtf") || entry.type === "application/rtf") {
      const text = extractRtfText(new TextDecoder("latin1").decode(rawBytes));
      return NextResponse.json({ text });
    }

    if (
      lower.endsWith(".docx") ||
      entry.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const text = await extractDocxText(rawBytes, nodeInflate);
      return NextResponse.json({ text });
    }

    if (lower.endsWith(".pdf") || entry.type === "application/pdf") {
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
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Extraction failed." },
      { status: 500 },
    );
  }
}
