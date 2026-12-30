"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { useLanguage } from "@/components/LanguageProvider";

interface AuthPortalShellProps {
  children: ReactNode;
  backHref?: string;
  backLabel?: string;
}

export default function AuthPortalShell({
  children,
  backHref = "/",
  backLabel,
}: AuthPortalShellProps) {
  const { t } = useLanguage();

  return (
    <div className="relative flex min-h-screen flex-col bg-[#f5f3ee] text-[#111111]">
      <Nav />

      {/* Subtle Concept A Charcoal Accent Band */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-24 h-44 bg-gradient-to-b from-[#111111] via-[#252525]/85 to-transparent"
      />

      <main className="relative z-10 flex-1 py-8 sm:py-12">
        <div className="mx-auto w-full max-w-xl px-4 sm:px-6 space-y-4">
          <div>
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f5f3ee] hover:text-white transition"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>{backLabel ?? t.auth.backToHome}</span>
            </Link>
          </div>

          <div className="flex justify-center">{children}</div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
