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
    <div className="min-h-screen bg-[#faf9f6] text-[#111827]">
      <Nav />

      <main>
        {/* Light-Theme Civic Hero */}
        <section className="border-b border-slate-200/80 bg-white pt-10 pb-16 lg:pt-14 lg:pb-20">
          <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
            <div className="mb-4 flex justify-center">
              <PageBreadcrumb items={[{ label: "About Us" }]} />
            </div>
            <div className="hero-reveal-up inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#faf9f6] px-4 py-1.5 text-xs font-semibold text-[#0f2342]">
              <Award size={14} className="text-[#b45309]" />
              <span>About KanoonKOSH</span>
            </div>

            <h1 className="hero-reveal-up font-editorial mt-5 text-3xl font-bold tracking-tight text-[#0f2342] sm:text-5xl leading-[1.15]" style={{ animationDelay: "90ms" }}>
              {t.pages.aboutHeroTitle}{" "}
              <span className="text-[#1d4ed8]">
                Grounded Legal AI
              </span>
            </h1>

            <p className="hero-reveal-up mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#475569]" style={{ animationDelay: "160ms" }}>
              KanoonKOSH helps Indian citizens understand notices and rights in everyday language while giving practicing advocates faster precedent research and structured chambers tools.
            </p>

            {/* 3D Visual Card */}
            <ScrollParallax maxShift={10} className="hero-reveal-up perspective-stage relative mx-auto mt-10 max-w-4xl">
              <div className="card-3d-tilt overflow-hidden rounded-3xl border border-slate-200 bg-[#faf9f6] p-2.5 shadow-xl">
                <div className="relative h-64 sm:h-80 w-full overflow-hidden rounded-2xl bg-[#0f2342]">
                  <Image
                    src="/images/about-scale-mission.svg"
                    alt="Constitution and Indian Legal System"
                    fill
                    priority
                    unoptimized
                    className="object-cover opacity-85 transition-transform duration-700 hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0f2342] via-[#0f2342]/35 to-transparent" />

                  <div className="animate-gentle-float-slow absolute bottom-5 inset-x-5 z-10 rounded-2xl border border-white/20 bg-[#0f2342]/90 p-5 text-left backdrop-blur-md">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      Our Mission
                    </span>
                    <p className="mt-1 text-sm sm:text-base font-bold text-white">
                      Bridging India&apos;s Legal Access Gap with Transparent, Source-Grounded Technology
                    </p>
                    <p className="mt-1 text-xs text-slate-200 leading-relaxed">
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
            <h2 className="font-editorial mt-2 text-3xl font-bold text-[#0f2342] sm:text-4xl">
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
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eff6ff] text-[#1d4ed8]">
                        <Icon size={22} />
                      </div>
                      <h3 className="mt-4 text-base font-bold text-[#0f2342]">{val.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#475569]">{val.desc}</p>
                    </div>
                  </div>
                </RevealOnScroll>
              );
            })}
          </div>
        </section>

        {/* Team Section */}
        <section className="border-t border-slate-200/80 bg-white py-14 sm:py-16">
          <div className="page-container">
            <RevealOnScroll className="mx-auto max-w-2xl text-center">
              <p className="section-label">CONTRIBUTORS</p>
              <h2 className="font-editorial mt-2 text-3xl font-bold text-[#0f2342] sm:text-4xl">
                Product & Engineering Team
              </h2>
              <p className="mt-3 text-sm sm:text-[15px] text-[#475569]">
                Engineered in India to bring clear legal guidance and modern chambers workflows together.
              </p>
            </RevealOnScroll>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {TEAM_MEMBERS.map((member, idx) => (
                <RevealOnScroll key={member.name} delayMs={idx * 75} className="h-full">
                  <div className="card-3d-tilt h-full rounded-2xl border border-slate-200 bg-[#faf9f6] p-6 text-center shadow-xs transition hover:border-blue-300">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0f2342] text-white font-bold text-lg shadow-xs">
                      {member.name.split(" ").map((n) => n[0]).join("")}
                    </div>
                    <h3 className="mt-4 text-base font-bold text-[#0f2342]">{member.name}</h3>
                    <p className="mt-0.5 text-xs font-semibold text-[#1d4ed8]">{member.role}</p>
                    <div className="mt-4 pt-3 border-t border-slate-200">
                      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
                        {member.badge}
                      </span>
                    </div>
                  </div>
                </RevealOnScroll>
              ))}
            </div>
          </div>
        </section>

        {/* Clean Action Call */}
        <section className="border-t border-slate-200 bg-[#f2f4f8] py-14 text-center">
          <RevealOnScroll className="page-container max-w-2xl">
            <h2 className="font-editorial text-3xl font-bold text-[#0f2342]">Explore KanoonKOSH Today</h2>
            <p className="mt-2.5 text-sm sm:text-[15px] text-[#475569]">
              Get plain-language answers to everyday legal questions or set up your advocate chambers workspace.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href="/citizen" className="btn-primary text-sm px-6 py-3 font-semibold">
                <span>Open Citizen Assistant</span>
                <ArrowRight size={15} />
              </Link>
              <Link href="/auth" className="btn-outline text-sm px-6 py-3 font-semibold">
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
