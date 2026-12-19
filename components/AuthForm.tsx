"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthActions } from "@convex-dev/auth/react";
import { useAction, useConvexAuth, useMutation, useQuery } from "convex/react";
import {
  LockKeyhole,
  Mail,
  ShieldCheck,
  Eye,
  EyeOff,
  UserCheck,
  Scale,
  Briefcase,
  AlertCircle,
  Check,
  ArrowRight,
  User,
  MapPin,
  Phone,
  Award,
  ChevronDown,
  Clock,
  Landmark,
  FileText,
  LogOut,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/components/LanguageProvider";
import { toUserFriendlyError } from "@/lib/errorMessage";
import { prepareAndUploadKycFile } from "@/lib/kycDocumentHelper";

function getAuthErrorMessage(error: unknown, flow: "signIn" | "signUp") {
  const friendly = toUserFriendlyError(
    error,
    flow === "signUp"
      ? "Could not create account. Please verify your details and try again."
      : "Invalid email or password. Please try again.",
  );
  if (friendly.toLowerCase().includes("password") && flow === "signUp") {
    return "Your password must be at least 8 characters long.";
  }
  return friendly;
}

const CITIZEN_LEGAL_TOPICS = [
  "Tenancy & Rent Disputes (TPA Sec 106)",
  "Consumer Rights & Defective Product Claims",
  "Motor Vehicle Accident (MACT Compensation)",
  "Cheque Bounce Statutory Notice (Section 138)",
  "Criminal, Police FIR & Bail Inquiries (BNSS)",
  "Family, Maintenance & Matrimonial Issues",
  "Cyber Fraud & Online Banking Scams",
  "General Legal Consultation",
];

const ADVOCATE_PRACTICE_AREAS = [
  "Motor Vehicle & Accident Claims (MACT)",
  "Consumer Disputes & Product Liability",
  "Property, Tenancy & Real Estate",
  "Criminal Law & Bail Proceedings (BNSS)",
  "Cheque Bounce & Commercial Litigation",
  "Arbitration & Corporate Disputes",
  "Constitutional Writs & Civil Matters",
  "Family & Matrimonial Law",
  "Cyber Law & Digital Fraud",
  "Labour & Employment Law",
];

const STATE_BAR_COUNCILS = [
  "Bar Council of Delhi",
  "Bar Council of Maharashtra & Goa",
  "Bar Council of Uttar Pradesh",
  "Karnataka State Bar Council",
  "Bar Council of Tamil Nadu & Puducherry",
  "Bar Council of West Bengal",
  "Bar Council of Gujarat",
  "Bar Council of Rajasthan",
  "Bar Council of Punjab & Haryana",
  "Bar Council of Kerala",
  "Bar Council of Telangana",
  "Bar Council of Andhra Pradesh",
  "Bar Council of Madhya Pradesh",
  "Bar Council of Bihar",
  "Other State Bar Council",
];

type PendingPostAuth =
  | {
      type: "signUp";
      payload: {
        accountType: "citizen" | "advocate";
        displayName: string;
        phone?: string;
        city?: string;
        legalTopic?: string;
        bciEnrolmentNo?: string;
        stateBarCouncil?: string;
        enrolmentYear?: number;
        dateOfBirth?: string;
        practiceLocation?: string;
        practiceAreas?: string[];
        yearsOfExperience?: number;
        bio?: string;
        qualifications?: string[];
        courtAdmissions?: string[];
        aibeCertificateNumber?: string;
        aibeQualifyingStatus?: "passed" | "exempted_pre_2010" | "pending";
        govIdType?: string;
        govIdLast4?: string;
        photoFile?: File;
        govIdFile?: File;
        barCertFile?: File;
        barIdCardFile?: File;
        copFile?: File;
      };
    }
  | {
      type: "signIn";
      expectedRole: "citizen" | "advocate";
    };

export interface AuthFormProps {
  defaultFlow?: "signIn" | "signUp";
  defaultRole?: "citizen" | "advocate";
}

export default function AuthForm({
  defaultFlow = "signUp",
  defaultRole = "citizen",
}: AuthFormProps) {
  const { signIn, signOut } = useAuthActions();
  const { isAuthenticated, isLoading: authLoading } = useConvexAuth();
  const router = useRouter();
  const me = useQuery(api.accounts.me);
  const completeRegistration = useMutation(api.accounts.completeRegistration);
  const generateKycUploadUrl = useMutation(api.accounts.generateKycUploadUrl);
  const runVerification = useAction(api.barVerification.runAdvocateVerificationPipeline);
  const verifyPortalLogin = useMutation(api.accounts.verifyPortalLogin);
  const requestVerificationOtp = useAction(api.security.requestVerificationOtp);
  const verifyOtpChallenge = useAction(api.security.verifyOtpChallenge);
  const { t } = useLanguage();

  const [flow, setFlow] = useState<"signIn" | "signUp">(defaultFlow);
  const [roleSelection, setRoleSelection] = useState<"citizen" | "advocate">(defaultRole);

  // Common Fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Client Fields
  const [citizenTopic, setCitizenTopic] = useState(CITIZEN_LEGAL_TOPICS[0]);

  // Lawyer Fields
  const [bciEnrolmentNo, setBciEnrolmentNo] = useState("");
  const [stateBarCouncil, setStateBarCouncil] = useState(STATE_BAR_COUNCILS[0]);
  const [selectedSpecializations, setSelectedSpecializations] = useState<string[]>([
    ADVOCATE_PRACTICE_AREAS[0],
  ]);
  const [yearsOfExperience, setYearsOfExperience] = useState("3");
  const [enrolmentYear, setEnrolmentYear] = useState(String(new Date().getFullYear() - 3));
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [practiceLocation, setPracticeLocation] = useState("");
  const [courtAdmissionsText, setCourtAdmissionsText] = useState("");
  const [aibeStatus, setAibeStatus] = useState<"passed" | "exempted_pre_2010" | "pending">("passed");
  const [aibeCertNo, setAibeCertNo] = useState("");
  const [qualificationsText, setQualificationsText] = useState("LL.B.");
  const [govIdType, setGovIdType] = useState("Aadhaar Card");
  const [govIdLast4, setGovIdLast4] = useState("");
  const [photoFile, setPhotoFile] = useState<File | undefined>(undefined);
  const [govIdFile, setGovIdFile] = useState<File | undefined>(undefined);
  const [barCertFile, setBarCertFile] = useState<File | undefined>(undefined);
  const [barIdCardFile, setBarIdCardFile] = useState<File | undefined>(undefined);
  const [copFile, setCopFile] = useState<File | undefined>(undefined);
  const [bio, setBio] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Holds the post-signIn Convex mutation until the WebSocket connection finishes authenticating.
  const [pendingStep, setPendingStep] = useState<PendingPostAuth | null>(null);
  const [mfaChallenge, setMfaChallenge] = useState<{
    redirectTo: string;
    channel: "email" | "sms";
    maskedTarget: string;
    previewCode?: string;
    code: string;
  } | null>(null);
  const runningPostAuthRef = useRef(false);

  const isSignUp = flow === "signUp";
  const needsProfileCompletion = isAuthenticated && !authLoading && me === null && !pendingStep;

  async function uploadOptionalKycFile(file?: File, extractText = true) {
    if (!file) return undefined;
    try {
      return await prepareAndUploadKycFile(file, (a) => generateKycUploadUrl(a), extractText);
    } catch {
      return undefined;
    }
  }

  useEffect(() => {
    if (!pendingStep || authLoading || !isAuthenticated || runningPostAuthRef.current) {
      return;
    }

    runningPostAuthRef.current = true;
    const step = pendingStep;

    void (async () => {
      try {
        if (step.type === "signUp") {
          const {
            photoFile: pFile,
            govIdFile: gFile,
            barCertFile: bFile,
            barIdCardFile: idCardFile,
            copFile: cFile,
            ...cleanPayload
          } = step.payload;
          const [photoRes, govIdRes, barCertRes, barIdRes, copRes] = await Promise.all([
            uploadOptionalKycFile(pFile, false),
            uploadOptionalKycFile(gFile, true),
            uploadOptionalKycFile(bFile, true),
            uploadOptionalKycFile(idCardFile, true),
            uploadOptionalKycFile(cFile, true),
          ]);
          await completeRegistration({
            ...cleanPayload,
            photoStorageId: photoRes?.storageId as any,
            govIdStorageId: govIdRes?.storageId as any,
            barCertificateStorageId: barCertRes?.storageId as any,
            barIdCardStorageId: barIdRes?.storageId as any,
            copStorageId: copRes?.storageId as any,
            govIdFileHash: govIdRes?.fileHash,
            barCertFileHash: barCertRes?.fileHash,
            barIdCardFileHash: barIdRes?.fileHash,
            copFileHash: copRes?.fileHash,
            govIdExtractedText: govIdRes?.extractedText,
            barCertExtractedText: barCertRes?.extractedText,
            barIdCardExtractedText: barIdRes?.extractedText,
            copExtractedText: copRes?.extractedText,
          });
          if (step.payload.accountType === "advocate") {
            await runVerification({ runType: "initial" }).catch(() => undefined);
          }
          setSuccess(
            step.payload.accountType === "advocate"
              ? "Lawyer account & verification screening completed! Redirecting to Advocate Chambers..."
              : "Client account created! Redirecting to your Client Workspace...",
          );
          setPendingStep(null);
          router.push(step.payload.accountType === "advocate" ? "/dashboard" : "/user-dashboard");
        } else {
          const verified = await verifyPortalLogin({ expectedRole: step.expectedRole });
          if (verified.mfaRequired) {
            const channel = verified.mfaChannel === "phone" ? "sms" : "email";
            const otpRes = await requestVerificationOtp({
              purpose: "mfa_challenge",
              channel,
            });
            setMfaChallenge({
              redirectTo: verified.redirectTo,
              channel,
              maskedTarget: otpRes.maskedTarget,
              previewCode: otpRes.previewCode,
              code: "",
            });
            setPendingStep(null);
            setBusy(false);
            setSuccess("Two-factor verification required. Enter the 6-digit code sent to your account.");
          } else {
            setSuccess("Sign in successful! Redirecting to your workspace...");
            setPendingStep(null);
            router.push(verified.redirectTo);
          }
        }
      } catch (caughtError) {
        setPendingStep(null);
        if (step.type === "signIn") {
          await signOut();
        }
        setError(getAuthErrorMessage(caughtError, step.type));
        setBusy(false);
      } finally {
        runningPostAuthRef.current = false;
      }
    })();
  }, [pendingStep, authLoading, isAuthenticated, completeRegistration, generateKycUploadUrl, runVerification, verifyPortalLogin, requestVerificationOtp, signOut, router]);

  async function handleVerifyMfaSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!mfaChallenge) return;
    setError(null);
    setBusy(true);
    try {
      await verifyOtpChallenge({
        purpose: "mfa_challenge",
        code: mfaChallenge.code,
      });
      setSuccess("Two-factor authentication confirmed. Entering workspace...");
      const dest = mfaChallenge.redirectTo;
      setMfaChallenge(null);
      router.push(dest);
    } catch (caughtError) {
      setError(toUserFriendlyError(caughtError, "Invalid 6-digit code. Please try again."));
      setBusy(false);
    }
  }

  async function handleResendMfa() {
    if (!mfaChallenge) return;
    setError(null);
    setBusy(true);
    try {
      const otpRes = await requestVerificationOtp({
        purpose: "mfa_challenge",
        channel: mfaChallenge.channel,
      });
      setMfaChallenge((prev) =>
        prev
          ? {
              ...prev,
              maskedTarget: otpRes.maskedTarget,
              previewCode: otpRes.previewCode,
            }
          : null,
      );
      setSuccess("A fresh 6-digit verification code has been issued.");
    } catch (caughtError) {
      setError(toUserFriendlyError(caughtError, "Could not resend verification code."));
    } finally {
      setBusy(false);
    }
  }

  function toggleSpecialization(area: string) {
    setSelectedSpecializations((prev) => {
      if (prev.includes(area)) {
        return prev.length > 1 ? prev.filter((a) => a !== area) : prev;
      }
      return [...prev, area];
    });
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    // If the user is already authenticated in Convex Auth but missing their profile row,
    // complete registration directly without calling signIn("password", { flow: "signUp" }) again.
    if (needsProfileCompletion) {
      if (!fullName.trim()) {
        setError("Please enter your full name.");
        return;
      }
      const digits = phone.replace(/\D/g, "");
      if (digits.length < 10) {
        setError("Please enter a valid 10-digit mobile number.");
        return;
      }
      if (roleSelection === "advocate") {
        if (!bciEnrolmentNo.trim()) {
          setError("Please enter your Bar Council Enrollment Number.");
          return;
        }
        if (!city.trim()) {
          setError("Please enter your primary court / chamber city.");
          return;
        }
      }

      setBusy(true);
      try {
        const [photoRes, govIdRes, barCertRes, barIdRes, copRes] =
          roleSelection === "advocate"
            ? await Promise.all([
                uploadOptionalKycFile(photoFile, false),
                uploadOptionalKycFile(govIdFile, true),
                uploadOptionalKycFile(barCertFile, true),
                uploadOptionalKycFile(barIdCardFile, true),
                uploadOptionalKycFile(copFile, true),
              ])
            : [undefined, undefined, undefined, undefined, undefined];
        const parsedQuals = qualificationsText
          .split(",")
          .map((q) => q.trim())
          .filter(Boolean);
        const parsedCourts = courtAdmissionsText
          .split(",")
          .map((q) => q.trim())
          .filter(Boolean);
        await completeRegistration({
          accountType: roleSelection,
          displayName: fullName.trim(),
          phone: phone.trim(),
          city: city.trim() || undefined,
          legalTopic: roleSelection === "citizen" ? citizenTopic : undefined,
          bciEnrolmentNo:
            roleSelection === "advocate" ? bciEnrolmentNo.trim().toUpperCase() : undefined,
          stateBarCouncil: roleSelection === "advocate" ? stateBarCouncil : undefined,
          enrolmentYear:
            roleSelection === "advocate" ? Number(enrolmentYear) || undefined : undefined,
          dateOfBirth: roleSelection === "advocate" ? dateOfBirth || undefined : undefined,
          practiceLocation:
            roleSelection === "advocate"
              ? practiceLocation.trim() || city.trim() || undefined
              : undefined,
          practiceAreas: roleSelection === "advocate" ? selectedSpecializations : undefined,
          yearsOfExperience:
            roleSelection === "advocate" ? Number(yearsOfExperience) || 0 : undefined,
          qualifications: roleSelection === "advocate" && parsedQuals.length ? parsedQuals : undefined,
          courtAdmissions:
            roleSelection === "advocate" && parsedCourts.length ? parsedCourts : undefined,
          aibeQualifyingStatus: roleSelection === "advocate" ? aibeStatus : undefined,
          aibeCertificateNumber:
            roleSelection === "advocate" ? aibeCertNo.trim() || undefined : undefined,
          govIdType: roleSelection === "advocate" ? govIdType : undefined,
          govIdLast4: roleSelection === "advocate" ? govIdLast4.trim() || undefined : undefined,
          photoStorageId: photoRes?.storageId as any,
          govIdStorageId: govIdRes?.storageId as any,
          barCertificateStorageId: barCertRes?.storageId as any,
          barIdCardStorageId: barIdRes?.storageId as any,
          copStorageId: copRes?.storageId as any,
          govIdFileHash: govIdRes?.fileHash,
          barCertFileHash: barCertRes?.fileHash,
          barIdCardFileHash: barIdRes?.fileHash,
          copFileHash: copRes?.fileHash,
          govIdExtractedText: govIdRes?.extractedText,
          barCertExtractedText: barCertRes?.extractedText,
          barIdCardExtractedText: barIdRes?.extractedText,
          copExtractedText: copRes?.extractedText,
          bio: roleSelection === "advocate" ? bio.trim() || undefined : undefined,
        });
        if (roleSelection === "advocate") {
          await runVerification({ runType: "initial" }).catch(() => undefined);
        }
        setSuccess("Profile setup completed! Redirecting...");
        router.push(roleSelection === "advocate" ? "/dashboard" : "/user-dashboard");
      } catch (err) {
        setError(getAuthErrorMessage(err, "signUp"));
        setBusy(false);
      }
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (isSignUp) {
      if (!fullName.trim()) {
        setError("Please enter your full name.");
        return;
      }
      const digits = phone.replace(/\D/g, "");
      if (digits.length < 10) {
        setError("Please enter a valid 10-digit mobile number.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Password and Confirm Password do not match.");
        return;
      }
      if (roleSelection === "advocate") {
        if (!bciEnrolmentNo.trim()) {
          setError("Please enter your Bar Council Enrollment Number.");
          return;
        }
        if (!stateBarCouncil.trim()) {
          setError("Please select your State Bar Council.");
          return;
        }
        if (!city.trim()) {
          setError("Please enter your primary court / chamber city.");
          return;
        }
        const expNum = Number(yearsOfExperience);
        if (Number.isNaN(expNum) || expNum < 0 || expNum > 70) {
          setError("Please enter valid years of experience (0–70).");
          return;
        }
      }
    }

    setBusy(true);

    try {
      const parsedQuals = qualificationsText
        .split(",")
        .map((q) => q.trim())
        .filter(Boolean);
      const nextPending: PendingPostAuth = isSignUp
        ? {
            type: "signUp",
            payload: {
              accountType: roleSelection,
              displayName: fullName.trim(),
              phone: phone.trim(),
              city: city.trim() || undefined,
              legalTopic: roleSelection === "citizen" ? citizenTopic : undefined,
              bciEnrolmentNo:
                roleSelection === "advocate" ? bciEnrolmentNo.trim().toUpperCase() : undefined,
              stateBarCouncil: roleSelection === "advocate" ? stateBarCouncil : undefined,
              enrolmentYear:
                roleSelection === "advocate" ? Number(enrolmentYear) || undefined : undefined,
              dateOfBirth: roleSelection === "advocate" ? dateOfBirth || undefined : undefined,
              practiceLocation:
                roleSelection === "advocate"
                  ? practiceLocation.trim() || city.trim() || undefined
                  : undefined,
              practiceAreas: roleSelection === "advocate" ? selectedSpecializations : undefined,
              yearsOfExperience:
                roleSelection === "advocate" ? Number(yearsOfExperience) || 0 : undefined,
              qualifications:
                roleSelection === "advocate" && parsedQuals.length ? parsedQuals : undefined,
              courtAdmissions:
                roleSelection === "advocate" && courtAdmissionsText.trim()
                  ? courtAdmissionsText
                      .split(",")
                      .map((c) => c.trim())
                      .filter(Boolean)
                  : undefined,
              aibeQualifyingStatus: roleSelection === "advocate" ? aibeStatus : undefined,
              aibeCertificateNumber:
                roleSelection === "advocate" ? aibeCertNo.trim() || undefined : undefined,
              govIdType: roleSelection === "advocate" ? govIdType : undefined,
              govIdLast4: roleSelection === "advocate" ? govIdLast4.trim() || undefined : undefined,
              photoFile: roleSelection === "advocate" ? photoFile : undefined,
              govIdFile: roleSelection === "advocate" ? govIdFile : undefined,
              barCertFile: roleSelection === "advocate" ? barCertFile : undefined,
              barIdCardFile: roleSelection === "advocate" ? barIdCardFile : undefined,
              copFile: roleSelection === "advocate" ? copFile : undefined,
              bio: roleSelection === "advocate" ? bio.trim() || undefined : undefined,
            },
          }
        : {
            type: "signIn",
            expectedRole: roleSelection,
          };

      // Stage the post-auth mutation BEFORE calling signIn so the useEffect picks it up
      // right when ConvexProviderWithAuth completes the WebSocket authentication handshake.
      setPendingStep(nextPending);

      const authRes = await signIn("password", {
        email: normalizedEmail,
        password,
        flow,
        ...(isSignUp ? { name: fullName.trim(), phone: phone.trim() } : {}),
      });

      if (!authRes.signingIn) {
        setPendingStep(null);
        setBusy(false);
      }
    } catch (caughtError) {
      setPendingStep(null);
      setError(getAuthErrorMessage(caughtError, flow));
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-xl rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xl backdrop-blur-xl sm:p-8">
      {/* Header */}
      <div className="mb-5">
        <div className="flex items-center justify-between">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#3157d5] shadow-inner">
            <Scale size={24} />
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/60">
            <ShieldCheck size={14} /> {t.auth.badge}
          </span>
        </div>

        <h2 className="mt-4 text-2xl font-black tracking-tight text-[#081a33]">
          {needsProfileCompletion
            ? t.auth.finishSetupTitle
            : isSignUp
              ? roleSelection === "citizen"
                ? t.auth.clientRegTitle
                : t.auth.lawyerRegTitle
              : roleSelection === "citizen"
                ? t.auth.clientLoginTitle
                : t.auth.lawyerLoginTitle}
        </h2>
        <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
          {needsProfileCompletion
            ? "Your credentials are authenticated. Choose your role and complete your profile below."
            : isSignUp
              ? roleSelection === "citizen"
                ? t.auth.clientRegSub
                : t.auth.lawyerRegSub
              : roleSelection === "citizen"
                ? t.auth.clientLoginSub
                : t.auth.lawyerLoginSub}
        </p>
      </div>

      {needsProfileCompletion && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <span>Active session found without a role profile. Complete setup or sign out.</span>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1 font-bold text-red-700 hover:underline shrink-0"
          >
            <LogOut size={13} /> {t.nav.signOut}
          </button>
        </div>
      )}

      {/* Separate Client vs Lawyer Portal Selector */}
      <div className="mb-5">
        <label className="label text-xs font-bold text-slate-700">
          {isSignUp || needsProfileCompletion ? t.auth.registerAs : t.auth.loginPortal}
        </label>
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setRoleSelection("citizen");
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
              roleSelection === "citizen"
                ? "bg-white text-[#081a33] shadow-sm border border-slate-200"
                : "text-slate-600 hover:text-[#081a33]"
            }`}
          >
            <UserCheck size={15} className={roleSelection === "citizen" ? "text-blue-600" : ""} />
            <span>{t.auth.clientTab}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRoleSelection("advocate");
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
              roleSelection === "advocate"
                ? "bg-white text-[#081a33] shadow-sm border border-slate-200"
                : "text-slate-600 hover:text-[#081a33]"
            }`}
          >
            <Briefcase size={15} className={roleSelection === "advocate" ? "text-amber-600" : ""} />
            <span>{t.auth.lawyerTab}</span>
          </button>
        </div>
      </div>

      {/* Form Fields or 2FA Step-Up */}
      {mfaChallenge ? (
        <form onSubmit={handleVerifyMfaSubmit} className="space-y-4">
          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-slate-700 space-y-1.5">
            <p className="font-bold text-[#081a33] flex items-center gap-1.5">
              <ShieldCheck size={15} className="text-[#3157d5]" /> Two-Factor Authentication Required
            </p>
            <p>
              Enter the 6-digit verification code sent via{" "}
              <span className="font-semibold uppercase">{mfaChallenge.channel}</span> to{" "}
              <span className="font-mono font-semibold">{mfaChallenge.maskedTarget}</span>.
            </p>
            {mfaChallenge.previewCode && (
              <p className="rounded-lg bg-white px-2.5 py-1.5 border border-blue-200 font-mono text-[11px] text-blue-900">
                Verification Code (Sandbox Preview): <strong>{mfaChallenge.previewCode}</strong>
              </p>
            )}
          </div>

          <div>
            <label className="label" htmlFor="mfa-otp-code">
              6-Digit Security Code
            </label>
            <input
              id="mfa-otp-code"
              className="input font-mono text-center tracking-[0.35em] text-base font-bold"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="••••••"
              required
              value={mfaChallenge.code}
              onChange={(e) =>
                setMfaChallenge((prev) =>
                  prev ? { ...prev, code: e.target.value.replace(/\D/g, "").slice(0, 6) } : null,
                )
              }
            />
          </div>

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs sm:text-sm text-red-700">
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              <div>{error}</div>
            </div>
          )}

          {success && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs sm:text-sm text-emerald-800">
              <Check size={17} className="mt-0.5 shrink-0 text-emerald-600" />
              <div>{success}</div>
            </div>
          )}

          <button
            type="submit"
            disabled={busy || mfaChallenge.code.length !== 6}
            className="btn-primary w-full py-3 font-bold text-sm"
          >
            {busy ? "Verifying 2FA..." : "Verify & Open Workspace"}
          </button>

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => void handleResendMfa()}
              disabled={busy}
              className="font-semibold text-[#3157d5] hover:underline"
            >
              Resend OTP Code
            </button>
            <button
              type="button"
              onClick={async () => {
                setMfaChallenge(null);
                setError(null);
                setSuccess(null);
                await signOut();
              }}
              className="font-semibold text-red-600 hover:underline flex items-center gap-1"
            >
              <LogOut size={12} /> Cancel & Sign Out
            </button>
          </div>
        </form>
      ) : (
      <form onSubmit={submit} className="space-y-4">
        {(isSignUp || needsProfileCompletion) && (
          <div>
            <label className="label" htmlFor="auth-name">
              {roleSelection === "citizen" ? t.auth.fullName : t.auth.advocateFullName}
            </label>
            <div className="relative">
              <User
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="auth-name"
                className="input !pl-11"
                type="text"
                placeholder={roleSelection === "citizen" ? "e.g. Pooja Sharma" : "e.g. Adv. Rohit Kumar Rai"}
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Email Address */}
        {!needsProfileCompletion && (
          <div>
            <label className="label" htmlFor="auth-email">
              {t.auth.email}
            </label>
            <div className="relative">
              <Mail
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="auth-email"
                className="input !pl-11"
                type="email"
                placeholder={roleSelection === "citizen" ? "client@example.com" : "advocate@barcouncil.org"}
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Mobile Number & City (Sign Up or Completion) */}
        {(isSignUp || needsProfileCompletion) && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="auth-phone">
                {t.auth.mobile}
              </label>
              <div className="relative">
                <Phone
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="auth-phone"
                  className="input !pl-11 text-xs sm:text-sm"
                  type="tel"
                  placeholder="e.g. 9876543210"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="auth-city">
                {roleSelection === "citizen" ? t.auth.cityClient : t.auth.cityLawyer}
              </label>
              <div className="relative">
                <MapPin
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="auth-city"
                  className="input !pl-11 text-xs sm:text-sm"
                  type="text"
                  required={roleSelection === "advocate"}
                  placeholder={roleSelection === "citizen" ? "e.g. New Delhi" : "e.g. Delhi / Mumbai"}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
            </div>
          </div>
        )}

        {/* Password */}
        {!needsProfileCompletion && (
          <div>
            <div className="flex items-center justify-between">
              <label className="label" htmlFor="auth-password">
                {t.auth.password}
              </label>
              {!isSignUp ? (
                <Link
                  href="/forgot-password"
                  className="text-[11px] font-bold text-blue-600 hover:underline mb-1.5"
                >
                  {t.auth.forgotPassword}
                </Link>
              ) : (
                password.length > 0 && (
                  <span
                    className={`text-[11px] font-medium mb-1.5 ${
                      password.length >= 8 ? "text-emerald-600" : "text-amber-600"
                    }`}
                  >
                    {password.length >= 8 ? "✓ 8+ characters" : "Minimum 8 characters"}
                  </span>
                )
              )}
            </div>
            <div className="relative">
              <LockKeyhole
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="auth-password"
                className="input !pl-11 !pr-11"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                autoComplete={isSignUp ? "new-password" : "current-password"}
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-600"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>
        )}

        {/* Confirm Password (Sign Up) */}
        {isSignUp && !needsProfileCompletion && (
          <div>
            <label className="label" htmlFor="auth-confirm-password">
              {t.auth.confirmPassword}
            </label>
            <div className="relative">
              <LockKeyhole
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="auth-confirm-password"
                className="input !pl-11"
                type={showPassword ? "text" : "password"}
                placeholder="Re-enter password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Client Specific Field */}
        {(isSignUp || needsProfileCompletion) && roleSelection === "citizen" && (
          <div>
            <label className="label" htmlFor="auth-citizen-topic">
              {t.auth.primaryInterest}
            </label>
            <div className="relative">
              <select
                id="auth-citizen-topic"
                className="input text-xs sm:text-sm appearance-none pr-8 cursor-pointer"
                value={citizenTopic}
                onChange={(e) => setCitizenTopic(e.target.value)}
              >
                {CITIZEN_LEGAL_TOPICS.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>
        )}

        {/* Lawyer Specific Fields */}
        {(isSignUp || needsProfileCompletion) && roleSelection === "advocate" && (
          <div className="space-y-3.5 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
              {t.auth.barSectionTitle}
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="auth-bci">
                  {t.auth.bciNo}
                </label>
                <div className="relative">
                  <Award
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-600"
                  />
                  <input
                    id="auth-bci"
                    className="input !pl-11 text-xs sm:text-sm uppercase"
                    type="text"
                    placeholder="e.g. D/1482/2019"
                    required
                    value={bciEnrolmentNo}
                    onChange={(e) => setBciEnrolmentNo(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="label" htmlFor="auth-exp">
                  {t.auth.experience}
                </label>
                <div className="relative">
                  <Clock
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="auth-exp"
                    className="input !pl-11 text-xs sm:text-sm"
                    type="number"
                    min={0}
                    max={70}
                    required
                    value={yearsOfExperience}
                    onChange={(e) => setYearsOfExperience(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="label" htmlFor="auth-bar-council">
                {t.auth.stateBar}
              </label>
              <div className="relative">
                <Landmark
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <select
                  id="auth-bar-council"
                  className="input !pl-11 text-xs sm:text-sm appearance-none pr-8 cursor-pointer"
                  value={stateBarCouncil}
                  onChange={(e) => setStateBarCouncil(e.target.value)}
                >
                  {STATE_BAR_COUNCILS.map((council) => (
                    <option key={council} value={council}>
                      {council}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={16}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>

            <div>
              <label className="label">{t.auth.specializations}</label>
              <div className="flex flex-wrap gap-1.5">
                {ADVOCATE_PRACTICE_AREAS.slice(0, 8).map((area) => {
                  const active = selectedSpecializations.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleSpecialization(area)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        active
                          ? "bg-[#081a33] text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {active ? "✓ " : ""}
                      {area}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="auth-enrol-year">
                  Enrolment Year *
                </label>
                <input
                  id="auth-enrol-year"
                  type="number"
                  min={1950}
                  max={new Date().getFullYear()}
                  required
                  className="input text-xs sm:text-sm"
                  value={enrolmentYear}
                  onChange={(e) => setEnrolmentYear(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="auth-dob">
                  Date of Birth *
                </label>
                <input
                  id="auth-dob"
                  type="date"
                  required
                  className="input text-xs sm:text-sm"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="auth-practice-loc">
                  Primary Practice Location
                </label>
                <input
                  id="auth-practice-loc"
                  type="text"
                  className="input text-xs sm:text-sm"
                  placeholder="e.g. Jaipur / Delhi HC"
                  value={practiceLocation}
                  onChange={(e) => setPracticeLocation(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="auth-aibe-status">
                  AIBE / Certificate of Practice Status
                </label>
                <select
                  id="auth-aibe-status"
                  className="input text-xs sm:text-sm"
                  value={aibeStatus}
                  onChange={(e) => setAibeStatus(e.target.value as any)}
                >
                  <option value="passed">AIBE Passed (COP Applicable)</option>
                  <option value="exempted_pre_2010">Pre-2010 Exempted</option>
                  <option value="pending">AIBE / COP Pending</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="auth-aibe-no">
                  AIBE / COP Certificate No. (If applicable)
                </label>
                <input
                  id="auth-aibe-no"
                  type="text"
                  className="input text-xs sm:text-sm uppercase"
                  placeholder="e.g. COP/DEL/2019/4120"
                  value={aibeCertNo}
                  onChange={(e) => setAibeCertNo(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="auth-qual">
                  Professional Qualifications (comma separated)
                </label>
                <input
                  id="auth-qual"
                  className="input text-xs sm:text-sm"
                  type="text"
                  placeholder="e.g. B.A. LL.B. (Hons.), LL.M."
                  value={qualificationsText}
                  onChange={(e) => setQualificationsText(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="auth-courts">
                  Court Admissions (comma separated)
                </label>
                <input
                  id="auth-courts"
                  className="input text-xs sm:text-sm"
                  type="text"
                  placeholder="e.g. High Court, District Court"
                  value={courtAdmissionsText}
                  onChange={(e) => setCourtAdmissionsText(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="auth-gov-id-type">
                  Government ID Type (For Verification)
                </label>
                <select
                  id="auth-gov-id-type"
                  className="input text-xs sm:text-sm"
                  value={govIdType}
                  onChange={(e) => setGovIdType(e.target.value)}
                >
                  <option value="Aadhaar Card">Aadhaar Card</option>
                  <option value="PAN Card">PAN Card</option>
                  <option value="Passport">Passport</option>
                  <option value="Voter ID">Voter ID</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="auth-gov-id-last4">
                  ID Last 4 Digits (Private)
                </label>
                <input
                  id="auth-gov-id-last4"
                  className="input text-xs sm:text-sm"
                  type="text"
                  maxLength={4}
                  placeholder="e.g. 4821"
                  value={govIdLast4}
                  onChange={(e) => setGovIdLast4(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3 pt-1">
              <label className="flex flex-col rounded-xl border border-dashed border-amber-300 bg-white p-2.5 text-[11px] cursor-pointer hover:border-blue-400">
                <span className="font-bold text-[#081a33]">Passport Photo *</span>
                <span className="text-[10px] text-slate-500 truncate mt-0.5">
                  {photoFile ? photoFile.name : "Upload .jpg / .png"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setPhotoFile(e.target.files?.[0])}
                />
              </label>

              <label className="flex flex-col rounded-xl border border-dashed border-amber-300 bg-white p-2.5 text-[11px] cursor-pointer hover:border-blue-400">
                <span className="font-bold text-[#081a33]">Govt ID Document *</span>
                <span className="text-[10px] text-slate-500 truncate mt-0.5">
                  {govIdFile ? govIdFile.name : "Upload .pdf / photo"}
                </span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={(e) => setGovIdFile(e.target.files?.[0])}
                />
              </label>

              <label className="flex flex-col rounded-xl border border-dashed border-amber-300 bg-white p-2.5 text-[11px] cursor-pointer hover:border-blue-400">
                <span className="font-bold text-[#081a33]">Enrolment Certificate *</span>
                <span className="text-[10px] text-slate-500 truncate mt-0.5">
                  {barCertFile ? barCertFile.name : "Upload .pdf / photo"}
                </span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={(e) => setBarCertFile(e.target.files?.[0])}
                />
              </label>

              <label className="flex flex-col rounded-xl border border-dashed border-slate-300 bg-white p-2.5 text-[11px] cursor-pointer hover:border-blue-400">
                <span className="font-bold text-[#081a33]">Bar Council ID Card</span>
                <span className="text-[10px] text-slate-500 truncate mt-0.5">
                  {barIdCardFile ? barIdCardFile.name : "Upload .pdf / photo"}
                </span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={(e) => setBarIdCardFile(e.target.files?.[0])}
                />
              </label>

              <label className="flex flex-col rounded-xl border border-dashed border-slate-300 bg-white p-2.5 text-[11px] cursor-pointer hover:border-blue-400 sm:col-span-2">
                <span className="font-bold text-[#081a33]">Certificate of Practice (COP / AIBE — where applicable)</span>
                <span className="text-[10px] text-slate-500 truncate mt-0.5">
                  {copFile ? copFile.name : "Upload .pdf / photo"}
                </span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={(e) => setCopFile(e.target.files?.[0])}
                />
              </label>
            </div>

            <div>
              <label className="label" htmlFor="auth-bio">
                {t.auth.bio}
              </label>
              <div className="relative">
                <FileText
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-3 text-slate-400"
                />
                <textarea
                  id="auth-bio"
                  rows={2}
                  className="input !pl-11 text-xs"
                  placeholder="Courts practiced, brief chambers overview, qualifications..."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                {t.auth.verificationNote}
              </p>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs sm:text-sm text-red-700"
          >
            <AlertCircle size={17} className="mt-0.5 shrink-0 text-red-500" />
            <div>{error}</div>
          </div>
        )}

        {success && (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs sm:text-sm text-emerald-800">
            <Check size={17} className="mt-0.5 shrink-0 text-emerald-600" />
            <div>{success}</div>
          </div>
        )}

        <button
          type="submit"
          className="btn-primary mt-2 w-full py-3 font-bold text-sm shadow-lg shadow-blue-600/20"
          disabled={busy}
        >
          {busy ? (
            <span className="flex items-center justify-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              <span>{t.auth.authenticating}</span>
            </span>
          ) : needsProfileCompletion ? (
            <span className="flex items-center justify-center gap-2">
              <span>{t.auth.completeSetupBtn}</span>
              <ArrowRight size={16} />
            </span>
          ) : isSignUp ? (
            <span className="flex items-center justify-center gap-2">
              <span>
                {roleSelection === "citizen"
                  ? t.auth.createClientBtn
                  : t.auth.registerLawyerBtn}
              </span>
              <ArrowRight size={16} />
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <span>
                {roleSelection === "citizen"
                  ? t.auth.loginClientBtn
                  : t.auth.loginLawyerBtn}
              </span>
              <ArrowRight size={16} />
            </span>
          )}
        </button>

        {!needsProfileCompletion && (
          <div className="pt-2 text-center">
            <button
              type="button"
              className="text-xs sm:text-sm font-semibold text-blue-600 transition hover:text-blue-800 hover:underline"
              onClick={() => {
                setError(null);
                setSuccess(null);
                setFlow(isSignUp ? "signIn" : "signUp");
              }}
            >
              {isSignUp ? t.auth.alreadyHaveAccount : t.auth.newToPlatform}
            </button>
          </div>
        )}
      </form>
      )}

      {/* Trust Cues */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <Check size={12} className="text-emerald-500" /> {t.auth.scryptBadge}
          </span>
          <span className="flex items-center gap-1">
            <Check size={12} className="text-emerald-500" /> {t.auth.rbacBadge}
          </span>
          <span className="flex items-center gap-1">
            <Check size={12} className="text-emerald-500" /> {t.auth.otpBadge}
          </span>
        </div>
      </div>
    </div>
  );
}
