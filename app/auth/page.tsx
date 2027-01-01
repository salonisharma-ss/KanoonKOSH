"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import AuthPortalShell from "@/components/AuthPortalShell";

function AuthContent() {
  const params = useSearchParams();
  const mode = params.get("mode");
  const role = params.get("role");
  const defaultFlow = mode === "login" ? "signIn" : "signUp";
  const defaultRole =
    role === "advocate" ||
    role === "law_firm" ||
    role === "law_student" ||
    role === "citizen"
      ? role
      : "citizen";

  return (
    <AuthPortalShell>
      <AuthForm defaultFlow={defaultFlow} defaultRole={defaultRole} />
    </AuthPortalShell>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf7f2]" />}>
      <AuthContent />
    </Suspense>
  );
}
