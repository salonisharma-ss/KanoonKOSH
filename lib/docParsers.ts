/**
 * Pure TypeScript document parsers shared between browser client extraction (`lib/extractText.ts`)
 * and server-side Node fallback (`app/api/extract-document/route.ts`).
 */

export type InflateFn = (
  bytes: Uint8Array,
  encoding: "latin1" | "utf-8",
  formats?: readonly ("deflate" | "deflate-raw")[],
) => Promise<string>;

export function extractPdfOperators(content: string): string[] {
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

export function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

export function extractTextFromWordXml(xml: string): string {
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
  inflateFn: InflateFn,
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
    : inflateFn(slice, "utf-8", ["deflate-raw", "deflate"]);
}

export async function extractDocxText(
  rawBytes: Uint8Array,
  inflateFn: InflateFn,
): Promise<string> {
  const view = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);

  const cdEntries = parseZipCentralDirectory(rawBytes);
  if (cdEntries.length > 0) {
    const wanted = cdEntries.filter(
      (e) =>
        e.name === "word/document.xml" ||
        /^word\/header\d*\.xml$/i.test(e.name) ||
        /^word\/footer\d*\.xml$/i.test(e.name),
    );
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
        inflateFn,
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
          : await inflateFn(slice, "utf-8", ["deflate-raw", "deflate"]);
      if (xml) {
        return extractTextFromWordXml(xml);
      }
      break;
    }

    if (compressedSize === 0 && (flags & 0x08) !== 0) {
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

export function extractRtfText(rtf: string): string {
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

export async function extractPdfLegacy(
  rawBytes: Uint8Array,
  inflateFn: InflateFn,
): Promise<string> {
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
      const decoded = await inflateFn(slice, "latin1");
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
