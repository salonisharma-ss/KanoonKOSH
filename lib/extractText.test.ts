import { describe, expect, it } from "vitest";
import { extractTextFromFile } from "./extractText";
import { buildDocxBytes } from "./wordExport";

function makeStoredZipDocx(xmlText: string): File {
  const fileName = new TextEncoder().encode("word/document.xml");
  const content = new TextEncoder().encode(xmlText);
  const header = new Uint8Array(30 + fileName.length);
  const view = new DataView(header.buffer);
  view.setUint32(0, 0x04034b50, true); // Local file header signature
  view.setUint16(8, 0, true); // Stored (no compression)
  view.setUint32(18, content.length, true); // Compressed size
  view.setUint32(22, content.length, true); // Uncompressed size
  view.setUint16(26, fileName.length, true);
  view.setUint16(28, 0, true);
  header.set(fileName, 30);

  const zipBytes = new Uint8Array(header.length + content.length);
  zipBytes.set(header, 0);
  zipBytes.set(content, header.length);
  return new File(
    [zipBytes],
    "notice.docx",
    { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  );
}

describe("extractTextFromFile", () => {
  it("extracts paragraphs from .docx word/document.xml", async () => {
    const xml =
      '<w:document><w:body><w:p><w:r><w:t>LEGAL NOTICE SECTION 106</w:t></w:r></w:p><w:p><w:r><w:t>Vacate within 15 days.</w:t></w:r></w:p></w:body></w:document>';
    const file = makeStoredZipDocx(xml);
    const extracted = await extractTextFromFile(file);
    expect(extracted).toContain("LEGAL NOTICE SECTION 106");
    expect(extracted).toContain("Vacate within 15 days.");
  });

  it("extracts plain text files cleanly", async () => {
    const file = new File(["Consumer Protection Act 2019"], "claim.txt", { type: "text/plain" });
    const extracted = await extractTextFromFile(file);
    expect(extracted).toBe("Consumer Protection Act 2019");
  });

  it("extracts readable text from .rtf files", async () => {
    const rtf = "{\\rtf1\\ansi LEGAL NOTICE\\par Vacate premises within 15 days.}";
    const file = new File([rtf], "notice.rtf", { type: "application/rtf" });
    const extracted = await extractTextFromFile(file);
    expect(extracted).toContain("LEGAL NOTICE");
    expect(extracted).toContain("Vacate premises within 15 days.");
  });

  it("round-trips exported .docx summary through extractTextFromFile", async () => {
    const docxBytes = buildDocxBytes({
      title: "Section 106 Eviction Summary",
      badge: "Moderate",
      sections: [
        { heading: "Summary", body: "Tenant must vacate within 15 days." },
        { heading: "Important Points", items: ["Clear INR 60,000 rent arrears."] },
      ],
    });
    const copy = new Uint8Array(docxBytes.byteLength);
    copy.set(docxBytes);
    const file = new File([copy], "summary.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const extracted = await extractTextFromFile(file);
    expect(extracted).toContain("Section 106 Eviction Summary");
    expect(extracted).toContain("Tenant must vacate within 15 days.");
    expect(extracted).toContain("Clear INR 60,000 rent arrears.");
  });
});
