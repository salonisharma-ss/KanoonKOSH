/**
 * Client-side text extraction helper for uploaded legal documents
 * (.pdf, .docx, .txt, .md, .csv, .rtf, and scanned images .png/.jpg/.webp).
 * - PDF: Uses `pdfjs-dist` (with self-hosted `/pdf.worker.min.mjs`) for full CMap/compressed PDFs,
 *        automatically falls back to Tesseract OCR for scanned PDFs, and keeps a pure-JS stream parser fallback.
 * - DOCX: Parses ZIP Central Directory + Local File Headers, inflates `word/document.xml` (plus headers/footers),
 *         and extracts clean paragraph text.
 * - Images / Scanned PDFs: Lazy-loads `tesseract.js` in the browser for local client-side OCR.
 */

export interface ExtractOptions {
  ocrLang?: string;
  onStatus?: (message: string) => void;
}

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|bmp|gif)$/i;

function extractPdfOperators(content: string): string[] {
  const chunks: string[] = [];

  const parenMatches = content.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|'|")/g) ?? [];
  for (const match of parenMatches) {
    const inner = match.replace(/\)\s*(?:Tj|'|")$/, "").slice(1);
    const unescaped = inner
      .replace(/\\n/g, "\n")
      .replace(/\\r/g, " ")
      .replace(/\\t/g, " ")
      .replace(/\\\(/g, "(")
      .replace(/\\\)/g, ")")
      .replace(/\\\\/g, "\\");
    if (/[a-zA-Z0-9]/.test(unescaped)) {
      chunks.push(unescaped);
    }
  }

  const tjArrays = content.match(/\[(.*?)\]\s*TJ/g) ?? [];
  for (const arr of tjArrays) {
    const innerParts = arr.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g) ?? [];
    const line = innerParts
      .map((p) =>
        p
          .slice(1, -1)
          .replace(/\\n/g, "\n")
          .replace(/\\r/g, " ")
          .replace(/\\\(/g, "(")
          .replace(/\\\)/g, ")")
          .replace(/\\\\/g, "\\"),
      )
      .join("");
    if (/[a-zA-Z0-9]/.test(line)) {
      chunks.push(line);
    }
  }

  return chunks;
}

