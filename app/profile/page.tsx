"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAction, useQuery, useMutation, Authenticated, Unauthenticated } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { Suspense, useState, useEffect } from "react";
import { api } from "@/convex/_generated/api";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import WorkspaceShell from "@/components/WorkspaceShell";
import BillingWorkspacePanel from "@/components/billing/BillingWorkspacePanel";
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
  EyeOff,
  Building2,
  Sparkles,
  Smartphone,
  History,
  Send,
  RefreshCw,
} from "lucide-react";
import { getOAuthErrorMessage, toUserFriendlyError } from "@/lib/errorMessage";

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
        <Suspense fallback={<div className="min-h-screen bg-[#f4f6fb]" />}>
          <ProfileContent />
        </Suspense>
      </Authenticated>
    </>
  );
}

function ProfileContent() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const account = useQuery(api.accounts.me);
  const authCapabilities = useQuery(api.accounts.getAuthCapabilities);
  const { signIn, signOut } = useAuthActions();

  const updateProfile = useMutation(api.accounts.updateProfile);
  const genPhotoUrl = useMutation(api.accounts.generateProfilePhotoUploadUrl);
  const upsertLawyer = useMutation(api.marketplace.upsertLawyerProfile);
  const security = useQuery(api.security.getMySecurityOverview);
  const requestOtp = useAction(api.security.requestVerificationOtp);
  const verifyOtp = useAction(api.security.verifyOtpChallenge);
  const toggleMfa = useMutation(api.security.toggleMfa);
  const revokeAll = useAction(api.security.revokeAllSessions);
  const revokeOtherSessions = useMutation(api.security.revokeOtherSessions);
  const revokeSessionById = useMutation(api.security.revokeSessionById);
  const prepareGoogleLink = useAction(api.security.prepareGoogleAccountLink);
  const unlinkGoogle = useMutation(api.security.unlinkGoogleProvider);
  const changeMyPassword = useAction(api.security.changeMyPassword);
  const acceptFirmInvite = useMutation(api.firmAdmin.acceptFirmInvitation);

  const [activeTab, setActiveTab] = useState<"profile" | "security">(
    searchParams.get("tab") === "security" ? "security" : "profile",
  );
  const [otpPurpose, setOtpPurpose] = useState<"email_verify" | "phone_verify" | null>(null);
  const [otpCodeInput, setOtpCodeInput] = useState("");
  const [otpPreviewCode, setOtpPreviewCode] = useState<string | null>(null);
  const [otpInfoMsg, setOtpInfoMsg] = useState<string | null>(null);
  const [secBusy, setSecBusy] = useState(false);
  const [secFeedback, setSecFeedback] = useState<string | null>(null);
  const [secError, setSecError] = useState<string | null>(null);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);

  const [linkPassword, setLinkPassword] = useState("");
  const [confirmUnlinkGoogle, setConfirmUnlinkGoogle] = useState(false);
  const [currPwd, setCurrPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmNewPwd, setConfirmNewPwd] = useState("");
  const [showPwdFields, setShowPwdFields] = useState(false);

  useEffect(() => {
    const errCode = searchParams.get("oauthError");
    const linkedFlag = searchParams.get("googleLinked");
    if (searchParams.get("tab") === "security") {
      setActiveTab("security");
    }
    if (errCode) {
      setSecError(getOAuthErrorMessage(errCode));
    } else if (linkedFlag === "1") {
      setSecFeedback("Google sign-in linked cleanly to your KanoonKOSH account.");
    }
  }, [searchParams]);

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
              {security?.emailVerified && (
                <span className="badge-success text-[11px] font-bold flex items-center gap-1">
                  <Mail size={12} /> Email Verified
                </span>
              )}
              {security?.mobileVerified && (
                <span className="badge-success text-[11px] font-bold flex items-center gap-1">
                  <Smartphone size={12} /> Mobile Verified
                </span>
              )}
              {security?.mfaEnabled && (
                <span className="badge text-[11px] font-bold flex items-center gap-1">
                  <ShieldCheck size={12} /> 2FA Active
                </span>
              )}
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
        <div className="space-y-6 animate-in fade-in">
          {/* Account Verification (Email & Mobile OTP) + Multi-Factor Authentication */}
          <div className="card space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                OTP Account Verification &amp; Two-Factor Authentication
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Verify your email and mobile number via 6-digit OTP to enable multi-factor protection and session security.
              </p>
            </div>

            {secFeedback && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 flex items-center gap-2">
                <CheckCircle2 size={15} />
                <span>{secFeedback}</span>
              </div>
            )}
            {secError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 flex items-center gap-2">
                <AlertCircle size={15} />
                <span>{secError}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Email Verification */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Mail size={16} className="text-blue-600" />
                    <span className="text-xs font-black text-slate-900">Email Verification</span>
                  </div>
                  {security?.emailVerified ? (
                    <span className="badge-success text-[10px] font-bold">Verified</span>
                  ) : (
                    <span className="badge-gold text-[10px] font-bold">Unverified</span>
                  )}
                </div>
                <p className="text-xs text-slate-600 truncate">
                  {security?.email || account?.email || "No email set"}
                </p>
                {!security?.emailVerified && (
                  <button
                    type="button"
                    disabled={secBusy}
                    onClick={async () => {
                      setSecBusy(true);
                      setSecError(null);
                      setSecFeedback(null);
                      try {
                        const res = await requestOtp({
                          purpose: "email_verify",
                          channel: "email",
                        });
                        setOtpPurpose("email_verify");
                        setOtpCodeInput("");
                        setOtpPreviewCode(res.previewCode ?? null);
                        setOtpInfoMsg(
                          res.deliveredExternal
                            ? `6-digit verification code sent to ${res.maskedTarget}.`
                            : `Verification code generated for ${res.maskedTarget}.`,
                        );
                      } catch (err) {
                        setSecError(toUserFriendlyError(err));
                      } finally {
                        setSecBusy(false);
                      }
                    }}
                    className="btn-outline w-full py-2 text-xs font-bold"
                  >
                    <Send size={13} /> Send Email OTP
                  </button>
                )}
              </div>

              {/* Mobile Phone SMS Verification */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Smartphone size={16} className="text-emerald-600" />
                    <span className="text-xs font-black text-slate-900">Mobile SMS OTP</span>
                  </div>
                  {security?.mobileVerified ? (
                    <span className="badge-success text-[10px] font-bold">Verified</span>
                  ) : (
                    <span className="badge-gold text-[10px] font-bold">Unverified</span>
                  )}
                </div>
                <p className="text-xs text-slate-600">
                  {phone || security?.phone || "Add phone number in Profile tab"}
                </p>
                {!security?.mobileVerified && (
                  <button
                    type="button"
                    disabled={secBusy || !(phone || security?.phone)}
                    onClick={async () => {
                      setSecBusy(true);
                      setSecError(null);
                      setSecFeedback(null);
                      try {
                        const targetPhone = (phone || security?.phone || "").trim();
                        const res = await requestOtp({
                          purpose: "phone_verify",
                          channel: "sms",
                          overrideTarget: targetPhone,
                        });
                        setOtpPurpose("phone_verify");
                        setOtpCodeInput("");
                        setOtpPreviewCode(res.previewCode ?? null);
                        setOtpInfoMsg(
                          res.deliveredExternal
                            ? `6-digit SMS OTP sent to ${res.maskedTarget}.`
                            : `SMS verification code generated for ${res.maskedTarget}.`,
                        );
                      } catch (err) {
                        setSecError(toUserFriendlyError(err));
                      } finally {
                        setSecBusy(false);
                      }
                    }}
                    className="btn-outline w-full py-2 text-xs font-bold disabled:opacity-50"
                  >
                    <Send size={13} /> Send SMS OTP
                  </button>
                )}
              </div>
            </div>

            {otpPurpose && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#081a33]">
                    {otpInfoMsg || "Enter 6-digit verification code"}
                  </p>
                  {otpPreviewCode && (
                    <span className="rounded-lg bg-white border border-blue-200 px-2.5 py-1 text-xs font-mono font-black text-blue-800">
                      Code: {otpPreviewCode}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={otpCodeInput}
                    onChange={(e) => setOtpCodeInput(e.target.value.replace(/\D/g, ""))}
                    placeholder="Enter 6-digit OTP"
                    className="input text-xs w-44 bg-white font-mono tracking-widest"
                  />
                  <button
                    type="button"
                    disabled={secBusy || otpCodeInput.length !== 6}
                    onClick={async () => {
                      setSecBusy(true);
                      setSecError(null);
                      try {
                        await verifyOtp({
                          purpose: otpPurpose,
                          code: otpCodeInput,
                          phoneToSave: otpPurpose === "phone_verify" ? phone || security?.phone : undefined,
                        });
                        setSecFeedback("Verification confirmed cleanly.");
                        setOtpPurpose(null);
                        setOtpPreviewCode(null);
                        setOtpCodeInput("");
                      } catch (err) {
                        setSecError(toUserFriendlyError(err));
                      } finally {
                        setSecBusy(false);
                      }
                    }}
                    className="btn-primary text-xs px-4 py-2"
                  >
                    Verify OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpPurpose(null);
                      setOtpPreviewCode(null);
                    }}
                    className="btn-outline text-xs px-3 py-2"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* 2FA Toggle */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs sm:text-sm font-bold text-slate-900">
                  Multi-Factor Authentication (2FA)
                </p>
                <p className="text-[11px] text-slate-500">
                  Require a secondary 6-digit OTP challenge for sensitive account operations and logins.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  className="input py-1.5 text-xs w-auto bg-white"
                  value={security?.mfaChannel || "email"}
                  disabled={!security?.mfaEnabled && !security?.emailVerified && !security?.mobileVerified}
                  onChange={async (e) => {
                    try {
                      await toggleMfa({
                        enabled: Boolean(security?.mfaEnabled),
                        channel: e.target.value as "email" | "phone",
                      });
                    } catch (err) {
                      setSecError(toUserFriendlyError(err));
                    }
                  }}
                >
                  <option value="email">Email OTP</option>
                  <option value="phone">Mobile SMS</option>
                </select>
                <button
                  type="button"
                  disabled={secBusy}
                  onClick={async () => {
                    setSecError(null);
                    setSecFeedback(null);
                    try {
                      const next = !security?.mfaEnabled;
                      await toggleMfa({
                        enabled: next,
                        channel: (security?.mfaChannel as "email" | "phone") || "email",
                      });
                      setSecFeedback(next ? "2FA protection enabled." : "2FA protection disabled.");
                    } catch (err) {
                      setSecError(toUserFriendlyError(err));
                    }
                  }}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                    security?.mfaEnabled
                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                      : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {security?.mfaEnabled ? "2FA Enabled (Turn Off)" : "Enable 2FA"}
                </button>
              </div>
            </div>
          </div>

          {/* Connected Sign-In Providers (Email/Password + Google OAuth) */}
          <div className="card space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Connected Sign-In Methods &amp; Password
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Link or unlink Google Sign-In safely after proving account ownership, or update your account password.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <Lock size={14} className="text-blue-600" /> Email &amp; Password
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      security?.connectedProviders?.hasPassword
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {security?.connectedProviders?.hasPassword ? "Active" : "Not Set"}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600">
                  {security?.connectedProviders?.hasPassword
                    ? `Password login enabled for ${security.email}.`
                    : "Your account currently signs in via Google only. Use Forgot Password on Login to add a password anytime."}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-900">Google Sign-In</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      security?.connectedProviders?.googleConnected
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {security?.connectedProviders?.googleConnected ? "Connected" : "Not Linked"}
                  </span>
                </div>

                {security?.connectedProviders?.googleConnected ? (
                  <div className="space-y-2">
                    <p className="text-[11px] text-slate-600">
                      Linked email: <strong>{security.connectedProviders.googleEmail || security.email}</strong>
                    </p>
                    {security.connectedProviders.hasPassword ? (
                      !confirmUnlinkGoogle ? (
                        <button
                          type="button"
                          onClick={() => setConfirmUnlinkGoogle(true)}
                          className="btn-outline w-full py-1.5 text-xs text-rose-700 border-rose-200 hover:bg-rose-50"
                        >
                          Unlink Google Account
                        </button>
                      ) : (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2 text-[11px]">
                          <span className="font-bold text-rose-800">Unlink Google?</span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={secBusy}
                              onClick={async () => {
                                setSecBusy(true);
                                setSecError(null);
                                try {
                                  await unlinkGoogle({});
                                  setConfirmUnlinkGoogle(false);
                                  setSecFeedback("Google Sign-In unlinked cleanly. Email/password remains active.");
                                } catch (err) {
                                  setSecError(toUserFriendlyError(err));
                                } finally {
                                  setSecBusy(false);
                                }
                              }}
                              className="rounded bg-rose-600 px-2.5 py-1 font-bold text-white"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmUnlinkGoogle(false)}
                              className="font-bold text-slate-600 px-1"
                            >
                              No
                            </button>
                          </div>
                        </div>
                      )
                    ) : (
                      <p className="text-[10px] text-slate-500">
                        Set a local password before unlinking Google so you never lose account access.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-[11px] text-slate-600">
                      {security?.connectedProviders?.hasPassword
                        ? "Verify your current password once to authorize linking Google Sign-In to this email."
                        : "Verify your email via OTP first, then authorize Google linking."}
                    </p>
                    {security?.connectedProviders?.hasPassword && (
                      <input
                        type="password"
                        className="input text-xs bg-white"
                        placeholder="Enter current password to authorize link"
                        value={linkPassword}
                        onChange={(e) => setLinkPassword(e.target.value)}
                      />
                    )}
                    <button
                      type="button"
                      disabled={secBusy}
                      onClick={async () => {
                        setSecBusy(true);
                        setSecError(null);
                        setSecFeedback(null);
                        try {
                          if (authCapabilities && !authCapabilities.googleOAuthEnabled) {
                            setSecError(
                              "Google OAuth credentials are awaiting administrator configuration. Your email/password account remains ready.",
                            );
                            setSecBusy(false);
                            return;
                          }
                          await prepareGoogleLink({
                            currentPassword: linkPassword || undefined,
                          });
                          setLinkPassword("");
                          const originPrefix =
                            typeof window !== "undefined" && window.location?.origin
                              ? window.location.origin
                              : "";
                          await signIn("google", {
                            redirectTo: `${originPrefix}/profile?tab=security&googleLinked=1`,
                          });
                        } catch (err) {
                          setSecError(toUserFriendlyError(err));
                          setSecBusy(false);
                        }
                      }}
                      className="btn-outline w-full py-2 text-xs font-bold"
                    >
                      Verify Ownership &amp; Link Google
                    </button>
                  </div>
                )}
              </div>
            </div>

            {security?.connectedProviders?.hasPassword && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSecError(null);
                  setSecFeedback(null);
                  if (newPwd !== confirmNewPwd) {
                    setSecError("New Password and Confirm Password do not match.");
                    return;
                  }
                  setSecBusy(true);
                  try {
                    await changeMyPassword({
                      currentPassword: currPwd,
                      newPassword: newPwd,
                    });
                    setCurrPwd("");
                    setNewPwd("");
                    setConfirmNewPwd("");
                    setSecFeedback(
                      "Password updated cleanly and previous sessions signed out. Please sign in again if prompted.",
                    );
                  } catch (err) {
                    setSecError(toUserFriendlyError(err));
                  } finally {
                    setSecBusy(false);
                  }
                }}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <KeyRound size={14} className="text-blue-600" />
                    Change Account Password
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowPwdFields((v) => !v)}
                    className="text-[11px] font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                  >
                    {showPwdFields ? <EyeOff size={12} /> : <Eye size={12} />}
                    {showPwdFields ? "Hide" : "Show"}
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-3 text-xs">
                  <input
                    type={showPwdFields ? "text" : "password"}
                    required
                    placeholder="Current password"
                    className="input bg-white text-xs"
                    value={currPwd}
                    onChange={(e) => setCurrPwd(e.target.value)}
                  />
                  <input
                    type={showPwdFields ? "text" : "password"}
                    required
                    minLength={8}
                    placeholder="New password (min 8 chars + number)"
                    className="input bg-white text-xs"
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                  />
                  <input
                    type={showPwdFields ? "text" : "password"}
                    required
                    minLength={8}
                    placeholder="Confirm new password"
                    className="input bg-white text-xs"
                    value={confirmNewPwd}
                    onChange={(e) => setConfirmNewPwd(e.target.value)}
                  />
                </div>
                <button type="submit" disabled={secBusy} className="btn-primary text-xs px-4 py-2">
                  Update Password &amp; Rotate Sessions
                </button>
              </form>
            )}
          </div>

          {/* Pending Law Firm Invitations */}
          {(security?.pendingFirmInvites?.length ?? 0) > 0 && (
            <div className="card space-y-3 border-blue-200 bg-blue-50/40">
              <h3 className="text-sm font-black text-[#081a33] flex items-center gap-2">
                <Building2 size={16} className="text-[#3157d5]" />
                Pending Law Firm Workspace Invitations
              </h3>
              <div className="space-y-2">
                {security!.pendingFirmInvites.map((inv: any) => (
                  <div
                    key={inv._id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-white p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#081a33]">{inv.firmName}</p>
                      <p className="text-[11px] text-slate-500">
                        Role: {inv.role.replace("_", " ")} {inv.specialty ? `· ${inv.specialty}` : ""} · Invited by {inv.invitedByName || "Firm Admin"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        setSecError(null);
                        try {
                          await acceptFirmInvite({ invitationId: inv._id });
                          setSecFeedback(`Joined ${inv.firmName} workspace.`);
                        } catch (err) {
                          setSecError(toUserFriendlyError(err));
                        }
                      }}
                      className="btn-primary text-xs px-4 py-2"
                    >
                      Accept &amp; Join Chambers
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Session Management & Activity Log */}
          <div className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <History size={16} className="text-[#3157d5]" />
                  <span>Session Security &amp; Login History</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {security?.lastLoginAt
                    ? `Last login activity recorded ${new Date(security.lastLoginAt).toLocaleString("en-IN")}`
                    : "Track verification actions, sign-ins, and revoke sessions across all devices."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={secBusy || (security?.activeSessions?.length ?? 0) <= 1}
                  onClick={async () => {
                    setSecBusy(true);
                    setSecError(null);
                    try {
                      const res = await revokeOtherSessions({});
                      setSecFeedback(
                        `Signed out ${res.revokedCount} other active session(s). Current session remains active.`,
                      );
                    } catch (err) {
                      setSecError(toUserFriendlyError(err));
                    } finally {
                      setSecBusy(false);
                    }
                  }}
                  className="btn-outline text-xs py-2 px-3 disabled:opacity-50"
                >
                  Sign Out Other Sessions
                </button>
                {!confirmRevokeAll ? (
                  <button
                    type="button"
                    onClick={() => setConfirmRevokeAll(true)}
                    className="btn-outline text-xs py-2 px-3 text-rose-700 border-rose-200 hover:bg-rose-50"
                  >
                    <LogOut size={13} /> Sign Out All Devices
                  </button>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs">
                    <span className="font-bold text-rose-800">Invalidate all active sessions?</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await revokeAll({});
                        setConfirmRevokeAll(false);
                        void signOut();
                      }}
                      className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRevokeAll(false)}
                      className="text-[11px] font-bold text-slate-600"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            {(security?.activeSessions?.length ?? 0) > 0 && (
              <div className="space-y-2 pb-3 border-b border-slate-100">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Active Authenticated Sessions ({security!.activeSessions.length})
                </p>
                {security!.activeSessions.map((sess: any, idx: number) => (
                  <div
                    key={sess._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#081a33]">
                        Session #{idx + 1}{" "}
                        {sess.isCurrent && (
                          <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Current Device
                          </span>
                        )}
                      </span>
                      <p className="text-[11px] text-slate-500">
                        Started {new Date(sess.createdAt).toLocaleString("en-IN")} · Expires{" "}
                        {new Date(sess.expiresAt).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    {!sess.isCurrent && (
                      <button
                        type="button"
                        onClick={async () => {
                          setSecError(null);
                          try {
                            await revokeSessionById({ sessionId: sess._id });
                            setSecFeedback("Remote session revoked cleanly.");
                          } catch (err) {
                            setSecError(toUserFriendlyError(err));
                          }
                        }}
                        className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="divide-y divide-slate-100">
              {(security?.events ?? []).length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No security or OTP events recorded yet.
                </p>
              ) : (
                security!.events.map((ev: any) => (
                  <div key={ev._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                    <div>
                      <span className="font-bold text-[#081a33] uppercase text-[11px]">
                        {ev.eventType.replace(/_/g, " ")}
                      </span>
                      <p className="text-[11px] text-slate-500">{ev.detail || "Account security event"}</p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          ev.status === "success"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {ev.status}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {new Date(ev.createdAt).toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Existing Privacy & Compliance Card */}
          <div className="card space-y-6">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">Security &amp; Privacy Governance</h2>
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

          <BillingWorkspacePanel />
        </div>
      )}
      </div>
    </WorkspaceShell>
  );
}
