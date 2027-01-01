"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery, AuthLoading, Authenticated, Unauthenticated } from "convex/react";
import { ShieldAlert, Lock, ArrowRight, Scale } from "lucide-react";
import { ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/components/LanguageProvider";

interface RoleGuardProps {
  requiredRole: "citizen" | "advocate";
  children: ReactNode;
}

export default function RoleGuard({ requiredRole, children }: RoleGuardProps) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const redirectTarget = pathname || (requiredRole === "advocate" ? "/dashboard" : "/user-dashboard");
  const redirectParam = encodeURIComponent(redirectTarget);
  return (
    <>
      <AuthLoading>
        <div className="page-container py-16">
          <div className="card max-w-md mx-auto text-center py-12 animate-pulse">
            <div className="h-12 w-12 bg-slate-200 rounded-2xl mx-auto mb-3" />
            <div className="h-5 w-48 rounded bg-slate-200 mx-auto" />
            <div className="mt-2 h-4 w-64 rounded bg-slate-100 mx-auto" />
          </div>
        </div>
      </AuthLoading>

      <Unauthenticated>
        <div className="page-container py-16 flex items-center justify-center">
          <div className="card max-w-md w-full text-center py-10 shadow-xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#3157d5]">
              <Lock size={28} />
            </div>
            <p className="section-label mt-4">{t.guard.protectedLabel}</p>
            <h1 className="mt-2 text-2xl font-black text-[#081a33]">
              {requiredRole === "advocate" ? t.guard.lawyerSignInTitle : t.guard.clientSignInTitle}
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-500 leading-relaxed">
              {requiredRole === "advocate" ? t.guard.lawyerSignInDesc : t.guard.clientSignInDesc}
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-2.5 justify-center">
              <Link
                href={`/login?role=${requiredRole}&redirect=${redirectParam}`}
                className="btn-primary text-xs px-5 py-2.5 font-bold"
              >
                <span>{requiredRole === "advocate" ? t.guard.signInAsLawyer : t.guard.signInAsClient}</span>
                <ArrowRight size={14} />
              </Link>
              <Link
                href={`/signup?role=${requiredRole}&redirect=${redirectParam}`}
                className="btn-outline text-xs px-5 py-2.5 font-bold"
              >
                {t.guard.createAccount}
              </Link>
            </div>
          </div>
        </div>
      </Unauthenticated>

      <Authenticated>
        <RoleCheck requiredRole={requiredRole}>{children}</RoleCheck>
      </Authenticated>
    </>
  );
}

function RoleCheck({
  requiredRole,
  children,
}: {
  requiredRole: "citizen" | "advocate";
  children: ReactNode;
}) {
  const me = useQuery(api.accounts.me);
  const { t } = useLanguage();
  const pathname = usePathname();
  const redirectTarget = pathname || (requiredRole === "advocate" ? "/dashboard" : "/user-dashboard");
  const redirectParam = encodeURIComponent(redirectTarget);

  if (me === undefined) {
    return (
      <div className="page-container py-16">
        <div className="card max-w-md mx-auto text-center py-10 animate-pulse">
          <Scale size={28} className="mx-auto text-slate-300" />
          <div className="mt-3 h-5 w-44 rounded bg-slate-200 mx-auto" />
          <div className="mt-2 h-4 w-56 rounded bg-slate-100 mx-auto" />
        </div>
      </div>
    );
  }

  if (me === null || !me.onboardingComplete) {
    return (
      <div className="page-container py-16 flex items-center justify-center">
        <div className="card max-w-md w-full text-center py-10 shadow-xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <ShieldAlert size={28} />
          </div>
          <h1 className="mt-4 text-xl font-black text-[#081a33]">
            {t.common.setupIncompleteTitle}
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-slate-500">
            {t.common.setupIncompleteDesc}
          </p>
          <Link
            href={`/onboarding?role=${requiredRole}&redirect=${redirectParam}`}
            className="btn-primary mt-6 text-xs px-5 py-2.5"
          >
            {t.common.completeRegistration}
          </Link>
        </div>
      </div>
    );
  }

  if (me.accountType !== requiredRole) {
    const userDashboard = me.accountType === "advocate" ? "/dashboard" : "/user-dashboard";
    return (
      <div className="page-container py-16 flex items-center justify-center">
        <div className="card max-w-lg w-full text-center py-10 shadow-xl border-red-200">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert size={28} />
          </div>
          <p className="section-label mt-4 text-red-600">{t.guard.unauthorized}</p>
          <h1 className="mt-2 text-2xl font-black text-[#081a33]">
            {requiredRole === "advocate"
              ? t.guard.lawyerOnly
              : t.guard.clientOnly}
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
            {requiredRole === "advocate"
              ? t.guard.lawyerOnlyDesc
              : t.guard.clientOnlyDesc}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href={userDashboard} className="btn-primary text-xs px-5 py-2.5 font-bold">
              <span>
                {me.accountType === "advocate" ? t.guard.goToLawyerDash : t.guard.goToUserDash}
              </span>
              <ArrowRight size={14} />
            </Link>
            <Link href="/" className="btn-outline text-xs px-5 py-2.5 font-bold">
              {t.guard.backHome}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
