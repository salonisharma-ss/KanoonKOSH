"use client";

import Link from "next/link";
import { Scale, ShieldCheck, ExternalLink } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const { t } = useLanguage();

  return (
    <footer className="border-t border-slate-200 bg-white text-[#475569]">
      {/* Calm Compliance Banner */}
      <div className="border-b border-slate-200/80 bg-[#faf9f6] py-3.5 text-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-[#0f766e] shrink-0" />
            <span className="font-semibold text-[#0f2342]">{t.footer.trustTitle}</span>
            <span className="hidden text-[#475569] sm:inline">{t.footer.trustSub}</span>
          </div>
        </div>
      </div>

      {/* Main Links Grid */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          {/* Brand & Description */}
          <div className="lg:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0f2342] text-white shadow-xs">
                <Scale size={20} />
              </div>
              <div>
                <span className="text-xl font-extrabold text-[#0f2342]">
                  Kanoon<span className="text-[#1d4ed8]">KOSH</span>
                </span>
                <span className="mt-0.5 block text-xs font-medium text-[#b45309] leading-tight">
                  {t.footer.tagline}
                </span>
              </div>
            </Link>

            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#475569]">
              {t.footer.desc}
            </p>

            <div className="mt-5 flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#faf9f6] px-2.5 py-1 font-medium text-[#0f2342]">
                <Scale size={12} className="text-[#1d4ed8]" /> {t.footer.citationsBadge}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 font-medium text-[#0f766e]">
                <ShieldCheck size={12} /> {t.footer.dpdpBadge}
              </span>
            </div>
          </div>

          {/* Product Links */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0f2342]">
              {t.footer.product}
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#475569]">
              <li>
                <Link href="/citizen" className="hover:text-[#1d4ed8] transition">
                  {t.footer.links.aiAssistant}
                </Link>
              </li>
              <li>
                <Link href="/summarizer" className="hover:text-[#1d4ed8] transition">
                  {t.footer.links.docIntel}
                </Link>
              </li>
              <li>
                <Link href="/updates" className="hover:text-[#1d4ed8] transition">
                  {t.footer.links.researchCases}
                </Link>
              </li>
              <li>
                <Link href="/dashboard?tab=drafting" className="hover:text-[#1d4ed8] transition">
                  {t.footer.links.aiDrafting}
                </Link>
              </li>
              <li>
                <Link href="/dashboard?tab=practice" className="hover:text-[#1d4ed8] transition">
                  {t.footer.links.chambers}
                </Link>
              </li>
              <li>
                <Link href="/marketplace" className="hover:text-[#1d4ed8] transition">
                  {t.footer.links.directory}
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-[#1d4ed8] transition">
                  {t.nav.pricing}
                </Link>
              </li>
            </ul>
          </div>

          {/* Official Indian Sources */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0f2342]">
              {t.footer.sources}
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#475569]">
              <li>
                <a
                  href="https://indiankanoon.org"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#1d4ed8] transition"
                >
                  Indian Kanoon <ExternalLink size={11} />
                </a>
              </li>
              <li>
                <a
                  href="https://ecourts.gov.in"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#1d4ed8] transition"
                >
                  eCourts Services <ExternalLink size={11} />
                </a>
              </li>
              <li>
                <a
                  href="https://www.barcouncilofindia.org"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#1d4ed8] transition"
                >
                  Bar Council of India <ExternalLink size={11} />
                </a>
              </li>
              <li>
                <Link href="/updates" className="hover:text-[#1d4ed8] transition">
                  BNS / BNSS / BSA 2023
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-[#1d4ed8] transition">
                  {t.nav.servicesOverview}
                </Link>
              </li>
            </ul>
          </div>

          {/* Compliance & Access */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0f2342]">
              {t.footer.compliance}
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#475569]">
              <li>
                <Link href="/citizen" className="hover:text-[#1d4ed8] transition">
                  {t.footer.links.knowRights}
                </Link>
              </li>
              <li>
                <Link href="/advocate" className="hover:text-[#1d4ed8] transition">
                  {t.footer.links.bciEnrolment}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#1d4ed8] transition">
                  {t.footer.links.dpdpPrivacy}
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#1d4ed8] transition">
                  {t.footer.links.aboutTeam}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#1d4ed8] transition">
                  {t.nav.contact}
                </Link>
              </li>
              <li>
                <Link href="/auth" className="hover:text-[#1d4ed8] transition">
                  {t.footer.links.signInRegister}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Clean Contributors Attribution */}
        <div className="mt-10 rounded-2xl border border-slate-200 bg-[#faf9f6] px-5 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0f2342]">
              {t.footer.team}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {["Saloni Sharma", "Raman", "Rohit Kumar Rai", "Priyanshu Yadav"].map((name) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-[#0f2342]"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#eff6ff] text-[10px] font-bold text-[#1d4ed8]">
                    {name[0]}
                  </span>
                  {name}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Concise Bottom Disclaimer */}
        <div className="mt-8 border-t border-slate-200 pt-6">
          <p className="text-xs leading-relaxed text-[#64748b]">
            <strong className="text-[#0f2342]">{t.footer.disclaimerTitle}</strong>{" "}
            {t.footer.disclaimerBody}
          </p>

          <div className="mt-4 flex flex-col justify-between gap-2 text-xs text-[#64748b] sm:flex-row sm:items-center">
            <p>© {currentYear} {t.footer.copyright}</p>
            <p>{t.footer.footerNote}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
