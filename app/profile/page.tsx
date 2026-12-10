"use client";

import Link from "next/link";
import { useQuery, useMutation, Authenticated, Unauthenticated } from "convex/react";
import { useState, useEffect } from "react";
import { api } from "@/convex/_generated/api";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import WorkspaceShell from "@/components/WorkspaceShell";
import { useLanguage } from "@/components/LanguageProvider";
import { getAdvocateWorkspaceNav, getCitizenWorkspaceNav } from "@/lib/workspaceNav";
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Lock,
  MapPin,
  ShieldCheck,
  UserRound,
  Mail,
  Briefcase,
  KeyRound,
  FileCheck,
  LogOut,
  Award,
  Phone,
  Save,
  Check,
  AlertCircle,
  Eye,
  Building2,
  Sparkles,
} from "lucide-react";
import { useAuthActions } from "@convex-dev/auth/react";

const AVAILABLE_PRACTICE_AREAS = [
  "Motor Vehicle & Accident Claims",
  "Consumer Protection & Disputes",
  "Property, Tenancy & Real Estate",
  "Criminal Law & Bail (BNSS)",
  "Cheque Bounce (Section 138)",
  "Corporate & Commercial Litigation",
  "Arbitration & Dispute Resolution",
  "Family & Matrimonial Law",
  "Cyber Law & Digital Fraud",
  "Labour & Employment Law",
];

const AVAILABLE_LANGUAGES = [
  "English",
  "Hindi",
  "Punjabi",
  "Marathi",
  "Gujarati",
  "Bengali",
  "Tamil",
  "Telugu",
  "Kannada",
  "Malayalam",
];

export default function ProfilePage() {
  return (
    <>
      <Unauthenticated>
        <div className="flex min-h-screen flex-col bg-[#f8fafc] text-slate-900 font-serif">
          <Nav />
          <main className="page-container flex-1 py-16 flex items-center justify-center">
            <div className="card max-w-md w-full text-center p-8 shadow-xl">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <Lock size={28} />
              </div>
              <h1 className="mt-4 text-2xl font-bold text-slate-900">Sign In Required</h1>
              <p className="mt-2 text-xs sm:text-sm text-slate-500">
                Please sign in to view and manage your citizen or advocate profile.
              </p>
              <Link href="/auth" className="btn-primary mt-6 w-full py-2.5 font-bold text-sm">
                Sign In to Your Account
              </Link>
            </div>
          </main>
          <Footer />
        </div>
      </Unauthenticated>

      <Authenticated>
        <ProfileContent />
      </Authenticated>
    </>
  );
}

