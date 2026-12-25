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
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-slate-900">
      <Nav />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden bg-[#0b1728] py-16 text-white sm:py-20">
          <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-blue-600/20 blur-[120px]" />
          <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-amber-500/15 blur-[120px]" />

          <div className="relative page-container text-center max-w-4xl">
            <div className="mb-4 flex justify-center">
              <PageBreadcrumb dark items={[{ label: "Services" }]} />
            </div>
            <div className="hero-reveal-up inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold text-blue-200">
              <Scale size={14} className="text-amber-400" />
              <span>AI-Powered Legal Technology Services</span>
            </div>

            <h1 className="hero-reveal-up mt-5 text-3xl font-black tracking-tight sm:text-5xl" style={{ animationDelay: "90ms" }}>
              {t.pages.servicesHeroTitle}
            </h1>
            <p className="hero-reveal-up mx-auto mt-4 max-w-2xl text-sm sm:text-base text-slate-300 leading-relaxed" style={{ animationDelay: "160ms" }}>
              Dedicated AI legal assistance, document summarization, lawyer discovery, and chambers management built separately for General Users and Legal Professionals.
            </p>

            <div className="hero-reveal-up mt-8 flex flex-wrap justify-center gap-3" style={{ animationDelay: "230ms" }}>
              <Link href="/signup?role=citizen" className="btn-primary px-6 py-3 text-xs sm:text-sm font-bold">
                <span>Join as Client / User</span>
                <ArrowRight size={15} />
              </Link>
              <Link href="/signup?role=advocate" className="btn-outline-dark px-6 py-3 text-xs sm:text-sm font-bold">
                <span>Register as Lawyer</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Client Services */}
        <section className="page-container py-14 sm:py-16">
          <RevealOnScroll className="max-w-2xl">
            <p className="section-label">FOR GENERAL USERS & CLIENTS</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-black text-[#0b1728]">
              Accessible Legal Assistance & Lawyer Hiring
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-600">
              Understand your rights, summarize complex legal notices, and connect with Bar Council verified advocates.
            </p>
          </RevealOnScroll>

          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {CLIENT_SERVICES.map((svc, idx) => {
              const Icon = svc.icon;
              return (
                <RevealOnScroll key={svc.title} delayMs={(idx % 2) * 85} className="h-full">
                <Link
                  href={svc.href}
                  className="kanoon-card card-3d-tilt group flex h-full flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-[#3157d5] transition group-hover:bg-[#081a33] group-hover:text-white">
                        <Icon size={22} />
                      </div>
                      <span className="badge text-[10px]">{svc.badge}</span>
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-[#0b1728] group-hover:text-blue-700 transition">
                      {svc.title}
                    </h3>
                    <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600">
                      {svc.desc}
                    </p>
                  </div>
                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs font-bold text-blue-700">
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
              <h2 className="mt-2 text-2xl sm:text-3xl font-black text-[#0b1728]">
                Legal Practice Management & Grounded AI Research
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-600">
                Purpose-built tools for advocates to manage clients, review appointments, research precedents, and draft filings.
              </p>
            </RevealOnScroll>

            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              {LAWYER_SERVICES.map((svc, idx) => {
                const Icon = svc.icon;
                return (
                  <RevealOnScroll key={svc.title} delayMs={(idx % 2) * 85} className="h-full">
                  <Link
                    href={svc.href}
                    className="kanoon-card card-3d-tilt group flex h-full flex-col justify-between bg-[#f8fafc]"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#081a33] text-amber-300 transition group-hover:bg-blue-600 group-hover:text-white">
                          <Icon size={22} />
                        </div>
                        <span className="badge-gold text-[10px]">{svc.badge}</span>
                      </div>
                      <h3 className="mt-4 text-lg font-bold text-[#0b1728] group-hover:text-blue-700 transition">
                        {svc.title}
                      </h3>
                      <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600">
                        {svc.desc}
                      </p>
                    </div>
                    <div className="mt-5 pt-3 border-t border-slate-200/80 flex items-center gap-1.5 text-xs font-bold text-[#081a33] group-hover:text-blue-700">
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

        {/* Privacy & Compliance Strip */}
        <section className="border-t border-slate-200 bg-[#06101e] py-12 text-white">
          <RevealOnScroll className="page-container flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-start gap-4 max-w-2xl">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
                <ShieldCheck size={24} />
              </div>
              <div>
                <h3 className="text-lg font-bold">DPDP Act 2023 & BCI Rule 36 Compliant</h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-300">
                  Role-isolated authentication, automatic PII redaction for citizen queries, and strict non-solicitation directory rules.
                </p>
              </div>
            </div>
            <Link href="/privacy" className="btn-outline-dark text-xs px-5 py-2.5 shrink-0">
              Read Compliance Policy
            </Link>
          </RevealOnScroll>
        </section>
      </main>

      <Footer />
    </div>
  );
}
