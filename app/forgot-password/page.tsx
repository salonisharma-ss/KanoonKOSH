"use client";

import Link from "next/link";
import { useAction } from "convex/react";
import { useState } from "react";
import { Mail, ArrowLeft, ArrowRight, CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { api } from "@/convex/_generated/api";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import FriendlyErrorBanner from "@/components/FriendlyErrorBanner";
import { useLanguage } from "@/components/LanguageProvider";
import { FriendlyErrorInfo, toStructuredFriendlyError } from "@/lib/errorMessage";

export default function ForgotPasswordPage() {
  const { lang, t } = useLanguage();
  const hi = lang === "HI";
  const requestReset = useAction(api.accounts.requestPasswordReset);

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FriendlyErrorInfo | null>(null);
  const [result, setResult] = useState<{
    message: string;
    resetToken?: string;
    otpCode?: string;
    expiresInMinutes: number;
  } | null>(null);

  async function submitRequest() {
    setBusy(true);
    setError(null);
    try {
      const res = await requestReset({ email: email.trim().toLowerCase() });
      setResult(res);
    } catch (err) {
      setError(
        toStructuredFriendlyError(err, {
          lang,
          fallback: hi
            ? "पासवर्ड रीसेट लिंक अभी तैयार नहीं किया जा सका। कृपया थोड़ी देर बाद फिर प्रयास करें।"
            : "We could not start password recovery right now. Please try again in a moment.",
        }),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitRequest();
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
            <div className="flex items-center justify-between mb-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eff6ff] text-[#1d4ed8]">
                <KeyRound size={22} />
              </div>
              <span className="badge text-[11px] font-semibold">
                <ShieldCheck size={12} className="mr-1" /> {hi ? "सुरक्षित रिकवरी" : "Secure Recovery"}
              </span>
            </div>

            <h1 className="font-editorial text-2xl font-bold text-[#0f2342]">{t.pages.forgotTitle}</h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              {t.pages.forgotSub}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="label" htmlFor="reset-email">
                  {hi ? "पंजीकृत ईमेल पता *" : "Registered Email Address *"}
                </label>
                <div className="relative">
                  <Mail
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="reset-email"
                    type="email"
                    required
                    className="input !pl-11"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              {error && (
                <FriendlyErrorBanner
                  error={error}
                  lang={lang}
                  onRetry={() => void submitRequest()}
                  onDismiss={() => setError(null)}
                />
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn-primary w-full py-3 text-sm font-bold"
              >
                {busy
                  ? hi ? "रीसेट लिंक तैयार हो रहा है..." : "Generating Reset Link..."
                  : hi ? "पासवर्ड रीसेट अनुरोध भेजें" : "Request Password Reset"}
              </button>
            </form>

            {result && (
              <div className="mt-6 space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
                <div className="flex items-start gap-2 font-bold">
                  <CheckCircle2 size={16} className="mt-0.5 text-emerald-600 shrink-0" />
                  <span>{result.message}</span>
                </div>

                {result.resetToken && (
                  <div className="rounded-xl border border-emerald-200 bg-white p-3 space-y-2 text-slate-700">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {hi ? `रीसेट लिंक तैयार (वैधता ${result.expiresInMinutes} मिनट)` : `Reset Link Ready (Valid ${result.expiresInMinutes} mins)`}
                    </p>
                    <Link
                      href={`/reset-password?email=${encodeURIComponent(
                        email.trim().toLowerCase(),
                      )}&token=${encodeURIComponent(result.resetToken)}`}
                      className="btn-primary w-full py-2 text-xs font-bold mt-2"
                    >
                      <span>{hi ? "पासवर्ड रीसेट करने के लिए आगे बढ़ें" : "Proceed to Reset Password"}</span>
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