function ProfileContent() {
  const { t } = useLanguage();
  const account = useQuery(api.accounts.me);
  const { signOut } = useAuthActions();

  const updateProfile = useMutation(api.accounts.updateProfile);
  const genPhotoUrl = useMutation(api.accounts.generateProfilePhotoUploadUrl);
  const upsertLawyer = useMutation(api.marketplace.upsertLawyerProfile);

  const [activeTab, setActiveTab] = useState<"profile" | "security">("profile");

  // Profile Form State
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [photoStorageId, setPhotoStorageId] = useState<string | undefined>(undefined);
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(undefined);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Lawyer Specific State
  const [bciEnrolmentNo, setBciEnrolmentNo] = useState("");
  const [selectedPracticeAreas, setSelectedPracticeAreas] = useState<string[]>([
    "Property, Tenancy & Real Estate",
    "Consumer Protection & Disputes",
  ]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(["English", "Hindi"]);
  const [feeRange, setFeeRange] = useState("₹1,500 - ₹3,500 per consultation");
  const [listed, setListed] = useState(true);

  // Status State
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isAdvocate = account?.accountType === "advocate";

  // Prepopulate state from Convex account & lawyerProfile
  useEffect(() => {
    if (account) {
      if (account.name && !displayName) setDisplayName(account.name);
      if (account.phone && !phone) setPhone(account.phone);
      if (account.city && !city) setCity(account.city);
      if (account.photoUrl && !photoPreview) setPhotoPreview(account.photoUrl);
      if (account.lawyerProfile) {
        if (account.lawyerProfile.bciEnrolmentNo && !bciEnrolmentNo) {
          setBciEnrolmentNo(account.lawyerProfile.bciEnrolmentNo);
        }
        if (account.lawyerProfile.feeRange) setFeeRange(account.lawyerProfile.feeRange);
        if (account.lawyerProfile.practiceAreas?.length) {
          setSelectedPracticeAreas(account.lawyerProfile.practiceAreas);
        }
        if (account.lawyerProfile.languages?.length) {
          setSelectedLanguages(account.lawyerProfile.languages);
        }
        setListed(account.lawyerProfile.listed);
      }
    }
  }, [account]);

  function togglePracticeArea(area: string) {
    setSelectedPracticeAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area],
    );
  }

  function toggleLanguage(lang: string) {
    setSelectedLanguages((prev) =>
      prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang],
    );
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) {
      setErrorMsg("Please enter your full name.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      // 1. Update general user profile
      await updateProfile({
        displayName: displayName.trim(),
        phone: phone.trim() || undefined,
        city: city.trim() || undefined,
        ...(photoStorageId ? { photoStorageId: photoStorageId as any } : {}),
      });

      // 2. If advocate, update lawyer directory profile
      if (isAdvocate) {
        await upsertLawyer({
          displayName: displayName.trim(),
          bciEnrolmentNo: bciEnrolmentNo.trim() || undefined,
          practiceAreas: selectedPracticeAreas,
          languages: selectedLanguages,
          city: city.trim() || undefined,
          feeRange: feeRange.trim() || undefined,
          ...(photoStorageId ? { photoStorageId: photoStorageId as any } : {}),
          listed,
        });
      }

      setSuccessMsg("Your profile has been saved successfully!");
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  }

  const navItems = isAdvocate
    ? getAdvocateWorkspaceNav(t, { isFirmAdmin: account?.role === "firm_admin" })
    : getCitizenWorkspaceNav(t);

  return (
    <WorkspaceShell
      roleLabel={isAdvocate ? "Advocate Chambers" : "Client Workspace"}
      workspaceTitle="Account Profile & Security"
      workspaceSubtitle="Manage your profile photo, personal particulars, and privacy controls"
      navItems={navItems}
      activeId={isAdvocate ? "profile" : "settings"}
    >
      <div className="max-w-4xl space-y-6">
        {/* Back Link */}
        <Link
          href={isAdvocate ? "/dashboard" : "/user-dashboard"}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:underline"
        >
          <ArrowLeft size={14} />
          <span>{isAdvocate ? "Back to Advocate Chambers" : "Back to Client Workspace"}</span>
        </Link>

      {/* Profile Header Hero Card */}
      <section className="card overflow-hidden p-0 border-slate-200/90 shadow-lg">
        <div className="h-28 sm:h-36 bg-gradient-to-r from-[#06101e] via-[#0b1728] to-[#1d4ed8]" />
        <div className="px-6 pb-6 sm:px-8">
          <div className="-mt-12 sm:-mt-14 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-end gap-3">
              <div className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-3xl border-4 border-white bg-blue-50 text-blue-700 shadow-xl font-bold text-2xl overflow-hidden">
                {photoPreview || account?.photoUrl ? (
                  <img
                    src={photoPreview || account?.photoUrl}
                    alt={displayName || "Profile"}
                    className="h-full w-full object-cover"
                  />
                ) : displayName ? (
                  displayName
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .substring(0, 2)
                    .toUpperCase()
                ) : (
                  "NS"
                )}
              </div>
              <label className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 shadow-sm hover:bg-slate-50 mb-1">
                {uploadingPhoto ? "Uploading…" : "Change Photo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploadingPhoto(true);
                    try {
                      const url = await genPhotoUrl({});
                      const res = await fetch(url, {
                        method: "POST",
                        headers: { "Content-Type": f.type || "image/jpeg" },
                        body: f,
                      });
                      const { storageId } = await res.json();
                      setPhotoStorageId(storageId);
                      setPhotoPreview(URL.createObjectURL(f));
                    } finally {
                      setUploadingPhoto(false);
                    }
                  }}
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="badge-success text-xs font-bold flex items-center gap-1">
                <CheckCircle2 size={13} /> Active Account
              </span>
              <span className="badge text-xs font-bold">
                {isAdvocate ? "Advocate / Law Firm Profile" : "Citizen / Litigant Profile"}
              </span>
              {isAdvocate && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold flex items-center gap-1 border ${
                    account?.lawyerProfile?.verified
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-800 border-amber-300"
                  }`}
                >
                  <Award size={13} />
                  {account?.lawyerProfile?.verified ? "Bar Council Verified" : "Pending Verification"}
                </span>
              )}
            </div>
          </div>

          <div className="mt-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              {isAdvocate ? "LEGAL PRACTITIONER PROFILE" : "CITIZEN LITIGANT ACCOUNT"}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-black text-slate-900">
              {displayName || account?.name || "KanoonKOSH User"}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 flex items-center gap-1.5">
              <Mail size={13} className="text-slate-400" />
              <span>{account?.email || "Account Active"}</span>
            </p>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-6 text-sm font-bold">
        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          className={`pb-3 border-b-2 transition ${
            activeTab === "profile"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Edit Profile Information
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("security")}
          className={`pb-3 border-b-2 transition ${
            activeTab === "security"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Security & Privacy Controls
        </button>
      </div>

      {/* Notification Alerts */}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs sm:text-sm text-emerald-800 animate-in fade-in">
          <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs sm:text-sm text-red-800 animate-in fade-in">
          <AlertCircle size={18} className="text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* TAB 1: EDIT PROFILE */}
      {activeTab === "profile" && (
        <form onSubmit={handleSaveProfile} className="space-y-6 animate-in fade-in">
          <section className="card space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {isAdvocate ? "Advocate Practice Profile Details" : "Citizen Personal Profile Details"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage your public particulars, chambers location, and contact preferences.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Full Name */}
              <div>
                <label className="label text-xs font-bold text-slate-700" htmlFor="prof-name">
                  {isAdvocate ? "Advocate Full Name *" : "Full Name *"}
                </label>
                <div className="relative">
                  <UserRound
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="prof-name"
                    className="input pl-10 text-xs sm:text-sm font-semibold text-slate-900"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Pooja Sharma or Adv. Rohit Rai"
                  />
                </div>
              </div>

              {/* Registered Email (Disabled) */}
              <div>
                <label className="label text-xs font-bold text-slate-700" htmlFor="prof-email">
                  Registered Email Address (Verified)
                </label>
                <div className="relative">
                  <Mail
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="prof-email"
                    className="input pl-10 text-xs sm:text-sm bg-slate-50 text-slate-500 cursor-not-allowed"
                    type="email"
                    disabled
                    value={account?.email || ""}
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label className="label text-xs font-bold text-slate-700" htmlFor="prof-phone">
                  Contact Phone Number
                </label>
                <div className="relative">
                  <Phone
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="prof-phone"
                    className="input pl-10 text-xs sm:text-sm text-slate-900"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Protected under DPDP Act 2023. Used only for authorized legal callbacks.
                </p>
              </div>

              {/* City / Location */}
              <div>
                <label className="label text-xs font-bold text-slate-700" htmlFor="prof-city">
                  {isAdvocate ? "Chamber / Primary Court City" : "City / State Location"}
                </label>
                <div className="relative">
                  <MapPin
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="prof-city"
                    className="input pl-10 text-xs sm:text-sm text-slate-900"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. New Delhi, Tis Hazari Courts"
                  />
                </div>
              </div>
            </div>

            {/* Advocate-Specific Fields */}
            {isAdvocate && (
              <div className="border-t border-slate-100 pt-5 space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label text-xs font-bold text-slate-700" htmlFor="prof-bci">
                      State Bar Council Enrolment Number
                    </label>
                    <div className="relative">
                      <Award
                        size={17}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-600"
                      />
                      <input
                        id="prof-bci"
                        className="input pl-10 text-xs sm:text-sm uppercase font-bold text-slate-900"
                        type="text"
                        value={bciEnrolmentNo}
                        onChange={(e) => setBciEnrolmentNo(e.target.value)}
                        placeholder="e.g. D/1482/2019"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="label text-xs font-bold text-slate-700" htmlFor="prof-fee">
                      Consultation Fee Range (Informational)
                    </label>
                    <input
                      id="prof-fee"
                      className="input text-xs sm:text-sm text-slate-900"
                      type="text"
                      value={feeRange}
                      onChange={(e) => setFeeRange(e.target.value)}
                      placeholder="e.g. ₹1,000 - ₹3,000 or Discretionary"
                    />
                  </div>
                </div>

                {/* Practice Areas */}
                <div>
                  <label className="label text-xs font-bold text-slate-700">
                    Practice Areas (Select all that apply):
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {AVAILABLE_PRACTICE_AREAS.map((area) => {
                      const isSelected = selectedPracticeAreas.includes(area);
                      return (
                        <button
                          key={area}
                          type="button"
                          onClick={() => togglePracticeArea(area)}
                          className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                            isSelected
                              ? "bg-[#0b1728] text-white shadow-xs"
                              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {isSelected ? "✓ " : "+ "}
                          {area}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Languages */}
                <div>
                  <label className="label text-xs font-bold text-slate-700">
                    Consultation Languages:
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {AVAILABLE_LANGUAGES.map((lang) => {
                      const isSelected = selectedLanguages.includes(lang);
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => toggleLanguage(lang)}
                          className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                            isSelected
                              ? "bg-blue-600 text-white shadow-xs"
                              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {isSelected ? "✓ " : "+ "}
                          {lang}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Listing Toggle */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900">
                      Public Advocate Directory Listing
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Display your verified particulars in the neutral BCI directory for citizen discovery.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={listed}
                    onChange={(e) => setListed(e.target.checked)}
                    className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </div>
              </div>
            )}

            <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100">
              <button
                type="submit"
                disabled={saving}
                className="btn-primary w-full sm:w-auto px-6 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-md shadow-blue-600/25"
              >
                <Save size={15} />
                <span>{saving ? "Saving Changes..." : "Save Profile Changes"}</span>
              </button>

              <button
                type="button"
                onClick={() => void signOut()}
                className="btn-outline w-full sm:w-auto px-5 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          </section>
        </form>
      )}

      {/* TAB 2: SECURITY & DATA PRIVACY */}
      {activeTab === "security" && (
        <div className="card space-y-6 animate-in fade-in">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-slate-900">Security & Privacy Governance</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Strict compliance with the Digital Personal Data Protection (DPDP) Act, 2023.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 p-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Lock size={18} />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-slate-900">Encrypted Account Authentication</p>
                  <p className="text-[11px] text-slate-500">Protected with industry-standard cryptographic password hashing</p>
                </div>
              </div>
              <span className="badge-success text-[10px] font-bold">Encrypted</span>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 p-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-slate-900">Automated PII Redaction</p>
                  <p className="text-[11px] text-slate-500">Aadhaar, phone numbers &amp; names are masked automatically for privacy</p>
                </div>
              </div>
              <span className="badge-success text-[10px] font-bold">Active</span>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 p-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <Award size={18} />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-slate-900">BCI Rule 36 Compliance</p>
                  <p className="text-[11px] text-slate-500">Non-solicitation, neutral directory, zero commission policy</p>
                </div>
              </div>
              <span className="badge-gold text-[10px] font-bold">Aligned</span>
            </div>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-900 leading-relaxed">
            <p className="font-bold flex items-center gap-1.5 mb-1 text-blue-950">
              <ShieldCheck size={15} className="text-blue-700" />
              Right to Erasure & Data Minimization:
            </p>
            Under Indian data protection standards, your legal notices, queries, and matter drafts remain strictly confidential. You have the right to request deletion of all your consultation logs at any time.
          </div>
        </div>
      )}
      </div>
    </WorkspaceShell>
  );
}
