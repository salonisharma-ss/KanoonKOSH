"use client";

import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Scale, ArrowLeft, CheckCircle2, Award, Sparkles } from "lucide-react";
import AuthForm from "@/components/AuthForm";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { useLanguage } from "@/components/LanguageProvider";

function AuthSplitShell({
  defaultFlow,
}: {
  defaultFlow: "signIn" | "signUp";
}) {
  const { t } = useLanguage();
  const params = useSearchParams();
  const roleParam = params.get("role");
  const modeParam = params.get("mode");
  const resolvedRole = roleParam === "advocate" ? "advocate" : "citizen";
  const resolvedFlow =
    modeParam === "login"
      ? "signIn"
      : modeParam === "signup"
        ? "signUp"
        : defaultFlow;

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-slate-900">
      <Nav />

      <main className="flex-1 py-8 sm:py-12 flex items-center justify-center">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-800 transition"
            >
              <ArrowLeft size={14} />
              <span>{t.auth.backToHome}</span>
            </Link>

            <div className="flex items-center gap-2 text-xs">
              <Link
                href="/login"
                className={`rounded-lg px-3 py-1 font-bold transition ${
                  resolvedFlow === "signIn"
                    ? "bg-[#081a33] text-white"
                    : "text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {t.nav.login}
              </Link>
              <Link
                href="/signup"
                className={`rounded-lg px-3 py-1 font-bold transition ${
                  resolvedFlow === "signUp"
                    ? "bg-[#081a33] text-white"
                    : "text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {t.nav.signUp}
              </Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl grid lg:grid-cols-12">
            <div className="relative hidden lg:flex lg:col-span-5 flex-col justify-between overflow-hidden bg-[#0b1728] p-8 text-white">
              <Image
                src="/images/photo-1589578527966-fdac0f44566c.avif"
                alt="NyayaSetu Indian Legal Intelligence"
                fill
                priority
                className="object-cover opacity-25"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#06101e] via-[#0b1728]/70 to-transparent" />

              <div className="relative z-10">
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1 text-xs font-bold text-amber-300">
                  <Award size={14} />
                  <span>Indian Legal Intelligence</span>
                </div>

                <h2 className="mt-5 text-2xl sm:text-3xl font-black text-white leading-snug">
                  Dedicated Portals for Clients & Advocates
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Role-isolated authentication powered by Convex Auth with Scrypt password hashing, protected dashboards, and verified Bar Council onboarding.
                </p>
              </div>

              <div className="relative z-10 space-y-3 pt-6 border-t border-white/10">
                <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400">
                    <CheckCircle2 size={16} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">Role-Based Access Control</p>
                    <p className="text-[11px] text-slate-300">Strict separation of Client and Lawyer dashboards</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/20 text-blue-300">
                    <Scale size={16} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">100% Verifiable Precedents</p>
                    <p className="text-[11px] text-slate-300">Grounded in Supreme Court & High Court rulings</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">AI Document Summarizer</p>
                    <p className="text-[11px] text-slate-300">Extract clauses, deadlines, and key obligations</p>
                  </div>
                </div>
              </div>

              <div className="relative z-10 text-[11px] text-slate-400 pt-4">
                © {new Date().getFullYear()} NyayaSetu. Built for India.
              </div>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-10 flex items-center justify-center bg-slate-50/50">
              <AuthForm defaultFlow={resolvedFlow} defaultRole={resolvedRole} />
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f8fafc]" />}>
      <AuthSplitShell defaultFlow="signIn" />
    </Suspense>
  );
}
