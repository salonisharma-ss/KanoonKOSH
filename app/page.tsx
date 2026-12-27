"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
  ArrowRight,
  ArrowUp,
  BrainCircuit,
  CheckCircle2,
  FileSearch,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  Briefcase,
  FileText,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Layers,
  GraduationCap,
  Building2,
  UserCheck,
  Lock,
  ExternalLink,
  HelpCircle,
  Award,
} from "lucide-react";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import AuthForm from "@/components/AuthForm";
import { RevealOnScroll, ScrollParallax } from "@/components/MotionPrimitives";
import { useLanguage } from "@/components/LanguageProvider";
import { HOME_CONTENT } from "@/lib/homeContent";

const LAW_AREAS = [
  {
    name: "Criminal Law",
    statutes: "BNS 2023 • BNSS 2023 • BSA 2023 • POCSO",
    desc: "Understand charges, bail provisions, FIR procedures, and trial stages under the newly enacted Bharatiya criminal codes.",
    query: "Bail provisions under BNSS 2023",
  },
  {
    name: "Motor Vehicles & MACT",
    statutes: "Motor Vehicles Act 1988 • MACT Rules",
    desc: "Compensation claims for road accidents, third-party insurance liability, and tribunal calculation principles.",
    query: "Motor accident compensation calculation under Section 166",
  },
  {
    name: "Consumer Protection",
    statutes: "Consumer Protection Act 2019",
    desc: "Defective goods, service deficiencies, unfair trade practices, and District Commission filing steps.",
    query: "Procedure to file consumer complaint for defective appliance",
  },
  {
    name: "Property & Tenancy",
    statutes: "Transfer of Property Act 1882 • Rent Control",
    desc: "Eviction notices, security deposit disputes, lease agreements, and title transfer regulations.",
    query: "Eviction notice requirements under Section 106 TPA",
  },
  {
    name: "Corporate & Commercial",
    statutes: "Companies Act 2013 • NI Act (Sec 138)",
    desc: "Cheque bounce proceedings, statutory demand notices, corporate compliance, and director duties.",
    query: "Statutory notice period for cheque bounce under Section 138 NI Act",
  },
  {
    name: "Constitutional & Rights",
    statutes: "Constitution of India • RTI Act 2005",
    desc: "Fundamental rights enforcement under Article 32/226, writ petitions, and public authority information requests.",
    query: "How to file an RTI application online",
  },
  {
    name: "Family & Matrimonial",
    statutes: "Hindu Marriage Act • PWDVA 2005 • CrPC 125",
    desc: "Maintenance petitions, domestic violence protection orders, custody rights, and mutual divorce procedures.",
    query: "Maintenance claim guidelines under Section 125 CrPC",
  },
  {
    name: "Cyber & Digital Data",
    statutes: "IT Act 2000 • DPDP Act 2023",
    desc: "Online fraud, financial phishing remedies, cyber cell complaints, and personal data privacy safeguards.",
    query: "Reporting unauthorized online banking transaction to Cyber Cell",
  },
  {
    name: "Arbitration & Dispute Resolution",
    statutes: "Arbitration & Conciliation Act 1996",
    desc: "Section 9 interim relief, Section 11 arbitrator appointments, and enforcement of arbitral awards.",
    query: "Appointment of arbitrator under Section 11",
  },
  {
    name: "Workplace & Labour",
    statutes: "Industrial Disputes • POSH Act 2013",
    desc: "Wrongful termination, unpaid gratuity/salary claims, and Internal Committee workplace grievance protocols.",
    query: "Employer obligations under POSH Act",
  },
];

