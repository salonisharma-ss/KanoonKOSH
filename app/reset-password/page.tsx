"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAction } from "convex/react";
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  LockKeyhole,
  Mail,
  KeyRound,
  Eye,
  EyeOff,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { useLanguage } from "@/components/LanguageProvider";
import { toUserFriendlyError } from "@/lib/errorMessage";

function ResetPasswordForm() {
  const { t } = useLanguage();
  const params = useSearchParams();
  const router = useRouter();
  const resetPassword = useAction(api.accounts.resetPassword);

  const [email, setEmail] = useState(params.get("email") || "");
  const [tokenOrCode, setTokenOrCode] = useState(params.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New Password and Confirm Password do not match.");
      return;
    }

    setBusy(true);
    try {
      await resetPassword({
        email: email.trim().toLowerCase(),
        tokenOrCode: tokenOrCode.trim(),
        newPassword,
      });
      setDone(true);
      setTimeout(() => router.push("/login"), 2000);
    } catch (err) {
      setError(toUserFriendlyError(err, "Failed to reset password. Please check your verification code."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#faf9f6] text-[#111827]">
      <Nav />

      <main className="page-container flex-1 py-12 flex items-center justify-center">
        <div className="w-full max-w-md space-y-5">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d4ed8] hover:underline"
          >
            <ArrowLeft size={14} />
            <span>{t.pages.backToLogin}</span>
          </Link>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-lg shadow-slate-900/5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eff6ff] text-[#1d4ed8] mb-4">
              <LockKeyhole size={22} />
            </div>

            <h1 className="font-editorial text-2xl font-bold text-[#0f2342]">{t.pages.resetTitle}</h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              Enter your email, reset token, and your new password.
            </p>

            {!done ? (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="label" htmlFor="rp-email">
                    Email Address *
                  </label>
                  <div className="relative">
                    <Mail
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="rp-email"
                      type="email"
                      required
                      className="input !pl-11"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="label" htmlFor="rp-token">
                    Reset Token *
                  </label>
                  <div className="relative">
                    <KeyRound
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="rp-token"
                      type="text"
                      required
                      className="input !pl-11 font-mono text-xs"
                      placeholder="Paste reset token"
                      value={tokenOrCode}
                      onChange={(e) => setTokenOrCode(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="label" htmlFor="rp-new">
                    New Password (min 8 chars) *
                  </label>
                  <div className="relative">
                    <LockKeyhole
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="rp-new"
                      type={showPassword ? "text" : "password"}
                      minLength={8}
                      required
                      className="input !pl-11 !pr-11"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="label" htmlFor="rp-confirm">
                    Confirm New Password *
                  </label>
                  <input
                    id="rp-confirm"
                    type={showPassword ? "text" : "password"}
                    minLength={8}
                    required
                    className="input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>

                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    <AlertCircle size={16} className="mt-0.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button type="submit" disabled={busy} className="btn-primary w-full py-3 text-sm font-bold">
                  {busy ? "Updating Password..." : "Update Password"}
                </button>
              </form>
            ) : (
              <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center space-y-2">
                <CheckCircle2 size={32} className="mx-auto text-emerald-600" />
                <h3 className="text-base font-black text-emerald-950">Password Updated!</h3>
                <p className="text-xs text-emerald-800">
                  All previous sessions have been invalidated. Redirecting to Login...
                </p>
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f8fafc]" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
