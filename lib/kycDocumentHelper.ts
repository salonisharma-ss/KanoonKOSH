import { extractTextFromFile } from "./extractText";

export interface PreparedKycFile {
  storageId: string;
  fileHash: string;
  extractedText?: string;
}

async function computeSha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const hashBuf = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return `${file.name}-${file.size}-${file.lastModified}`;
}

export async function prepareAndUploadKycFile(
  file: File,
  generateUploadUrl: (args: Record<string, never>) => Promise<string>,
  extractDocumentText = true,
): Promise<PreparedKycFile> {
  const [fileHash, uploadUrl, extractedText] = await Promise.all([
    computeSha256Hex(file),
    generateUploadUrl({}),
    extractDocumentText
      ? extractTextFromFile(file, { ocrLang: "eng" }).catch(() => "")
      : Promise.resolve(""),
  ]);

  const res = await fetch(uploadUrl, {
    method: "POST",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  if (!res.ok) {
    throw new Error("Could not upload verification file.");
  }
  const json = (await res.json()) as { storageId: string };
  return {
    storageId: json.storageId,
    fileHash,
    extractedText: extractedText?.trim() ? extractedText.trim().slice(0, 6000) : undefined,
  };
}
