"use client";

import { useMutation, useQuery } from "convex/react";
import { AlertCircle, CheckCircle2, FileScan, Loader2, RefreshCw } from "lucide-react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useLanguage } from "@/components/LanguageProvider";
import { toUserFriendlyError } from "@/lib/errorMessage";

/**
 * Large Scanned-Document Background OCR Queue Panel (Phase 6).
 * Complements existing instant text extraction + 3-page fast OCR by giving users
 * durable page-progress tracking, retry recovery, and quota awareness for large scans.
 */
export default function OcrQueuePanel({
  onSelectCompletedText,
}: {
  onSelectCompletedText?: (title: string, storageId?: Id<"_storage">) => void;
}) {
  const { lang } = useLanguage();
  const hi = lang === "HI";
  const jobs = useQuery(api.ocrQueue.listMyOcrJobs);
  const createOcrJob = useMutation(api.ocrQueue.createOcrJob);
  const updateOcrJob = useMutation(api.ocrQueue.updateOcrJobStatus);
  const retryOcrJob = useMutation(api.ocrQueue.retryOcrJob);
  const genUploadUrl = useMutation(api.summarizer.generateUploadUrl);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [estimatedPages, setEstimatedPages] = useState(12);
  const [ocrLang, setOcrLang] = useState("eng+hin");
  const [submitting, setSubmitting] = useState(false);
  const [ocrStage, setOcrStage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  function formatOcrStageLabel(status: string): string {
    switch (status) {
      case "uploaded":
        return hi ? "अपलोड हो गया" : "Uploaded";
      case "queued":
        return hi ? "प्रोसेसिंग के लिए प्रतीक्षारत" : "Waiting for Processing";
      case "processing":
        return hi ? "OCR द्वारा टेक्स्ट निकाला जा रहा है" : "Under OCR";
      case "completed":
        return hi ? "पूर्ण हुआ" : "Completed";
      case "retry_available":
      case "failed":
        return hi ? "विफल — पुनः प्रयास उपलब्ध" : "Failed (Retry Available)";
      default:
        return status;
    }
  }

  const handleQueueUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setSubmitting(true);
    setFeedback(null);
    setOcrStage(hi ? "फ़ाइल अपलोड हो रही है..." : "Uploaded -> Queuing document...");
    try {
      const uploadUrl = await genUploadUrl();
      const res = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": selectedFile.type || "application/pdf" },
        body: selectedFile,
      });
      if (!res.ok) throw new Error("Failed to upload scanned PDF to secure vault.");
      const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };

      setOcrStage(hi ? "प्रोसेसिंग कतार में जोड़ा जा रहा है..." : "Waiting for processing...");
      const jobId = await createOcrJob({
        fileName: selectedFile.name,
        totalPages: estimatedPages,
        ocrLanguage: ocrLang,
        storageId,
      });

      await updateOcrJob({
        jobId,
        status: "processing",
        processedPages: 0,
      });
      setOcrStage(hi ? "OCR और टेक्स्ट निष्कर्षण चल रहा है..." : "Extracting & scanning under OCR...");

      const { extractDocumentInfo } = await import("@/lib/extractText");
      const extraction = await extractDocumentInfo(selectedFile, {
        ocrLang,
        onStatus: (s) => setOcrStage(s),
      });

      if (extraction.text.trim()) {
        const textBlob = new Blob([extraction.text], { type: "text/plain;charset=utf-8" });
        const txtUrl = await genUploadUrl();
        const txtRes = await fetch(txtUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain" },
          body: textBlob,
        });
        const { storageId: extractedTextStorageId } = (await txtRes.json()) as {
          storageId: Id<"_storage">;
        };
        await updateOcrJob({
          jobId,
          status: "completed",
          processedPages: extraction.pageCount || estimatedPages,
          extractedTextStorageId,
          previewSnippet: extraction.text.slice(0, 240),
        });
        setFeedback(
          hi
            ? `"${selectedFile.name}" (${extraction.pageCount || estimatedPages} पृष्ठ) का OCR पूरा हो गया है।`
            : `OCR completed for "${selectedFile.name}" (${extraction.pageCount || estimatedPages} pages).`,
        );
      } else {
        await updateOcrJob({
          jobId,
          status: "retry_available",
          processedPages: 0,
          error:
            "Could not extract readable text from all scanned pages. Please retry with a clearer scan.",
        });
        setFeedback(
          hi
            ? `"${selectedFile.name}" कतार में है — स्पष्ट स्कैन होने पर पुनः प्रयास करें।`
            : `Job saved for "${selectedFile.name}" — marked Retry Available because text layer was unreadable.`,
        );
      }
      setSelectedFile(null);
    } catch (err: any) {
      setFeedback(
        toUserFriendlyError(
          err,
          hi ? "स्कैन PDF अभी कतार में नहीं जोड़ा जा सका।" : "Could not queue scanned PDF right now.",
          lang,
        ),
      );
    } finally {
      setSubmitting(false);
      setOcrStage(null);
    }
  };

  return (
    <div className="rounded-2xl border border-ink-200/80 dark:border-ink-800 bg-white dark:bg-ink-900 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileScan className="h-4 w-4 text-navy-700 dark:text-saffron-400" />
          <h4 className="font-bold text-sm text-ink-900 dark:text-cream-50">
            Large Scanned-PDF OCR Queue (Up to 1,000 Pages)
          </h4>
        </div>
        <span className="text-[11px] text-ink-500">Bilingual EN + HI (Tesseract)</span>
      </div>

      <form onSubmit={handleQueueUpload} className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        <label className="sm:col-span-2 space-y-1">
          <span className="font-medium text-ink-600 dark:text-ink-300">Scanned PDF File</span>
          <input
            type="file"
            accept=".pdf"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            className="w-full rounded-xl border border-ink-200 dark:border-ink-700 bg-cream-50/40 dark:bg-ink-800 px-3 py-1.5"
          />
        </label>
        <label className="space-y-1">
          <span className="font-medium text-ink-600 dark:text-ink-300">Estimated Pages</span>
          <input
            type="number"
            min={1}
            max={1000}
            value={estimatedPages}
            onChange={(e) => setEstimatedPages(Math.max(1, Number(e.target.value) || 1))}
            className="w-full rounded-xl border border-ink-200 dark:border-ink-700 bg-cream-50/40 dark:bg-ink-800 px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="font-medium text-ink-600 dark:text-ink-300">Language</span>
          <select
            value={ocrLang}
            onChange={(e) => setOcrLang(e.target.value)}
            className="w-full rounded-xl border border-ink-200 dark:border-ink-700 bg-cream-50/40 dark:bg-ink-800 px-3 py-2"
          >
            <option value="eng+hin">English + Hindi</option>
            <option value="eng">English Only</option>
            <option value="hin">Hindi Only</option>
          </select>
        </label>
        <div className="sm:col-span-4 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!selectedFile || submitting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 dark:bg-saffron-500 px-4 py-2 font-semibold text-white dark:text-ink-950 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileScan className="h-3.5 w-3.5" />}
            {submitting ? (ocrStage || (hi ? "OCR प्रोसेस हो रहा है..." : "Processing OCR Job...")) : (hi ? "स्कैन PDF को OCR में जोड़ें" : "Queue Scanned PDF for OCR")}
          </button>
          {feedback && <span className="text-ink-700 dark:text-ink-300">{feedback}</span>}
        </div>
      </form>

      {jobs && jobs.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-ink-100 dark:border-ink-800">
          {jobs.slice(0, 6).map((job: any) => (
            <div
              key={job._id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-100 dark:border-ink-800 px-3 py-2 text-xs"
            >
              <div>
                <div className="font-semibold text-ink-900 dark:text-cream-100">{job.fileName}</div>
                <div className="text-[11px] text-ink-500">
                  {job.processedPages}/{job.totalPages} {hi ? "पृष्ठ · स्थिति:" : "pages · Status:"}{" "}
                  <span className="font-semibold">{formatOcrStageLabel(job.status)}</span>
                  {job.error ? ` — ${toUserFriendlyError(job.error, undefined, lang)}` : ""}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {job.status === "completed" ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {hi ? "तैयार" : "Completed"}
                  </span>
                ) : job.status === "failed" || job.status === "retry_available" ? (
                  <button
                    type="button"
                    onClick={() => retryOcrJob({ jobId: job._id })}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 px-2 py-1 font-semibold text-amber-700 dark:text-amber-300"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {hi ? "पुनः प्रयास" : "Retry"}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-navy-600 dark:text-saffron-300">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {formatOcrStageLabel(job.status)}
                  </span>
                )}
                {job.status === "completed" && onSelectCompletedText && (
                  <button
                    type="button"
                    onClick={() => onSelectCompletedText(job.title, job.extractedTextStorageId)}
                    className="rounded-lg bg-navy-100 dark:bg-navy-900 px-2.5 py-1 font-semibold text-navy-800 dark:text-saffron-300"
                  >
                    {hi ? "सारांश में उपयोग करें" : "Use in Summarizer"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
