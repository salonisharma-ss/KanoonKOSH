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
  BookOpen,
  BrainCircuit,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  FileSearch,
  FileText,
  GraduationCap,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import AuthForm from "@/components/AuthForm";
import { RevealOnScroll, ScrollParallax } from "@/components/MotionPrimitives";
import { useLanguage } from "@/components/LanguageProvider";
import { HOME_CONTENT } from "@/lib/homeContent";

const PILLAR_ICONS = [
  BrainCircuit,
  BookOpen,
  FileSearch,
  FileText,
  Briefcase,
  Users,
  Scale,
  Sparkles,
  ShieldCheck,
];

const PERSONA_ICONS = [Briefcase, Users, Building2, GraduationCap];

const PILLAR_LINKS = [
  "/citizen",
  "/updates",
  "/summarizer",
  "/dashboard?tab=drafting",
  "/dashboard?tab=practice",
  "/marketplace",
  "/citizen",
  "/updates",
  "/privacy",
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
    icon: PILLAR_ICONS[i] ?? Scale,
    link: PILLAR_LINKS[i] ?? p.link,
  }));
  const localizedPersonas = homeData.personas.map((p, i) => ({
    ...p,
    icon: PERSONA_ICONS[i] ?? Users,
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
    const protectedPrefixes = ["/citizen", "/summarizer", "/dashboard", "/marketplace", "/updates"];
    const isProtected = protectedPrefixes.some((prefix) => target.startsWith(prefix));
    if (!isAuthenticated && isProtected) {
      const roleHint = target.startsWith("/dashboard") ? "role=advocate&" : "";
      return `/login?${roleHint}redirect=${encodeURIComponent(target)}`;
    }
    if (isAuthenticated && !me?.onboardingComplete && isProtected) {
      return `/onboarding?redirect=${encodeURIComponent(target)}`;
    }
    if (isAuthenticated && me?.accountType === "advocate" && target.startsWith("/citizen")) {
      return "/dashboard?tab=assistant";
    }
    return target;
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const citizenDest = `/citizen?q=${encodeURIComponent(searchQuery.trim())}`;
    if (!isAuthenticated) {
      router.push(`/login?redirect=${encodeURIComponent(citizenDest)}`);
      return;
    }
    if (!me?.onboardingComplete) {
      router.push(`/onboarding?redirect=${encodeURIComponent(citizenDest)}`);
      return;
    }
    if (me?.accountType === "advocate") {
      router.push("/dashboard?tab=assistant");
      return;
    }
    router.push(citizenDest);
  }

  function handlePillClick(query: string) {
    const citizenDest = `/citizen?q=${encodeURIComponent(query)}`;
    if (!isAuthenticated) {
      router.push(`/login?redirect=${encodeURIComponent(citizenDest)}`);
      return;
    }
    if (!me?.onboardingComplete) {
      router.push(`/onboarding?redirect=${encodeURIComponent(citizenDest)}`);
      return;
    }
    if (me?.accountType === "advocate") {
      router.push("/dashboard?tab=assistant");
      return;
    }
    router.push(citizenDest);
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
        {/* BAND 1: EDITORIAL HERO — VISIBLE ARCHITECTURAL MOTION & INTEGRATED SUPREME COURT VISUAL */}
        <section className="relative overflow-hidden border-b border-[#d8d5ce] bg-[#ffffff] pt-8 pb-12 sm:pt-12 sm:pb-16 lg:pt-14 lg:pb-16">
          {/* Visible Architectural Background Animation with Directional Readability Veil */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
            <Image
              src="/images/supreme-court-india.jpg"
              alt=""
              fill
              priority
              quality={85}
              className="animate-hero-glide object-cover object-center opacity-[0.20] sm:opacity-[0.22]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#ffffff]/95 via-[#ffffff]/78 to-[#ffffff]/42" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#ffffff]/65 via-transparent to-[#ffffff]/85" />
          </div>

          <div className="relative z-10 page-container">
            <div className="grid items-center gap-8 lg:gap-10 lg:grid-cols-12">
              {/* Left Editorial Copy & Single Functional Legal AI Search (6 cols) */}
              <div className="lg:col-span-6 text-left">
                <p
                  className="hero-reveal-up text-[11px] font-bold uppercase tracking-[0.18em] text-[#762b3c]"
                  style={{ animationDelay: "30ms" }}
                >
                  {lang === "HI" ? "भारतीय विधि एवं कार्यक्षेत्र" : "Indian Legal Intelligence & Practice"}
                </p>

                <h1
                  className="hero-reveal-up font-editorial mt-3 text-[34px] font-bold tracking-tight text-[#111111] sm:text-5xl lg:text-[54px] leading-[1.06]"
                  style={{ animationDelay: "70ms" }}
                >
                  {lang === "HI"
                    ? "कानून जटिल है। सही सहायता पाना जटिल नहीं होना चाहिए।"
                    : "The law is complex. Finding the right help shouldn’t be."}
                </h1>

                <p
                  className="hero-reveal-up mt-3.5 max-w-xl text-sm sm:text-[16px] leading-relaxed text-[#4a4945]"
                  style={{ animationDelay: "120ms" }}
                >
                  {t.home.heroSubtitle}
                </p>

                {/* Primary Interactive Legal Query Search */}
                <div className="hero-reveal-up mt-6 max-w-xl" style={{ animationDelay: "170ms" }}>
                  <form
                    onSubmit={handleSearchSubmit}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-[#111111] bg-white p-1.5 shadow-xs focus-within:ring-2 focus-within:ring-[#762b3c]/20 transition-all"
                  >
                    <div className="flex flex-1 items-center min-w-0">
                      <Search size={17} className="ml-2.5 text-[#4a4945] shrink-0" aria-hidden="true" />
                      <input
                        type="text"
                        aria-label={lang === "HI" ? "भारतीय कानून प्रश्न खोजें" : "Search any Indian legal question"}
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
                      className="btn-primary shrink-0 px-5 py-2.5 text-xs sm:text-sm font-semibold w-full sm:w-auto min-h-[42px]"
                    >
                      <span>{t.home.researchBtn}</span>
                      <ArrowRight size={15} />
                    </button>
                  </form>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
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

                {/* Clear Citizen & Advocate Journey Actions */}
                <div
                  className="hero-reveal-up mt-6 flex flex-wrap items-center gap-2.5 sm:gap-3"
                  style={{ animationDelay: "220ms" }}
                >
                  <Link
                    href={gatePortalHref("/citizen")}
                    className="btn-gold text-xs sm:text-sm px-5 py-2.5 min-h-[44px]"
                  >
                    <Users size={16} aria-hidden="true" />
                    <span>{t.nav.citizenPortal}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>

                  <Link
                    href={gatePortalHref("/dashboard")}
                    className="btn-outline text-xs sm:text-sm px-5 py-2.5 min-h-[44px]"
                  >
                    <Briefcase size={16} className="text-[#762b3c]" aria-hidden="true" />
                    <span>{t.nav.advocatePortal}</span>
                  </Link>

                  <Link
                    href="/marketplace"
                    className="text-xs font-semibold text-[#111111] underline underline-offset-4 hover:text-[#762b3c] px-2 py-2"
                  >
                    {lang === "HI" ? "वकील खोजें" : "Find an Advocate"}
                  </Link>
                </div>

                <p className="mt-3.5 text-[11px] sm:text-xs text-[#5a5852] max-w-xl">
                  {t.home.disclaimerLine}
                </p>
              </div>

              {/* Right Larger Integrated 3D Supreme Court Composition (6 cols, zero nested matte box) */}
              <div className="lg:col-span-6">
                <ScrollParallax maxShift={12} className="hero-reveal-up perspective-stage relative">
                  <div className="animate-gentle-float">
                    <div className="card-3d-tilt overflow-hidden rounded-xl border border-[#d8d5ce] bg-[#111111] shadow-[0_24px_60px_-20px_rgba(17,17,17,0.22)]">
                      <div className="relative aspect-[16/11] sm:aspect-[16/10] lg:h-[430px] w-full overflow-hidden bg-[#111111]">
                        <Image
                          src="/images/supreme-court-india.jpg"
                          alt="Supreme Court of India — KanoonKOSH Institutional Reference"
                          fill
                          priority
                          sizes="(max-width: 1024px) 100vw, 48vw"
                          className="animate-hero-glide object-cover object-center transition-transform duration-700 ease-out hover:scale-[1.03]"
                        />
                      </div>

                      {/* Slim Flush Architectural Baseline Strip (Zero photo obstruction) */}
                      <div className="glass-panel-dark flex items-center justify-between gap-3 border-t border-white/10 px-4 py-2.5 text-left">
                        <div className="flex items-center gap-2 min-w-0">
                          <Scale size={14} className="text-[#d8d5ce] shrink-0" aria-hidden="true" />
                          <span className="truncate text-xs font-semibold text-[#f5f3ee]">
                            {lang === "HI" ? "भारत का सर्वोच्च न्यायालय" : "Supreme Court of India"}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] font-medium uppercase tracking-wide text-[#d8d5ce]">
                          {lang === "HI" ? (
                            "BNS · BNSS"
                          ) : (
                            <>
                              BNS · BNSS<span className="hidden sm:inline"> · Constitution</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </ScrollParallax>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 2: WARM IVORY ARCHITECTURAL 9-SERVICE BENTO (#features) */}
        <section className="border-b border-[#d8d5ce] bg-[#f5f3ee] py-14 sm:py-16 lg:py-20" id="features">
          <div className="page-container">
            <RevealOnScroll className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div className="max-w-xl">
                <p className="section-label">{t.home.suiteLabel}</p>
                <h2 className="font-editorial mt-2 text-3xl font-bold text-[#111111] sm:text-4xl">
                  {t.home.suiteTitle}
                </h2>
                <p className="mt-2 text-sm text-[#4a4945]">
                  {t.home.suiteSubtitle}
                </p>
              </div>

              <div
                role="tablist"
                aria-label={lang === "HI" ? "सेवा श्रेणी फ़िल्टर" : "Service category filter"}
                className="flex flex-wrap gap-1.5 sm:gap-2"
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
                    className={`rounded-md px-3 py-2 text-xs font-semibold transition min-h-[36px] ${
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

            {/* Hairline 3-Column Bento Grid (All 9 Services Concise & Scannable at a Glance) */}
            <div className="mt-8 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[#d8d5ce] bg-[#d8d5ce] md:grid-cols-2 lg:grid-cols-3 shadow-xs">
              {visiblePillars.map((pillar, idx) => {
                const Icon = pillar.icon;
                const num = String(idx + 1).padStart(2, "0");
                const spanOddTablet =
                  visiblePillars.length % 2 === 1 && idx === visiblePillars.length - 1
                    ? "md:col-span-2 lg:col-span-1"
                    : "";
                return (
                  <RevealOnScroll
                    key={pillar.title}
                    delayMs={(idx % 3) * 45}
                    resetKey={pillarCategory}
                    className={`h-full bg-white ${spanOddTablet}`}
                  >
                    <Link
                      href={gatePortalHref(pillar.link)}
                      className="card-3d-tilt group flex h-full flex-col justify-between bg-white p-5 sm:p-6 transition-colors hover:bg-[#faf8f4]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <span className="font-editorial text-sm font-bold text-[#762b3c]">
                              {num}
                            </span>
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6e6b64]">
                              {pillar.tag}
                            </span>
                          </div>
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#d8d5ce] bg-[#f5f3ee] text-[#111111] transition group-hover:border-[#111111] group-hover:bg-[#111111] group-hover:text-white">
                            <Icon size={16} aria-hidden="true" />
                          </span>
                        </div>

                        <h3 className="mt-4 text-base font-bold text-[#111111] group-hover:text-[#762b3c] transition">
                          {pillar.title}
                        </h3>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-[#4a4945]">
                          {pillar.desc}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-[#111111] group-hover:text-[#762b3c]">
                        <span>{t.home.exploreCapability}</span>
                        <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
                      </div>
                    </Link>
                  </RevealOnScroll>
                );
              })}
            </div>
          </div>
        </section>

        {/* BAND 3: CHARCOAL TAILORED WORKSPACES + CLEAN VISUAL PREVIEW */}
        <section className="bg-[#252525] py-14 sm:py-16 lg:py-20 text-[#f5f3ee]">
          <div className="page-container">
            <RevealOnScroll className="flex flex-col gap-5 border-b border-white/10 pb-7">
              <div className="max-w-xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#d8d5ce]">
                  {t.home.workflowLabel}
                </p>
                <h2 className="font-editorial mt-2 text-3xl font-bold text-white sm:text-4xl">
                  {t.home.workflowTitle}
                </h2>
                <p className="mt-2 text-sm text-[#d8d5ce]">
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
                      className={`flex items-center gap-2 rounded-md px-3 sm:px-3.5 py-2 text-xs font-semibold transition min-h-[38px] whitespace-nowrap ${
                        isSelected
                          ? "bg-white text-[#111111]"
                          : "border border-white/15 bg-[#1b1b1b] text-[#d8d5ce] hover:border-white/40 hover:text-white"
                      }`}
                    >
                      <Icon size={14} className={isSelected ? "text-[#762b3c] shrink-0" : "text-[#a3a098] shrink-0"} />
                      <span>{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </RevealOnScroll>

            <div className="mt-9 grid gap-8 lg:gap-12 lg:grid-cols-12 lg:items-center">
              <RevealOnScroll className="lg:col-span-5 space-y-5">
                <div className="space-y-2.5">
                  <h3 className="font-editorial text-2xl sm:text-3xl font-bold text-white leading-snug">
                    {localizedPersonas[activePersona].headline}
                  </h3>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#d8d5ce]">
                    {localizedPersonas[activePersona].subtext}
                  </p>
                </div>

                <ul className="space-y-2.5 text-sm text-[#f5f3ee]">
                  {localizedPersonas[activePersona].points.slice(0, 3).map((pt, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <CheckCircle2 size={16} className="mt-0.5 text-[#d8d5ce] shrink-0" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-1">
                  <Link
                    href={gatePortalHref(localizedPersonas[activePersona].actionLink)}
                    className="btn-gold text-xs sm:text-sm px-5 py-2.5 font-semibold min-h-[42px]"
                  >
                    <span>{localizedPersonas[activePersona].actionText}</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </RevealOnScroll>

              <div className="lg:col-span-7 perspective-stage">
                <ScrollParallax maxShift={8}>
                  <div className="animate-gentle-float-slow">
                    <div className="card-3d-tilt overflow-hidden rounded-xl border border-white/15 bg-[#161616] shadow-2xl">
                      <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-[#111111]">
                        <Image
                          src={localizedPersonas[activePersona].image}
                          alt={localizedPersonas[activePersona].label}
                          fill
                          sizes="(max-width: 1024px) 100vw, 55vw"
                          className="object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#141414] px-5 py-3 text-xs">
                        <span className="font-semibold text-[#f5f3ee] truncate">
                          {localizedPersonas[activePersona].label}
                        </span>
                        <span className="text-[#a3a098] shrink-0">
                          {lang === "HI" ? "समर्पित कार्यक्षेत्र" : "Dedicated Workspace"}
                        </span>
                      </div>
                    </div>
                  </div>
                </ScrollParallax>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 4: PAPER WHITE 4-STEP LEGAL WORKFLOW + COMPACT STATUTE DIRECTORY */}
        <section className="border-b border-[#d8d5ce] bg-[#ffffff] py-14 sm:py-16 lg:py-20">
          <div className="page-container">
            <RevealOnScroll className="max-w-xl">
              <p className="section-label">{t.home.archLabel}</p>
              <h2 className="font-editorial mt-2 text-3xl font-bold text-[#111111] sm:text-4xl">
                {t.home.archTitle}
              </h2>
              <p className="mt-2 text-sm text-[#4a4945]">
                {t.home.archSubtitle}
              </p>
            </RevealOnScroll>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {localizedSteps.map((step, idx) => (
                <RevealOnScroll key={step.num} delayMs={idx * 65} className="h-full">
                  <div className="card-3d-tilt group h-full rounded-xl border border-[#d8d5ce] bg-[#f5f3ee]/60 p-5 transition hover:border-[#762b3c]">
                    <div className="flex items-center justify-between">
                      <span className="font-editorial inline-flex h-7 w-7 items-center justify-center rounded border border-[#d8d5ce] bg-white text-xs font-bold text-[#762b3c]">
                        {step.num}
                      </span>
                      <span className="h-px flex-1 ml-3 bg-[#d8d5ce] group-hover:bg-[#762b3c]/40 transition" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-[#111111]">
                      {step.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#4a4945]">{step.desc}</p>
                  </div>
                </RevealOnScroll>
              ))}
            </div>

            <div className="mt-14 pt-12 border-t border-[#d8d5ce]">
              <RevealOnScroll className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="max-w-xl">
                  <p className="section-label">{t.home.statutesLabel}</p>
                  <h2 className="font-editorial mt-2 text-3xl font-bold text-[#111111] sm:text-4xl">
                    {t.home.statutesTitle}
                  </h2>
                  <p className="mt-2 text-sm text-[#4a4945]">
                    {t.home.statutesSubtitle}
                  </p>
                </div>
              </RevealOnScroll>

              <div className="mt-7 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                {localizedLawAreas.map((area, idx) => (
                  <RevealOnScroll key={area.name} delayMs={(idx % 5) * 40} className="h-full">
                    <button
                      type="button"
                      onClick={() => handlePillClick(area.query)}
                      className="card-3d-tilt flex h-full w-full flex-col justify-between rounded-lg border border-[#d8d5ce] bg-white p-4 text-left transition hover:border-[#762b3c] hover:bg-[#faf8f4] group min-h-[104px]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#111111] group-hover:text-[#762b3c] transition leading-snug">
                          {area.name}
                        </h3>
                        <ArrowRight
                          size={14}
                          className="mt-0.5 shrink-0 text-[#762b3c] transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </div>

                      <p className="mt-3 text-[11px] font-medium text-[#5a5852] leading-snug">
                        {area.statutes}
                      </p>
                    </button>
                  </RevealOnScroll>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* BAND 5: WARM IVORY COMPACT ACCORDION FAQ + WORKSPACE CONVERSION (#auth) */}
        <section className="bg-[#f5f3ee] py-14 sm:py-16 lg:py-20">
          <div className="page-container max-w-3xl">
            <RevealOnScroll className="text-center">
              <p className="section-label">{t.home.faqLabel}</p>
              <h2 className="font-editorial mt-2 text-3xl font-bold text-[#111111] sm:text-4xl">
                {t.home.faqTitle}
              </h2>
              <p className="mt-2.5 text-sm text-[#4a4945]">
                {t.home.faqSubtitle}
              </p>
            </RevealOnScroll>

            <RevealOnScroll
              delayMs={60}
              className="mt-8 divide-y divide-[#d8d5ce] overflow-hidden rounded-xl border border-[#d8d5ce] bg-white shadow-xs"
            >
              {localizedFaqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={idx}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm sm:text-[15px] font-bold text-[#111111] transition hover:bg-[#faf8f4] min-h-[54px]"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        size={17}
                        className={`shrink-0 text-[#4a4945] transition-transform duration-200 ${
                          isOpen ? "rotate-180 text-[#762b3c]" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isOpen && (
                      <div className="border-t border-[#efede7] bg-[#faf8f4] px-5 py-4 text-sm leading-relaxed text-[#4a4945]">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </RevealOnScroll>
          </div>
        </section>

        <section id="auth" className="scroll-mt-24 border-t border-[#d8d5ce] bg-[#ffffff] py-14 sm:py-16 lg:py-20">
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
          className="fixed bottom-4 right-4 z-50 flex items-center gap-1.5 rounded-full border border-[#3a3a3a] bg-[#111111]/95 px-3.5 py-2 text-[11px] sm:text-xs font-semibold text-[#f5f3ee] shadow-xl backdrop-blur-md transition-all duration-200 hover:bg-[#762b3c]"
        >
          <ArrowUp size={13} />
          <span>{t.home.topBtn}</span>
        </button>
      )}

      <Footer />
    </div>
  );
}
