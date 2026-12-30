"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, LockKeyhole, Scale, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { useLanguage } from "@/components/LanguageProvider";

interface AuthPortalShellProps {
  children: ReactNode;
  backHref?: string;
  backLabel?: string;
  badgeText?: string;
}

export default function AuthPortalShell({
  children,
  backHref = "/",
  backLabel,
  badgeText,
}: AuthPortalShellProps) {
  const { lang, t } = useLanguage();
  const hi = lang === "HI";

  return (
    <div className="flex min-h-screen flex-col bg-[#faf7f2] text-[#111827]">
      <Nav />

      <main className="flex-1 py-8 sm:py-12">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101d32] hover:text-[#1d4ed8] hover:underline"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>{backLabel ?? t.auth.backToHome}</span>
            </Link>
            {badgeText && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#b99a62]/40 bg-[#f3eee5] px-3 py-1 text-xs font-semibold text-[#101d32]">
                <ShieldCheck size={14} className="text-[#286c66]" aria-hidden="true" />
                <span>{badgeText}</span>
              </span>
            )}
          </div>

          <div className="grid items-stretch gap-6 lg:grid-cols-12">
            {/* Desktop Institutional Column — Midnight Navy + Judicial Portrait */}
            <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between overflow-hidden rounded-3xl border border-[#b99a62]/30 bg-[#101d32] text-[#f3eee5] shadow-xl shadow-[#101d32]/15">
              <div className="relative h-64 w-full overflow-hidden">
                <Image
                  src="/images/photo-1589578527966-fdac0f44566c.avif"
                  alt={hi ? "न्याय की प्रतीक मूर्ति" : "Scales of Justice bronze sculpture"}
                  fill
                  sizes="(max-width: 1024px) 0px, 42vw"
                  className="object-cover object-center opacity-75"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#101d32] via-[#101d32]/45 to-transparent" />
                <div className="absolute bottom-4 left-6 right-6 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#b99a62]/45 bg-[#0a1322]/85 px-3 py-1 text-[11px] font-semibold text-[#e6cf9f]">
                    <Scale size={13} aria-hidden="true" />
                    <span>{hi ? "कानूनकोश न्याय पोर्टल" : "KanoonKOSH Access Portal"}</span>
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-7 space-y-6">
                <div className="space-y-3">
                  <h1 className="font-editorial text-2xl font-bold leading-snug text-[#f3eee5]">
                    {hi
                      ? "नागरिकों और अधिवक्ताओं के लिए समर्पित कार्यस्थान"
                      : "Dedicated legal access for citizens & advocates"}
                  </h1>
                  <p className="text-sm leading-relaxed text-slate-300">
                    {hi
                      ? "दस्तावेज़ सारांश, केस समयसीमा, और Bar Council सत्यापित चैम्बर्स एक सुरक्षित व गोपनीय मंच पर।"
                      : "Document summaries, matter timelines, and Bar Council-verified chambers within one encrypted, role-separated workspace."}
                  </p>
                </div>

                <div className="space-y-2.5 border-t border-white/10 pt-5 text-xs text-slate-300">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck size={15} className="shrink-0 text-[#d4b47a]" aria-hidden="true" />
                    <span>
                      {hi
                        ? "DPDP Act 2023 के अनुरूप स्वतः PII मास्क सुरक्षा"
                        : "Automatic PII masking compliant with DPDP Act 2023"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <LockKeyhole size={15} className="shrink-0 text-[#d4b47a]" aria-hidden="true" />
                    <span>
                      {hi
                        ? "नागरिक और अधिवक्ता पोर्टल पूर्णतः पृथक (RBAC)"
                        : "Strict role isolation across Citizen & Advocate workspaces"}
                    </span>
                  </div>
                </div>
              </div>
            </aside>

            {/* Primary Auth / Recovery Form Column */}
            <div className="lg:col-span-7 flex items-start justify-center">
              {children}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
