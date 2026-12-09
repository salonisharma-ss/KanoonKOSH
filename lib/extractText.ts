/**
 * Client-side text extraction helper for uploaded legal documents
 * (.pdf, .docx, .txt, .md, .csv, .rtf, and scanned images .png/.jpg/.webp).
 * - PDF: Uses `pdfjs-dist` (with self-hosted worker, CMaps, and standard fonts), falls back to
 *        pure-JS stream parser and stateless `/api/extract-document` server extraction, then runs
 *        timeout-guarded Tesseract OCR for scanned PDFs.
 * - DOCX: Parses ZIP Central Directory + Local File Headers (`word/document.xml` + headers/footers).
 * - Images / Scanned PDFs: Lazy-loads `tesseract.js` in the browser with a 20s safety timeout.
 */
import {
  extractDocxText,
  extractPdfLegacy,
  extractRtfText,
  type InflateFn,
} from "./docParsers";

export interface ExtractOptions {
  ocrLang?: string;
  onStatus?: (message: string) => void;
}

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|bmp|gif)$/i;
const OCR_TIMEOUT_MS = 20_000;

const browserInflate: InflateFn = async (
  bytes,
  encoding,
  formats = ["deflate", "deflate-raw"],
) => {
  if (typeof DecompressionStream === "undefined") return "";
  for (const format of formats) {
    try {
      const ds = new DecompressionStream(format);
      const writer = ds.writable.getWriter();
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      await writer.write(copy);
      await writer.close();
      const out = await new Response(ds.readable).arrayBuffer();
      return new TextDecoder(encoding).decode(out);
    } catch {
      // try next format
    }
  }
  return "";
};

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

async function serverExtractFallback(file: File): Promise<string> {
  if (typeof window === "undefined" || typeof fetch === "undefined") return "";
  try {
    const formData = new FormData();
    formData.append("file", file);
    const res = await withTimeout(
      fetch("/api/extract-document", { method: "POST", body: formData }),
      15_000,
      "Server extraction",
    );
    if (!res.ok) return "";
    const json = (await res.json()) as { text?: string };
    return (json.text || "").trim();
  } catch {
    return "";
  }
}

async function runOcrOnImageSource(
  source: File | HTMLCanvasElement,
  ocrLang = "eng",
): Promise<string> {
  const Tesseract = await import("tesseract.js");
  const worker = await withTimeout(
    Tesseract.createWorker(ocrLang),
    OCR_TIMEOUT_MS,
    "OCR initialization",
  );
  try {
    const {
      data: { text },
    } = await withTimeout(worker.recognize(source), OCR_TIMEOUT_MS, "OCR scan");
    return (text || "").replace(/\n{3,}/g, "\n\n").trim();
  } finally {
    await worker.terminate().catch(() => {});
  }
}

async function extractPdfInBrowser(
  file: File,
  rawBytes: Uint8Array,
  options?: ExtractOptions,
): Promise<string> {
  options?.onStatus?.("Reading PDF document...");
  let pdf: any = null;
  let extractedText = "";

  try {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

    const loadingTask = pdfjs.getDocument({
      data: rawBytes.slice(),
      useSystemFonts: true,
      cMapUrl: "/pdfjs/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "/pdfjs/standard_fonts/",
    });

    pdf = await loadingTask.promise;
    const maxTextPages = Math.min(pdf.numPages, 40);
    const pages: string[] = [];

    for (let p = 1; p <= maxTextPages; p++) {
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
      if (pageText.trim()) {
        pages.push(pageText.trim());
      }
    }

    extractedText = pages.join("\n\n").replace(/[ \t]+\n/g, "\n").trim();
    if (extractedText.length >= 40) {
      return extractedText;
    }
  } catch {
    // Worker or pdf.js failed in this browser environment; try fallbacks below.
  }

  // Fast pure-JS stream parser fallback (0ms)
  const legacyText = await extractPdfLegacy(rawBytes, browserInflate);
  if (legacyText.length >= 40) {
    return legacyText;
  }

  // Stateless Node server fallback if browser worker/CMaps failed
  options?.onStatus?.("Verifying PDF on server parser...");
  const serverText = await serverExtractFallback(file);
  if (serverText.length >= 40) {
    return serverText;
  }

  // Scanned / image-based PDF fallback via timeout-guarded Tesseract OCR (first 3 pages)
  if (pdf && typeof document !== "undefined") {
    try {
      const ocrPages = Math.min(pdf.numPages, 3);
      const Tesseract = await import("tesseract.js");
      options?.onStatus?.("Scanned PDF detected — initializing OCR...");
      const worker = await withTimeout(
        Tesseract.createWorker("eng"),
        OCR_TIMEOUT_MS,
        "OCR initialization",
      );
      const ocrTexts: string[] = [];

      try {
        for (let p = 1; p <= ocrPages; p++) {
          options?.onStatus?.(`Scanned PDF detected — scanning page ${p}/${ocrPages}...`);
          const page = await pdf.getPage(p);
          const viewport = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;

          await page.render({ canvasContext: ctx, canvas, viewport }).promise;
          const {
            data: { text },
          } = await withTimeout(worker.recognize(canvas), OCR_TIMEOUT_MS, `OCR page ${p}`);
          if (text?.trim()) {
            ocrTexts.push(text.trim());
          }
        }
      } finally {
        await worker.terminate().catch(() => {});
      }

      const combinedOcr = ocrTexts.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
      if (combinedOcr) {
        return combinedOcr;
      }
    } catch {
      // Preserve any short extracted text rather than failing completely
    }
  }

  return serverText || extractedText || legacyText;
}

export async function extractTextFromFile(
  file: File,
  options?: ExtractOptions,
): Promise<string> {
  const lower = file.name.toLowerCase();

  if (
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".csv") ||
    lower.endsWith(".json") ||
    lower.endsWith(".log") ||
    file.type.startsWith("text/")
  ) {
    return (await file.text()).trim();
  }

  if (lower.endsWith(".rtf") || file.type === "application/rtf") {
    return extractRtfText(await file.text());
  }

  if (lower.endsWith(".doc") && !lower.endsWith(".docx")) {
    throw new Error(
      "Legacy .doc format is not supported directly. Please save as .docx or .pdf, or paste the text.",
    );
  }

  if (
    lower.endsWith(".docx") ||
    file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    options?.onStatus?.("Reading Word (.docx) document...");
    const buffer = await file.arrayBuffer();
    const extracted = await extractDocxText(new Uint8Array(buffer), browserInflate);
    if (extracted) return extracted;
    return serverExtractFallback(file);
  }

  if (lower.endsWith(".pdf") || file.type === "application/pdf") {
    const buffer = await file.arrayBuffer();
    const rawBytes = new Uint8Array(buffer);

    if (typeof window !== "undefined") {
      return extractPdfInBrowser(file, rawBytes, options);
    }

    return extractPdfLegacy(rawBytes, browserInflate);
  }

  if (IMAGE_EXT_RE.test(lower) || file.type.startsWith("image/")) {
    if (typeof window !== "undefined") {
      options?.onStatus?.("Scanning image document (OCR)...");
      return runOcrOnImageSource(file, "eng");
    }
  }

  return "";
}
