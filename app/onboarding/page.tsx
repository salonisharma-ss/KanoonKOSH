"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import AuthForm from "@/components/AuthForm";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";

function OnboardingBody() {
  const params = useSearchParams();
  const roleParam = params.get("role");
  const defaultRole = roleParam === "advocate" ? "advocate" : "citizen";

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-slate-900">
      <Nav />
      <main className="flex-1 py-10 flex items-center justify-center">
        <div className="mx-auto w-full max-w-2xl px-4 space-y-5">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline"
            >
              <ArrowLeft size={14} /> Back to Home
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <ShieldCheck size={14} /> Account Setup &amp; Role Onboarding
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
    <Suspense fallback={<div className="min-h-screen bg-[#f8fafc]" />}>
      <OnboardingBody />
    </Suspense>
  );
}
