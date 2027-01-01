"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import AuthPortalShell from "@/components/AuthPortalShell";

function SignUpContent() {
  const params = useSearchParams();
  const roleParam = params.get("role");
  const resolvedRole =
    roleParam === "advocate" ||
    roleParam === "law_firm" ||
    roleParam === "law_student" ||
    roleParam === "citizen"
      ? roleParam
      : "citizen";

  return (
    <AuthPortalShell>
      <AuthForm defaultFlow="signUp" defaultRole={resolvedRole} />
    </AuthPortalShell>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf7f2]" />}>
      <SignUpContent />
    </Suspense>
  );
}
