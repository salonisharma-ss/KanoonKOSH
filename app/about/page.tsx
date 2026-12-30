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
    desc: "Designed to anchor legal explanations in codified Indian statutes and Supreme Court / High Court records where available.",
  },
  {
    icon: ShieldCheck,
    title: "DPDP Act 2023 Privacy Safeguards",
    desc: "Includes identifier redaction rules for phone numbers, Aadhaar numbers, and email patterns prior to AI queries.",
  },
  {
    icon: Users,
    title: "Non-Solicitation Directory Structure",
    desc: "Structured as an informational technology platform and neutral directory without paid advocate rankings.",
  },
  {
    icon: BrainCircuit,
    title: "Plain-Language Clarity",
    desc: "Translating statutory provisions into readable steps for everyday citizens alongside structured briefs for practitioners.",
  },
];

export default function AboutPage() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-[#ffffff] text-[#111111]">
      <Nav />

      <main>
        {/* Concept A Paper White Hero with Natural-Color 3D Visual Card */}
        <section className="relative overflow-hidden border-b border-[#d8d5ce] bg-[#ffffff] pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="relative mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
            <div className="mb-4 flex justify-center">
              <PageBreadcrumb items={[{ label: "About Us" }]} />
            </div>

            <h1 className="hero-reveal-up font-editorial mt-2 text-3xl font-bold tracking-tight text-[#111111] sm:text-5xl leading-[1.12]" style={{ animationDelay: "90ms" }}>
              {t.pages.aboutHeroTitle}{" "}
              <span className="text-[#762b3c]">
                Grounded Legal AI
              </span>
            </h1>

            <p className="hero-reveal-up mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#4a4945]" style={{ animationDelay: "160ms" }}>
              KanoonKOSH helps Indian citizens understand notices and rights in everyday language while giving practicing advocates faster precedent research and structured chambers tools.
            </p>

            {/* 3D Institutional Visual Card */}
            <ScrollParallax maxShift={10} className="hero-reveal-up perspective-stage relative mx-auto mt-10 max-w-4xl">
              <div className="card-3d-tilt overflow-hidden rounded-xl border border-[#d8d5ce] bg-[#f5f3ee] p-2.5 shadow-xl">
                <div className="relative h-64 sm:h-80 w-full overflow-hidden rounded-lg bg-[#111111]">
                  <Image
                    src="/images/law-library-books.jpg"
                    alt="Indian Legal Reference Library"
                    fill
                    priority
                    className="object-cover transition-transform duration-700 hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/90 via-[#111111]/35 to-transparent" />

                  <div className="animate-gentle-float-slow glass-panel-dark absolute bottom-5 inset-x-5 z-10 rounded-lg p-5 text-left">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#d8d5ce]">
                      Our Mission
                    </span>
                    <p className="mt-1 text-sm sm:text-base font-bold text-white">
                      Bridging India&apos;s Legal Access Gap with Transparent, Source-Grounded Technology
                    </p>
                    <p className="mt-1 text-xs text-[#d8d5ce] leading-relaxed">
                      By pairing Indian statute retrieval with Supreme Court and High Court records, we make legal procedures understandable for citizens and structured for advocates.
                    </p>
                  </div>
                </div>
              </div>
            </ScrollParallax>
          </div>
        </section>

        {/* Core Principles */}
        <section className="border-b border-[#d8d5ce] bg-[#f5f3ee] py-14 sm:py-16">
          <div className="page-container">
            <RevealOnScroll className="mx-auto max-w-2xl text-center">
              <p className="section-label">FOUNDATIONAL PRINCIPLES</p>
              <h2 className="font-editorial mt-2 text-3xl font-bold text-[#111111] sm:text-4xl">
                Built for Integrity, Privacy & Indian Law
              </h2>
              <p className="mt-3 text-sm sm:text-[15px] text-[#4a4945]">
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
                        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#f5f3ee] text-[#111111] border border-[#d8d5ce]">
                          <Icon size={21} className="text-[#762b3c]" />
                        </div>
                        <h3 className="mt-4 text-base font-bold text-[#111111]">{val.title}</h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#4a4945]">{val.desc}</p>
                      </div>
                    </div>
                  </RevealOnScroll>
                );
              })}
            </div>
          </div>
        </section>

        {/* Team Section on Paper White */}
        <section className="bg-[#ffffff] py-14 sm:py-16">
          <div className="page-container">
            <RevealOnScroll className="mx-auto max-w-2xl text-center">
              <p className="section-label">CONTRIBUTORS</p>
              <h2 className="font-editorial mt-2 text-3xl font-bold text-[#111111] sm:text-4xl">
                Product & Engineering Team
              </h2>
              <p className="mt-3 text-sm sm:text-[15px] text-[#4a4945]">
                Engineered in India to bring clear legal guidance and modern chambers workflows together.
              </p>
            </RevealOnScroll>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {TEAM_MEMBERS.map((member, idx) => (
                <RevealOnScroll key={member.name} delayMs={idx * 75} className="h-full">
                  <div className="card-3d-tilt h-full rounded-xl border border-[#d8d5ce] bg-[#f5f3ee]/60 p-6 text-center shadow-xs transition hover:border-[#762b3c]">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-[#111111] text-white font-bold text-lg shadow-xs">
                      {member.name.split(" ").map((n) => n[0]).join("")}
                    </div>
                    <h3 className="mt-4 text-base font-bold text-[#111111]">{member.name}</h3>
                    <p className="mt-0.5 text-xs font-semibold text-[#762b3c]">{member.role}</p>
                    <p className="mt-2 text-xs text-[#4a4945]">{member.badge}</p>
                  </div>
                </RevealOnScroll>
              ))}
            </div>
          </div>
        </section>

        {/* Charcoal Action Call */}
        <section className="border-t border-[#d8d5ce] bg-[#252525] py-14 text-center text-[#f5f3ee]">
          <RevealOnScroll className="page-container max-w-2xl">
            <h2 className="font-editorial text-3xl font-bold text-white">Explore KanoonKOSH Today</h2>
            <p className="mt-2.5 text-sm sm:text-[15px] text-[#d8d5ce]">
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