const PLATFORM_PILLARS = [
  {
    icon: BrainCircuit,
    title: "AI Legal Assistant",
    desc: "Ask questions across Indian statutes. Receive plain-language explanations with statutory citations.",
    link: "/citizen",
    tag: "Plain Language",
    image: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=700&q=80",
  },
  {
    icon: BookOpen,
    title: "Precedent Research",
    desc: "Search Supreme Court and High Court judgments with verified citations and case ratios.",
    link: "/updates",
    tag: "Verifiable Citations",
    image: "https://images.unsplash.com/photo-1505664194779-8beaceb93744?auto=format&fit=crop&w=700&q=80",
  },
  {
    icon: FileSearch,
    title: "Document Intelligence",
    desc: "Upload or paste legal notices, summons, and agreements. Extract obligations, deadlines, and risks.",
    link: "/citizen",
    tag: "Instant OCR & Summary",
    image: "https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=700&q=80",
  },
  {
    icon: FileText,
    title: "AI Legal Drafting",
    desc: "Generate court-ready legal notices, MACT claim petitions, demand letters, and written statements.",
    link: "/dashboard",
    tag: "Assisted Drafting",
    image: "https://images.unsplash.com/photo-1589994965851-a8f479c573a9?auto=format&fit=crop&w=700&q=80",
  },
  {
    icon: Briefcase,
    title: "Chambers Suite",
    desc: "Centralized client CRM, matter intake workflows, and statutory evidentiary checklists.",
    link: "/dashboard",
    tag: "Practice Management",
    image: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=700&q=80",
  },
  {
    icon: Users,
    title: "Advocate Directory",
    desc: "Connect citizens with verified advocates across High Courts and cities. BCI-aligned discovery.",
    link: "/marketplace",
    tag: "BCI Directory",
    image: "https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&w=700&q=80",
  },
  {
    icon: Scale,
    title: "Citizen Rights & Remedies",
    desc: "Understand your rights under consumer law, tenancy acts, and motor accidents in everyday words.",
    link: "/citizen",
    tag: "Know Your Rights",
    image: "https://images.unsplash.com/photo-1575505586569-646b2ca898fc?auto=format&fit=crop&w=700&q=80",
  },
  {
    icon: Sparkles,
    title: "Legal Updates & Gazette",
    desc: "Real-time curated feed of Supreme Court rulings, high court ratios, and gazette notifications.",
    link: "/updates",
    tag: "Daily Gazette Feed",
    image: "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=700&q=80",
  },
  {
    icon: ShieldCheck,
    title: "Privacy & Data Protection",
    desc: "Automatic PII masking (Aadhaar, phone, names). Strict data protection under the DPDP Act 2023.",
    link: "/#auth",
    tag: "DPDP Act Aligned",
    image: "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=700&q=80",
  },
];

const PERSONAS = [
  {
    id: "lawyers",
    label: "Lawyers & Advocates",
    icon: Briefcase,
    headline: "Research faster, draft smarter, and manage chambers with ease.",
    subtext: "Designed specifically for independent advocates and legal chambers handling daily civil, criminal, and motor accident matters.",
    image: "/images/lawyer-workspace.jpg.jpg",
    imageBadge: "Advocate Chambers Suite",
    statBadge: "Evidentiary Checklists & Drafting Studio",
    points: [
      "Grounded Indian Kanoon precedent research with direct citation verification",
      "Assisted drafting studio for legal demand notices and claim petitions",
      "Client CRM with guided intake checklists for evidentiary requirements",
      "Verified Bar Council enrolment directory profile for public discovery",
    ],
    actionText: "Open Lawyer Chambers",
    actionLink: "/dashboard",
  },
  {
    id: "citizens",
    label: "Citizens & Individuals",
    icon: Users,
    headline: "Plain-language answers for everyday legal issues.",
    subtext: "Navigate rent notices, consumer defect claims, and motor accident compensation without paying for a consultation just to understand a letter.",
    image: "/images/citizen-help.jpg.avif",
    imageBadge: "Plain-Language Citizen AI",
    statBadge: "100% Free · DPDP Act Identity Masked",
    points: [
      "Ask any legal question in plain English or Hindi and get simple step-by-step guidance",
      "Notice & Document Summarizer highlighting your rights, deadlines, and action items",
      "Automatic privacy protection — identifiers are redacted before AI inference",
      "Neutral directory to discover verified advocates near your city",
    ],
    actionText: "Ask Citizen AI Free",
    actionLink: "/citizen",
  },
  {
    id: "firms",
    label: "Law Firms",
    icon: Building2,
    headline: "Standardize research, drafting, and client intake across your practice.",
    subtext: "Empower associates, legal researchers, and partners with unified matter briefs, grounded case citations, and centralized CRM records.",
    image: "/images/india-legal-system.jpg.avif",
    imageBadge: "Practice-Wide Intelligence",
    statBadge: "High Court Precedent Index & Team CRM",
    points: [
      "Consistent research briefs grounded in verified Supreme Court & High Court cases",
      "Template-assisted notice and pleading generation across dispute practice groups",
      "Secure chambers workspace with role-based matter tracking and intake checklists",
      "Consented client lead management aligned with BCI non-solicitation guidelines",
    ],
    actionText: "Explore for Law Firms",
    actionLink: "/dashboard",
  },
  {
    id: "students",
    label: "Law Students & Researchers",
    icon: GraduationCap,
    headline: "Master statutes, court ratios, and Indian legal concepts faster.",
    subtext: "Ideal for LLB students, judiciary aspirants, and researchers seeking structured breakdowns of landmark Indian judgments and new legislation.",
    image: "/images/photo-1589578527966-fdac0f44566c.avif",
    imageBadge: "Judicial Precedents & Ratios",
    statBadge: "BNS / BNSS / BSA Statutory Breakdown",
    points: [
      "Instant breakdown of BNS, BNSS, and BSA provisions compared to old IPC/CrPC",
      "Extract ratio decidendi, procedural history, and bench opinions from judgments",
      "Understand complex contract and constitutional law principles with examples",
      "Daily curated feed of landmark High Court rulings and legislative amendments",
    ],
    actionText: "Explore Legal Research",
    actionLink: "/updates",
  },
];

