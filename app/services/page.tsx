"use client";

import Link from "next/link";
import {
  BrainCircuit,
  FileSearch,
  Scale,
  Briefcase,
  Users,
  FileText,
  ShieldCheck,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Award,
  Calendar,
} from "lucide-react";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import PageBreadcrumb from "@/components/PageBreadcrumb";
import { RevealOnScroll } from "@/components/MotionPrimitives";
import { useLanguage } from "@/components/LanguageProvider";

const CLIENT_SERVICES = [
  {
    icon: BrainCircuit,
    title: "AI Legal Assistant & Chatbot",
    desc: "Ask questions about Indian laws (BNS, Consumer Protection, Tenancy, MACT, Cyber Fraud) in plain language with conversation history.",
    href: "/citizen",
    badge: "Client Service",
  },
  {
    icon: FileSearch,
    title: "Legal Document Summarizer",
    desc: "Upload PDFs or paste notices and contracts to get simplified explanations, key clauses, important dates, and downloadable summaries.",
    href: "/summarizer",
    badge: "PDF & Text",
  },
  {
    icon: Award,
    title: "Verified Lawyer Discovery & Hiring",
    desc: "Browse verified advocates by location, legal specialization, years of experience, and availability, and send consultation or hiring requests.",
    href: "/marketplace",
    badge: "BCI Aligned",
  },
  {
    icon: Calendar,
    title: "My Cases & Appointment Tracking",
    desc: "Manage personal legal matters, saved lawyers, uploaded documents, and consultation request statuses inside your User Dashboard.",
    href: "/user-dashboard",
    badge: "User Dashboard",
  },
];

const LAWYER_SERVICES = [
  {
    icon: Briefcase,
    title: "Chambers Practice & Case Management",
    desc: "Organize clients, track matters through intake, research, drafting, and active stages with statutory evidentiary checklists.",
    href: "/dashboard",
    badge: "Practice Suite",
  },
  {
    icon: BookOpen,
    title: "Advocate AI Legal Assistant",
    desc: "Research Indian statutes, explore verified judicial precedents, and prepare structured legal drafting outlines.",
    href: "/dashboard",
    badge: "Citation-Verified",
  },
  {
    icon: FileText,
    title: "Case Document Summarizer for Lawyers",
    desc: "Extract material legal provisions, key facts and arguments, important clauses, and procedural exposure from case filings.",
    href: "/summarizer",
    badge: "Advocate Mode",
  },
  {
    icon: Users,
    title: "Client Requests & Appointment Workflow",
    desc: "Review incoming consultation/hiring requests, manage chamber availability, accept or decline slots, and respond to consented leads.",
    href: "/dashboard/leads",
    badge: "Client CRM",
  },
];

