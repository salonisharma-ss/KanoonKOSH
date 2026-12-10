/**
 * Shared client helper to extract document text (supporting up to 1,000-page PDFs)
 * and store both the raw file and extracted text directly in Convex backend storage,
 * keeping raw extracted text hidden from the frontend UI.
 */
import { Id } from "@/convex/_generated/dataModel";
import { extractDocumentInfo } from "./extractText";

export interface PreparedBackendDoc {
  fileName: string;
  title: string;
  pageCount?: number;
  wordCount: number;
  storageId?: Id<"_storage">;
  extractedTextStorageId?: Id<"_storage">;
  inlineText?: string;
}

async function uploadBlobToConvex(
  blob: Blob,
  contentType: string,
  generateUploadUrl: (args: Record<string, never>) => Promise<string>,
): Promise<Id<"_storage"> | undefined> {
  try {
    const uploadUrl = await generateUploadUrl({});
    const res = await fetch(uploadUrl, {
      method: "POST",
      headers: { "Content-Type": contentType },
      body: blob,
    });
    if (!res.ok) return undefined;
    const json = (await res.json()) as { storageId?: Id<"_storage"> };
    return json.storageId;
  } catch {
    return undefined;
  }
}

export async function prepareDocumentForBackend(
  file: File,
  options: {
    ocrLang?: string;
    onStatus?: (msg: string) => void;
    generateUploadUrl: (args: Record<string, never>) => Promise<string>;
  },
): Promise<PreparedBackendDoc> {
  const { text, pageCount } = await extractDocumentInfo(file, {
    ocrLang: options.ocrLang,
    onStatus: options.onStatus,
  });

  if (!text.trim()) {
    throw new Error(
      `Could not detect readable text in ${file.name}. Please upload a clearer PDF, DOCX, TXT, or photo.`,
    );
  }

  options.onStatus?.("Securing document in your private vault...");
  const [storageId, extractedTextStorageId] = await Promise.all([
    uploadBlobToConvex(
      file,
      file.type || "application/octet-stream",
      options.generateUploadUrl,
    ),
    uploadBlobToConvex(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
      "text/plain;charset=utf-8",
      options.generateUploadUrl,
    ),
  ]);

  const wordCount = text.trim().split(/\s+/).length;

  return {
    fileName: file.name,
    title: file.name.replace(/\.[^/.]+$/, ""),
    pageCount,
    wordCount,
    storageId,
    extractedTextStorageId,
    // Only send inline text if backend storage upload wasn't available and text fits comfortably
    inlineText: extractedTextStorageId ? undefined : text.slice(0, 500_000),
  };
}