const FAQS = [
  {
    q: "What is KanoonKOSH and how does it work?",
    a: "KanoonKOSH is an AI-powered legal intelligence, judgment summarization, and practice management platform built specifically for Indian law. It assists citizens in understanding legal notices and rights in plain language, while providing advocates with grounded precedent research, matter checklists, and assisted legal drafting.",
  },
  {
    q: "Can citizens ask legal questions for free?",
    a: "Yes. KanoonKOSH offers free access for citizens to ask plain-language questions, analyze notices, and search the verified advocate directory. It provides general statutory information and does not replace the counsel of a licensed advocate.",
  },
  {
    q: "Does KanoonKOSH cover the new criminal laws (BNS, BNSS, BSA)?",
    a: "Yes. The platform indexes the Bharatiya Nyaya Sanhita (BNS 2023), Bharatiya Nagarik Suraksha Sanhita (BNSS 2023), and Bharatiya Sakshya Adhiniyam (BSA 2023), allowing you to research provisions, bail rules, and procedural changes.",
  },
  {
    q: "Are the legal citations and judgments verified?",
    a: "Yes. KanoonKOSH uses verified Indian legal retrieval grounded in authentic Indian legal corpora (Indian Kanoon, eCourts, Supreme Court & High Court judgments). The AI does not fabricate case citations; each authority is verified against court records.",
  },
  {
    q: "How does the platform comply with Bar Council of India (BCI) rules?",
    a: "As per Rule 36 of the Bar Council of India Rules, advocates are not permitted to advertise or solicit briefs. KanoonKOSH operates strictly as an informational technology platform and neutral directory. We do not rank advocates, charge client commissions, or promote legal practices.",
  },
  {
    q: "Is my personal legal data kept private?",
    a: "Yes. In accordance with the Digital Personal Data Protection (DPDP) Act, 2023, personal identifiers such as phone numbers, Aadhaar numbers, and names are automatically masked or redacted before AI inference. Your consultations and matter notes remain private.",
  },
];

const SEARCH_PLACEHOLDERS = [
  "Ask any legal question under Indian law...",
  "e.g. Notice period for tenant eviction under TPA",
  "e.g. Compensation claim procedure in MACT",
  "e.g. Bail provisions under BNSS 2023",
  "e.g. Filing a consumer complaint online",
];

