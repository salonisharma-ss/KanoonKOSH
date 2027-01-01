/**
 * Generates and downloads a valid OpenXML Word (.docx) document directly in the browser
 * without external runtime dependencies.
 */

export interface WordSection {
  heading: string;
  body?: string;
  items?: string[];
}

export interface WordExportOptions {
  title: string;
  subtitle?: string;
  badge?: string;
  dir?: "ltr" | "rtl";
  sections: WordSection[];
  footerNote?: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // Strip control chars disallowed in XML 1.0
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ");
}

function makeParagraph(
  text: string,
  opts?: { bold?: boolean; sizeHalfPt?: number; colorHex?: string; spacingAfter?: number; rtl?: boolean },
): string {
  const rPrParts: string[] = [];
  if (opts?.bold) rPrParts.push("<w:b/>");
  if (opts?.sizeHalfPt) rPrParts.push(`<w:sz w:val="${opts.sizeHalfPt}"/><w:szCs w:val="${opts.sizeHalfPt}"/>`);
  if (opts?.colorHex) rPrParts.push(`<w:color w:val="${opts.colorHex}"/>`);
  if (opts?.rtl) rPrParts.push("<w:rtl/>");
  const rPr = rPrParts.length ? `<w:rPr>${rPrParts.join("")}</w:rPr>` : "";
  const after = opts?.spacingAfter !== undefined ? opts.spacingAfter : 120;
  const pPr = `<w:pPr>${opts?.rtl ? "<w:bidi/>" : ""}<w:spacing w:after="${after}"/></w:pPr>`;
  return `<w:p>${pPr}<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildStoredZip(entries: { name: string; data: Uint8Array }[]): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename
    lv.setUint16(8, 0, true); // Stored
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true); // Stored
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, data);
    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const part of localParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(eocd, cursor);
  return out;
}

export function buildDocxBytes(options: WordExportOptions): Uint8Array {
  const generatedAt = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const paragraphs: string[] = [
    makeParagraph("KANOONKOSH · INDIAN LEGAL INTELLIGENCE", {
      bold: true,
      sizeHalfPt: 18,
      colorHex: "1D4ED8",
      spacingAfter: 60,
    }),
    makeParagraph(options.title, {
      bold: true,
      sizeHalfPt: 34,
      colorHex: "081A33",
      spacingAfter: 80,
    }),
  ];

  const metaParts = [
    options.subtitle || "Legal Document Intelligence Summary",
    options.badge ? `Assessment: ${options.badge}` : null,
    `Generated: ${generatedAt}`,
  ].filter(Boolean);

  paragraphs.push(
    makeParagraph(metaParts.join("  |  "), {
      sizeHalfPt: 20,
      colorHex: "475569",
      spacingAfter: 240,
    }),
  );

  for (const sec of options.sections) {
    if (!sec.body && (!sec.items || sec.items.length === 0)) continue;

    paragraphs.push(
      makeParagraph(sec.heading.toUpperCase(), {
        bold: true,
        sizeHalfPt: 22,
        colorHex: "1E3A8A",
        spacingAfter: 100,
      }),
    );

    if (sec.body) {
      for (const line of sec.body.split(/\r?\n/)) {
        if (line.trim()) {
          paragraphs.push(
            makeParagraph(line.trim(), {
              sizeHalfPt: 22,
              colorHex: "1E293B",
              spacingAfter: 120,
              rtl: options.dir === "rtl",
            }),
          );
        }
      }
    }

    if (sec.items?.length) {
      for (const item of sec.items) {
        paragraphs.push(
          makeParagraph(`• ${item}`, {
            sizeHalfPt: 22,
            colorHex: "1E293B",
            spacingAfter: 100,
            rtl: options.dir === "rtl",
          }),
        );
      }
    }
  }

  paragraphs.push(
    makeParagraph(
      options.footerNote ||
        "Generated by KanoonKOSH AI Legal Intelligence · Informational summary only; consult a licensed advocate enrolled with a State Bar Council before court reliance.",
      {
        sizeHalfPt: 18,
        colorHex: "64748B",
        spacingAfter: 80,
      },
    ),
  );

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphs.join("\n    ")}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const enc = new TextEncoder();
  return buildStoredZip([
    { name: "[Content_Types].xml", data: enc.encode(contentTypesXml) },
    { name: "_rels/.rels", data: enc.encode(relsXml) },
    { name: "word/document.xml", data: enc.encode(documentXml) },
  ]);
}

export function exportSummaryDocx(options: WordExportOptions): void {
  if (typeof window === "undefined") return;
  const bytes = buildDocxBytes(options);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(options.title || "legal-summary").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
