"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";
import AuthPortalShell from "@/components/AuthPortalShell";
import { useLanguage } from "@/components/LanguageProvider";

function OnboardingBody() {
  const { lang } = useLanguage();
  const hi = lang === "HI";
  const params = useSearchParams();
  const roleParam = params.get("role");
  const defaultRole = roleParam === "advocate" ? "advocate" : "citizen";

  return (
    <AuthPortalShell
      badgeText={hi ? "खाता सेटअप व भूमिका ऑनबोर्डिंग" : "Account Setup & Role Onboarding"}
    >
      <AuthForm defaultFlow="signUp" defaultRole={defaultRole} />
    </AuthPortalShell>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf7f2]" />}>
      <OnboardingBody />
    </Suspense>
  );
}