export default function Home() {
  const router = useRouter();
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.accounts.me);
  const { lang, t } = useLanguage();
  const homeData = HOME_CONTENT[lang];
  const localizedPillars = homeData.pillars.map((p, i) => ({
    ...p,
    icon: PLATFORM_PILLARS[i]?.icon ?? Scale,
  }));
  const localizedPersonas = homeData.personas.map((p, i) => ({
    ...p,
    icon: PERSONAS[i]?.icon ?? Users,
  }));
  const localizedLawAreas = homeData.lawAreas;
  const localizedFaqs = homeData.faqs;
  const localizedSteps = homeData.steps;
  const [searchQuery, setSearchQuery] = useState("");
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [activePersona, setActivePersona] = useState(0);
  const [pillarCategory, setPillarCategory] = useState<"all" | "citizen" | "advocate" | "resources">("all");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const visiblePillars =
    pillarCategory === "all"
      ? localizedPillars
      : localizedPillars.filter((p) => p.category === pillarCategory);

  useEffect(() => {
    const timer = setInterval(() => {
      setPlaceholderIdx((prev) => (prev + 1) % SEARCH_PLACEHOLDERS.length);
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    function handleScroll() {
      const totalScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (totalScroll > 0) {
        setScrollProgress((window.scrollY / totalScroll) * 100);
      }
      setShowScrollTop(window.scrollY > 350);
    }
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  function gatePortalHref(target: string): string {
    if (
      !isAuthenticated &&
      (target.startsWith("/citizen") ||
        target.startsWith("/summarizer") ||
        target.startsWith("/dashboard"))
    ) {
      return target.startsWith("/dashboard") ? "/signup?role=advocate" : "/signup";
    }
    if (isAuthenticated && me?.accountType === "advocate" && target.startsWith("/citizen")) {
      return "/dashboard?tab=assistant";
    }
    return target;
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    if (!isAuthenticated) {
      router.push("/signup");
      return;
    }
    if (me?.accountType === "advocate") {
      router.push("/dashboard?tab=assistant");
      return;
    }
    router.push(`/citizen?q=${encodeURIComponent(searchQuery.trim())}`);
  }

  function handlePillClick(query: string) {
    if (!isAuthenticated) {
      router.push("/signup");
      return;
    }
    if (me?.accountType === "advocate") {
      router.push("/dashboard?tab=assistant");
      return;
    }
    router.push(`/citizen?q=${encodeURIComponent(query)}`);
  }

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#111827] selection:bg-blue-100 selection:text-blue-900">
      {/* Top Scroll Reading Progress Indicator */}
      <div
        className="fixed top-0 left-0 h-[3px] bg-gradient-to-r from-blue-500 via-amber-400 to-amber-500 z-[120] transition-all duration-150 shadow-[0_0_10px_rgba(245,158,11,0.6)]"
        style={{ width: `${scrollProgress}%` }}
      />

      <Nav />

      <main>
        {/* SERENE LIGHT-THEME HERO SECTION */}
        <section className="relative overflow-hidden border-b border-slate-200/80 bg-[#faf9f6] pt-12 pb-16 sm:pt-16 lg:pt-20 lg:pb-24">
          {/* Subtle architectural backdrop watermark preserving hero glide motion */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
            <Image
              src="/images/main.jpg"
              alt=""
              fill
              priority
              className="animate-hero-glide object-cover object-center opacity-[0.06]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#faf9f6]/90 via-[#faf9f6]/80 to-[#faf9f6]" />
          </div>

          {/* Subtle ambient radial highlights */}
          <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-blue-500/8 blur-[110px]" />
          <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-amber-500/10 blur-[110px]" />

          <div className="relative z-10 mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
            <div
              className="hero-reveal-up inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-[#0f2342] shadow-xs"
              style={{ animationDelay: "40ms" }}
            >
              <span className="flex h-2 w-2 rounded-full bg-[#0f766e]" />
              <span>{t.home.heroBadge}</span>
            </div>

            <h1
              className="hero-reveal-up font-editorial mt-5 text-4xl font-bold tracking-tight text-[#0f2342] sm:text-5xl lg:text-[54px] leading-[1.12]"
              style={{ animationDelay: "100ms" }}
            >
              {t.home.heroTitle1}{" "}
              <span className="text-[#1d4ed8]">
                {t.home.heroTitle2}
              </span>
            </h1>

            <p
              className="hero-reveal-up mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#475569] sm:text-[17px]"
              style={{ animationDelay: "160ms" }}
            >
              {t.home.heroSubtitle}
            </p>

            {/* Clean Responsive Search Box */}
            <div className="hero-reveal-up mx-auto mt-8 max-w-2xl" style={{ animationDelay: "220ms" }}>
              <form
                onSubmit={handleSearchSubmit}
                className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-2xl border border-slate-300 bg-white p-2 shadow-lg shadow-slate-900/5 focus-within:border-[#1d4ed8] focus-within:ring-4 focus-within:ring-blue-500/10 transition-all"
              >
                <div className="flex flex-1 items-center min-w-0">
                  <Search size={19} className="ml-2.5 text-[#1d4ed8] shrink-0" aria-hidden="true" />
                  <input
                    type="text"
                    className="w-full bg-transparent px-3 py-2.5 text-sm sm:text-[15px] text-[#111827] placeholder:text-slate-400 outline-none"
                    placeholder={
                      lang === "HI"
                        ? "जैसे: किराया नोटिस या BNSS जमानत नियम पूछें"
                        : SEARCH_PLACEHOLDERS[placeholderIdx]
                    }
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  className="btn-primary shrink-0 rounded-xl px-5 py-2.5 text-sm font-semibold w-full sm:w-auto"
                >
                  <span>{t.home.researchBtn}</span>
                  <ArrowRight size={15} />
                </button>
              </form>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <span className="text-xs font-semibold text-[#475569]">
                  {t.home.popular}
                </span>
                {localizedLawAreas.slice(0, 4).map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => handlePillClick(item.query)}
                    className="law-tag"
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Distinct User Journey Entry Points */}
            <div
              className="hero-reveal-up mt-7 flex flex-wrap items-center justify-center gap-3"
              style={{ animationDelay: "280ms" }}
            >
              <Link
                href={gatePortalHref("/citizen")}
                className="btn-primary text-sm px-6 py-3 font-semibold"
              >
                <Users size={16} aria-hidden="true" />
                <span>{t.nav.citizenPortal}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>

              <Link
                href={gatePortalHref("/dashboard")}
                className="btn-outline text-sm px-5 py-3 font-semibold border-slate-300 text-[#0f2342]"
              >
                <Briefcase size={16} className="text-[#1d4ed8]" aria-hidden="true" />
                <span>{t.nav.advocatePortal}</span>
              </Link>
            </div>

            <p className="mt-4 text-xs text-[#64748b]">
              {t.home.disclaimerLine}
            </p>

            {/* Interactive 3D Workspace Preview Showcase (Light-Theme-First) */}
            <ScrollParallax maxShift={10} className="hero-reveal-up perspective-stage relative mx-auto mt-10 max-w-4xl">
              <div className="card-3d-tilt relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-2.5 shadow-xl shadow-slate-900/5">
                <div className="relative h-64 sm:h-72 md:h-80 w-full overflow-hidden rounded-2xl bg-[#f2f4f8]">
                  <Image
                    src="/images/hero-legal-help.jpg.avif"
                    alt="KanoonKOSH Guided Legal Workspace Preview"
                    fill
                    priority
                    className="object-cover opacity-20 transition-transform duration-700 ease-out hover:scale-[1.02]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-white/70 via-white/35 to-[#faf9f6]/95" />

                  <div className="animate-gentle-float absolute top-4 left-4 z-10 flex items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#0f2342] shadow-sm backdrop-blur-md">
                    <Scale size={14} className="text-[#1d4ed8] shrink-0" />
                    <span>{lang === "HI" ? "भारतीय कानून मार्गदर्शन" : "Indian Law Guidance"}</span>
                  </div>

                  <div className="animate-gentle-float-slow absolute top-4 right-4 z-10 hidden sm:flex items-center gap-2 rounded-xl border border-emerald-200 bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#0f766e] shadow-sm backdrop-blur-md">
                    <ShieldCheck size={14} className="shrink-0" />
                    <span>{lang === "HI" ? "DPDP गोपनीयता सुरक्षित" : "Privacy Protected"}</span>
                  </div>

                  {/* Preserved 3D Glass Guidance Preview Card */}
                  <div className="glass-panel-dark absolute bottom-4 inset-x-4 z-10 rounded-2xl p-4 sm:p-5 sm:flex sm:items-center sm:justify-between gap-4 text-left">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/25 text-[11px] font-bold text-blue-200">
                          Q
                        </span>
                        <p className="text-xs sm:text-sm font-semibold text-white">
                          {lang === "HI"
                            ? "“क्या मकान मालिक बिना 15 दिन के नोटिस के किरायेदार को हटा सकता है?”"
                            : "“Can a landlord evict a tenant without 15 days notice under TPA?”"}
                        </p>
                      </div>
                      <p className="text-xs text-slate-200 pl-7 leading-relaxed">
                        <strong className="text-emerald-300 font-semibold">
                          {lang === "HI" ? "संदर्भ:" : "Statutory Reference:"}
                        </strong>{" "}
                        {lang === "HI"
                          ? "संपत्ति अंतरण अधिनियम, 1882 की धारा 106 के तहत मासिक किरायेदारी समाप्त करने के लिए 15 दिन का लिखित नोटिस अनिवार्य है।"
                          : "Under Section 106 of the Transfer of Property Act, 1882, terminating a month-to-month lease requires a 15-day notice. Self-help eviction is not permitted."}
                      </p>
                    </div>

                    <Link
                      href={gatePortalHref("/citizen")}
                      className="mt-3 sm:mt-0 shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[#1d4ed8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1e40af] transition shadow-sm"
                    >
                      <span>{t.home.tryCitizenAi}</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              </div>
            </ScrollParallax>
          </div>
        </section>

        {/* CLEAN CAPABILITIES OVERVIEW (NO DECORATIVE CARD PHOTOS) */}
        <section className="page-container py-16 sm:py-20" id="features">
          <RevealOnScroll className="mx-auto max-w-2xl text-center">
            <p className="section-label">{t.home.suiteLabel}</p>
            <h2 className="font-editorial mt-2 text-3xl font-bold text-[#0f2342] sm:text-4xl">
              {t.home.suiteTitle}
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-[#475569]">
              {t.home.suiteSubtitle}
            </p>
          </RevealOnScroll>

          <RevealOnScroll delayMs={60}>
            <div
              role="tablist"
              aria-label={lang === "HI" ? "सेवा श्रेणी फ़िल्टर" : "Service category filter"}
              className="mt-8 flex flex-wrap justify-center gap-2"
            >
              {(
                [
                  { id: "all", label: lang === "HI" ? `सभी सेवाएं (${localizedPillars.length})` : `All Capabilities (${localizedPillars.length})` },
                  { id: "citizen", label: lang === "HI" ? "नागरिकों के लिए" : "For Citizens" },
                  { id: "advocate", label: lang === "HI" ? "वकीलों और चैंबर्स के लिए" : "For Advocates & Chambers" },
                  { id: "resources", label: lang === "HI" ? "संसाधन व गोपनीयता" : "Legal Resources & Privacy" },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={pillarCategory === cat.id}
                  onClick={() => setPillarCategory(cat.id)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    pillarCategory === cat.id
                      ? "bg-[#0f2342] text-white shadow-xs"
                      : "border border-slate-200 bg-white text-[#475569] hover:bg-[#f2f4f8] hover:text-[#0f2342]"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </RevealOnScroll>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visiblePillars.map((pillar, idx) => {
              const Icon = pillar.icon;
              const iconTone =
                pillar.category === "citizen"
                  ? "bg-[#eff6ff] text-[#1d4ed8]"
                  : pillar.category === "advocate"
                    ? "bg-[#f2f4f8] text-[#0f2342]"
                    : "bg-emerald-50 text-[#0f766e]";

              return (
                <RevealOnScroll
                  key={pillar.title}
                  delayMs={(idx % 3) * 65}
                  resetKey={pillarCategory}
                  className="h-full"
                >
                  <Link
                    href={gatePortalHref(pillar.link)}
                    className="kanoon-card card-3d-tilt group flex h-full flex-col justify-between p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconTone} transition group-hover:scale-105`}>
                          <Icon size={20} aria-hidden="true" />
                        </div>
                        <span className="rounded-full border border-slate-200 bg-[#faf9f6] px-2.5 py-1 text-[11px] font-medium text-[#475569]">
                          {pillar.tag}
                        </span>
                      </div>

                      <h3 className="mt-4 text-[18px] font-bold text-[#0f2342] group-hover:text-[#1d4ed8] transition">
                        {pillar.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                        {pillar.desc}
                      </p>
                    </div>

                    <div className="mt-5 pt-3 border-t border-slate-100">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d4ed8] group-hover:underline">
                        <span>{t.home.exploreCapability}</span>
                        <ArrowRight size={13} className="transition group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                </RevealOnScroll>
              );
            })}
          </div>
        </section>

        {/* WORKFLOW SWITCHER (CITIZEN VS ADVOCATE VS FIRMS) */}
        <section className="border-y border-slate-200/80 bg-white py-16 sm:py-20">
          <div className="page-container">
            <RevealOnScroll className="mx-auto max-w-2xl text-center">
              <p className="section-label">{t.home.workflowLabel}</p>
              <h2 className="font-editorial mt-2 text-3xl font-bold text-[#0f2342] sm:text-4xl">
                {t.home.workflowTitle}
              </h2>
              <p className="mt-3 text-sm sm:text-[15px] text-[#475569]">
                {t.home.workflowSubtitle}
              </p>
            </RevealOnScroll>

            <div className="mt-9 flex flex-wrap justify-center gap-2 border-b border-slate-200 pb-4">
              {localizedPersonas.map((p, idx) => {
                const Icon = p.icon;
                const isSelected = activePersona === idx;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActivePersona(idx)}
                    className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition ${
                      isSelected
                        ? "bg-[#0f2342] text-white shadow-xs"
                        : "border border-slate-200 bg-white text-[#475569] hover:bg-[#f2f4f8] hover:text-[#0f2342]"
                    }`}
                  >
                    <Icon size={16} className={isSelected ? "text-amber-300" : "text-slate-400"} />
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 rounded-3xl border border-slate-200 bg-[#faf9f6] p-6 sm:p-10">
              <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-7">
                  <span className="inline-flex rounded-md bg-[#eff6ff] px-2.5 py-1 text-xs font-semibold text-[#1d4ed8]">
                    {localizedPersonas[activePersona].label}
                  </span>
                  <h3 className="mt-3 text-2xl font-bold text-[#0f2342]">
                    {localizedPersonas[activePersona].headline}
                  </h3>
                  <p className="mt-2 text-sm sm:text-[15px] leading-relaxed text-[#475569]">
                    {localizedPersonas[activePersona].subtext}
                  </p>

                  <ul className="mt-6 space-y-3 text-sm text-[#111827]">
                    {localizedPersonas[activePersona].points.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <CheckCircle2 size={17} className="mt-0.5 text-[#0f766e] shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-8">
                    <Link
                      href={gatePortalHref(localizedPersonas[activePersona].actionLink)}
                      className="btn-primary text-sm px-6 py-3 font-semibold"
                    >
                      <span>{localizedPersonas[activePersona].actionText}</span>
                      <ArrowRight size={15} />
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-5 perspective-stage">
                  <ScrollParallax maxShift={8}>
                    <div className="card-3d-tilt relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg aspect-[4/3] flex flex-col justify-between p-5 group">
                      <Image
                        src={localizedPersonas[activePersona].image}
                        alt={localizedPersonas[activePersona].label}
                        fill
                        unoptimized={localizedPersonas[activePersona].image.endsWith(".svg")}
                        className="object-cover opacity-90 transition-transform duration-700 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0f2342]/90 via-[#0f2342]/25 to-transparent" />

                      <div className="relative z-10 flex items-center justify-between">
                        <span className="animate-gentle-float inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/95 px-3 py-1 text-xs font-semibold text-[#0f2342] shadow-xs">
                          <Sparkles size={13} className="text-[#1d4ed8]" />
                          {localizedPersonas[activePersona].label}
                        </span>
                      </div>

                      <div className="relative z-10 rounded-2xl border border-white/15 bg-[#0f2342]/90 p-4 backdrop-blur-md">
                        <p className="text-sm font-bold text-white">
                          {localizedPersonas[activePersona].headline}
                        </p>
                      </div>
                    </div>
                  </ScrollParallax>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* INDIAN LEGAL TOPICS GRID */}
        <section className="page-container py-16 sm:py-20">
          <RevealOnScroll className="mx-auto max-w-2xl text-center">
            <p className="section-label">{t.home.statutesLabel}</p>
            <h2 className="font-editorial mt-2 text-3xl font-bold text-[#0f2342] sm:text-4xl">
              {t.home.statutesTitle}
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-[#475569]">
              {t.home.statutesSubtitle}
            </p>
          </RevealOnScroll>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {localizedLawAreas.map((area, idx) => (
              <RevealOnScroll key={area.name} delayMs={(idx % 3) * 60} className="h-full">
                <button
                  type="button"
                  onClick={() => handlePillClick(area.query)}
                  className="kanoon-card h-full w-full text-left group hover:border-[#1d4ed8]/60"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[17px] font-bold text-[#0f2342] group-hover:text-[#1d4ed8] transition">
                      {area.name}
                    </h3>
                    <span className="text-xs text-[#1d4ed8] font-semibold group-hover:translate-x-0.5 transition shrink-0">
                      {t.home.exploreArrow}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs font-semibold text-[#b45309]">
                    {area.statutes}
                  </p>

                  <p className="mt-2 text-[13px] leading-relaxed text-[#475569]">
                    {area.desc}
                  </p>
                </button>
              </RevealOnScroll>
            ))}
          </div>
        </section>

        {/* 4-STEP HOW IT WORKS (LIGHT SUBTLE SECTION) */}
        <section className="border-t border-slate-200 bg-[#f2f4f8] py-16 sm:py-20">
          <div className="page-container">
            <RevealOnScroll className="mx-auto max-w-2xl text-center">
              <p className="section-label">{t.home.archLabel}</p>
              <h2 className="font-editorial mt-2 text-3xl font-bold text-[#0f2342] sm:text-4xl">
                {t.home.archTitle}
              </h2>
              <p className="mt-3 text-sm sm:text-[15px] text-[#475569]">
                {t.home.archSubtitle}
              </p>
            </RevealOnScroll>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {localizedSteps.map((step, idx) => (
                <RevealOnScroll key={step.num} delayMs={idx * 75} className="h-full">
                  <div className="kanoon-card card-3d-tilt h-full group p-6">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#eff6ff] text-xs font-bold text-[#1d4ed8] border border-blue-200/70 transition group-hover:bg-[#0f2342] group-hover:text-white">
                      {step.num}
                    </span>
                    <h3 className="mt-4 text-[17px] font-bold text-[#0f2342]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-[13px] leading-relaxed text-[#475569]">{step.desc}</p>
                  </div>
                </RevealOnScroll>
              ))}
            </div>
          </div>
        </section>

        {/* FREQUENTLY ASKED QUESTIONS */}
        <section className="page-container py-16 sm:py-20">
          <RevealOnScroll className="mx-auto max-w-2xl text-center">
            <p className="section-label">{t.home.faqLabel}</p>
            <h2 className="font-editorial mt-2 text-3xl font-bold text-[#0f2342] sm:text-4xl">
              {t.home.faqTitle}
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-[#475569]">
              {t.home.faqSubtitle}
            </p>
          </RevealOnScroll>

          <RevealOnScroll delayMs={70} className="mx-auto mt-10 max-w-3xl space-y-3">
            {localizedFaqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 bg-white transition-all overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between p-5 text-left text-sm sm:text-base font-bold text-[#0f2342]"
                  >
                    <span>{faq.q}</span>
                    <span className="ml-3 shrink-0 text-slate-400">
                      {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-100 bg-[#faf9f6] p-5 text-sm leading-relaxed text-[#475569]">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </RevealOnScroll>
        </section>

        {/* WORKSPACE ENTRY & REGISTRATION (#auth) */}
        <section id="auth" className="border-t border-slate-200/80 bg-white py-16 sm:py-20">
          <div className="page-container">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <RevealOnScroll className="lg:col-span-6">
                <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#0f766e] border border-emerald-200">
                  {t.home.startFreeBadge}
                </span>
                <h2 className="font-editorial mt-4 text-3xl font-bold tracking-tight text-[#0f2342] sm:text-4xl">
                  {t.home.startTitle}
                </h2>
                <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#475569] max-w-lg">
                  {t.home.startSubtitle}
                </p>

                <div className="mt-7 space-y-3 max-w-md text-sm text-[#111827]">
                  {homeData.authBullets.map((bullet, idx) => (
                    <div key={idx} className="flex items-start gap-2.5">
                      <CheckCircle2 size={18} className="mt-0.5 text-[#0f766e] shrink-0" />
                      <span>{bullet}</span>
                    </div>
                  ))}
                </div>
              </RevealOnScroll>

              <RevealOnScroll delayMs={90} className="flex justify-center lg:col-span-6">
                <AuthForm />
              </RevealOnScroll>
            </div>
          </div>
        </section>
      </main>

      {/* Light Frosted Back to Top Pill */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-4 py-2.5 text-xs font-semibold text-[#0f2342] shadow-lg backdrop-blur-md transition-all duration-200 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
        >
          <ArrowUp size={14} />
          <span>{t.home.topBtn}</span>
        </button>
      )}

      <Footer />
    </div>
  );
}