export default function ServicesPage() {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-screen flex-col bg-[#faf9f6] text-[#111827]">
      <Nav />

      <main className="flex-1">
        {/* Serene Light Header */}
        <section className="border-b border-slate-200/80 bg-white py-12 sm:py-16">
          <div className="page-container text-center max-w-3xl">
            <div className="mb-4 flex justify-center">
              <PageBreadcrumb items={[{ label: "Services" }]} />
            </div>
            <div className="hero-reveal-up inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#faf9f6] px-4 py-1.5 text-xs font-semibold text-[#0f2342]">
              <Scale size={14} className="text-[#1d4ed8]" />
              <span>Legal Tools & Chambers Suite</span>
            </div>

            <h1 className="hero-reveal-up font-editorial mt-4 text-3xl font-bold tracking-tight text-[#0f2342] sm:text-5xl leading-tight" style={{ animationDelay: "80ms" }}>
              {t.pages.servicesHeroTitle}
            </h1>
            <p className="hero-reveal-up mx-auto mt-4 max-w-2xl text-sm sm:text-base text-[#475569] leading-relaxed" style={{ animationDelay: "140ms" }}>
              Separate workspaces built around plain-language clarity for everyday citizens and practice workflows for advocates.
            </p>

            <div className="hero-reveal-up mt-7 flex flex-wrap justify-center gap-3" style={{ animationDelay: "200ms" }}>
              <Link href="/signup?role=citizen" className="btn-primary px-6 py-3 text-sm font-semibold">
                <span>Join as Client / User</span>
                <ArrowRight size={15} />
              </Link>
              <Link href="/signup?role=advocate" className="btn-outline px-6 py-3 text-sm font-semibold">
                <span>Register as Lawyer</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Client Services */}
        <section className="page-container py-14 sm:py-16">
          <RevealOnScroll className="max-w-2xl">
            <p className="section-label">FOR GENERAL USERS & CLIENTS</p>
            <h2 className="font-editorial mt-2 text-2xl sm:text-3xl font-bold text-[#0f2342]">
              Accessible Legal Assistance & Lawyer Hiring
            </h2>
            <p className="mt-2 text-sm text-[#475569]">
              Understand your rights, summarize legal notices, and connect with verified advocates.
            </p>
          </RevealOnScroll>

          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {CLIENT_SERVICES.map((svc, idx) => {
              const Icon = svc.icon;
              return (
                <RevealOnScroll key={svc.title} delayMs={(idx % 2) * 80} className="h-full">
                  <Link
                    href={svc.href}
                    className="kanoon-card card-3d-tilt group flex h-full flex-col justify-between p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eff6ff] text-[#1d4ed8] transition group-hover:bg-[#1d4ed8] group-hover:text-white">
                          <Icon size={21} />
                        </div>
                        <span className="badge text-[11px]">{svc.badge}</span>
                      </div>
                      <h3 className="mt-4 text-lg font-bold text-[#0f2342] group-hover:text-[#1d4ed8] transition">
                        {svc.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                        {svc.desc}
                      </p>
                    </div>
                    <div className="mt-5 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs font-semibold text-[#1d4ed8]">
                      <span>Open Service</span>
                      <ArrowRight size={13} className="transition group-hover:translate-x-1" />
                    </div>
                  </Link>
                </RevealOnScroll>
              );
            })}
          </div>
        </section>

        {/* Lawyer Services */}
        <section className="border-t border-slate-200/80 bg-white py-14 sm:py-16">
          <div className="page-container">
            <RevealOnScroll className="max-w-2xl">
              <p className="section-label">FOR LAWYERS & CHAMBERS</p>
              <h2 className="font-editorial mt-2 text-2xl sm:text-3xl font-bold text-[#0f2342]">
                Legal Practice Management & Precedent Research
              </h2>
              <p className="mt-2 text-sm text-[#475569]">
                Focused tools for advocates to manage clients, review appointments, research cases, and draft notices.
              </p>
            </RevealOnScroll>

            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              {LAWYER_SERVICES.map((svc, idx) => {
                const Icon = svc.icon;
                return (
                  <RevealOnScroll key={svc.title} delayMs={(idx % 2) * 80} className="h-full">
                    <Link
                      href={svc.href}
                      className="kanoon-card card-3d-tilt group flex h-full flex-col justify-between bg-[#faf9f6] p-6"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0f2342] text-amber-300 transition group-hover:bg-[#1d4ed8] group-hover:text-white">
                            <Icon size={21} />
                          </div>
                          <span className="badge-gold text-[11px]">{svc.badge}</span>
                        </div>
                        <h3 className="mt-4 text-lg font-bold text-[#0f2342] group-hover:text-[#1d4ed8] transition">
                          {svc.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                          {svc.desc}
                        </p>
                      </div>
                      <div className="mt-5 pt-3 border-t border-slate-200/80 flex items-center gap-1.5 text-xs font-semibold text-[#0f2342] group-hover:text-[#1d4ed8]">
                        <span>Access Chambers Tool</span>
                        <ArrowRight size={13} className="transition group-hover:translate-x-1" />
                      </div>
                    </Link>
                  </RevealOnScroll>
                );
              })}
            </div>
          </div>
        </section>

        {/* Light Privacy & Compliance Strip */}
        <section className="border-t border-slate-200 bg-[#f2f4f8] py-10">
          <RevealOnScroll className="page-container flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-start gap-4 max-w-2xl">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-[#0f766e]">
                <ShieldCheck size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0f2342]">DPDP Act 2023 & BCI Rule 36 Compliant</h3>
                <p className="mt-1 text-sm text-[#475569]">
                  Role-isolated authentication, automatic PII redaction for citizen queries, and non-solicitation directory governance.
                </p>
              </div>
            </div>
            <Link href="/privacy" className="btn-outline text-xs px-5 py-2.5 shrink-0">
              Read Compliance Policy
            </Link>
          </RevealOnScroll>
        </section>
      </main>

      <Footer />
    </div>
  );
}
