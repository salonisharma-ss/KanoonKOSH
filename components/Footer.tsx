"use client";

import Link from "next/link";
import { Scale, ShieldCheck, ExternalLink } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const { t } = useLanguage();

  return (
    <footer className="border-t border-[#b99a62]/25 bg-[#0a1322] text-slate-300">
      {/* Top Institutional Compliance Strip */}
      <div className="border-b border-white/10 bg-[#101d32] py-3.5 text-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-[#d4b47a] shrink-0" />
            <span className="font-semibold text-[#f3eee5]">{t.footer.trustTitle}</span>
            <span className="hidden text-slate-300 sm:inline">{t.footer.trustSub}</span>
          </div>
        </div>
      </div>

      {/* Main Links Grid */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          {/* Brand & Description */}
          <div className="lg:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#b99a62]/40 bg-white/10 text-[#d4b47a]">
                <Scale size={20} />
              </div>
              <div>
                <span className="text-xl font-extrabold text-[#f3eee5]">
                  Kanoon<span className="text-[#d4b47a]">KOSH</span>
                </span>
                <span className="mt-0.5 block text-xs font-medium text-slate-300 leading-tight">
                  {t.footer.tagline}
                </span>
              </div>
            </Link>

            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              {t.footer.desc}
            </p>

            <div className="mt-5 flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-medium text-[#f3eee5]">
                <Scale size={12} className="text-[#d4b47a]" /> {t.footer.citationsBadge}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#286c66]/60 bg-[#286c66]/20 px-2.5 py-1 font-medium text-emerald-200">
                <ShieldCheck size={12} /> {t.footer.dpdpBadge}
              </span>
            </div>
          </div>

          {/* Product Links */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#d4b47a]">
              {t.footer.product}
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-slate-300">
              <li>
                <Link href="/citizen" className="hover:text-[#d4b47a] transition">
                  {t.footer.links.aiAssistant}
                </Link>
              </li>
              <li>
                <Link href="/summarizer" className="hover:text-[#d4b47a] transition">
                  {t.footer.links.docIntel}
                </Link>
              </li>
              <li>
                <Link href="/updates" className="hover:text-[#d4b47a] transition">
                  {t.footer.links.researchCases}
                </Link>
              </li>
              <li>
                <Link href="/dashboard?tab=drafting" className="hover:text-[#d4b47a] transition">
                  {t.footer.links.aiDrafting}
                </Link>
              </li>
              <li>
                <Link href="/dashboard?tab=practice" className="hover:text-[#d4b47a] transition">
                  {t.footer.links.chambers}
                </Link>
              </li>
              <li>
                <Link href="/marketplace" className="hover:text-[#d4b47a] transition">
                  {t.footer.links.directory}
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-[#d4b47a] transition">
                  {t.nav.pricing}
                </Link>
              </li>
            </ul>
          </div>

          {/* Official Indian Sources */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#d4b47a]">
              {t.footer.sources}
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-slate-300">
              <li>
                <a
                  href="https://indiankanoon.org"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#d4b47a] transition"
                >
                  Indian Kanoon <ExternalLink size={11} />
                </a>
              </li>
              <li>
                <a
                  href="https://ecourts.gov.in"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#d4b47a] transition"
                >
                  eCourts Services <ExternalLink size={11} />
                </a>
              </li>
              <li>
                <a
                  href="https://www.barcouncilofindia.org"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#d4b47a] transition"
                >
                  Bar Council of India <ExternalLink size={11} />
                </a>
              </li>
              <li>
                <Link href="/updates" className="hover:text-[#d4b47a] transition">
                  BNS / BNSS / BSA 2023
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-[#d4b47a] transition">
                  {t.nav.servicesOverview}
                </Link>
              </li>
            </ul>
          </div>

          {/* Compliance & Access */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#d4b47a]">
              {t.footer.compliance}
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-slate-300">
              <li>
                <Link href="/citizen" className="hover:text-[#d4b47a] transition">
                  {t.footer.links.knowRights}
                </Link>
              </li>
              <li>
                <Link href="/advocate" className="hover:text-[#d4b47a] transition">
                  {t.footer.links.bciEnrolment}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#d4b47a] transition">
                  {t.footer.links.dpdpPrivacy}
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#d4b47a] transition">
                  {t.footer.links.aboutTeam}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#d4b47a] transition">
                  {t.nav.contact}
                </Link>
              </li>
              <li>
                <Link href="/auth" className="hover:text-[#d4b47a] transition">
                  {t.footer.links.signInRegister}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Team Credits */}
        <div className="mt-10 rounded-2xl border border-white/10 bg-[#101d32] px-5 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#d4b47a]">
              {t.footer.team}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {["Saloni Sharma", "Raman", "Rohit Kumar Rai", "Priyanshu Yadav"].map((name) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-[#f3eee5]"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#b99a62] text-[10px] font-bold text-[#0a1322]">
                    {name[0]}
                  </span>
                  {name}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="mt-8 border-t border-white/10 pt-6">
          <p className="text-xs leading-relaxed text-slate-400">
            <strong className="text-[#f3eee5]">{t.footer.disclaimerTitle}</strong>{" "}
            {t.footer.disclaimerBody}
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
