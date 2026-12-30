"use client";

import Link from "next/link";
import Image from "next/image";
import {
  Scale,
  ShieldCheck,
  Award,
  Users,
  BrainCircuit,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Lock,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import PageBreadcrumb from "@/components/PageBreadcrumb";
import { RevealOnScroll, ScrollParallax } from "@/components/MotionPrimitives";
import { useLanguage } from "@/components/LanguageProvider";

const TEAM_MEMBERS = [
  {
    name: "Saloni Sharma",
    role: "Project Lead & AI Engineer",
    dept: "Dept. of AI & Data Science",
    badge: "Legal AI Systems",
  },
  {
    name: "Raman",
    role: "Legal NLP & Grounding Lead",
    dept: "Dept. of AI & Data Science",
    badge: "Indian Kanoon Corpora",
  },
  {
    name: "Rohit Kumar Rai",
    role: "Full-Stack & Systems Architect",
    dept: "Dept. of AI & Data Science",
    badge: "Cloud & Scalable Legal Architecture",
  },
  {
    name: "Priyanshu Yadav",
    role: "Frontend Engineer & UI/UX",
    dept: "Dept. of AI & Data Science",
    badge: "Interface & Compliance Design",
  },
];

const CORE_VALUES = [
  {
    icon: Scale,
    title: "Source-Grounded Legal References",
    desc: "Every legal explanation anchors directly in codified Indian statutes and Supreme Court / High Court precedents from Indian Kanoon and eCourts records.",
  },
  {
    icon: ShieldCheck,
    title: "DPDP Act 2023 Privacy Safeguards",
    desc: "Automated PII scrubbing masks phone numbers, Aadhaar numbers, and names prior to AI inference, protecting citizen and chamber confidentiality.",
  },
  {
    icon: Users,
    title: "BCI Rule 36 Compliance",
    desc: "Strict adherence to non-solicitation rules. KanoonKOSH operates purely as an informational technology platform and neutral advocate directory.",
  },
  {
    icon: BrainCircuit,
    title: "Plain-Language Clarity",
    desc: "Translating dense statutory legalese into clear, actionable steps for everyday citizens while providing structured briefs for practitioners.",
  },
];

export default function AboutPage() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-[#faf7f2] text-[#111827]">
      <Nav />

      <main>
        {/* Midnight Navy Institutional Hero */}
        <section className="relative overflow-hidden bg-[#101d32] pt-12 pb-16 text-[#f3eee5] lg:pt-16 lg:pb-20">
          <div className="bg-judicial-grid pointer-events-none absolute inset-0 opacity-45" />
          <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-[#315c82]/25 blur-[120px]" />

          <div className="relative mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
            <div className="mb-4 flex justify-center">
              <PageBreadcrumb dark items={[{ label: "About Us" }]} />
            </div>
            <div className="hero-reveal-up inline-flex items-center gap-2 rounded-full border border-[#b99a62]/40 bg-[#16253f] px-4 py-1.5 text-xs font-semibold text-[#e6cf9f]">
              <Award size={14} className="text-[#d4b47a]" />
              <span>About KanoonKOSH</span>
            </div>

            <h1 className="hero-reveal-up font-editorial mt-5 text-3xl font-bold tracking-tight text-[#f3eee5] sm:text-5xl leading-[1.12]" style={{ animationDelay: "90ms" }}>
              {t.pages.aboutHeroTitle}{" "}
              <span className="text-[#d4b47a]">
                Grounded Legal AI
              </span>
            </h1>

            <p className="hero-reveal-up mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-300" style={{ animationDelay: "160ms" }}>
              KanoonKOSH helps Indian citizens understand notices and rights in everyday language while giving practicing advocates faster precedent research and structured chambers tools.
            </p>

            {/* 3D Institutional Visual Card */}
            <ScrollParallax maxShift={10} className="hero-reveal-up perspective-stage relative mx-auto mt-10 max-w-4xl">
              <div className="card-3d-tilt overflow-hidden rounded-3xl border border-[#b99a62]/30 bg-[#16253f] p-2.5 shadow-2xl">
                <div className="relative h-64 sm:h-80 w-full overflow-hidden rounded-2xl bg-[#0a1322]">
                  <Image
                    src="/images/about-scale-mission.svg"
                    alt="Constitution and Indian Legal System"
                    fill
                    priority
                    unoptimized
                    className="object-cover opacity-85 transition-transform duration-700 hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0a1322] via-[#101d32]/35 to-transparent" />

                  <div className="animate-gentle-float-slow glass-panel-dark absolute bottom-5 inset-x-5 z-10 rounded-2xl p-5 text-left">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#d4b47a]">
                      Our Mission
                    </span>
                    <p className="mt-1 text-sm sm:text-base font-bold text-[#f3eee5]">
                      Bridging India&apos;s Legal Access Gap with Transparent, Source-Grounded Technology
                    </p>
                    <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                      By pairing Indian statute retrieval with Supreme Court and High Court records, we make legal procedures understandable for citizens and structured for advocates.
                    </p>
                  </div>
                </div>
              </div>
            </ScrollParallax>
          </div>
        </section>

        {/* Core Principles */}
        <section className="page-container py-14 sm:py-16">
          <RevealOnScroll className="mx-auto max-w-2xl text-center">
            <p className="section-label">FOUNDATIONAL PRINCIPLES</p>
            <h2 className="font-editorial mt-2 text-3xl font-bold text-[#101d32] sm:text-4xl">
              Built for Integrity, Privacy & Indian Law
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-[#475569]">
              Every output prioritizes statutory accuracy, personal data masking, and transparent disclaimers.
            </p>
          </RevealOnScroll>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_VALUES.map((val, idx) => {
              const Icon = val.icon;
              return (
                <RevealOnScroll key={val.title} delayMs={idx * 75} className="h-full">
                  <div className="kanoon-card card-3d-tilt flex h-full flex-col justify-between p-6">
                    <div>
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f3eee5] text-[#101d32] border border-[#e2dacb]">
                        <Icon size={22} className="text-[#315c82]" />
                      </div>
                      <h3 className="mt-4 text-base font-bold text-[#101d32]">{val.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#475569]">{val.desc}</p>
                    </div>
                  </div>
                </RevealOnScroll>
              );
            })}
          </div>
        </section>

        {/* Team Section on Warm Ivory */}
        <section className="border-t border-[#e2dacb] bg-[#f3eee5] py-14 sm:py-16">
          <div className="page-container">
            <RevealOnScroll className="mx-auto max-w-2xl text-center">
              <p className="section-label">CONTRIBUTORS</p>
              <h2 className="font-editorial mt-2 text-3xl font-bold text-[#101d32] sm:text-4xl">
                Product & Engineering Team
              </h2>
              <p className="mt-3 text-sm sm:text-[15px] text-[#475569]">
                Engineered in India to bring clear legal guidance and modern chambers workflows together.
              </p>
            </RevealOnScroll>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {TEAM_MEMBERS.map((member, idx) => (
                <RevealOnScroll key={member.name} delayMs={idx * 75} className="h-full">
                  <div className="card-3d-tilt h-full rounded-2xl border border-[#e2dacb] bg-white p-6 text-center shadow-xs transition hover:border-[#b99a62]">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#101d32] text-[#e6cf9f] font-bold text-lg shadow-xs">
                      {member.name.split(" ").map((n) => n[0]).join("")}
                    </div>
                    <h3 className="mt-4 text-base font-bold text-[#101d32]">{member.name}</h3>
                    <p className="mt-0.5 text-xs font-semibold text-[#315c82]">{member.role}</p>
                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <span className="rounded-full border border-[#e2dacb] bg-[#faf7f2] px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
                        {member.badge}
                      </span>
                    </div>
                  </div>
                </RevealOnScroll>
              ))}
            </div>
          </div>
        </section>

        {/* Midnight Action Call */}
        <section className="border-t border-[#b99a62]/20 bg-[#101d32] py-14 text-center text-[#f3eee5]">
          <RevealOnScroll className="page-container max-w-2xl">
            <h2 className="font-editorial text-3xl font-bold">Explore KanoonKOSH Today</h2>
            <p className="mt-2.5 text-sm sm:text-[15px] text-slate-300">
              Get plain-language answers to everyday legal questions or set up your advocate chambers workspace.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href="/citizen" className="btn-gold text-sm px-6 py-3">
                <span>Open Citizen Assistant</span>
                <ArrowRight size={15} />
              </Link>
              <Link href="/auth" className="btn-outline-dark text-sm px-6 py-3">
                <span>Sign In / Register</span>
              </Link>
            </div>
          </RevealOnScroll>
        </section>
      </main>

      <Footer />
    </div>
  );
}
