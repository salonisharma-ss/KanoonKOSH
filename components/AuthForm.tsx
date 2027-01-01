"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
  Building2,
  GraduationCap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/components/LanguageProvider";
import FriendlyErrorBanner from "@/components/FriendlyErrorBanner";
import { getOAuthErrorMessage, toUserFriendlyError } from "@/lib/errorMessage";
import { prepareAndUploadKycFile } from "@/lib/kycDocumentHelper";

function sanitizeInternalRedirect(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return null;
  }
  const basePath = trimmed.split("?")[0];
  if (["/login", "/signup", "/auth", "/onboarding"].includes(basePath)) {
    return null;
  }
  return trimmed;
}

function GoogleGlyph() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

function getAuthErrorMessage(error: unknown, flow: "signIn" | "signUp") {
  const friendly = toUserFriendlyError(
    error,
    flow === "signUp"
      ? "Could not create account. Please verify your details and try again."
      : "Invalid email or password. Please try again.",
  );
  if (friendly.toLowerCase().includes("password") && flow === "signUp") {
    return "Your password must be at least 8 characters long and include a letter and a number or symbol.";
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

type RoleCategory = "citizen" | "advocate" | "law_firm" | "law_student";

function toBaseAccountType(cat: RoleCategory): "citizen" | "advocate" {
  return cat === "advocate" || cat === "law_firm" ? "advocate" : "citizen";
}

type PendingPostAuth =
  | {
      type: "signUp";
      payload: {
        accountType: "citizen" | "advocate";
        roleCategory?: RoleCategory;
        displayName: string;
        phone?: string;
        city?: string;
        legalTopic?: string;
        firmDetails?: {
          firmName: string;
          registrationNumber?: string;
          authorizedRepName: string;
          authorizedRepTitle?: string;
          firmSize?: string;
        };
        studentDetails?: {
          institutionName: string;
          degreeProgram: string;
          enrolmentOrRollNo?: string;
          graduationYear?: string;
          researchArea?: string;
        };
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
  defaultRole?: RoleCategory;
}

export default function AuthForm({
  defaultFlow = "signUp",
  defaultRole = "citizen",
}: AuthFormProps) {
  const { signIn, signOut } = useAuthActions();
  const { isAuthenticated, isLoading: authLoading } = useConvexAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const me = useQuery(api.accounts.me);
  const authCapabilities = useQuery(api.accounts.getAuthCapabilities);
  const pendingContext = useQuery(api.accounts.getPendingOnboardingContext);
  const completeRegistration = useMutation(api.accounts.completeRegistration);
  const generateKycUploadUrl = useMutation(api.accounts.generateKycUploadUrl);
  const runVerification = useAction(api.barVerification.runAdvocateVerificationPipeline);
  const verifyPortalLogin = useMutation(api.accounts.verifyPortalLogin);
  const checkLoginThrottle = useMutation(api.security.checkLoginThrottleAndRecordFailure);
  const recordSignInActivity = useMutation(api.security.recordSignInActivity);
  const { lang, t } = useLanguage();
  const hi = lang === "HI";

  const [flow, setFlow] = useState<"signIn" | "signUp">(defaultFlow);
  const [roleCategory, setRoleCategory] = useState<RoleCategory>(defaultRole);
  const [roleSelection, setRoleSelection] = useState<"citizen" | "advocate">(
    toBaseAccountType(defaultRole),
  );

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

  // Law Firm Fields
  const [firmName, setFirmName] = useState("");
  const [firmRegNo, setFirmRegNo] = useState("");
  const [authorizedRepName, setAuthorizedRepName] = useState("");
  const [authorizedRepTitle, setAuthorizedRepTitle] = useState("Managing Partner");
  const [firmSize, setFirmSize] = useState("2-10 Advocates");

  // Law Student / Researcher Fields
  const [institutionName, setInstitutionName] = useState("");
  const [degreeProgram, setDegreeProgram] = useState("BA LL.B. (Hons.)");
  const [studentRollNo, setStudentRollNo] = useState("");
  const [graduationYear, setGraduationYear] = useState("2027");
  const [researchArea, setResearchArea] = useState("Constitutional & Criminal Law");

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
  const [oauthBusy, setOauthBusy] = useState(false);

  // Holds the post-signIn Convex mutation until the WebSocket connection finishes authenticating.
  const [pendingStep, setPendingStep] = useState<PendingPostAuth | null>(null);
  const runningPostAuthRef = useRef(false);
  const handledOAuthCallbackRef = useRef(false);

  const isSignUp = flow === "signUp";
  const needsProfileCompletion =
    isAuthenticated && !authLoading && (me === null || (me !== undefined && !me.onboardingComplete)) && !pendingStep;
  const oauthErrorParam = searchParams.get("oauthError");
  const isOAuthCallbackLanding =
    searchParams.get("oauth") === "callback" && !oauthErrorParam;
  const requestedRedirect = sanitizeInternalRedirect(searchParams.get("redirect"));

  useEffect(() => {
    const roleParam = searchParams.get("role");
    if (roleParam === "citizen" || roleParam === "advocate" || roleParam === "law_firm" || roleParam === "law_student") {
      setRoleCategory(roleParam);
      setRoleSelection(toBaseAccountType(roleParam));
    }
  }, [searchParams]);

  useEffect(() => {
    const msg = getOAuthErrorMessage(oauthErrorParam, lang);
    if (msg) {
      setError(msg);
      setOauthBusy(false);
    }
  }, [oauthErrorParam, lang]);

  // Pre-fill name and persisted role when a first-time Google user enters onboarding
  useEffect(() => {
    if (!needsProfileCompletion) return;
    if (pendingContext?.name && !fullName) {
      setFullName(pendingContext.name);
    }
    try {
      const savedRole = window.sessionStorage.getItem("kanoonkosh_oauth_role");
      if (
        savedRole === "citizen" ||
        savedRole === "advocate" ||
        savedRole === "law_firm" ||
        savedRole === "law_student"
      ) {
        setRoleCategory(savedRole);
        setRoleSelection(toBaseAccountType(savedRole));
      }
    } catch {
      // ignore storage errors
    }
  }, [needsProfileCompletion, pendingContext?.name, fullName]);

  // Returning Google user landing back from OIDC callback
  useEffect(() => {
    if (
      !isOAuthCallbackLanding ||
      authLoading ||
      !isAuthenticated ||
      me === undefined ||
      me === null ||
      !me.onboardingComplete ||
      pendingStep ||
      handledOAuthCallbackRef.current
    ) {
      return;
    }

    handledOAuthCallbackRef.current = true;
    void (async () => {
      try {
        let postLoginRedirect = requestedRedirect;
        try {
          window.sessionStorage.removeItem("kanoonkosh_oauth_role");
          const storedRedir = sanitizeInternalRedirect(
            window.sessionStorage.getItem("kanoonkosh_post_login_redirect"),
          );
          if (!postLoginRedirect && storedRedir) postLoginRedirect = storedRedir;
          window.sessionStorage.removeItem("kanoonkosh_post_login_redirect");
        } catch {
          // ignore
        }
        await recordSignInActivity({ summary: "Google OIDC workspace sign-in" }).catch(() => undefined);
        setSuccess("Google sign-in verified! Opening your workspace...");
        const defaultDest = me.accountType === "advocate" ? "/dashboard" : "/user-dashboard";
        router.replace(postLoginRedirect || defaultDest);
      } catch (err) {
        setError(getAuthErrorMessage(err, "signIn"));
      }
    })();
  }, [
    isOAuthCallbackLanding,
    authLoading,
    isAuthenticated,
    me,
    pendingStep,
    recordSignInActivity,
    router,
  ]);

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
          const defaultDest =
            step.payload.accountType === "advocate" ? "/dashboard" : "/user-dashboard";
          setSuccess(
            step.payload.accountType === "advocate"
              ? "Lawyer account & verification screening completed! Redirecting to Advocate Chambers..."
              : "Account created! Redirecting to your Workspace...",
          );
          setPendingStep(null);
          router.push(requestedRedirect || defaultDest);
        } else {
          const verified = await verifyPortalLogin({ expectedRole: step.expectedRole });
          if (verified.needsOnboarding) {
            setSuccess("Account verified! Please complete your role onboarding below.");
            setPendingStep(null);
            setBusy(false);
            return;
          }
          await recordSignInActivity({ summary: "Email & password sign-in" }).catch(() => undefined);
          setSuccess("Sign in successful! Redirecting to your workspace...");
          setPendingStep(null);
          router.push(requestedRedirect || verified.redirectTo);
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
  }, [pendingStep, authLoading, isAuthenticated, completeRegistration, generateKycUploadUrl, runVerification, verifyPortalLogin, recordSignInActivity, signOut, router]);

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
      if (roleCategory === "law_firm") {
        if (!firmName.trim()) {
          setError("Please enter your Law Firm Name.");
          return;
        }
        if (!authorizedRepName.trim()) {
          setError("Please enter the Authorized Representative's name.");
          return;
        }
      }
      if (roleCategory === "law_student" && !institutionName.trim()) {
        setError("Please enter your Law School / University name.");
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
          roleCategory,
          displayName: fullName.trim(),
          phone: phone.trim(),
          city: city.trim() || undefined,
          legalTopic: roleSelection === "citizen" ? citizenTopic : undefined,
          firmDetails:
            roleCategory === "law_firm"
              ? {
                  firmName: firmName.trim(),
                  registrationNumber: firmRegNo.trim() || undefined,
                  authorizedRepName: authorizedRepName.trim() || fullName.trim(),
                  authorizedRepTitle: authorizedRepTitle.trim() || "Partner",
                  firmSize: firmSize.trim() || undefined,
                }
              : undefined,
          studentDetails:
            roleCategory === "law_student"
              ? {
                  institutionName: institutionName.trim(),
                  degreeProgram: degreeProgram.trim() || "LL.B.",
                  enrolmentOrRollNo: studentRollNo.trim() || undefined,
                  graduationYear: graduationYear.trim() || undefined,
                  researchArea: researchArea.trim() || undefined,
                }
              : undefined,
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
        const defaultDest = roleSelection === "advocate" ? "/dashboard" : "/user-dashboard";
        router.push(requestedRedirect || defaultDest);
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
      if (!/[A-Za-z]/.test(password) || !/[\d!@#$%^&*()_\-+=[\]{};':"\\|,.<>/?`~]/.test(password)) {
        setError("Password must include at least one letter and one number or symbol.");
        return;
      }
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
      if (roleCategory === "law_firm") {
        if (!firmName.trim()) {
          setError("Please enter your Law Firm Name.");
          return;
        }
        if (!authorizedRepName.trim()) {
          setError("Please enter the Authorized Representative's name.");
          return;
        }
      }
      if (roleCategory === "law_student" && !institutionName.trim()) {
        setError("Please enter your Law School / University name.");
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
              roleCategory,
              displayName: fullName.trim(),
              phone: phone.trim(),
              city: city.trim() || undefined,
              legalTopic: roleSelection === "citizen" ? citizenTopic : undefined,
              firmDetails:
                roleCategory === "law_firm"
                  ? {
                      firmName: firmName.trim(),
                      registrationNumber: firmRegNo.trim() || undefined,
                      authorizedRepName: authorizedRepName.trim() || fullName.trim(),
                      authorizedRepTitle: authorizedRepTitle.trim() || "Partner",
                      firmSize: firmSize.trim() || undefined,
                    }
                  : undefined,
              studentDetails:
                roleCategory === "law_student"
                  ? {
                      institutionName: institutionName.trim(),
                      degreeProgram: degreeProgram.trim() || "LL.B.",
                      enrolmentOrRollNo: studentRollNo.trim() || undefined,
                      graduationYear: graduationYear.trim() || undefined,
                      researchArea: researchArea.trim() || undefined,
                    }
                  : undefined,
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
      if (!isSignUp) {
        await checkLoginThrottle({ email: normalizedEmail, outcome: "precheck" });
      }
      setPendingStep(nextPending);

      const authRes = await signIn("password", {
        email: normalizedEmail,
        password,
        flow,
        ...(isSignUp ? { name: fullName.trim(), phone: phone.trim() } : {}),
      });

      if (!isSignUp) {
        await checkLoginThrottle({ email: normalizedEmail, outcome: "succeeded" }).catch(
          () => undefined,
        );
      }

      if (!authRes.signingIn) {
        setPendingStep(null);
        setBusy(false);
      }
    } catch (caughtError) {
      setPendingStep(null);
      if (!isSignUp) {
        await checkLoginThrottle({ email: normalizedEmail, outcome: "failed_attempt" }).catch(
          () => undefined,
        );
      }
      setError(getAuthErrorMessage(caughtError, flow));
      setBusy(false);
    }
  }

  async function handleGoogleContinue() {
    if (busy || oauthBusy) return;
    setError(null);
    setSuccess(null);

    if (authCapabilities && !authCapabilities.googleOAuthEnabled) {
      setError(
        "Google Sign-In is awaiting platform configuration by the administrator. Please sign in or create an account using your email and password below.",
      );
      return;
    }

    setOauthBusy(true);
    try {
      try {
        window.sessionStorage.setItem("kanoonkosh_oauth_role", roleCategory);
        if (requestedRedirect) {
          window.sessionStorage.setItem("kanoonkosh_post_login_redirect", requestedRedirect);
        }
      } catch {
        // ignore storage errors
      }
      const originPrefix =
        typeof window !== "undefined" && window.location?.origin ? window.location.origin : "";
      const redirectParam = requestedRedirect
        ? `&redirect=${encodeURIComponent(requestedRedirect)}`
        : "";
      const redirectTo = `${originPrefix}/auth?mode=${isSignUp ? "signup" : "login"}&role=${roleCategory}&oauth=callback${redirectParam}`;
      await signIn("google", { redirectTo });
    } catch (caughtError) {
      setOauthBusy(false);
      setError(getAuthErrorMessage(caughtError, flow));
    }
  }

  return (
    <div className="w-full max-w-xl rounded-xl border border-[#d8d5ce] bg-white p-6 shadow-xl shadow-black/10 sm:p-8">
      {/* Header */}
      <div className="mb-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#111111] text-white">
          <Scale size={20} />
        </div>

        <h1 className="font-editorial mt-4 text-2xl sm:text-[28px] font-bold tracking-tight text-[#111111]">
          {needsProfileCompletion
            ? t.auth.finishSetupTitle
            : isSignUp
              ? t.auth.createAccountTitle
              : roleSelection === "citizen"
                ? t.auth.clientLoginTitle
                : t.auth.lawyerLoginTitle}
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          {needsProfileCompletion
            ? "Choose your workspace role and complete your profile below."
            : isSignUp
              ? t.auth.createAccountSub
              : roleSelection === "citizen"
                ? t.auth.clientLoginSub
                : t.auth.lawyerLoginSub}
        </p>
      </div>

      {needsProfileCompletion && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <div className="min-w-0">
            <p className="font-bold truncate">
              {pendingContext?.email
                ? `Signed in as ${pendingContext.email}`
                : "Active session found without a role profile."}
            </p>
            <p className="text-[11px] opacity-90">
              Select Citizen or Advocate below to complete setup.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1 font-bold text-red-700 hover:underline shrink-0"
          >
            <LogOut size={13} /> {t.nav.signOut}
          </button>
        </div>
      )}

      {/* Continue with Google OAuth 2.0 / OIDC (Top Priority) */}
      {!needsProfileCompletion && (
        <div className="mb-5 space-y-3">
          <button
            type="button"
            onClick={() => void handleGoogleContinue()}
            disabled={busy || oauthBusy}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-50 hover:border-slate-400 disabled:opacity-60"
          >
            {oauthBusy ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-transparent" />
                <span>{hi ? "Google से जुड़ रहा है…" : "Connecting to Google…"}</span>
              </>
            ) : (
              <>
                <GoogleGlyph />
                <span>
                  {isSignUp
                    ? hi
                      ? "Google से साइन अप करें"
                      : "Sign up with Google"
                    : hi
                      ? "Google से जारी रखें"
                      : "Continue with Google"}
                </span>
              </>
            )}
          </button>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-slate-200" />
            <span className="mx-3 shrink text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {hi ? "या ईमेल से जारी रखें" : "Or continue with email"}
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>
        </div>
      )}

      {/* Role Selector: 4 Roles on Sign-Up / Onboarding, 2 Primary Portals on Login */}
      <div className="mb-5">
        <label className="label text-xs font-semibold text-[#334155]">
          {isSignUp || needsProfileCompletion ? t.auth.registerAs : t.auth.loginPortal}
        </label>
        {isSignUp || needsProfileCompletion ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg bg-[#f5f3ee] p-1.5 border border-[#d8d5ce]">
            {(
              [
                {
                  id: "citizen" as const,
                  label: hi ? "नागरिक एवं व्यक्ति" : "Citizens & Individuals",
                  icon: UserCheck,
                },
                {
                  id: "advocate" as const,
                  label: hi ? "वकील / अधिवक्ता" : "Lawyer / Advocate",
                  icon: Briefcase,
                },
                {
                  id: "law_firm" as const,
                  label: hi ? "लॉ फर्म" : "Law Firms",
                  icon: Building2,
                },
                {
                  id: "law_student" as const,
                  label: hi ? "विधि छात्र एवं शोधकर्ता" : "Law Students & Researchers",
                  icon: GraduationCap,
                },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const selected = roleCategory === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setRoleCategory(opt.id);
                    setRoleSelection(toBaseAccountType(opt.id));
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition ${
                    selected
                      ? "bg-white text-[#111111] shadow-xs border border-[#d8d5ce]"
                      : "text-[#4a4945] hover:text-[#111111]"
                  }`}
                >
                  <Icon size={14} className={selected ? "text-[#762b3c]" : ""} />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg bg-[#f5f3ee] p-1.5 border border-[#d8d5ce]">
            <button
              type="button"
              onClick={() => {
                setRoleCategory("citizen");
                setRoleSelection("citizen");
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-md px-3 py-2.5 text-xs font-semibold transition ${
                roleSelection === "citizen"
                  ? "bg-white text-[#111111] shadow-xs border border-[#d8d5ce]"
                  : "text-[#4a4945] hover:text-[#111111]"
              }`}
            >
              <UserCheck size={15} className={roleSelection === "citizen" ? "text-[#762b3c]" : ""} />
              <span className="truncate">{t.auth.clientTab}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRoleCategory("advocate");
                setRoleSelection("advocate");
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-md px-3 py-2.5 text-xs font-semibold transition ${
                roleSelection === "advocate"
                  ? "bg-white text-[#111111] shadow-xs border border-[#d8d5ce]"
                  : "text-[#4a4945] hover:text-[#111111]"
              }`}
            >
              <Briefcase size={15} className={roleSelection === "advocate" ? "text-[#762b3c]" : ""} />
              <span className="truncate">{t.auth.lawyerTab}</span>
            </button>
          </div>
        )}
      </div>

      {/* Email / Password & Onboarding Form */}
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

        {/* Law Student Specific Fields */}
        {(isSignUp || needsProfileCompletion) && roleCategory === "law_student" && (
          <div className="space-y-3 rounded-2xl border border-blue-200/80 bg-blue-50/40 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-900">
              {hi ? "विधि छात्र एवं शोधकर्ता विवरण" : "Law Student / Researcher Details"}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="auth-institution">
                  {hi ? "विश्वविद्यालय / लॉ कॉलेज *" : "Law School / University *"}
                </label>
                <input
                  id="auth-institution"
                  className="input text-xs sm:text-sm"
                  type="text"
                  required
                  placeholder="e.g. Faculty of Law, University of Delhi"
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="auth-degree">
                  {hi ? "पाठ्यक्रम (Degree)" : "Degree Program"}
                </label>
                <input
                  id="auth-degree"
                  className="input text-xs sm:text-sm"
                  type="text"
                  placeholder="e.g. BA LL.B. / LL.M. / PhD"
                  value={degreeProgram}
                  onChange={(e) => setDegreeProgram(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="auth-roll">
                  {hi ? "रोल नंबर / कॉलेज ID" : "Roll / Enrolment No. (Optional)"}
                </label>
                <input
                  id="auth-roll"
                  className="input text-xs sm:text-sm"
                  type="text"
                  placeholder="e.g. FOL/2023/118"
                  value={studentRollNo}
                  onChange={(e) => setStudentRollNo(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="auth-grad-year">
                  {hi ? "उत्तीर्ण होने का वर्ष" : "Expected Graduation Year"}
                </label>
                <input
                  id="auth-grad-year"
                  className="input text-xs sm:text-sm"
                  type="text"
                  placeholder="2027"
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="auth-research-area">
                {hi ? "मुख्य शोध विषय" : "Primary Research Interest"}
              </label>
              <input
                id="auth-research-area"
                className="input text-xs sm:text-sm"
                type="text"
                placeholder="e.g. Constitutional Law & BNSS Reforms"
                value={researchArea}
                onChange={(e) => setResearchArea(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Law Firm Specific Fields */}
        {(isSignUp || needsProfileCompletion) && roleCategory === "law_firm" && (
          <div className="space-y-3 rounded-2xl border border-[#d8d5ce] bg-[#faf9f6] p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#762b3c]">
              {hi ? "लॉ फर्म एवं अधिकृत प्रतिनिधि विवरण" : "Law Firm & Authorized Representative Details"}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="auth-firm-name">
                  {hi ? "लॉ फर्म का नाम *" : "Law Firm Name *"}
                </label>
                <input
                  id="auth-firm-name"
                  className="input text-xs sm:text-sm"
                  type="text"
                  required
                  placeholder="e.g. Sharma & Associates Advocates"
                  value={firmName}
                  onChange={(e) => setFirmName(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="auth-firm-reg">
                  {hi ? "फर्म पंजीकरण / LLP संख्या" : "Firm Reg / LLP No."}
                </label>
                <input
                  id="auth-firm-reg"
                  className="input text-xs sm:text-sm"
                  type="text"
                  placeholder="Optional firm registration no."
                  value={firmRegNo}
                  onChange={(e) => setFirmRegNo(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="auth-rep-name">
                  {hi ? "अधिकृत प्रतिनिधि का नाम *" : "Authorized Representative Name *"}
                </label>
                <input
                  id="auth-rep-name"
                  className="input text-xs sm:text-sm"
                  type="text"
                  required
                  placeholder="e.g. Adv. R.K. Sharma"
                  value={authorizedRepName}
                  onChange={(e) => setAuthorizedRepName(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="auth-firm-size">
                  {hi ? "टीम का आकार / पद" : "Firm Size & Title"}
                </label>
                <div className="flex gap-2">
                  <input
                    id="auth-firm-size"
                    className="input text-xs"
                    type="text"
                    placeholder="Managing Partner"
                    value={authorizedRepTitle}
                    onChange={(e) => setAuthorizedRepTitle(e.target.value)}
                  />
                  <select
                    aria-label="Firm team size"
                    className="input text-xs"
                    value={firmSize}
                    onChange={(e) => setFirmSize(e.target.value)}
                  >
                    <option value="2-10 Advocates">2-10</option>
                    <option value="11-50 Advocates">11-50</option>
                    <option value="50+ Advocates">50+</option>
                  </select>
                </div>
              </div>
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
                          ? "bg-[#101d32] text-[#f3eee5]"
                          : "border border-[#e5dfd4] bg-white text-[#475569] hover:bg-[#faf7f2]"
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
          <FriendlyErrorBanner
            error={error}
            lang={lang}
            onDismiss={() => setError(null)}
          />
        )}

        {success && (
          <div role="status" className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs sm:text-sm text-emerald-800">
            <Check size={17} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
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

      {/* Terms, Privacy & Login Switch */}
      <div className="mt-5 border-t border-slate-100 pt-4 text-center space-y-2">
        <p className="text-[11px] text-slate-500">
          {hi ? "आगे बढ़कर, आप कानूनकोश की " : "By continuing, you agree to KanoonKOSH "}
          <Link href="/privacy" className="font-semibold text-[#101d32] underline hover:text-[#1d4ed8]">
            {hi ? "गोपनीयता नीति और शर्तों" : "Terms & Privacy Policy"}
          </Link>
          {hi ? " से सहमत होते हैं।" : "."}
        </p>
      </div>
    </div>
  );
}
