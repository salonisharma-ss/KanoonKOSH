"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import AuthPortalShell from "@/components/AuthPortalShell";

function LoginContent() {
  const params = useSearchParams();
  const roleParam = params.get("role");
  const modeParam = params.get("mode");
  const resolvedRole = roleParam === "advocate" ? "advocate" : "citizen";
  const resolvedFlow = modeParam === "signup" ? "signUp" : "signIn";

  return (
    <AuthPortalShell>
      <AuthForm defaultFlow={resolvedFlow} defaultRole={resolvedRole} />
    </AuthPortalShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf7f2]" />}>
      <LoginContent />
    </Suspense>
  );
}
