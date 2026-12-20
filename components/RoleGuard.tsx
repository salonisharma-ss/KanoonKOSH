"use client";

import Link from "next/link";
import { useAuthActions } from "@convex-dev/auth/react";
import { useAction, useQuery, AuthLoading, Authenticated, Unauthenticated } from "convex/react";
import { ShieldAlert, Lock, ArrowRight, Scale, ShieldCheck, LogOut } from "lucide-react";
import { ReactNode, useState } from "react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/components/LanguageProvider";
import { toUserFriendlyError } from "@/lib/errorMessage";

interface RoleGuardProps {
  requiredRole: "citizen" | "advocate";
  children: ReactNode;
}

export default function RoleGuard({ requiredRole, children }: RoleGuardProps) {
  const { t } = useLanguage();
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
                href={`/login?role=${requiredRole}`}
                className="btn-primary text-xs px-5 py-2.5 font-bold"
              >
                <span>{requiredRole === "advocate" ? t.guard.signInAsLawyer : t.guard.signInAsClient}</span>
                <ArrowRight size={14} />
              </Link>
              <Link
                href={`/signup?role=${requiredRole}`}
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

  if (me === null) {
    return (
      <div className="page-container py-16 flex items-center justify-center">
        <div className="card max-w-md w-full text-center py-10 shadow-xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <ShieldAlert size={28} />
          </div>
          <h1 className="mt-4 text-xl font-black text-[#081a33]">Account Setup Incomplete</h1>
          <p className="mt-2 text-xs sm:text-sm text-slate-500">
            Your login session is active, but your role profile has not been completed yet.
          </p>
          <Link href={`/onboarding?role=${requiredRole}`} className="btn-primary mt-6 text-xs px-5 py-2.5">
            Complete Registration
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

  if (me.mfaRequiredForSession) {
    return <MfaStepUpGate channel={me.mfaChannel === "phone" ? "sms" : "email"} />;
  }

  return <>{children}</>;
}

function MfaStepUpGate({ channel }: { channel: "email" | "sms" }) {
  const { signOut } = useAuthActions();
  const requestOtp = useAction(api.security.requestVerificationOtp);
  const verifyOtp = useAction(api.security.verifyOtpChallenge);

  const [requestedTarget, setRequestedTarget] = useState<string | null>(null);
  const [previewCode, setPreviewCode] = useState<string | undefined>(undefined);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode() {
    setError(null);
    setBusy(true);
    try {
      const res = await requestOtp({ purpose: "mfa_challenge", channel });
      setRequestedTarget(res.maskedTarget);
      setPreviewCode(res.previewCode);
    } catch (err) {
      setError(toUserFriendlyError(err, "Could not send 2FA verification code."));
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await verifyOtp({ purpose: "mfa_challenge", code });
    } catch (err) {
      setError(toUserFriendlyError(err, "Invalid 6-digit verification code."));
      setBusy(false);
    }
  }

  return (
    <div className="page-container py-16 flex items-center justify-center">
      <div className="card max-w-md w-full py-8 px-6 shadow-xl border-blue-200 space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#3157d5]">
          <ShieldCheck size={28} />
        </div>
        <div className="text-center">
          <p className="section-label">Two-Factor Security</p>
          <h1 className="mt-1 text-xl font-black text-[#081a33]">Verify Session Before Access</h1>
          <p className="mt-1.5 text-xs text-slate-500">
            Two-factor authentication is enabled on your KanoonKOSH account. Verify your 6-digit code to unlock your workspace.
          </p>
        </div>

        {!requestedTarget ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void sendCode()}
            className="btn-primary w-full py-2.5 text-xs font-bold"
          >
            {busy ? "Sending Code..." : `Send 6-Digit Code via ${channel.toUpperCase()}`}
          </button>
        ) : (
          <form onSubmit={submitCode} className="space-y-3">
            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
              Code dispatched to <strong className="font-mono">{requestedTarget}</strong>.
              {previewCode && (
                <div className="mt-1 font-mono">
                  Sandbox Preview: <strong>{previewCode}</strong>
                </div>
              )}
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="Enter 6-digit OTP"
              className="input text-center font-mono tracking-[0.35em] font-bold"
              required
            />
            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="btn-primary w-full py-2.5 text-xs font-bold"
            >
              {busy ? "Verifying..." : "Verify & Unlock Workspace"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendCode()}
              className="w-full text-center text-xs font-semibold text-[#3157d5] hover:underline"
            >
              Resend Code
            </button>
          </form>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="pt-2 border-t border-slate-100 text-center">
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-red-600"
          >
            <LogOut size={13} /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
