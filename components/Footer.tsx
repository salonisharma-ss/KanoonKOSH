"use client";

import Link from "next/link";
import { useConvexAuth } from "convex/react";
import { Scale, ExternalLink } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const { isAuthenticated } = useConvexAuth();
  const { t } = useLanguage();
  const updatesHref = isAuthenticated
    ? "/updates"
    : `/login?redirect=${encodeURIComponent("/updates")}`;

  return (
    <footer className="border-t border-[#252525] bg-[#111111] text-[#D8D5CE]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand & Concise Purpose */}
          <div className="lg:col-span-2 space-y-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center bg-[#F5F3EE] text-[#111111]">
                <Scale size={16} aria-hidden="true" />
              </div>
              <span className="font-editorial text-xl font-bold text-white">
                KanoonKOSH
              </span>
            </Link>
            <p className="max-w-sm text-xs leading-relaxed text-[#A3A098]">
              {t.footer.desc}
            </p>
          </div>

          {/* Platform & Services */}
          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-white">
              {t.footer.product}
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[#A3A098]">
              <li>
                <Link href="/services" className="hover:text-white transition">
                  {t.nav.servicesOverview}
                </Link>
              </li>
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
                <Link href="/marketplace" className="hover:text-white transition">
                  {t.footer.links.directory}
                </Link>
              </li>
              <li>
                <Link href={updatesHref} className="hover:text-white transition">
                  {t.nav.updates}
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal, Policies & Contact */}
          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-white">
              {t.footer.compliance}
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[#A3A098]">
              <li>
                <Link href="/about" className="hover:text-white transition">
                  {t.nav.about}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition">
                  {t.nav.contact}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition">
                  {t.footer.links.dpdpPrivacy}
                </Link>
              </li>
              <li>
                <a
                  href="https://indiankanoon.org"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-white transition"
                >
                  Indian Kanoon <ExternalLink size={11} />
                </a>
              </li>
              <li>
                <a
                  href="https://ecourts.gov.in"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-white transition"
                >
                  eCourts Services <ExternalLink size={11} />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Disclaimer & Copyright */}
        <div className="mt-8 border-t border-[#252525] pt-6">
          <p className="text-[11px] leading-relaxed text-[#A3A098]">
            <strong className="text-white">{t.footer.disclaimerTitle}</strong>{" "}
            {t.footer.disclaimerBody}
          </p>

          <div className="mt-4 flex flex-col justify-between gap-2 text-[11px] text-[#8A8780] sm:flex-row sm:items-center">
            <p>© {currentYear} {t.footer.copyright}</p>
            <p>{t.footer.footerNote}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
