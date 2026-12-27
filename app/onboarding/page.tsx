"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import AuthForm from "@/components/AuthForm";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import { useLanguage } from "@/components/LanguageProvider";

function OnboardingBody() {
  const { lang, t } = useLanguage();
  const hi = lang === "HI";
  const params = useSearchParams();
  const roleParam = params.get("role");
  const defaultRole = roleParam === "advocate" ? "advocate" : "citizen";

  return (
    <div className="flex min-h-screen flex-col bg-[#faf9f6] text-[#111827]">
      <Nav />
      <main className="flex-1 py-10 flex items-center justify-center">
        <div className="mx-auto w-full max-w-xl px-4 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d4ed8] hover:underline"
            >
              <ArrowLeft size={14} aria-hidden="true" /> {t.auth.backToHome}
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#0f766e]">
              <ShieldCheck size={14} aria-hidden="true" />{" "}
              {hi ? "खाता सेटअप व भूमिका ऑनबोर्डिंग" : "Account Setup & Role Onboarding"}
            </span>
          </div>

          <div className="flex justify-center">
            <AuthForm defaultFlow="signUp" defaultRole={defaultRole} />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf9f6]" />}>
      <OnboardingBody />
    </Suspense>
  );
}
