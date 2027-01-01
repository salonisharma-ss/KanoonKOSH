"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";
import AuthPortalShell from "@/components/AuthPortalShell";

function OnboardingBody() {
  const params = useSearchParams();
  const roleParam = params.get("role");
  const defaultRole =
    roleParam === "advocate" ||
    roleParam === "law_firm" ||
    roleParam === "law_student" ||
    roleParam === "citizen"
      ? roleParam
      : "citizen";

  return (
    <AuthPortalShell>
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