async function inflateBytes(
  bytes: Uint8Array,
  encoding: "latin1" | "utf-8",
  formats: readonly ("deflate" | "deflate-raw")[] = ["deflate", "deflate-raw"],
): Promise<string> {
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
}

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function extractTextFromWordXml(xml: string): string {
  const withBreaks = xml
    .replace(/<\/w:p>/gi, "\n")
    .replace(/<\/w:tr>/gi, "\n")
    .replace(/<\/w:tc>/gi, "  ")
    .replace(/<w:br[^>]*\/>/gi, "\n")
    .replace(/<w:tab[^>]*\/>/gi, " ");
  const textRuns = withBreaks.match(/<w:t[^>]*>[\s\S]*?<\/w:t>|\n/g) ?? [];
  const joined = textRuns
    .map((part) => (part === "\n" ? "\n" : part.replace(/<\/?w:t[^>]*>/gi, "")))
    .join("");
  return decodeXmlEntities(joined)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

interface ZipCentralEntry {
  name: string;
  compression: number;
  compressedSize: number;
  localHeaderOffset: number;
}

function parseZipCentralDirectory(rawBytes: Uint8Array): ZipCentralEntry[] {
  const view = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
  const minPos = Math.max(0, rawBytes.byteLength - 65557);
  let eocdOffset = -1;

  for (let i = rawBytes.byteLength - 22; i >= minPos; i--) {
    if (
      rawBytes[i] === 0x50 &&
      rawBytes[i + 1] === 0x4b &&
      rawBytes[i + 2] === 0x05 &&
      rawBytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return [];

  const cdSize = view.getUint32(eocdOffset + 12, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  if (cdOffset + cdSize > rawBytes.byteLength) return [];

  const entries: ZipCentralEntry[] = [];
  let cursor = cdOffset;
  const cdEnd = cdOffset + cdSize;

  while (cursor + 46 <= cdEnd) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break;
    const compression = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    const name = new TextDecoder("utf-8").decode(
      rawBytes.slice(cursor + 46, cursor + 46 + nameLen),
    );
    entries.push({ name, compression, compressedSize, localHeaderOffset });
    cursor += 46 + nameLen + extraLen + commentLen;
  }

  return entries;
}

async function readZipEntryPayload(
  rawBytes: Uint8Array,
  view: DataView,
  localOffset: number,
  compression: number,
  compressedSize: number,
): Promise<string> {
  if (localOffset + 30 > rawBytes.byteLength) return "";
  if (view.getUint32(localOffset, true) !== 0x04034b50) return "";
  const fileNameLength = view.getUint16(localOffset + 26, true);
  const extraLength = view.getUint16(localOffset + 28, true);
  const dataStart = localOffset + 30 + fileNameLength + extraLength;
  if (dataStart > rawBytes.byteLength) return "";

  const slice = rawBytes.slice(
    dataStart,
    Math.min(dataStart + compressedSize, rawBytes.byteLength),
  );
  return compression === 0
    ? new TextDecoder("utf-8").decode(slice)
    : inflateBytes(slice, "utf-8", ["deflate-raw", "deflate"]);
}

async function extractDocxText(rawBytes: Uint8Array): Promise<string> {
  const view = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);

  // 1. Prefer ZIP Central Directory (reliable even when local headers use Data Descriptors)
  const cdEntries = parseZipCentralDirectory(rawBytes);
  if (cdEntries.length > 0) {
    const wanted = cdEntries.filter(
      (e) =>
        e.name === "word/document.xml" ||
        /^word\/header\d*\.xml$/i.test(e.name) ||
        /^word\/footer\d*\.xml$/i.test(e.name),
    );
    // Order: headers -> main document -> footers
    wanted.sort((a, b) => {
      const rank = (n: string) =>
        n.startsWith("word/header") ? 0 : n === "word/document.xml" ? 1 : 2;
      return rank(a.name) - rank(b.name);
    });

    const sections: string[] = [];
    for (const entry of wanted) {
      const xml = await readZipEntryPayload(
        rawBytes,
        view,
        entry.localHeaderOffset,
        entry.compression,
        entry.compressedSize,
      );
      if (xml) {
        const extracted = extractTextFromWordXml(xml);
        if (extracted) sections.push(extracted);
      }
    }
    if (sections.length > 0) {
      return sections.join("\n\n").trim();
    }
  }

  // 2. Fallback: walk Local File Headers sequentially
  let offset = 0;
  while (offset + 30 <= rawBytes.byteLength) {
    const sig = view.getUint32(offset, true);
    if (sig !== 0x04034b50) break;

    const flags = view.getUint16(offset + 6, true);
    const compression = view.getUint16(offset + 8, true);
    const compressedSize = view.getUint32(offset + 18, true);
    const fileNameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);

    const nameStart = offset + 30;
    const dataStart = nameStart + fileNameLength + extraLength;
    if (dataStart > rawBytes.byteLength) break;

    const entryName = new TextDecoder("utf-8").decode(
      rawBytes.slice(nameStart, nameStart + fileNameLength),
    );

    if (entryName === "word/document.xml") {
      let dataEnd = compressedSize > 0 ? dataStart + compressedSize : rawBytes.byteLength;
      if (compressedSize === 0) {
        for (let p = dataStart; p + 4 <= rawBytes.byteLength; p++) {
          if (
            rawBytes[p] === 0x50 &&
            rawBytes[p + 1] === 0x4b &&
            (rawBytes[p + 2] === 0x03 || rawBytes[p + 2] === 0x01 || rawBytes[p + 2] === 0x07)
          ) {
            dataEnd = p;
            break;
          }
        }
      }
      const slice = rawBytes.slice(dataStart, Math.min(dataEnd, rawBytes.byteLength));
      const xml =
        compression === 0
          ? new TextDecoder("utf-8").decode(slice)
          : await inflateBytes(slice, "utf-8", ["deflate-raw", "deflate"]);
      if (xml) {
        return extractTextFromWordXml(xml);
      }
      break;
    }

    if (compressedSize === 0 && (flags & 0x08) !== 0) {
      // Data descriptor present: scan forward from dataStart for next PK local header
      let nextPos = dataStart + 1;
      while (nextPos + 4 <= rawBytes.byteLength) {
        if (
          rawBytes[nextPos] === 0x50 &&
          rawBytes[nextPos + 1] === 0x4b &&
          rawBytes[nextPos + 2] === 0x03 &&
          rawBytes[nextPos + 3] === 0x04
        ) {
          break;
        }
        nextPos++;
      }
      offset = nextPos;
    } else {
      offset = dataStart + compressedSize;
    }
  }

  return "";
}

function extractRtfText(rtf: string): string {
  return rtf
    .replace(/\\par[d]?/g, "\n")
    .replace(/\\tab/g, " ")
    .replace(/\\'[0-9a-fA-F]{2}/g, " ")
    .replace(/\{\\\*\\[^}]+\}/g, "")
    .replace(/\\[a-z]+-?\d* ?/gi, "")
    .replace(/[{}]/g, "")
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function extractPdfLegacy(rawBytes: Uint8Array): Promise<string> {
  const raw = new TextDecoder("latin1").decode(rawBytes);
  const allChunks: string[] = [];

  let cursor = 0;
  while (cursor < raw.length) {
    const streamIdx = raw.indexOf("stream", cursor);
    if (streamIdx === -1) break;
    const endStreamIdx = raw.indexOf("endstream", streamIdx + 6);
    if (endStreamIdx === -1) break;

    let start = streamIdx + 6;
    if (raw[start] === "\r" && raw[start + 1] === "\n") start += 2;
    else if (raw[start] === "\n" || raw[start] === "\r") start += 1;

    let end = endStreamIdx;
    while (end > start && (raw[end - 1] === "\n" || raw[end - 1] === "\r")) {
      end--;
    }

    if (end > start && end - start < 2_000_000) {
      const slice = rawBytes.slice(start, end);
      const decoded = await inflateBytes(slice, "latin1");
      if (decoded) {
        allChunks.push(...extractPdfOperators(decoded));
      }
    }
    cursor = endStreamIdx + 9;
  }

  if (allChunks.join(" ").length < 50) {
    allChunks.push(...extractPdfOperators(raw));
  }

  return allChunks.join(" ").replace(/\s+/g, " ").trim();
}

async function runOcrOnImageSource(
  source: File | HTMLCanvasElement,
  ocrLang = "eng",
): Promise<string> {
  const Tesseract = await import("tesseract.js");
  const worker = await Tesseract.createWorker(ocrLang);
  try {
    const {
      data: { text },
    } = await worker.recognize(source);
    return (text || "").replace(/\n{3,}/g, "\n\n").trim();
  } finally {
    await worker.terminate();
  }
}

async function extractPdfInBrowser(
  rawBytes: Uint8Array,
  options?: ExtractOptions,
): Promise<string> {
  options?.onStatus?.("Reading PDF document...");
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const loadingTask = pdfjs.getDocument({
    data: rawBytes.slice(),
    useSystemFonts: true,
  });

  const pdf = await loadingTask.promise;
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

  const extractedText = pages.join("\n\n").replace(/[ \t]+\n/g, "\n").trim();
  if (extractedText.length >= 40) {
    return extractedText;
  }

  // Scanned / image-based PDF fallback via Tesseract OCR (first 3 pages)
  if (typeof document !== "undefined") {
    const ocrPages = Math.min(pdf.numPages, 3);
    const Tesseract = await import("tesseract.js");
    const worker = await Tesseract.createWorker(options?.ocrLang || "eng");
    const ocrTexts: string[] = [];

    try {
      for (let p = 1; p <= ocrPages; p++) {
        options?.onStatus?.(`Scanned PDF detected — running OCR on page ${p}/${ocrPages}...`);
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
        } = await worker.recognize(canvas);
        if (text?.trim()) {
          ocrTexts.push(text.trim());
        }
      }
    } finally {
      await worker.terminate();
    }

    const combinedOcr = ocrTexts.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
    if (combinedOcr) {
      return combinedOcr;
    }
  }

  return extractedText;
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

  if (
    lower.endsWith(".docx") ||
    file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    options?.onStatus?.("Reading Word (.docx) document...");
    const buffer = await file.arrayBuffer();
    return extractDocxText(new Uint8Array(buffer));
  }

  if (lower.endsWith(".pdf") || file.type === "application/pdf") {
    const buffer = await file.arrayBuffer();
    const rawBytes = new Uint8Array(buffer);

    if (typeof window !== "undefined") {
      try {
        const pdfText = await extractPdfInBrowser(rawBytes, options);
        if (pdfText) return pdfText;
      } catch {
        // Fallback to pure-JS PDF stream parser below
      }
    }

    return extractPdfLegacy(rawBytes);
  }

  if (IMAGE_EXT_RE.test(lower) || file.type.startsWith("image/")) {
    if (typeof window !== "undefined") {
      options?.onStatus?.("Scanning image document (OCR)...");
      return runOcrOnImageSource(file, options?.ocrLang || "eng");
    }
  }

  return "";
}
