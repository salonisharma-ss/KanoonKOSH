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
    title: "100% Verifiable Judicial Citations",
    desc: "Every legal proposition is grounded in authentic Indian statutes and Supreme Court / High Court precedents from Indian Kanoon and eCourts records.",
  },
  {
    icon: ShieldCheck,
    title: "DPDP Act 2023 Privacy Safeguards",
    desc: "Automated PII scrubbing redacts phone numbers, Aadhaar numbers, and names prior to AI inference, ensuring citizen and chamber privacy.",
  },
  {
    icon: Users,
    title: "BCI Rule 36 Compliance",
    desc: "Strict adherence to non-solicitation guidelines. KanoonKOSH functions solely as an informational technology platform and neutral advocate directory.",
  },
  {
    icon: BrainCircuit,
    title: "Plain-Language Translation",
    desc: "Translating convoluted statutory legalese into clear, actionable advice for litigants, while providing structured briefs for practitioners.",
  },
];

export default function AboutPage() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      <Nav />

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-[#0b1728] pt-14 pb-20 text-white lg:pt-20 lg:pb-24">
          <div className="pointer-events-none absolute -top-40 -left-40 h-[480px] w-[480px] rounded-full bg-blue-600/20 blur-[130px]" />
          <div className="pointer-events-none absolute -bottom-40 -right-40 h-[480px] w-[480px] rounded-full bg-amber-500/15 blur-[130px]" />

          <div className="relative mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
            <div className="mb-4 flex justify-center">
              <PageBreadcrumb dark items={[{ label: "About Us" }]} />
            </div>
            <div className="hero-reveal-up inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold text-blue-200">
              <Award size={14} className="text-amber-400" />
              <span>About KanoonKOSH</span>
            </div>

            <h1 className="hero-reveal-up mt-6 text-4xl font-black tracking-tight text-white sm:text-5xl lg:text-6xl leading-[1.15]" style={{ animationDelay: "90ms" }}>
              {t.pages.aboutHeroTitle}{" "}
              <span className="bg-gradient-to-r from-blue-200 via-sky-100 to-amber-200 bg-clip-text text-transparent">
                Grounded Legal AI
              </span>
            </h1>

            <p className="hero-reveal-up mx-auto mt-6 max-w-3xl text-base leading-relaxed text-slate-300 sm:text-lg" style={{ animationDelay: "170ms" }}>
              KanoonKOSH is an Intelligent Legal Analytics, Judgment Summarization & Practice Management System developed as an academic Major Project in AI & Data Science to empower Indian citizens with plain-language rights and advocates with high-speed grounded research.
            </p>

            {/* 3D Visual Card */}
            <ScrollParallax maxShift={10} className="hero-reveal-up perspective-stage relative mx-auto mt-12 max-w-4xl">
            <div className="card-3d-tilt overflow-hidden rounded-3xl border border-white/15 bg-white/5 p-2 shadow-2xl backdrop-blur-xl">
              <div className="relative h-64 sm:h-80 md:h-96 w-full overflow-hidden rounded-2xl bg-[#06101e]">
                <Image
                  src="/images/india-legal-system.jpg.avif"
                  alt="Constitution and Indian Legal System"
                  fill
                  priority
                  className="object-cover opacity-60 transition-transform duration-700 hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#06101e] via-[#0b1728]/50 to-transparent" />

                <div className="animate-gentle-float-slow absolute bottom-6 inset-x-6 z-10 rounded-2xl border border-white/20 bg-[#06101e]/85 p-5 text-left backdrop-blur-md">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    The Mission
                  </span>
                  <p className="mt-1 text-sm sm:text-base font-bold text-white">
                    Bridging the 5-Crore Case Pendency Gap with Transparent, Accessible Technology
                  </p>
                  <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                    By combining verified legal retrieval with indexed Supreme Court judgments and codified acts, we make law understandable for citizens and verifiable for lawyers.
                  </p>
                </div>
              </div>
            </div>
            </ScrollParallax>
          </div>
        </section>

        {/* Core Principles */}
        <section className="page-container py-16 sm:py-20">
          <RevealOnScroll className="mx-auto max-w-3xl text-center">
            <p className="section-label">FOUNDATIONAL PRINCIPLES</p>
            <h2 className="mt-2 text-3xl font-black text-[#0b1728] sm:text-4xl">
              Engineered for Integrity, Privacy & Indian Law
            </h2>
            <p className="mt-3 text-sm text-slate-600">
              Unlike generic generative AI that fabricates citations, KanoonKOSH enforces strict constraints.
            </p>
          </RevealOnScroll>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_VALUES.map((val, idx) => {
              const Icon = val.icon;
              return (
                <RevealOnScroll key={val.title} delayMs={idx * 75} className="h-full">
                <div className="kanoon-card card-3d-tilt flex h-full flex-col justify-between">
                  <div>
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#3157d5]">
                      <Icon size={24} />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-[#0b1728]">{val.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{val.desc}</p>
                  </div>
                </div>
                </RevealOnScroll>
              );
            })}
          </div>
        </section>

        {/* Project Team Showcase */}
        <section className="border-t border-slate-200/80 bg-white py-16 sm:py-20">
          <div className="page-container">
            <RevealOnScroll className="mx-auto max-w-3xl text-center">
              <span className="rounded-md bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 border border-amber-200">
                Department of AI & Data Science
              </span>
              <h2 className="mt-4 text-3xl font-black text-[#0b1728] sm:text-4xl">
                Major Project Development Team
              </h2>
              <p className="mt-3 text-sm text-slate-600">
                Built by final-year engineering scholars dedicated to legal technology and applied artificial intelligence.
              </p>
            </RevealOnScroll>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {TEAM_MEMBERS.map((member, idx) => (
                <RevealOnScroll key={member.name} delayMs={idx * 75} className="h-full">
                <div
                  className="card-3d-tilt h-full rounded-3xl border border-slate-200 bg-[#f8fafc] p-6 text-center shadow-xs transition hover:border-blue-400 hover:shadow-md"
                >
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-700 text-white font-black text-xl shadow-md">
                    {member.name.split(" ").map((n) => n[0]).join("")}
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#081a33]">{member.name}</h3>
                  <p className="text-xs font-medium text-blue-700">{member.role}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{member.dept}</p>

                  <div className="mt-4 pt-3 border-t border-slate-200/60">
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                      {member.badge}
                    </span>
                  </div>
                </div>
                </RevealOnScroll>
              ))}
            </div>

            <RevealOnScroll delayMs={90} className="mt-12 rounded-3xl border border-blue-200/80 bg-blue-50/60 p-6 sm:p-8 text-center max-w-2xl mx-auto">
              <GraduationCap size={28} className="mx-auto text-blue-700" />
              <h4 className="mt-2 text-base font-bold text-blue-950">Academic Major Project Capstone</h4>
              <p className="mt-1 text-xs text-blue-900/80 leading-relaxed">
                Project Title: <strong>Intelligent Legal Analytics, Judgment Summarization & Legal Practice Management System</strong>. Designed to meet standards for real-world legal technology deployment across Indian courts.
              </p>
            </RevealOnScroll>
          </div>
        </section>

        {/* Action Call */}
        <section className="border-t border-slate-200 bg-[#06101e] py-16 text-white text-center">
          <RevealOnScroll className="page-container max-w-3xl">
            <h2 className="text-3xl font-black">Experience KanoonKOSH Today</h2>
            <p className="mt-3 text-sm text-slate-300">
              Get plain-language answers to your legal questions or open your verified advocate chambers.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/citizen" className="btn-primary text-sm px-6 py-3 font-bold">
                <span>Try Citizen AI</span>
                <ArrowRight size={15} />
              </Link>
              <Link href="/auth" className="btn-outline-dark text-sm px-6 py-3 font-bold">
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
