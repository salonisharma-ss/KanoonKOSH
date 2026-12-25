"use client";

import Link from "next/link";
import { Scale, ShieldCheck, ExternalLink } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const { t } = useLanguage();

  return (
    <footer className="border-t border-slate-200 bg-[#06101e] text-slate-300">
      {/* Top Trust & Legal Notice Bar */}
      <div className="border-b border-white/10 bg-[#040c17] py-3.5 text-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-amber-400" />
            <span className="font-semibold text-white">
              {t.footer.trustTitle}
            </span>
            <span className="hidden text-slate-400 sm:inline">
              {t.footer.trustSub}
            </span>
          </div>
        </div>
      </div>

      {/* Main Links Grid */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          {/* Brand & Description (2 columns) */}
          <div className="lg:col-span-2">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
                <Scale size={22} className="text-amber-400" />
              </div>
              <div>
                <span className="text-xl font-black text-white">
                  Kanoon<span className="text-blue-400">KOSH</span>
                </span>
                <span className="mt-1 block text-xs font-medium text-amber-300/90 leading-tight">
                  {t.footer.tagline}
                </span>
              </div>
            </Link>

            <p className="mt-4 max-w-sm text-xs sm:text-sm leading-relaxed text-slate-400">
              {t.footer.desc}
            </p>

            <div className="mt-5 flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-slate-300">
                <Scale size={12} className="text-blue-400" /> {t.footer.citationsBadge}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-slate-300">
                <ShieldCheck size={12} className="text-emerald-400" /> {t.footer.dpdpBadge}
              </span>
            </div>
          </div>

          {/* Product Links */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              {t.footer.product}
            </h3>
            <ul className="mt-3.5 space-y-2 text-xs text-slate-400">
              <li>
                <Link href="/citizen" className="hover:text-white transition">
                  {t.footer.links.aiAssistant}
                </Link>
              </li>
              <li>
                <Link href="/summarizer" className="hover:text-white transition">
                  {t.footer.links.docIntel}
                </Link>
              </li>
              <li>
                <Link href="/updates" className="hover:text-white transition">
                  {t.footer.links.researchCases}
                </Link>
              </li>
              <li>
                <Link href="/dashboard?tab=drafting" className="hover:text-white transition">
                  {t.footer.links.aiDrafting}
                </Link>
              </li>
              <li>
                <Link href="/dashboard?tab=practice" className="hover:text-white transition">
                  {t.footer.links.chambers}
                </Link>
              </li>
              <li>
                <Link href="/marketplace" className="hover:text-white transition">
                  {t.footer.links.directory}
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-white transition">
                  {t.nav.pricing}
                </Link>
              </li>
            </ul>
          </div>

          {/* Official Indian Sources */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              {t.footer.sources}
            </h3>
            <ul className="mt-3.5 space-y-2 text-xs text-slate-400">
              <li>
                <a
                  href="https://indiankanoon.org"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 hover:text-white transition"
                >
                  Indian Kanoon <ExternalLink size={10} />
                </a>
              </li>
              <li>
                <a
                  href="https://ecourts.gov.in"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 hover:text-white transition"
                >
                  eCourts Services <ExternalLink size={10} />
                </a>
              </li>
              <li>
                <a
                  href="https://www.barcouncilofindia.org"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 hover:text-white transition"
                >
                  Bar Council of India <ExternalLink size={10} />
                </a>
              </li>
              <li>
                <Link href="/updates" className="hover:text-white transition">
                  BNS / BNSS / BSA 2023
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-white transition">
                  {t.nav.servicesOverview}
                </Link>
              </li>
            </ul>
          </div>

          {/* Solutions & Policies */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              {t.footer.compliance}
            </h3>
            <ul className="mt-3.5 space-y-2 text-xs text-slate-400">
              <li>
                <Link href="/citizen" className="hover:text-white transition">
                  {t.footer.links.knowRights}
                </Link>
              </li>
              <li>
                <Link href="/advocate" className="hover:text-white transition">
                  {t.footer.links.bciEnrolment}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition">
                  {t.footer.links.dpdpPrivacy}
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-white transition">
                  {t.footer.links.aboutTeam}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition">
                  {t.nav.contact}
                </Link>
              </li>
              <li>
                <Link href="/auth" className="hover:text-white transition">
                  {t.footer.links.signInRegister}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Team Showcase */}
        <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-center gap-4 sm:gap-6">
            <span className="text-sm font-bold uppercase tracking-widest text-amber-300 text-center sm:text-left whitespace-nowrap">
              {t.footer.team}
            </span>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {[
                "Saloni Sharma",
                "Raman",
                "Rohit Kumar Rai",
                "Priyanshu Yadav",
              ].map((name) => (
                <div
                  key={name}
                  className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-white shadow-sm transition hover:border-amber-400/40 hover:bg-white/15"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-600 text-xs font-bold text-[#06101e] shadow-sm">
                    {name[0]}
                  </div>
                  <span className="text-sm font-semibold tracking-wide text-slate-100">{name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Disclaimer */}
        <div className="mt-8 border-t border-white/10 pt-6">
          <p className="text-justify text-[11px] leading-relaxed text-slate-400">
            <strong>{t.footer.disclaimerTitle}</strong> {t.footer.disclaimerBody}
          </p>

          <div className="mt-4 flex flex-col justify-between gap-2 text-xs text-slate-500 sm:flex-row sm:items-center">
            <p>© {currentYear} {t.footer.copyright}</p>
            <p>{t.footer.footerNote}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
