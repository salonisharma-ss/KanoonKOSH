/**
 * Client-side text extraction helper for uploaded legal documents (.txt, .md, .csv, .pdf, .docx).
 * - PDF: Supports plain PDF text objects and FlateDecode-compressed streams via native DecompressionStream.
 * - DOCX: Parses ZIP Local File Headers, inflates `word/document.xml`, and extracts Word paragraph text.
 */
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

async function extractDocxText(rawBytes: Uint8Array): Promise<string> {
  const view = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
  let offset = 0;

  while (offset + 30 <= rawBytes.byteLength) {
    const sig = view.getUint32(offset, true);
    if (sig !== 0x04034b50) break;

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
      // Handle data descriptor (compressedSize === 0) by bounding to next PK signature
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

    if (compressedSize === 0) {
      // Advance to next PK header when size is in trailing descriptor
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

export async function extractTextFromFile(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  if (
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".csv") ||
    file.type.startsWith("text/")
  ) {
    return (await file.text()).trim();
  }

  if (
    lower.endsWith(".docx") ||
    file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const buffer = await file.arrayBuffer();
    return extractDocxText(new Uint8Array(buffer));
  }

  if (lower.endsWith(".pdf") || file.type === "application/pdf") {
    const buffer = await file.arrayBuffer();
    const rawBytes = new Uint8Array(buffer);
    const raw = new TextDecoder("latin1").decode(rawBytes);

    const allChunks: string[] = [];

    // 1. Decompress FlateDecode / PDF streams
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

    // 2. Also scan uncompressed PDF operators if streams yielded little
    if (allChunks.join(" ").length < 50) {
      allChunks.push(...extractPdfOperators(raw));
    }

    return allChunks
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  return "";
}
