"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import {
  Mail,
  Phone,
  MapPin,
  Send,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Scale,
  User,
  MessageSquare,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import PageBreadcrumb from "@/components/PageBreadcrumb";
import { useLanguage } from "@/components/LanguageProvider";

export default function ContactPage() {
  const { t } = useLanguage();
  const submitMessage = useMutation(api.contact.submitMessage);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [userType, setUserType] = useState<"citizen" | "lawyer" | "organization">("citizen");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSent(false);
    try {
      await submitMessage({
        name,
        email,
        phone: phone || undefined,
        userType,
        subject,
        message,
      });
      setSent(true);
      setName("");
      setEmail("");
      setPhone("");
      setSubject("");
      setMessage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-slate-900">
      <Nav />

      <main className="flex-1">
        <section className="bg-[#0b1728] py-14 text-white">
          <div className="page-container text-center max-w-3xl">
            <div className="mb-4 flex justify-center">
              <PageBreadcrumb dark items={[{ label: "Contact" }]} />
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1 text-xs font-bold text-amber-300">
              <MessageSquare size={14} />
              <span>Contact KanoonKOSH Support</span>
            </div>
            <h1 className="mt-4 text-3xl sm:text-4xl font-black">{t.pages.contactHeroTitle}</h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-300">
              Questions about lawyer verification, technical support, or academic major project inquiries? Send us a message directly.
            </p>
          </div>
        </section>

        <section className="page-container py-12 max-w-5xl">
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Contact Info */}
            <div className="space-y-4 lg:col-span-5">
              <div className="kanoon-card space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#3157d5]">
                    <Scale size={20} />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-[#081a33]">KanoonKOSH</h2>
                    <p className="text-xs text-slate-500">Intelligent Legal Analytics Platform</p>
                  </div>
                </div>

                <div className="space-y-3 border-t border-slate-100 pt-4 text-xs sm:text-sm text-slate-600">
                  <div className="flex items-start gap-3">
                    <Mail size={16} className="mt-0.5 text-blue-600 shrink-0" />
                    <div>
                      <p className="font-bold text-slate-800">Support & Bar Verification</p>
                      <p>support@kanoonkosh.in</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Phone size={16} className="mt-0.5 text-blue-600 shrink-0" />
                    <div>
                      <p className="font-bold text-slate-800">Helpline Hours</p>
                      <p>Mon–Sat, 10:00 AM – 6:00 PM IST</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <MapPin size={16} className="mt-0.5 text-blue-600 shrink-0" />
                    <div>
                      <p className="font-bold text-slate-800">Department of AI & Data Science</p>
                      <p>New Delhi, India</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="kanoon-card bg-[#081a33] text-white space-y-2">
                <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider">
                  <ShieldCheck size={15} />
                  <span>Advocate Verification Desk</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-300">
                  Lawyers awaiting Bar Council profile verification can reach out with their State Bar Council enrollment certificate reference for expedited review.
                </p>
              </div>
            </div>

            {/* Form */}
            <div className="lg:col-span-7">
              <div className="kanoon-card">
                <h2 className="text-xl font-black text-[#081a33]">Send Us a Message</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Your inquiry is logged securely and routed to the KanoonKOSH support team for follow-up.
                </p>

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="c-name">Full Name *</label>
                      <div className="relative">
                        <User size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          id="c-name"
                          required
                          className="input !pl-10"
                          placeholder="Your name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="label" htmlFor="c-email">Email Address *</label>
                      <div className="relative">
                        <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          id="c-email"
                          type="email"
                          required
                          className="input !pl-10"
                          placeholder="you@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="c-phone">Mobile Number (Optional)</label>
                      <input
                        id="c-phone"
                        type="tel"
                        className="input"
                        placeholder="+91 98765 43210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="label" htmlFor="c-type">I am a *</label>
                      <select
                        id="c-type"
                        className="input"
                        value={userType}
                        onChange={(e) => setUserType(e.target.value as any)}
                      >
                        <option value="citizen">Client / General User</option>
                        <option value="lawyer">Lawyer / Advocate</option>
                        <option value="organization">Academic / Legal Organization</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="label" htmlFor="c-subject">Subject *</label>
                    <input
                      id="c-subject"
                      required
                      className="input"
                      placeholder="e.g. Bar Council Verification Query / Feedback"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="label" htmlFor="c-message">Message *</label>
                    <textarea
                      id="c-message"
                      rows={4}
                      required
                      className="input"
                      placeholder="Write your inquiry in detail..."
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                    />
                  </div>

                  {error && (
                    <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                      <AlertCircle size={16} className="shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  {sent && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                      <span>Thank you! Your message has been received and saved.</span>
                    </div>
                  )}

                  <button type="submit" disabled={busy} className="btn-primary w-full py-3 text-sm font-bold">
                    <Send size={15} />
                    <span>{busy ? "Sending Message..." : "Send Message"}</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
