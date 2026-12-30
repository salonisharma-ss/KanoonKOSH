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
    <div className="min-h-screen bg-[#ffffff] text-[#111111] selection:bg-[#762b3c]/20 selection:text-[#111111]">
      {/* Scroll Reading Progress Bar */}
      <div
        className="fixed top-0 left-0 h-[3px] bg-gradient-to-r from-[#111111] via-[#762b3c] to-[#252525] z-[120] transition-all duration-150"
        style={{ width: `${scrollProgress}%` }}
      />

      <Nav />

      <main>
        {/* BAND 1: CONCEPT A PAPER WHITE EDITORIAL HERO WITH FULL-COLOR ANIMATED SUPREME COURT VISUAL */}
        <section className="relative overflow-hidden border-b border-[#d8d5ce] bg-[#ffffff] pt-10 pb-16 sm:pt-14 lg:pt-16 lg:pb-20">
          {/* Subtle Natural-Color Architectural Backdrop (Preserving .animate-hero-glide) */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden select-none opacity-[0.06]">
            <Image
              src="/images/supreme-court-india.jpg"
              alt=""
              fill
              priority
              quality={85}
              className="animate-hero-glide object-cover object-center"
            />
          </div>

          <div className="relative z-10 page-container">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              {/* Left Editorial Copy & Functional Legal Search (7 cols) */}
              <div className="lg:col-span-7 text-left">
                <p
                  className="hero-reveal-up text-[11px] font-bold uppercase tracking-[0.18em] text-[#762b3c]"
                  style={{ animationDelay: "30ms" }}
                >
                  {lang === "HI" ? "भारतीय विधि एवं कार्यक्षेत्र" : "Indian Legal Intelligence & Practice"}
                </p>

                <h1
                  className="hero-reveal-up font-editorial mt-3.5 text-4xl font-bold tracking-tight text-[#111111] sm:text-5xl lg:text-[54px] leading-[1.06]"
                  style={{ animationDelay: "70ms" }}
                >
                  {lang === "HI"
                    ? "कानून जटिल है। सही सहायता पाना जटिल नहीं होना चाहिए।"
                    : "The law is complex. Finding the right help shouldn’t be."}
                </h1>

                <p
                  className="hero-reveal-up mt-4 max-w-xl text-[15px] leading-relaxed text-[#4a4945] sm:text-base"
                  style={{ animationDelay: "130ms" }}
                >
                  {t.home.heroSubtitle}
                </p>

                {/* Primary Interactive Legal Query Search */}
                <div className="hero-reveal-up mt-7 max-w-xl" style={{ animationDelay: "190ms" }}>
                  <form
                    onSubmit={handleSearchSubmit}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 border border-[#111111] bg-white p-1.5 shadow-sm focus-within:ring-2 focus-within:ring-[#762b3c]/20 transition-all"
                  >
                    <div className="flex flex-1 items-center min-w-0">
                      <Search size={18} className="ml-2.5 text-[#252525] shrink-0" aria-hidden="true" />
                      <input
                        type="text"
                        className="w-full bg-transparent px-3 py-2.5 text-sm text-[#111111] placeholder:text-[#7a7770] outline-none"
                        placeholder={
                          lang === "HI"
                            ? "जैसे: किराया नोटिस या BNSS जमानत नियम"
                            : SEARCH_PLACEHOLDERS[placeholderIdx]
                        }
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                    <button
                      type="submit"
                      className="btn-primary shrink-0 px-5 py-2.5 text-xs sm:text-sm font-semibold w-full sm:w-auto"
                    >
                      <span>{t.home.researchBtn}</span>
                      <ArrowRight size={15} />
                    </button>
                  </form>

                  <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#4a4945] mr-1">
                      {t.home.popular}
                    </span>
                    {localizedLawAreas.slice(0, 4).map((item) => (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => handlePillClick(item.query)}
                        className="law-tag text-[11px]"
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Clear Citizen & Advocate Journey Entries */}
                <div
                  className="hero-reveal-up mt-7 flex flex-wrap items-center gap-3"
                  style={{ animationDelay: "250ms" }}
                >
                  <Link
                    href={gatePortalHref("/citizen")}
                    className="btn-gold text-xs sm:text-sm px-5 py-3"
                  >
                    <Users size={16} aria-hidden="true" />
                    <span>{t.nav.citizenPortal}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>

                  <Link
                    href={gatePortalHref("/dashboard")}
                    className="btn-outline text-xs sm:text-sm px-5 py-3"
                  >
                    <Briefcase size={16} className="text-[#762b3c]" aria-hidden="true" />
                    <span>{t.nav.advocatePortal}</span>
                  </Link>

                  <Link
                    href="/marketplace"
                    className="text-xs font-semibold text-[#111111] underline underline-offset-4 hover:text-[#762b3c] px-1"
                  >
                    {lang === "HI" ? "वकील खोजें" : "Find an Advocate"}
                  </Link>
                </div>

                <p className="mt-4 text-xs text-[#5a5852] max-w-xl">
                  {t.home.disclaimerLine}
                </p>
              </div>

              {/* Right Interactive 3D Natural-Color Supreme Court Showcase */}
              <div className="lg:col-span-5">
                <ScrollParallax maxShift={10} className="hero-reveal-up perspective-stage relative">
                  <div className="card-3d-tilt relative overflow-hidden border border-[#d8d5ce] bg-[#f5f3ee] p-3 shadow-xl">
                    <div className="relative h-80 sm:h-96 lg:h-[420px] w-full overflow-hidden bg-[#111111]">
                      <Image
                        src="/images/supreme-court-india.jpg"
                        alt="Supreme Court of India — KanoonKOSH Institutional Reference"
                        fill
                        priority
                        sizes="(max-width: 1024px) 100vw, 42vw"
                        className="animate-hero-glide object-cover object-center transition-transform duration-700 ease-out hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/85 via-[#111111]/15 to-transparent" />

                      {/* Bottom Illustrative Workspace Search Preview (Preserving .glass-panel-dark & .animate-gentle-float) */}
                      <div className="animate-gentle-float glass-panel-dark absolute bottom-3.5 inset-x-3.5 z-10 rounded-lg p-4 text-left">
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#f5f3ee]/80">
                          {lang === "HI" ? "कार्यक्षेत्र खोज पूर्वावलोकन" : "Workspace Search Preview"}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2 rounded border border-white/15 bg-[#111111]/80 px-3 py-2 text-xs text-[#f5f3ee]">
                          <Search size={13} className="text-[#d8d5ce] shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {lang === "HI"
                              ? "किराया अनुबंध, उपभोक्ता विवाद या दस्तावेज़ सारांश खोजें…"
                              : "Explore statutory sections, notices, or case summaries…"}
                          </span>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#d8d5ce] leading-snug">
                            {lang === "HI"
                              ? "केवल सामान्य कानूनी जानकारी हेतु"
                              : "General statutory reference only"}
                          </span>
                          <Link
                            href={gatePortalHref("/citizen")}
                            className="inline-flex items-center gap-1.5 rounded bg-[#762b3c] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5f2130] transition shrink-0"
                          >
                            <span>{t.home.tryCitizenAi}</span>
                            <ArrowRight size={12} />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </ScrollParallax>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 2: WARM IVORY NUMBERED EDITORIAL CAPABILITIES (#features) */}
        <section className="border-b border-[#d8d5ce] bg-[#f5f3ee] py-16 sm:py-20" id="features">
          <div className="page-container">
            <RevealOnScroll className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="section-label">{t.home.suiteLabel}</p>
                <h2 className="font-editorial mt-2 text-3xl font-bold text-[#111111] sm:text-4xl">
                  {t.home.suiteTitle}
                </h2>
                <p className="mt-2.5 text-sm sm:text-[15px] text-[#4a4945]">
                  {t.home.suiteSubtitle}
                </p>
              </div>

              <div
                role="tablist"
                aria-label={lang === "HI" ? "सेवा श्रेणी फ़िल्टर" : "Service category filter"}
                className="flex flex-wrap gap-2"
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
                    className={`rounded-md px-3.5 py-2 text-xs font-semibold transition ${
                      pillarCategory === cat.id
                        ? "bg-[#111111] text-white"
                        : "border border-[#d8d5ce] bg-white text-[#252525] hover:border-[#111111]"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </RevealOnScroll>

            {/* Hairline-Divided Numbered Editorial Rows (Concept A Signature Composition) */}
            <div className="mt-10 divide-y divide-[#d8d5ce] border-y border-[#d8d5ce]">
              {visiblePillars.map((pillar, idx) => {
                const Icon = pillar.icon;
                const num = String(idx + 1).padStart(2, "0");
                return (
                  <RevealOnScroll
                    key={pillar.title}
                    delayMs={(idx % 3) * 45}
                    resetKey={pillarCategory}
                  >
                    <Link
                      href={gatePortalHref(pillar.link)}
                      className="group grid gap-4 py-6 sm:grid-cols-12 sm:items-center transition hover:bg-white/75 px-3"
                    >
                      <div className="flex items-center gap-3 sm:col-span-1">
                        <span className="font-editorial text-lg font-bold text-[#762b3c]">
                          {num}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 sm:col-span-4">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#d8d5ce] bg-white text-[#111111] group-hover:bg-[#111111] group-hover:text-white transition">
                          <Icon size={17} aria-hidden="true" />
                        </span>
                        <h3 className="text-[17px] font-bold text-[#111111] group-hover:text-[#762b3c] transition">
                          {pillar.title}
                        </h3>
                      </div>

                      <p className="text-sm leading-relaxed text-[#4a4945] sm:col-span-6">
                        {pillar.desc}
                      </p>

                      <div className="flex items-center justify-end sm:col-span-1">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#111111] group-hover:text-[#762b3c]">
                          <ArrowRight size={15} className="transition group-hover:translate-x-1" />
                        </span>
                      </div>
                    </Link>
                  </RevealOnScroll>
                );
              })}
            </div>
          </div>
        </section>

        {/* BAND 3: CHARCOAL CITIZEN & ADVOCATE JOURNEYS + NATURAL-COLOR SHOWCASE */}
        <section className="bg-[#252525] py-16 sm:py-20 text-[#f5f3ee]">
          <div className="page-container">
            <RevealOnScroll className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/10 pb-8">
              <div className="max-w-2xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#d8d5ce]">
                  {t.home.workflowLabel}
                </p>
                <h2 className="font-editorial mt-2 text-3xl font-bold text-white sm:text-4xl">
                  {t.home.workflowTitle}
                </h2>
                <p className="mt-2.5 text-sm sm:text-[15px] text-[#d8d5ce]">
                  {t.home.workflowSubtitle}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {localizedPersonas.map((p, idx) => {
                  const Icon = p.icon;
                  const isSelected = activePersona === idx;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActivePersona(idx)}
                      className={`flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition ${
                        isSelected
                          ? "bg-white text-[#111111]"
                          : "border border-white/15 bg-[#1b1b1b] text-[#d8d5ce] hover:border-white/40 hover:text-white"
                      }`}
                    >
                      <Icon size={14} className={isSelected ? "text-[#762b3c]" : "text-[#a3a098]"} />
                      <span>{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </RevealOnScroll>

            <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-center">
              <RevealOnScroll className="lg:col-span-6 space-y-5">
                <div className="border-l-2 border-[#762b3c] pl-5 space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#d8d5ce]">
                    {localizedPersonas[activePersona].label}
                  </p>
                  <h3 className="font-editorial text-2xl sm:text-3xl font-bold text-white leading-snug">
                    {localizedPersonas[activePersona].headline}
                  </h3>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#d8d5ce]">
                    {localizedPersonas[activePersona].subtext}
                  </p>
                </div>

                <ul className="space-y-3 text-sm text-[#f5f3ee]">
                  {localizedPersonas[activePersona].points.map((pt, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <CheckCircle2 size={17} className="mt-0.5 text-[#d8d5ce] shrink-0" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-2">
                  <Link
                    href={gatePortalHref(localizedPersonas[activePersona].actionLink)}
                    className="btn-gold text-xs sm:text-sm px-6 py-3 font-semibold"
                  >
                    <span>{localizedPersonas[activePersona].actionText}</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </RevealOnScroll>

              <div className="lg:col-span-6 perspective-stage">
                <ScrollParallax maxShift={8}>
                  <div className="card-3d-tilt overflow-hidden border border-[#3e3e3e] bg-[#111111] p-3 shadow-2xl">
                    <div className="relative aspect-[16/11] w-full overflow-hidden bg-[#181818]">
                      <Image
                        src={localizedPersonas[activePersona].image}
                        alt={localizedPersonas[activePersona].label}
                        fill
                        sizes="(max-width: 1024px) 100vw, 45vw"
                        className="object-cover transition-transform duration-700 hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/85 via-[#111111]/15 to-transparent" />

                      <div className="animate-gentle-float-slow glass-panel-dark absolute bottom-3.5 inset-x-3.5 z-10 rounded-lg p-4">
                        <p className="text-sm font-bold text-white">
                          {localizedPersonas[activePersona].headline}
                        </p>
                      </div>
                    </div>
                  </div>
                </ScrollParallax>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 4: PAPER WHITE 4-STEP LEGAL WORKFLOW + INTERACTIVE STATUTE TOPICS */}
        <section className="border-b border-[#d8d5ce] bg-[#ffffff] py-16 sm:py-20">
          <div className="page-container">
            <RevealOnScroll className="max-w-2xl">
              <p className="section-label">{t.home.archLabel}</p>
              <h2 className="font-editorial mt-2 text-3xl font-bold text-[#111111] sm:text-4xl">
                {t.home.archTitle}
              </h2>
              <p className="mt-2.5 text-sm sm:text-[15px] text-[#4a4945]">
                {t.home.archSubtitle}
              </p>
            </RevealOnScroll>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {localizedSteps.map((step, idx) => (
                <RevealOnScroll key={step.num} delayMs={idx * 70} className="h-full">
                  <div className="kanoon-card card-3d-tilt h-full p-6 bg-[#f5f3ee]/60">
                    <span className="font-editorial inline-flex h-8 w-8 items-center justify-center rounded border border-[#d8d5ce] bg-white text-xs font-bold text-[#762b3c]">
                      {step.num}
                    </span>
                    <h3 className="mt-4 text-[17px] font-bold text-[#111111]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-[13px] leading-relaxed text-[#4a4945]">{step.desc}</p>
                  </div>
                </RevealOnScroll>
              ))}
            </div>

            <div className="mt-16 pt-14 border-t border-[#d8d5ce]">
              <RevealOnScroll className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <p className="section-label">{t.home.statutesLabel}</p>
                  <h2 className="font-editorial mt-2 text-3xl font-bold text-[#111111] sm:text-4xl">
                    {t.home.statutesTitle}
                  </h2>
                  <p className="mt-2 text-sm text-[#4a4945]">
                    {t.home.statutesSubtitle}
                  </p>
                </div>
              </RevealOnScroll>

              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {localizedLawAreas.map((area, idx) => (
                  <RevealOnScroll key={area.name} delayMs={(idx % 3) * 55} className="h-full">
                    <button
                      type="button"
                      onClick={() => handlePillClick(area.query)}
                      className="kanoon-card h-full w-full text-left group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[16px] font-bold text-[#111111] group-hover:text-[#762b3c] transition">
                          {area.name}
                        </h3>
                        <span className="text-xs text-[#762b3c] font-semibold group-hover:translate-x-0.5 transition shrink-0">
                          {t.home.exploreArrow}
                        </span>
                      </div>

                      <p className="mt-1.5 text-xs font-semibold text-[#5a5852]">
                        {area.statutes}
                      </p>

                      <p className="mt-2 text-[13px] leading-relaxed text-[#4a4945]">
                        {area.desc}
                      </p>
                    </button>
                  </RevealOnScroll>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* BAND 5: WARM IVORY FAQ + CENTERED WORKSPACE CONVERSION (#auth) */}
        <section className="bg-[#f5f3ee] py-16 sm:py-20">
          <div className="page-container max-w-3xl">
            <RevealOnScroll className="text-center">
              <p className="section-label">{t.home.faqLabel}</p>
              <h2 className="font-editorial mt-2 text-3xl font-bold text-[#111111] sm:text-4xl">
                {t.home.faqTitle}
              </h2>
              <p className="mt-3 text-sm sm:text-[15px] text-[#4a4945]">
                {t.home.faqSubtitle}
              </p>
            </RevealOnScroll>

            <RevealOnScroll delayMs={70} className="mt-10 space-y-3">
              {localizedFaqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#d8d5ce] bg-white transition-all overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between p-5 text-left text-sm sm:text-base font-bold text-[#111111]"
                    >
                      <span>{faq.q}</span>
                      <span className="ml-3 shrink-0 text-[#4a4945]">
                        {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="border-t border-[#d8d5ce] bg-[#f5f3ee]/50 p-5 text-sm leading-relaxed text-[#4a4945]">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </RevealOnScroll>
          </div>
        </section>

        <section id="auth" className="scroll-mt-24 border-t border-[#d8d5ce] bg-[#ffffff] py-16 sm:py-20">
          <div className="page-container">
            <RevealOnScroll className="flex justify-center">
              <AuthForm />
            </RevealOnScroll>
          </div>
        </section>
      </main>

      {/* Concept A Back to Top Pill */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full border border-[#3a3a3a] bg-[#111111]/95 px-4 py-2.5 text-xs font-semibold text-[#f5f3ee] shadow-xl backdrop-blur-md transition-all duration-200 hover:bg-[#762b3c]"
        >
          <ArrowUp size={14} />
          <span>{t.home.topBtn}</span>
        </button>
      )}

      <Footer />
    </div>
  );
}
