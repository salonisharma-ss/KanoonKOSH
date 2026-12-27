"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import AuthForm from "@/components/AuthForm";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { useLanguage } from "@/components/LanguageProvider";

function AuthContent() {
  const { t } = useLanguage();
  const params = useSearchParams();
  const mode = params.get("mode");
  const role = params.get("role");
  const defaultFlow = mode === "login" ? "signIn" : "signUp";
  const defaultRole = role === "advocate" ? "advocate" : "citizen";

  return (
    <div className="flex min-h-screen flex-col bg-[#faf9f6] text-[#111827]">
      <Nav />

      <main className="flex-1 py-10 sm:py-14 flex items-center justify-center">
        <div className="mx-auto w-full max-w-xl px-4 space-y-5">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d4ed8] hover:underline"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>{t.auth.backToHome}</span>
            </Link>
          </div>

          <div className="flex justify-center">
            <AuthForm defaultFlow={defaultFlow} defaultRole={defaultRole} />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf9f6]" />}>
      <AuthContent />
    </Suspense>
  );
}
