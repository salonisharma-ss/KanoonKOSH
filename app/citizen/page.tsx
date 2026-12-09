"use client";

import { useAction, useMutation, useQuery, Authenticated, Unauthenticated } from "convex/react";
import { useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { api } from "@/convex/_generated/api";
import { extractTextFromFile } from "@/lib/extractText";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import TypingMessage from "@/components/TypingMessage";
import VoiceMicButton from "@/components/VoiceMicButton";
import { useLanguage } from "@/components/LanguageProvider";
import { exportFormattedPdf } from "@/lib/pdfExport";
import {
  Scale,
  ShieldCheck,
  Send,
  FileSearch,
  MessageSquare,
  Sparkles,
  Phone,
  ExternalLink,
  MapPin,
  CheckCircle2,
  Clock,
  ArrowRight,
  Lock,
  UserCheck,
  Upload,
  Download,
  Plus,
  Paperclip,
  Copy,
  Check,
  X,
  Loader2,
} from "lucide-react";

type Msg = { role: "user" | "assistant"; content: string; timestamp?: string };
type Advocate = {
  name: string;
  phone?: string;
  address?: string;
  city?: string;
  url?: string;
  source: string;
};

const CATEGORY_LABEL: Record<string, string> = {
  motor_vehicle: "Motor Vehicle Accident",
  consumer: "Consumer Rights & Defective Goods",
  property: "Tenancy & Property Dispute",
  criminal_bns: "Criminal Law & Bail (BNS / BNSS)",
  cheque_bounce: "Cheque Bounce (Section 138 NI Act)",
  family: "Family & Matrimonial Law",
  cyber: "Cyber Fraud & Digital Data",
  labour: "Employment & Workplace Law",
  constitutional_rti: "Rights & RTI",
  other: "General Legal Inquiry",
};

const POPULAR_QUESTIONS = [
  "My landlord refuses to return my ₹50,000 security deposit",
  "I was injured in a car accident. How do I claim insurance under MACT?",
  "Received a defective product online and the seller won't refund me",
  "Got a legal demand notice for a bounced cheque under Section 138",
];

const SAMPLE_DOCS = [
  {
    title: "Tenancy Eviction & Rent Demand Notice",
    badge: "Tenancy Dispute",
    snippet: `LEGAL NOTICE UNDER SECTION 106 OF THE TRANSFER OF PROPERTY ACT, 1882\n\nTo: Mr. R. Sharma (Tenant)\nWhereas you have defaulted on monthly rent for 3 consecutive months amounting to INR 60,000 for premises Flat 302, Green Park, New Delhi.\nYou are hereby called upon to quit, vacate, and deliver peaceful vacant possession of the scheduled premises within 15 days of receipt of this notice, failing which legal proceedings for eviction and recovery of mesne profits will be initiated against you at your sole cost and consequence.\n\nDate: 12th October 2026\nAdvocate for Landlord`,
  },
  {
    title: "Consumer Defective Goods Notice",
    badge: "Consumer Rights",
    snippet: `NOTICE UNDER SECTION 35 OF THE CONSUMER PROTECTION ACT, 2019\n\nTo: Customer Grievance Cell, Apex Electronics Pvt Ltd\nSubject: Deficiency in service and supply of defective appliance (Invoice #AP-9821)\n\nThe complainant purchased the aforementioned refrigerator with a 2-year warranty. Within 30 days, the compressor failed. Despite 4 registered service complaints, no technician visited.\nDemand is hereby made to either replace the appliance with a brand new unit or refund the invoice amount of INR 45,000 with 12% interest within 7 days, failing which a complaint before the District Consumer Disputes Redressal Commission will be instituted.`,
  },
];

const THINKING_STEPS = [
  "Analyzing your situation under Indian statutes…",
  "Checking legal precedents and statutory timelines…",
  "Preparing simple, plain-language guidance for you…",
];

export default function CitizenPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f8fafc]" />}>
      <CitizenPortalContent />
    </Suspense>
  );
}

function CitizenPortalContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";

  const { lang, t } = useLanguage();
  const me = useQuery(api.accounts.me);
  const chatSessions = useQuery(api.chat.mySessions);
  const respond = useAction(api.chat.respond);
  const findAdvocates = useAction(api.advocates.findAdvocates);
  const grantConsent = useAction(api.chat.grantConsent);
  const generateUploadUrl = useMutation(api.summarizer.generateUploadUrl);
  const analyzeDocument = useAction(api.summarizer.analyzeDocument);

  const [activeTab, setActiveTab] = useState<"chat" | "document">("chat");

  // Chat State
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content:
        "Namaste! I am your NyayaSetu Citizen Legal Assistant. Describe your situation in plain words — for example, 'My landlord won’t return my security deposit' or 'I had an accident and need insurance compensation.' I will explain your legal rights, statutory rules, and help you connect with verified advocates.",
      timestamp: "Just now",
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [thinkIdx, setThinkIdx] = useState(0);
  const [animateIdx, setAnimateIdx] = useState<number | null>(null);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [copiedMsgIdx, setCopiedMsgIdx] = useState<number | null>(null);
  const [attachedDoc, setAttachedDoc] = useState<{ name: string; text: string } | null>(null);
  const [chatDocBusy, setChatDocBusy] = useState(false);
  const [chatDocStatus, setChatDocStatus] = useState<string | null>(null);
  const [chatDocError, setChatDocError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [needsLocation, setNeedsLocation] = useState(false);
  const [city, setCity] = useState("");
  const [advocates, setAdvocates] = useState<Advocate[] | null>(null);
  const [findingAdv, setFindingAdv] = useState(false);
  const [consentName, setConsentName] = useState("");
  const [consentPhone, setConsentPhone] = useState("");
  const [consenting, setConsenting] = useState(false);
  const [consentDone, setConsentDone] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Document Summarizer State (Real Convex Backend)
  const [selectedSampleDoc, setSelectedSampleDoc] = useState<number | null>(0);
  const [docTitle, setDocTitle] = useState(SAMPLE_DOCS[0].title);
  const [pastedDocText, setPastedDocText] = useState(SAMPLE_DOCS[0].snippet);
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [storageId, setStorageId] = useState<string | undefined>(undefined);
  const [docBusy, setDocBusy] = useState(false);
  const [docExtracting, setDocExtracting] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [docExtractNotice, setDocExtractNotice] = useState<string | null>(null);
  const [customDocAnalysis, setCustomDocAnalysis] = useState<any | null>(null);

  useEffect(() => {
    if (initialQuery && messages.length === 1 && !busy && me) {
      void send(initialQuery);
    }
  }, [initialQuery, me]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, advocates, busy]);

  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setThinkIdx((i) => (i + 1) % THINKING_STEPS.length), 1300);
    return () => clearInterval(t);
  }, [busy]);

  function startNewChat() {
    setSessionId(null);
    setCategory(null);
    setAdvocates(null);
    setConsentDone(false);
    setFollowUps([]);
    setAnimateIdx(null);
    setAttachedDoc(null);
    setMessages([
      {
        role: "assistant",
        content:
          lang === "HI"
            ? "नई कानूनी बातचीत शुरू हो गई है। अपनी समस्या और शहर बताएं, मैं भारतीय कानून के अनुसार सरल भाषा में मार्गदर्शन करूंगा।"
            : "Started a new legal conversation. Tell me what happened and your city, and I will explain the relevant Indian law and next steps.",
        timestamp: "Just now",
      },
    ]);
  }

  function loadSession(s: any) {
    setSessionId(s._id);
    setCategory(s.category || null);
    setCity(s.location || "");
    setAdvocates(null);
    setFollowUps([]);
    setAnimateIdx(null);
    setConsentDone(Boolean(s.consentToShare));
    setMessages(
      (s.messages || []).map((m: any) => ({
        role: m.role === "user" ? "user" : "assistant",
        content: m.content,
      })),
    );
  }

  async function handleChatAttach(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setChatDocBusy(true);
    setChatDocError(null);
    setChatDocStatus(lang === "HI" ? "दस्तावेज़ पढ़ा जा रहा है..." : "Reading document...");
    try {
      const extracted = await extractTextFromFile(file, {
        ocrLang: lang === "HI" ? "eng+hin" : "eng",
        onStatus: (msg) => setChatDocStatus(msg),
      });
      if (!extracted) {
        setChatDocError(
          lang === "HI"
            ? `${file.name} से टेक्स्ट नहीं पढ़ा जा सका। कृपया साफ़ PDF, DOCX, TXT या स्पष्ट फोटो अपलोड करें।`
            : `Could not extract readable text from ${file.name}. Try a clearer PDF, DOCX, TXT, or photo.`,
        );
        return;
      }
      setAttachedDoc({ name: file.name, text: extracted });
    } catch (err) {
      setChatDocError(
        err instanceof Error
          ? err.message
          : lang === "HI"
            ? `${file.name} पढ़ने में समस्या आई। कृपया दूसरी फ़ाइल या टेक्स्ट चुनें।`
            : `Failed to read ${file.name}. Please try another file.`,
      );
    } finally {
      setChatDocBusy(false);
      setChatDocStatus(null);
      e.target.value = "";
    }
  }

  function copyAnswer(idx: number, content: string) {
    void navigator.clipboard.writeText(content);
    setCopiedMsgIdx(idx);
    setTimeout(() => setCopiedMsgIdx(null), 1800);
  }

  async function send(queryText?: string) {
    const rawText = (queryText || input).trim();
    const docSnapshot = attachedDoc;
    if ((!rawText && !docSnapshot) || busy || chatDocBusy) return;
    const text =
      rawText ||
      (lang === "HI"
        ? "कृपया इस संलग्न कानूनी दस्तावेज़ का विश्लेषण करें और मुख्य बातें व अगले कदम सरल भाषा में समझाएं।"
        : "Please analyze the attached legal document and explain the key obligations, deadlines, and next steps.");

    setInput("");
    setFollowUps([]);
    setChatDocError(null);
    setAttachedDoc(null);

    const displayUserMsg = docSnapshot ? `${text}\n\n[Attached: ${docSnapshot.name}]` : text;
    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((m) => [...m, { role: "user", content: displayUserMsg, timestamp: now }]);
    setBusy(true);

    try {
      const r = await respond({
        sessionId: (sessionId as any) ?? undefined,
        history,
        message: text,
        language: lang,
        documentContext: docSnapshot?.text,
      });

      setSessionId(r.sessionId);
      setCategory(r.category);
      setNeedsLocation(r.needsLocation && r.category !== "other");
      if (r.location) setCity(r.location);
      setFollowUps(r.followUps ?? []);
      setMessages((m) => {
        const nextIdx = m.length;
        setAnimateIdx(nextIdx);
        return [
          ...m,
          {
            role: "assistant",
            content: r.answer,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ];
      });
    } catch {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content:
            "I could not connect to the assistant service. Please check your network and try again.",
          timestamp: "Error",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function shareWithAdvocate() {
    if (!sessionId || !consentName.trim() || !consentPhone.trim()) return;
    setConsenting(true);

    try {
      await grantConsent({
        sessionId: sessionId as any,
        contactName: consentName.trim(),
        contactPhone: consentPhone.trim(),
      });
      setConsentDone(true);
    } finally {
      setConsenting(false);
    }
  }

  async function locateAdvocates() {
    if (!category || category === "other") return;
    setFindingAdv(true);
    setAdvocates(null);

    try {
      const r = await findAdvocates({
        practiceArea: CATEGORY_LABEL[category] ?? category,
        city: city || undefined,
      });
      setAdvocates(r.advocates);
    } catch {
      setAdvocates([]);
    } finally {
      setFindingAdv(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocError(null);
    setDocExtracting(true);
    setDocExtractNotice(
      lang === "HI" ? `${file.name} पढ़ा जा रहा है...` : `Reading ${file.name}...`,
    );
    setFileName(file.name);
    setSelectedSampleDoc(null);
    setStorageId(undefined);
    setDocTitle(file.name.replace(/\.[^/.]+$/, ""));

    try {
      const extracted = await extractTextFromFile(file, {
        ocrLang: lang === "HI" ? "eng+hin" : "eng",
        onStatus: (msg) => setDocExtractNotice(msg),
      });
      if (extracted) {
        setPastedDocText(extracted);
        setDocExtractNotice(
          `Extracted ${extracted.split(/\s+/).length} words from ${file.name}.`,
        );
      } else {
        setPastedDocText("");
        setDocExtractNotice(null);
        setDocError(
          `Could not detect readable text in ${file.name}. Please paste the notice text below or try a clearer PDF/image.`,
        );
      }

      if (me) {
        try {
          const uploadUrl = await generateUploadUrl({});
          const uploadRes = await fetch(uploadUrl, {
            method: "POST",
            headers: { "Content-Type": file.type || "application/octet-stream" },
            body: file,
          });
          if (uploadRes.ok) {
            const json = await uploadRes.json();
            setStorageId(json.storageId);
          }
        } catch {
          // Optional cloud attachment failed; text extraction still proceeds cleanly.
        }
      }
    } catch (err) {
      setPastedDocText("");
      setDocExtractNotice(null);
      setDocError(
        err instanceof Error
          ? err.message
          : "Could not read file. You can paste the document text directly below.",
      );
    } finally {
      setDocExtracting(false);
      e.target.value = "";
    }
  }

  async function analyzeCustomDocument() {
    if (!pastedDocText.trim()) {
      setDocError(
        lang === "HI"
          ? "कृपया पहले दस्तावेज़ का टेक्स्ट पेस्ट करें या साफ़ PDF/DOCX/TXT अपलोड करें।"
          : "No readable text found yet. Please paste the document text above or upload a clearer PDF/DOCX/TXT.",
      );
      return;
    }
    setDocBusy(true);
    setDocError(null);

    try {
      const res = await analyzeDocument({
        title: docTitle.trim() || fileName || "Legal Notice Summary",
        fileName,
        storageId: storageId as any,
        text: pastedDocText,
        mode: "citizen",
        language: lang,
      });
      setCustomDocAnalysis({
        title: docTitle.trim() || fileName || "Legal Notice Summary",
        summary: res.summary,
        importantPoints: res.importantPoints,
        keyClauses: res.keyClauses,
        deadlinesAndObligations: res.deadlinesAndObligations,
        riskLevel: res.riskLevel,
      });
    } catch (err) {
      setDocError(err instanceof Error ? err.message : "Failed to summarize document.");
    } finally {
      setDocBusy(false);
    }
  }

  function downloadSummary(item: any) {
    const content = [
      `NYAYASETU DOCUMENT SUMMARY: ${item.title}`,
      `Risk Level: ${item.riskLevel}`,
      "",
      "PLAIN-LANGUAGE EXPLANATION:",
      item.summary,
      "",
      "IMPORTANT POINTS:",
      ...(item.importantPoints || []).map((p: string) => `- ${p}`),
      "",
      "KEY CLAUSES:",
      ...(item.keyClauses || []).map((c: string) => `- ${c}`),
      "",
      "DEADLINES & OBLIGATIONS:",
      item.deadlinesAndObligations,
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(item.title || "notice-summary").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-[#081a33]">
      <Nav />

      {/* Gated Experience for Unauthenticated Visitors */}
      <Unauthenticated>
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-6">
          <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl grid lg:grid-cols-12">
            <div className="relative min-h-[380px] lg:col-span-5 flex flex-col justify-between overflow-hidden bg-[#0b1728] p-8 text-white">
              <Image
                src="/images/citizen-help.jpg.avif"
                alt="NyayaSetu Citizen Legal Consultation"
                fill
                priority
                className="object-cover opacity-35"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#06101e] via-[#0b1728]/75 to-transparent" />

              <div className="relative z-10">
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/20 px-3.5 py-1 text-xs font-bold text-cyan-200 backdrop-blur-md">
                  <Scale size={14} />
                  <span>Citizen Legal AI & Protection</span>
                </div>

                <h2 className="mt-5 text-2xl sm:text-3xl font-black text-white leading-snug">
                  Your Rights in Everyday Plain Words
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Understand legal demand notices, tenancy disputes, consumer claims, and motor accidents without paying fees just to decipher a letter.
                </p>
              </div>

              <div className="relative z-10 space-y-2.5 pt-6 border-t border-white/10 text-xs">
                <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/10 p-2.5 backdrop-blur-md">
                  <ShieldCheck size={16} className="text-emerald-400 shrink-0" />
                  <span className="text-slate-200">DPDP Act Compliant: Automatic identity masking</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/10 p-2.5 backdrop-blur-md">
                  <CheckCircle2 size={16} className="text-amber-400 shrink-0" />
                  <span className="text-slate-200">100% Free for Citizens & Litigants</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between bg-white">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-800 border border-blue-200">
                    Client Account Required
                  </span>
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <Lock size={13} /> Secure Access
                  </span>
                </div>

                <h3 className="mt-4 text-2xl font-black text-[#081a33]">
                  Sign In to Start Your Legal Consultation
                </h3>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600">
                  Sign in with your client account to ask legal questions, save chat history, and upload notices for real AI summarization.
                </p>

                <div className="mt-6 space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    What you can access once signed in:
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs text-slate-700">
                      <Sparkles size={16} className="text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-slate-900">Tenancy & Eviction Notices:</span>
                        <p className="text-[11px] text-slate-500 mt-0.5">Know your rights under Section 106 TPA before vacating or paying disputed arrears.</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs text-slate-700">
                      <Sparkles size={16} className="text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-slate-900">Consumer Protection Claims:</span>
                        <p className="text-[11px] text-slate-500 mt-0.5">Defective products, service denial, and filing steps before District Consumer Commissions.</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs text-slate-700">
                      <Sparkles size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-slate-900">Motor Accident & Cheque Bounce:</span>
                        <p className="text-[11px] text-slate-500 mt-0.5">Claim compensation under MACT Section 166 or respond to 15-day Section 138 demand notices.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
                <Link
                  href="/login?role=citizen"
                  className="btn-primary flex-1 flex items-center justify-center gap-2 py-3.5 px-5 text-xs sm:text-sm font-bold shadow-lg shadow-blue-600/20"
                >
                  <UserCheck size={16} />
                  <span>Sign In as Client</span>
                  <ArrowRight size={14} />
                </Link>

                <Link
                  href="/signup?role=citizen"
                  className="btn-outline flex-1 flex items-center justify-center gap-2 py-3.5 px-5 text-xs sm:text-sm font-bold"
                >
                  <span>Create Free Client Account</span>
                </Link>
              </div>

              <p className="mt-3 text-center text-[11px] text-slate-400">
                Are you an advocate?{" "}
                <Link href="/signup?role=advocate" className="text-blue-600 hover:underline font-semibold">
                  Register in the Advocate Portal →
                </Link>
              </p>
            </div>
          </div>
        </main>
      </Unauthenticated>

      {/* Authenticated Experience */}
      <Authenticated>
        <div className="border-b border-slate-200/80 bg-white">
          <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 py-5 sm:flex-row sm:items-center sm:px-6">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#3157d5]">
                  <Scale size={17} />
                </span>
                <p className="section-label">LEGAL ASSISTANT & SUMMARIZER</p>
              </div>
              <h1 className="mt-1 text-2xl font-black text-[#081a33]">
                {t.pages.citizenTitle}
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Clear Indian legal rights · Automatic privacy protection · Saved in Convex.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {me?.accountType === "advocate" ? (
                <Link href="/dashboard" className="btn-outline text-xs py-2 px-3">
                  Open Lawyer Dashboard →
                </Link>
              ) : (
                <Link href="/user-dashboard" className="btn-outline text-xs py-2 px-3">
                  Open User Dashboard →
                </Link>
              )}

              <div className="flex items-center gap-1 rounded-2xl bg-slate-100 p-1.5 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTab("chat")}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all duration-150 ${
                    activeTab === "chat"
                      ? "bg-white text-[#081a33] shadow-sm"
                      : "text-slate-600 hover:text-[#081a33]"
                  }`}
                >
                  <MessageSquare size={14} className={activeTab === "chat" ? "text-[#3157d5]" : ""} />
                  <span>{t.pages.citizenChatTab}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("document")}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all duration-150 ${
                    activeTab === "document"
                      ? "bg-white text-[#081a33] shadow-sm"
                      : "text-slate-600 hover:text-[#081a33]"
                  }`}
                >
                  <FileSearch size={14} className={activeTab === "document" ? "text-amber-600" : ""} />
                  <span>{t.pages.citizenDocTab}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-100 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-900">
            <div className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-[#3157d5] shrink-0" />
              <span>
                <strong>Privacy Active:</strong> Your phone numbers, Aadhaar, and identifiers are automatically masked before AI processing.
              </span>
            </div>
            {category && category !== "other" && (
              <span className="badge text-[10px] font-bold">
                Topic: {CATEGORY_LABEL[category] ?? category}
              </span>
            )}
          </div>

          {/* TAB 1: AI CHAT ASSISTANT WITH HISTORY */}
          {activeTab === "chat" && (
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Saved Chat History */}
              <aside className="kanoon-card lg:col-span-3 space-y-3 h-fit">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
                    Conversations
                  </h3>
                  <button
                    type="button"
                    onClick={startNewChat}
                    className="btn-primary py-1.5 px-2.5 text-[11px]"
                  >
                    <Plus size={12} />
                    <span>New Chat</span>
                  </button>
                </div>

                <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
                  {!chatSessions || chatSessions.length === 0 ? (
                    <p className="text-[11px] text-slate-400 py-4 text-center">
                      Your saved chats appear here.
                    </p>
                  ) : (
                    chatSessions.map((s: any) => (
                      <button
                        key={s._id}
                        type="button"
                        onClick={() => loadSession(s)}
                        className={`w-full text-left rounded-xl border p-2.5 text-xs transition ${
                          sessionId === s._id
                            ? "border-blue-400 bg-blue-50/70"
                            : "border-slate-100 bg-slate-50 hover:bg-white"
                        }`}
                      >
                        <p className="font-bold text-slate-800 truncate">
                          {s.summary || "Legal Inquiry"}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {new Date(s.createdAt).toLocaleDateString("en-IN")} ·{" "}
                          {CATEGORY_LABEL[s.category] ?? s.category ?? "General"}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </aside>

              {/* Main Chat Thread */}
              <div className="lg:col-span-9 flex flex-1 flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl">
                {messages.length <= 2 && (
                  <div className="border-b border-slate-100 bg-slate-50/70 p-3 sm:px-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Tap to ask instantly:
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {POPULAR_QUESTIONS.map((q, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => void send(q)}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-blue-400 hover:bg-blue-50 hover:text-[#3157d5]"
                        >
                          &ldquo;{q}&rdquo;
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div
                  ref={scrollRef}
                  className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6"
                  style={{ minHeight: "380px", maxHeight: "520px" }}
                >
                  {messages.map((m, i) => (
                    <div
                      key={i}
                      className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`flex max-w-[90%] gap-3 sm:max-w-[78%] ${
                          m.role === "user" ? "flex-row-reverse" : "flex-row"
                        }`}
                      >
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                            m.role === "user"
                              ? "bg-[#3157d5] text-white"
                              : "bg-[#081a33] text-amber-300"
                          }`}
                        >
                          {m.role === "user" ? "You" : <Scale size={16} />}
                        </div>

                        <div>
                          <div
                            className={`rounded-2xl p-4 text-xs sm:text-sm leading-relaxed ${
                              m.role === "user"
                                ? "rounded-tr-none bg-[#3157d5] text-white shadow-md"
                                : "rounded-tl-none border border-slate-200/80 bg-white text-slate-800 shadow-sm"
                            }`}
                          >
                            <TypingMessage
                              content={m.content}
                              animate={m.role === "assistant" && animateIdx === i}
                            />
                          </div>
                          <div
                            className={`mt-1 flex items-center gap-2 text-[10px] text-slate-400 ${
                              m.role === "user" ? "justify-end" : "justify-start"
                            }`}
                          >
                            {m.timestamp && <span>{m.timestamp}</span>}
                            {m.role === "assistant" && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => copyAnswer(i, m.content)}
                                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                >
                                  {copiedMsgIdx === i ? (
                                    <>
                                      <Check size={10} className="text-emerald-600" />
                                      <span className="text-emerald-600">Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy size={10} />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    exportFormattedPdf({
                                      title: "NyayaSetu Legal Guidance",
                                      badge: lang === "HI" ? "हिन्दी" : "Indian Law AI",
                                      sections: [{ heading: "Legal Guidance", body: m.content }],
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                >
                                  <Download size={10} />
                                  <span>PDF</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  {!busy && followUps.length > 0 && (
                    <div className="flex flex-wrap gap-2 pl-11">
                      {followUps.map((fq, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => void send(fq)}
                          className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-[#3157d5] transition hover:bg-blue-100"
                        >
                          {fq} →
                        </button>
                      ))}
                    </div>
                  )}

                  {busy && (
                    <div className="flex justify-start">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#081a33] text-amber-300">
                          <Scale size={16} />
                        </div>
                        <div className="flex items-center gap-2.5 rounded-2xl rounded-tl-none border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-sm">
                          <span className="flex gap-1">
                            <span className="h-2 w-2 animate-bounce rounded-full bg-[#3157d5] [animation-delay:-0.3s]" />
                            <span className="h-2 w-2 animate-bounce rounded-full bg-[#3157d5] [animation-delay:-0.15s]" />
                            <span className="h-2 w-2 animate-bounce rounded-full bg-[#3157d5]" />
                          </span>
                          <span>{THINKING_STEPS[thinkIdx]}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {category && category !== "other" && !busy && (
                    <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/70 to-white p-5 shadow-sm">
                      <div className="flex items-start gap-3.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#3157d5] text-white shadow-md">
                          <Scale size={20} />
                        </div>
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="text-sm font-black text-[#081a33]">
                              Connect with a Verified Advocate
                            </h4>
                            <span className="badge-gold text-[10px] font-bold">
                              {CATEGORY_LABEL[category] ?? category}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600">
                            Based on your situation, consulting an advocate specialized in {CATEGORY_LABEL[category] ?? category} is recommended.
                          </p>

                          <div className="mt-3.5 flex flex-wrap items-center gap-2">
                            {needsLocation && (
                              <div className="relative">
                                <MapPin size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                  className="input pl-8 text-xs py-2 max-w-[200px]"
                                  placeholder="Your City (e.g. Delhi)"
                                  value={city}
                                  onChange={(e) => setCity(e.target.value)}
                                />
                              </div>
                            )}

                            <button
                              type="button"
                              className="btn py-2 text-xs"
                              disabled={findingAdv}
                              onClick={() => void locateAdvocates()}
                            >
                              {findingAdv ? "Searching Advocate Network..." : "Find Verified Advocates"}
                            </button>
                          </div>
                        </div>
                      </div>

                      {advocates && advocates.length > 0 && (
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          {advocates.map((adv, idx) => (
                            <div
                              key={`${adv.name}-${idx}`}
                              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="text-sm font-bold text-[#081a33]">{adv.name}</p>
                                  {adv.city && (
                                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                                      <MapPin size={10} /> {adv.city}
                                    </p>
                                  )}
                                </div>
                                <span className="badge-success text-[10px] font-bold">Verified</span>
                              </div>

                              <div className="mt-3 flex items-center gap-3 border-t border-slate-100 pt-2.5 text-xs">
                                {adv.phone && (
                                  <a
                                    href={`tel:${adv.phone}`}
                                    className="font-bold text-[#3157d5] hover:underline flex items-center gap-1"
                                  >
                                    <Phone size={11} /> Call
                                  </a>
                                )}
                                {adv.url && (
                                  <a
                                    href={adv.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-bold text-slate-700 hover:text-[#3157d5] flex items-center gap-1"
                                  >
                                    <span>Profile</span>
                                    <ExternalLink size={11} />
                                  </a>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {category && category !== "other" && !busy && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                      {!consentDone ? (
                        <div>
                          <div className="flex items-center gap-2">
                            <CheckCircle2 size={16} className="text-emerald-700" />
                            <h4 className="text-xs sm:text-sm font-bold text-emerald-950">
                              Have an Advocate Call You Back (Optional)
                            </h4>
                          </div>
                          <p className="mt-1 text-xs text-emerald-800/80">
                            Share your name and contact number with your explicit consent under DPDP Act norms.
                          </p>

                          <div className="mt-3 grid gap-2 sm:grid-cols-2">
                            <input
                              className="input text-xs"
                              placeholder="Your Name (e.g. Ramesh Kumar)"
                              value={consentName}
                              onChange={(e) => setConsentName(e.target.value)}
                            />
                            <input
                              className="input text-xs"
                              placeholder="Phone Number or WhatsApp"
                              value={consentPhone}
                              onChange={(e) => setConsentPhone(e.target.value)}
                            />
                          </div>

                          <button
                            type="button"
                            className="mt-3 inline-flex items-center justify-center rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-800 disabled:opacity-50"
                            disabled={consenting || !consentName.trim() || !consentPhone.trim()}
                            onClick={() => void shareWithAdvocate()}
                          >
                            {consenting ? "Sharing Consent..." : "Connect Me with an Advocate"}
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                          <CheckCircle2 size={16} />
                          <span>Your request has been shared with verified advocates.</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-200 bg-white p-3 sm:p-4">
                  {chatDocStatus && (
                    <div className="mb-2 inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
                      <span>{chatDocStatus}</span>
                    </div>
                  )}
                  {chatDocError && (
                    <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
                      <span>{chatDocError}</span>
                      <button type="button" onClick={() => setChatDocError(null)}>
                        <X size={13} />
                      </button>
                    </div>
                  )}
                  {attachedDoc && (
                    <div className="mb-2 inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800">
                      <Paperclip size={13} />
                      <span>Attached: {attachedDoc.name}</span>
                      <button
                        type="button"
                        onClick={() => setAttachedDoc(null)}
                        className="text-blue-600 hover:text-red-600"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 focus-within:border-blue-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-100">
                    <label
                      className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-[#081a33]"
                      title="Attach PDF, DOCX, TXT, or scanned image"
                    >
                      {chatDocBusy ? (
                        <Loader2 size={15} className="animate-spin text-blue-600" />
                      ) : (
                        <Paperclip size={15} />
                      )}
                      <input
                        type="file"
                        accept=".pdf,.docx,.txt,.md,.csv,.rtf,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/*"
                        className="hidden"
                        disabled={chatDocBusy}
                        onChange={(e) => void handleChatAttach(e)}
                      />
                    </label>

                    <textarea
                      className="min-h-[44px] max-h-32 flex-1 resize-none bg-transparent px-2 py-1 text-xs sm:text-sm text-[#081a33] placeholder:text-slate-400 outline-none"
                      rows={1}
                      placeholder={
                        lang === "HI"
                          ? "भारतीय कानून से जुड़ा कोई भी सवाल पूछें या PDF/फोटो संलग्न करें..."
                          : "Ask any legal question or attach a PDF / DOCX / photo..."
                      }
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void send();
                        }
                      }}
                    />

                    <VoiceMicButton
                      lang={lang}
                      disabled={busy}
                      onTranscript={(spoken) =>
                        setInput((prev) => (prev ? `${prev} ${spoken}` : spoken))
                      }
                    />

                    <button
                      type="button"
                      className="btn h-10 w-10 shrink-0 rounded-xl p-0 shadow-sm disabled:opacity-40"
                      disabled={busy || chatDocBusy || (!input.trim() && !attachedDoc)}
                      onClick={() => void send()}
                    >
                      <Send size={15} />
                    </button>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      Enter to send · Attach PDF/TXT · Voice ({lang === "HI" ? "हिन्दी" : "EN"})
                    </span>
                    <span>Informational assistance only</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: REAL CONVEX DOCUMENT & NOTICE SUMMARIZER */}
          {activeTab === "document" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div className="kanoon-card">
                  <div className="flex items-center gap-2">
                    <FileSearch size={18} className="text-amber-600" />
                    <h3 className="text-sm font-black text-[#081a33]">Sample Legal Notices</h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Select a sample notice or upload your own PDF/TXT document below:
                  </p>

                  <div className="mt-3 space-y-2">
                    {SAMPLE_DOCS.map((doc, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setSelectedSampleDoc(idx);
                          setDocTitle(doc.title);
                          setPastedDocText(doc.snippet);
                          setFileName(undefined);
                          setStorageId(undefined);
                          setCustomDocAnalysis(null);
                        }}
                        className={`w-full text-left rounded-2xl p-3 border text-xs font-semibold transition ${
                          selectedSampleDoc === idx
                            ? "border-[#3157d5] bg-blue-50/70 text-[#081a33]"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>{doc.title}</span>
                          <span className="badge text-[10px]">{doc.badge}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="kanoon-card space-y-3">
                  <h3 className="text-sm font-black text-[#081a33]">Upload or Paste Document</h3>

                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-3.5 text-xs font-bold text-slate-700 hover:border-blue-400">
                    {docExtracting ? (
                      <Loader2 size={16} className="animate-spin text-blue-600" />
                    ) : (
                      <Upload size={16} className="text-blue-600" />
                    )}
                    <span>
                      {docExtracting
                        ? "Reading document..."
                        : fileName
                          ? `File: ${fileName}`
                          : "Upload .pdf, .docx, .txt, or photo"}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.docx,.txt,.md,.csv,.rtf,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/*"
                      className="hidden"
                      disabled={docExtracting}
                      onChange={(e) => void handleFileUpload(e)}
                    />
                  </label>
                  {docExtractNotice && (
                    <p className="text-[11px] font-medium text-blue-700">{docExtractNotice}</p>
                  )}

                  <input
                    className="input text-xs"
                    placeholder="Document Title"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                  />

                  <textarea
                    className="input min-h-[140px] text-xs leading-5"
                    placeholder="Paste document text here..."
                    value={pastedDocText}
                    onChange={(e) => {
                      setPastedDocText(e.target.value);
                      setSelectedSampleDoc(null);
                    }}
                  />

                  {docError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                      {docError}
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn w-full text-xs py-2.5"
                    disabled={docBusy || docExtracting}
                    onClick={() => void analyzeCustomDocument()}
                  >
                    <Sparkles size={14} className="mr-1.5" />
                    <span>
                      {docExtracting
                        ? "Reading Document..."
                        : docBusy
                          ? "Analyzing & Saving..."
                          : "Summarize Document with AI"}
                    </span>
                  </button>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-7">
                {!customDocAnalysis ? (
                  <div className="kanoon-card text-center py-16">
                    <FileSearch size={36} className="mx-auto text-slate-300" />
                    <h4 className="mt-3 text-sm font-bold text-slate-700">
                      Click &ldquo;Summarize Document with AI&rdquo;
                    </h4>
                    <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                      Your uploaded file and summary will be extracted, saved in Convex, and available for download.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="kanoon-card border-blue-200 bg-gradient-to-br from-white to-blue-50/40">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="badge text-[10px] font-bold">Plain-Language Breakdown</span>
                        <div className="flex items-center gap-2">
                          <span className="badge-gold text-[10px] font-bold">
                            {customDocAnalysis.riskLevel}
                          </span>
                          <button
                            type="button"
                            onClick={() => downloadSummary(customDocAnalysis)}
                            className="btn-outline py-1 px-2.5 text-[11px]"
                          >
                            <Download size={12} />
                            <span>.TXT</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              exportFormattedPdf({
                                title: customDocAnalysis.title || "Legal Notice Summary",
                                badge: customDocAnalysis.riskLevel,
                                sections: [
                                  { heading: "Summary", body: customDocAnalysis.summary },
                                  { heading: "Important Points", items: customDocAnalysis.importantPoints },
                                  { heading: "Key Clauses", items: customDocAnalysis.keyClauses },
                                  { heading: "Deadlines & Obligations", body: customDocAnalysis.deadlinesAndObligations },
                                ],
                              })
                            }
                            className="btn-primary py-1 px-2.5 text-[11px]"
                          >
                            <Download size={12} />
                            <span>Export PDF</span>
                          </button>
                        </div>
                      </div>

                      <h3 className="mt-3 text-base font-black text-[#081a33]">
                        {customDocAnalysis.title}
                      </h3>
                      <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-700">
                        {customDocAnalysis.summary}
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="kanoon-card">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#081a33]">
                          <CheckCircle2 size={16} className="text-[#3157d5]" />
                          <span>Important Points</span>
                        </div>
                        <ul className="mt-3 space-y-2 text-xs text-slate-600">
                          {customDocAnalysis.importantPoints?.map((item: string, i: number) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <span className="font-bold text-[#3157d5]">•</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="kanoon-card">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#081a33]">
                          <Clock size={16} className="text-amber-600" />
                          <span>Dates & Obligations</span>
                        </div>
                        <p className="mt-3 text-xs leading-relaxed text-slate-700 font-semibold">
                          {customDocAnalysis.deadlinesAndObligations}
                        </p>
                      </div>
                    </div>

                    <div className="kanoon-card">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Key Clauses
                      </p>
                      <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                        {customDocAnalysis.keyClauses?.map((c: string, i: number) => (
                          <li key={i} className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
                            {c}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </Authenticated>

      <Footer />
    </div>
  );
}
