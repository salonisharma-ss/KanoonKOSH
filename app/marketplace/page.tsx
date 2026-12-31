"use client";

import {
  Search,
  ShieldCheck,
  MapPin,
  CheckCircle2,
  Calendar,
  X,
  Scale,
  Award,
  Bookmark,
  Clock,
  Landmark,
  Briefcase,
  AlertCircle,
  Star,
  GraduationCap,
  Globe,
  ExternalLink,
  AlertTriangle,
  FileEdit,
  Phone,
} from "lucide-react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import PageBreadcrumb from "@/components/PageBreadcrumb";
import AuthLoadingState from "@/components/ui/AuthLoadingState";
import { api } from "@/convex/_generated/api";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { useLanguage } from "@/components/LanguageProvider";

const POPULAR_PRACTICE_AREAS = [
  "All",
  "Motor Vehicle",
  "Consumer Dispute",
  "Property / Tenancy",
  "Family Law",
  "Criminal Law",
  "Cyber Law",
];

type DiscoveryScope = "all" | "registered" | "public";

export default function MarketplacePage() {
  const router = useRouter();
  const { isLoading: authLoading, isAuthenticated } = useConvexAuth();
  const { t } = useLanguage();
  const me = useQuery(api.accounts.me, isAuthenticated ? {} : "skip");
  const onboarded = Boolean(isAuthenticated && me?.onboardingComplete);
  const savedLawyers = useQuery(api.marketplace.listSavedLawyers, onboarded ? {} : "skip");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  const [scope, setScope] = useState<DiscoveryScope>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [city, setCity] = useState("");
  const [courtFilter, setCourtFilter] = useState("");
  const [enrolmentFilter, setEnrolmentFilter] = useState("");
  const [practiceArea, setPracticeArea] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState<"" | "available" | "limited" | "unavailable">("");
  const [minExperience, setMinExperience] = useState(0);
  const [includeOutdatedPublic, setIncludeOutdatedPublic] = useState(true);
  const [useNearbyPref, setUseNearbyPref] = useState(true);
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const [selectedAdvocate, setSelectedAdvocate] = useState<any | null>(null);
  const [modalMode, setModalMode] = useState<"details" | "book">("details");

  // Strictly separate state for read-only External Public Directory details & correction/removal workflow
  const [selectedPublicListing, setSelectedPublicListing] = useState<any | null>(null);
  const [correctionTarget, setCorrectionTarget] = useState<any | null>(null);
  const [corrOpen, setCorrOpen] = useState(false);
  const [corrType, setCorrType] = useState<"correction" | "removal">("correction");
  const [corrName, setCorrName] = useState("");
  const [corrEnrol, setCorrEnrol] = useState("");
  const [corrEmail, setCorrEmail] = useState("");
  const [corrPhone, setCorrPhone] = useState("");
  const [corrChanges, setCorrChanges] = useState("");
  const [corrReason, setCorrReason] = useState("");
  const [corrBusy, setCorrBusy] = useState(false);
  const [corrFeedback, setCorrFeedback] = useState<string | null>(null);

  const [requestType, setRequestType] = useState<"consultation" | "hiring">("consultation");
  const [bookingName, setBookingName] = useState("");
  const [bookingContact, setBookingContact] = useState("");
  const [bookingDate, setBookingDate] = useState("");
  const [bookingSubject, setBookingSubject] = useState("");
  const [bookingMessage, setBookingMessage] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("Suspected Impersonation / Wrong Identity");
  const [reportDetails, setReportDetails] = useState("");
  const [reportMsg, setReportMsg] = useState("");

  const submitCorrectionRequest = useMutation(api.publicDiscovery.submitCorrectionOrRemovalRequest);
  const requestBooking = useMutation(api.marketplace.requestBooking);
  const toggleSavedLawyer = useMutation(api.marketplace.toggleSavedLawyer);
  const reportImpersonation = useMutation(api.barVerification.reportImpersonation);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace(`/login?redirect=${encodeURIComponent("/marketplace")}`);
    } else if (
      !authLoading &&
      isAuthenticated &&
      me !== undefined &&
      (me === null || !me.onboardingComplete)
    ) {
      router.replace(`/onboarding?redirect=${encodeURIComponent("/marketplace")}`);
    }
  }, [authLoading, isAuthenticated, me, router]);

  useEffect(() => {
    setPage(1);
  }, [
    scope,
    searchQuery,
    stateFilter,
    city,
    courtFilter,
    enrolmentFilter,
    practiceArea,
    availabilityFilter,
    minExperience,
    includeOutdatedPublic,
    useNearbyPref,
  ]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const sc = params.get("scope");
    if (sc === "public" || sc === "registered" || sc === "all") {
      setScope(sc);
    }
  }, []);

  const results = useQuery(
    api.marketplace.searchDirectory,
    !onboarded || scope === "public"
      ? "skip"
      : {
          searchQuery: searchQuery.trim() || undefined,
          state: stateFilter.trim() || undefined,
          city: city.trim() || undefined,
          court: courtFilter.trim() || undefined,
          enrolmentNo: enrolmentFilter.trim() || undefined,
          practiceArea: practiceArea && practiceArea !== "All" ? practiceArea : undefined,
          availabilityStatus: availabilityFilter || undefined,
          preferredCity: useNearbyPref && me?.city ? me.city : undefined,
          minExperience: minExperience > 0 ? minExperience : undefined,
        },
  );

  const publicResults = useQuery(
    api.publicDiscovery.searchPublicDirectory,
    !onboarded || scope === "registered"
      ? "skip"
      : {
          searchQuery: searchQuery.trim() || undefined,
          state: stateFilter.trim() || undefined,
          city: city.trim() || undefined,
          court: courtFilter.trim() || undefined,
          practiceArea: practiceArea && practiceArea !== "All" ? practiceArea : undefined,
          enrolmentNo: enrolmentFilter.trim() || undefined,
          includeOutdated: includeOutdatedPublic,
          preferredCity: useNearbyPref && me?.city ? me.city : undefined,
        },
  );

  function openCorrectionModal(listing?: any, mode: "correction" | "removal" = "correction") {
    setCorrectionTarget(listing ?? null);
    setCorrType(mode);
    setCorrName(listing?.fullName ?? "");
    setCorrEnrol(listing?.enrolmentNo ?? "");
    setCorrEmail(me?.email ?? "");
    setCorrPhone("");
    setCorrChanges("");
    setCorrReason("");
    setCorrFeedback(null);
    setCorrOpen(true);
  }

  async function handleCorrectionSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCorrBusy(true);
    setCorrFeedback(null);
    try {
      await submitCorrectionRequest({
        listingId: correctionTarget?._id,
        advocateName: corrName,
        requestType: corrType,
        requesterEmail: corrEmail,
        requesterPhone: corrPhone.trim() || undefined,
        enrolmentNo: corrEnrol.trim() || undefined,
        requestedChanges:
          corrChanges.trim() ||
          (corrType === "removal" ? "Remove entire external public directory listing." : ""),
        reason: corrReason,
      });
      setCorrFeedback(
        "Your correction/removal request has been logged for Administrator review under KanoonKOSH Public Data Governance.",
      );
      setCorrChanges("");
      setCorrReason("");
    } catch (err) {
      setCorrFeedback(err instanceof Error ? err.message : "Could not submit request.");
    } finally {
      setCorrBusy(false);
    }
  }

  const selectedReviews = useQuery(
    api.marketplace.getLawyerReviews,
    onboarded && selectedAdvocate?._id ? { lawyerProfileId: selectedAdvocate._id } : "skip",
  );

  if (authLoading || !isAuthenticated || me === undefined || !me?.onboardingComplete) {
    return <AuthLoadingState label="Checking workspace session for Advocate Directory..." />;
  }

  const hasActiveDirectoryFilters = Boolean(
    city ||
      stateFilter ||
      courtFilter ||
      enrolmentFilter ||
      availabilityFilter ||
      practiceArea ||
      searchQuery ||
      minExperience > 0,
  );
  const totalPages = results ? Math.max(1, Math.ceil(results.length / PAGE_SIZE)) : 1;
  const safePage = Math.min(page, totalPages);
  const pagedResults = results ? results.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE) : undefined;

  const savedIds = new Set((savedLawyers ?? []).map((s: any) => s._id));

  function openModal(profile: any, mode: "details" | "book") {
    setSelectedAdvocate(profile);
    setModalMode(mode);
    setBookingError(null);
    setBookingSuccess(false);
    if (me) {
      if (!bookingName && me.name) setBookingName(me.name);
      if (!bookingContact && me.phone) setBookingContact(me.phone);
    }
  }

  async function handleBookingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAdvocate) return;
    setBookingBusy(true);
    setBookingError(null);

    try {
      await requestBooking({
        lawyerUserId: selectedAdvocate.userId,
        slot: bookingDate,
        requestType,
        subject: bookingSubject.trim() || `${requestType === "hiring" ? "Hiring" : "Consultation"} Request`,
        message: bookingMessage.trim() || undefined,
        intakePayload: {
          name: bookingName.trim() || me?.name || "Client",
          contact: bookingContact.trim() || me?.phone || "",
          city: me?.city || city || "",
        },
      });
      setBookingSuccess(true);
      setTimeout(() => {
        setBookingSuccess(false);
        setSelectedAdvocate(null);
        setBookingDate("");
        setBookingSubject("");
        setBookingMessage("");
      }, 2200);
    } catch (err) {
      setBookingError(
        err instanceof Error ? err.message : "Could not submit request. Ensure you are signed in as a Client.",
      );
    } finally {
      setBookingBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f3ee] text-[#111111]">
      <Nav />

      <main className="flex-1">
        {/* Concept A Charcoal Header with Natural-Color Consultation Photography */}
        <section className="relative overflow-hidden border-b border-[#252525] bg-[#111111] py-10 sm:py-12 text-[#f5f3ee]">
          <Image
            src="/images/advocate-consultation.jpg"
            alt="Advocate and Client Legal Consultation"
            fill
            priority
            className="object-cover object-center opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#111111] via-[#111111]/90 to-[#111111]/65" />

          <div className="relative page-container max-w-4xl">
            <div className="mb-3">
              <PageBreadcrumb dark items={[{ label: "Lawyer Chamber" }]} />
            </div>

            <h1 className="font-editorial mt-2 text-3xl font-bold tracking-tight sm:text-4xl text-white">
              {t.pages.marketplaceHeroTitle}
            </h1>

            <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-[#d8d5ce]">
              Browse <strong className="text-white">Registered Bar Council–Verified KanoonKOSH Advocates</strong> (book consultations &amp; message directly) separately from <strong className="text-white">Publicly Discovered Advocates</strong> sourced from attributed public bar rolls (informational contact details only — strictly unaffiliated and non-bookable on KanoonKOSH).
            </p>
          </div>
        </section>

        <div className="page-container py-7">
        {/* Search & Filter Bar (Compact Mobile-First Disclosure) */}
        <section className="kanoon-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Search size={18} className="text-[#762b3c]" />
              <h2 className="text-base font-bold text-[#111111]">Advanced Advocate Discovery</h2>
            </div>

            {/* Dual-Directory Scope Switcher */}
            <div className="inline-flex flex-wrap rounded-md border border-[#d8d5ce] bg-[#f5f3ee] p-1 gap-1">
              {(
                [
                  { id: "all", label: "All Directories" },
                  { id: "registered", label: "Registered Verified Advocates" },
                  { id: "public", label: "Publicly Discovered Only" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScope(item.id)}
                  className={`rounded px-3 py-1.5 text-xs font-semibold transition ${
                    scope === item.id
                      ? "bg-[#111111] text-white"
                      : "text-[#252525] hover:bg-white hover:text-[#111111]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              className="input text-sm"
              placeholder="Search name, court, keywords..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            <div className="relative">
              <MapPin
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                className="input !pl-10 text-sm"
                placeholder="City (e.g. Jaipur, Mumbai)"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2 sm:col-span-2 lg:hidden">
              <button
                type="button"
                onClick={() => setShowMoreFilters((v) => !v)}
                className="btn-outline w-full py-2 text-xs font-semibold"
              >
                {showMoreFilters ? "Hide Extra Filters" : "More Filters (State, Court, Enrolment, Experience)"}
              </button>
            </div>

            <div className={`${showMoreFilters ? "grid" : "hidden"} lg:grid gap-3 sm:grid-cols-2 lg:contents`}>
              <input
                className="input text-sm"
                placeholder="State (e.g. Delhi, Rajasthan)"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
              />

              <input
                className="input text-sm"
                placeholder="Court / Jurisdiction (e.g. High Court)"
                value={courtFilter}
                onChange={(e) => setCourtFilter(e.target.value)}
              />

              <input
                className="input text-sm"
                placeholder="Specialization (e.g. Property, Criminal)"
                value={practiceArea}
                onChange={(e) => setPracticeArea(e.target.value)}
              />

              <input
                className="input text-sm"
                placeholder="Enrolment No. (e.g. R/1842/2014)"
                value={enrolmentFilter}
                onChange={(e) => setEnrolmentFilter(e.target.value)}
              />

              <select
                className="input text-sm"
                value={minExperience}
                onChange={(e) => setMinExperience(Number(e.target.value))}
                disabled={scope === "public"}
              >
                <option value={0}>Any Experience (Registered)</option>
                <option value={3}>3+ Years Experience</option>
                <option value={5}>5+ Years Experience</option>
                <option value={10}>10+ Years Experience</option>
              </select>

              <select
                className="input text-sm"
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value as any)}
                disabled={scope === "public"}
              >
                <option value="">Any Availability (Registered)</option>
                <option value="available">Available Now</option>
                <option value="limited">Limited Slots</option>
                <option value="unavailable">Currently Unavailable</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {me?.city && (
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useNearbyPref}
                    onChange={(e) => setUseNearbyPref(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Prioritize matches near {me.city}</span>
                </label>
              )}
              {scope !== "registered" && (
                <label className="inline-flex items-center gap-2 font-semibold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeOutdatedPublic}
                    onChange={(e) => setIncludeOutdatedPublic(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Show outdated external listings (&gt;180 days)</span>
                </label>
              )}
            </div>
          </div>

          {/* Specialization Filter Pills */}
          <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
              Specialization:
            </span>
            {POPULAR_PRACTICE_AREAS.map((area) => {
              const isSelected = (area === "All" && !practiceArea) || practiceArea === area;
              return (
                <button
                  key={area}
                  type="button"
                  onClick={() => setPracticeArea(area === "All" ? "" : area)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    isSelected
                      ? "bg-[#0f2342] text-white shadow-xs"
                      : "border border-slate-200 bg-white text-[#475569] hover:bg-[#f2f4f8]"
                  }`}
                >
                  {area}
                </button>
              );
            })}

            {(city || stateFilter || courtFilter || enrolmentFilter || availabilityFilter || practiceArea || searchQuery || minExperience > 0) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setStateFilter("");
                  setCity("");
                  setCourtFilter("");
                  setEnrolmentFilter("");
                  setPracticeArea("");
                  setAvailabilityFilter("");
                  setMinExperience(0);
                }}
                className="ml-auto text-xs font-bold text-red-600 hover:underline"
              >
                Clear Filters
              </button>
            )}
          </div>
        </section>

        {scope !== "public" && (
          <>
            {/* Directory Results Header — Section A: Registered Verified KanoonKOSH Advocates */}
            <section className="mt-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="section-label">SECTION A · REGISTERED KANOONKOSH ADVOCATES</p>
                <h2 className="mt-1 text-2xl font-black text-[#081a33]">Verified Chamber Members</h2>
              </div>

              <p className="text-xs sm:text-sm font-semibold text-slate-500">
                {results === undefined
                  ? "Loading verified advocates..."
                  : `${results.length} verified advocate${results.length === 1 ? "" : "s"} listed`}
              </p>
            </section>

            {/* Loading Skeleton */}
            {results === undefined && (
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {[1, 2].map((i) => (
                  <div key={i} className="kanoon-card animate-pulse p-6">
                    <div className="flex gap-4">
                      <div className="h-12 w-12 rounded-2xl bg-slate-200" />
                      <div className="flex-1">
                        <div className="h-4 w-40 rounded bg-slate-200 mb-2" />
                        <div className="h-3 w-56 rounded bg-slate-100" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

        {/* Advocate Cards */}
        {pagedResults && pagedResults.length > 0 && (
          <>
          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            {pagedResults.map((profile: any) => {
              const isSaved = savedIds.has(profile._id);
              return (
                <article key={profile._id} className="kanoon-card group flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {profile.photoUrl ? (
                          <img
                            src={profile.photoUrl}
                            alt={profile.displayName}
                            className="h-12 w-12 rounded-2xl object-cover border border-slate-200 shadow-md transition-transform duration-200 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#081a33] text-base font-black text-white shadow-md transition-transform duration-200 group-hover:scale-105">
                            {profile.displayName?.charAt(0)?.toUpperCase() || "A"}
                          </div>
                        )}
                        <div>
                          <h3 className="text-base font-black text-[#081a33] transition group-hover:text-[#3157d5]">
                            {profile.displayName}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {profile.professionalTitle || "Advocate"} ·{" "}
                            {profile.yearsOfExperience ?? 0} yrs exp
                            {profile.casesHandledCount ? ` · ${profile.casesHandledCount}+ cases` : ""}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                            <span className="flex items-center gap-1">
                              <MapPin size={11} className="text-[#3157d5]" />
                              {profile.city || "Pan-India"}
                            </span>
                            {profile.ratingAvg && (
                              <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                                <Star size={11} className="fill-amber-400 text-amber-500" />
                                {profile.ratingAvg} ({profile.reviewCount})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {profile.verified && (
                          <span className="badge-success text-[10px] font-bold flex items-center gap-1">
                            <ShieldCheck size={12} /> Verified Chamber
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            profile.availabilityStatus === "unavailable"
                              ? "bg-slate-100 text-slate-600"
                              : profile.availabilityStatus === "limited"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {profile.availabilityStatus === "unavailable"
                            ? "Unavailable"
                            : profile.availabilityStatus === "limited"
                              ? "Limited Slots"
                              : "Available"}
                        </span>
                      </div>
                    </div>

                    {profile.bciEnrolmentNo && (
                      <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-1.5 text-[11px] text-slate-600">
                        <span className="font-bold text-slate-700">BCI:</span> {profile.bciEnrolmentNo}
                        {profile.stateBarCouncil ? ` · ${profile.stateBarCouncil}` : ""}
                      </div>
                    )}

                    {profile.bio && (
                      <p className="mt-2.5 text-xs text-slate-600 line-clamp-2">{profile.bio}</p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {profile.practiceAreas?.map((area: string) => (
                        <span key={area} className="badge text-[10px] font-semibold">
                          {area}
                        </span>
                      ))}
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Languages</p>
                        <p className="font-bold text-slate-700 mt-0.5">
                          {profile.languages?.join(", ") || "English, Hindi"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Consultation</p>
                        <p className="font-bold text-slate-700 mt-0.5">
                          {profile.feeRange || "Contact for fee"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex gap-2 border-t border-slate-100 pt-3.5">
                    <button
                      type="button"
                      onClick={() => openModal(profile, "book")}
                      className="btn flex-1 text-xs py-2.5 flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <Calendar size={13} />
                      <span>Hire / Consult</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openModal(profile, "details")}
                      className="btn-ghost text-xs py-2.5 px-3"
                    >
                      Profile
                    </button>

                    {me?.accountType === "citizen" && (
                      <button
                        type="button"
                        onClick={() => void toggleSavedLawyer({ lawyerProfileId: profile._id })}
                        className={`btn-ghost text-xs py-2.5 px-3 ${
                          isSaved ? "border-amber-400 bg-amber-50 text-amber-700" : ""
                        }`}
                        title={isSaved ? "Remove from Saved Lawyers" : "Save Lawyer"}
                      >
                        <Bookmark size={14} />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between rounded-xl border border-[#d8d5ce] bg-white px-4 py-3 text-xs">
              <span className="font-semibold text-[#4a4945]">
                Page {safePage} of {totalPages} ({results?.length ?? 0} verified advocates)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn-outline py-1.5 px-3 text-xs disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="btn-outline py-1.5 px-3 text-xs disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
          </>
        )}

        {/* Empty State for Section A */}
        {results && results.length === 0 && (
          <div className="kanoon-card mt-6 text-center py-12">
            <Scale size={32} className="mx-auto text-slate-300" />
            <h3 className="mt-3 text-base font-black text-[#081a33]">
              {hasActiveDirectoryFilters
                ? "No Registered Verified Advocates Matched"
                : "No advocates have registered on KanoonKOSH yet."}
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
              {hasActiveDirectoryFilters
                ? "Try relaxing your city, state, specialization, or court filters above."
                : "Verified Bar Council advocates appear here only after completing registration, Bar verification, and directory consent."}
            </p>
          </div>
        )}
          </>
        )}

        {/* SECTION B: Publicly Discovered Advocates (Strictly Separate Read-Only Directory) */}
        {scope !== "registered" && (
          <section className="mt-10 space-y-5">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
                  SECTION B · PUBLICLY DISCOVERED ADVOCATES (EXTERNAL DIRECTORIES)
                </p>
                <h2 className="mt-1 text-2xl font-black text-[#081a33]">
                  Public Advocate Directory
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => openCorrectionModal(null, "correction")}
                  className="text-xs font-bold text-[#3157d5] hover:underline flex items-center gap-1"
                >
                  <FileEdit size={13} />
                  <span>Request Profile Correction / Removal</span>
                </button>
                <p className="text-xs font-semibold text-slate-500">
                  {publicResults === undefined
                    ? "Loading public records..."
                    : `${publicResults.length} external record${publicResults.length === 1 ? "" : "s"}`}
                </p>
              </div>
            </div>

            {/* Strict Functional Separation & Non-Endorsement Disclosure */}
            <div className="rounded-2xl border border-slate-300 bg-slate-100/90 p-4 text-xs text-slate-700 flex items-start gap-3">
              <Globe size={18} className="text-slate-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-black text-[#081a33]">
                  Informational Public Directory Notice — Strictly Unaffiliated &amp; Non-Bookable
                </p>
                <p className="leading-relaxed">
                  Advocates listed below come from attributed public court rosters and State Bar directories. They are <strong>not registered on KanoonKOSH</strong>, carry <strong>no KanoonKOSH verification badge or endorsement</strong>, display no platform ratings or availability claims, and <strong>cannot be booked or messaged via KanoonKOSH</strong>. Use the original listing link or public office contact below to connect externally.
                </p>
              </div>
            </div>

            {publicResults && publicResults.length > 0 ? (
              <div className="grid gap-5 sm:grid-cols-2">
                {publicResults.map((rec: any) => (
                  <article
                    key={rec._id}
                    className="rounded-2xl border border-slate-200 border-l-4 border-l-slate-400 bg-white p-5 shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-black text-[#081a33]">{rec.fullName}</h3>
                          <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                            <MapPin size={11} className="text-slate-400" />
                            <span>
                              {rec.city}, {rec.state}
                            </span>
                          </p>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                            External Public Listing
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              rec.reliabilityTier === "high"
                                ? "bg-blue-50 text-blue-700"
                                : rec.reliabilityTier === "medium"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            Source Reliability: {rec.reliabilityTier} ({rec.reliabilityScore}%)
                          </span>
                        </div>
                      </div>

                      {rec.isOutdated && (
                        <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                          <AlertTriangle size={12} />
                          <span>Potentially Outdated (&gt;180 days since last source refresh)</span>
                        </div>
                      )}

                      {rec.enrolmentNo && (
                        <p className="mt-2.5 text-[11px] text-slate-600">
                          <span className="font-bold">Public Enrolment No.:</span> {rec.enrolmentNo}
                        </p>
                      )}

                      {rec.courts?.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {rec.courts.map((c: string) => (
                            <span
                              key={c}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      )}

                      {rec.practiceAreas?.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {rec.practiceAreas.map((area: string) => (
                            <span key={area} className="badge text-[10px]">
                              {area}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
                        {rec.publicAddress && (
                          <p>
                            <span className="font-bold text-slate-700">Public Chamber:</span> {rec.publicAddress}
                          </p>
                        )}
                        {rec.publicPhone && (
                          <p className="flex items-center gap-1">
                            <Phone size={11} className="text-slate-400" />
                            <span>{rec.publicPhone}</span>
                          </p>
                        )}
                        <p className="text-[10px] text-slate-500">
                          <span className="font-bold">Source Attribution:</span> {rec.sourceName} · Last updated{" "}
                          {new Date(rec.lastUpdatedAt).toLocaleDateString("en-IN")}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                      <a
                        href={rec.originalListingUrl || rec.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-outline flex-1 py-2 text-xs flex items-center justify-center gap-1"
                      >
                        <ExternalLink size={12} />
                        <span>Original Public Listing</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => setSelectedPublicListing(rec)}
                        className="btn-ghost py-2 px-3 text-xs"
                      >
                        Source Info
                      </button>
                      <button
                        type="button"
                        onClick={() => openCorrectionModal(rec, "correction")}
                        className="btn-ghost py-2 px-3 text-xs text-slate-600"
                        title="Request Correction or Removal"
                      >
                        Correct / Remove
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : publicResults && publicResults.length === 0 ? (
              <div className="kanoon-card text-center py-10">
                <Globe size={30} className="mx-auto text-slate-300" />
                <h3 className="mt-3 text-base font-black text-[#081a33]">
                  No External Public Directory Records Loaded
                </h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                  Adjust filters or await Administrator public directory ingestion.
                </p>
              </div>
            ) : null}
          </section>
        )}

        <p className="mx-auto mt-10 max-w-2xl text-center text-xs text-slate-500 leading-relaxed">
          <strong>BCI Compliance &amp; Separation Notice:</strong> In accordance with Bar Council of India Rule 36, KanoonKOSH listings are neutral and non-promotional. Registered Verified Advocates undergo document + Bar roll verification; Publicly Discovered Advocates are strictly read-only informational references from attributed public directories with zero endorsement, booking, or ratings on KanoonKOSH.
        </p>
        </div>
      </main>

      {/* Profile & Booking Modal */}
      {selectedAdvocate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-7 max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setSelectedAdvocate(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X size={20} />
            </button>

            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              {selectedAdvocate.photoUrl ? (
                <img
                  src={selectedAdvocate.photoUrl}
                  alt={selectedAdvocate.displayName}
                  className="h-14 w-14 rounded-2xl object-cover border border-slate-200"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#081a33] text-lg font-black text-white">
                  {selectedAdvocate.displayName?.charAt(0) || "A"}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-[#081a33]">
                    {selectedAdvocate.displayName}
                  </h3>
                  {selectedAdvocate.verified && (
                    <span className="badge-success text-[10px]">Verified Chamber Member</span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {selectedAdvocate.professionalTitle || "Advocate"} ·{" "}
                  {selectedAdvocate.city || "India"} ·{" "}
                  {selectedAdvocate.yearsOfExperience ?? 0} yrs exp
                  {selectedAdvocate.casesHandledCount ? ` · ${selectedAdvocate.casesHandledCount}+ cases` : ""}
                </p>
              </div>
            </div>

            {modalMode === "details" ? (
              <div className="mt-4 space-y-4 text-xs">
                {selectedAdvocate.bio && (
                  <div>
                    <p className="label">Professional Biography</p>
                    <p className="text-slate-700 leading-relaxed">{selectedAdvocate.bio}</p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-3.5 border border-slate-100">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">Bar Council No.</p>
                    <p className="font-bold text-slate-800 mt-0.5">
                      {selectedAdvocate.bciEnrolmentNo || "Verified"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">State Bar Council</p>
                    <p className="font-bold text-slate-800 mt-0.5">
                      {selectedAdvocate.stateBarCouncil || "State Bar Register"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">Availability</p>
                    <p className="font-bold text-slate-800 mt-0.5">
                      {selectedAdvocate.availability || "By Appointment"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">Consultation Charges</p>
                    <p className="font-bold text-slate-800 mt-0.5">
                      {selectedAdvocate.feeRange || "On Request"}
                    </p>
                  </div>
                  {selectedAdvocate.phone && (
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Contact Phone</p>
                      <p className="font-bold text-slate-800 mt-0.5">{selectedAdvocate.phone}</p>
                    </div>
                  )}
                  {selectedAdvocate.officeAddress && (
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Chamber Address</p>
                      <p className="font-bold text-slate-800 mt-0.5">{selectedAdvocate.officeAddress}</p>
                    </div>
                  )}
                </div>

                {selectedAdvocate.qualifications?.length > 0 && (
                  <div>
                    <p className="label flex items-center gap-1">
                      <GraduationCap size={13} className="text-blue-600" /> Qualifications
                    </p>
                    <p className="font-semibold text-slate-700">
                      {selectedAdvocate.qualifications.join(" · ")}
                    </p>
                  </div>
                )}

                {selectedAdvocate.courtAdmissions?.length > 0 && (
                  <div>
                    <p className="label">Courts &amp; Jurisdictions</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedAdvocate.courtAdmissions.map((c: string) => (
                        <span key={c} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-slate-700">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="label">Specializations &amp; Practice Areas</p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedAdvocate.practiceAreas?.map((a: string) => (
                      <span key={a} className="badge text-[10px]">{a}</span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="label">Languages Known</p>
                  <p className="text-slate-700 font-semibold">
                    {selectedAdvocate.languages?.join(", ")}
                  </p>
                </div>

                {selectedAdvocate.notableCaseHistory?.length > 0 && (
                  <div>
                    <p className="label">Cases Handled &amp; Case History</p>
                    <ul className="space-y-1 text-slate-700">
                      {selectedAdvocate.notableCaseHistory.map((h: string, idx: number) => (
                        <li key={idx} className="rounded-lg bg-slate-50 px-2.5 py-1.5 border border-slate-100">
                          • {h}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div>
                  <p className="label flex items-center justify-between">
                    <span>Client Reviews &amp; Ratings</span>
                    {selectedAdvocate.ratingAvg && (
                      <span className="inline-flex items-center gap-1 text-amber-600 font-bold">
                        <Star size={12} className="fill-amber-400 text-amber-500" />
                        {selectedAdvocate.ratingAvg} / 5 ({selectedAdvocate.reviewCount})
                      </span>
                    )}
                  </p>
                  {selectedReviews && selectedReviews.length > 0 ? (
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                      {selectedReviews.map((rev: any) => (
                        <div key={rev._id} className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-800">{rev.citizenName}</span>
                            <span className="text-[11px] font-bold text-amber-600">
                              {"★".repeat(rev.rating)}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-600">{rev.comment}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      No client reviews submitted yet. Verified clients can rate after booking a consultation.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalMode("book")}
                    className="btn-primary flex-1 py-2.5 text-xs"
                  >
                    Send Consultation / Hiring Request
                  </button>
                  {me && (
                    <button
                      type="button"
                      onClick={() => {
                        setReportOpen((v) => !v);
                        setReportMsg("");
                      }}
                      className="btn-outline py-2.5 px-3 text-xs text-rose-700 border-rose-200"
                    >
                      Report Concern
                    </button>
                  )}
                </div>

                {reportOpen && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 space-y-2 text-xs">
                    <p className="font-bold text-rose-900">
                      Report Impersonation or Credential Discrepancy
                    </p>
                    <select
                      className="input text-xs bg-white"
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                    >
                      <option>Suspected Impersonation / Wrong Identity</option>
                      <option>Incorrect Bar Council Enrolment Number</option>
                      <option>Suspended / Inactive Practice Status</option>
                      <option>Misleading Qualification / Photo</option>
                    </select>
                    <textarea
                      rows={2}
                      className="input text-xs bg-white"
                      placeholder="Provide details or official reference for our Trust & Verification team..."
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                    />
                    {reportMsg && (
                      <p className="font-semibold text-emerald-700">{reportMsg}</p>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        if (!reportDetails.trim()) return;
                        await reportImpersonation({
                          lawyerProfileId: selectedAdvocate._id,
                          reason: reportReason,
                          details: reportDetails,
                        });
                        setReportDetails("");
                        setReportMsg("Report submitted to KanoonKOSH Continuous Monitoring.");
                      }}
                      className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                    >
                      Submit Confidential Report
                    </button>
                  </div>
                )}
              </div>
            ) : !me ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-xs sm:text-sm text-slate-600">
                  Please sign in with your <strong>Client / User account</strong> to send a consultation or hiring request and track it in your dashboard.
                </p>
                <div className="flex justify-center gap-2 pt-2">
                  <Link href="/login?role=citizen" className="btn-primary text-xs px-5 py-2.5">
                    Client Login
                  </Link>
                  <Link href="/signup?role=citizen" className="btn-outline text-xs px-5 py-2.5">
                    Create Client Account
                  </Link>
                </div>
              </div>
            ) : me.accountType !== "citizen" ? (
              <div className="py-6 text-center space-y-3">
                <AlertCircle size={28} className="mx-auto text-amber-500" />
                <p className="text-xs sm:text-sm text-slate-600">
                  You are signed in as a Lawyer / Advocate. Only Client accounts can submit hiring or consultation requests.
                </p>
              </div>
            ) : !bookingSuccess ? (
              <form onSubmit={handleBookingSubmit} className="mt-4 space-y-3.5">
                <div>
                  <label className="label text-xs">Request Type</label>
                  <select
                    className="input text-xs"
                    value={requestType}
                    onChange={(e) => setRequestType(e.target.value as any)}
                  >
                    <option value="consultation">Consultation Request</option>
                    <option value="hiring">Legal Representation / Hiring Request</option>
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label text-xs">Your Full Name *</label>
                    <input
                      className="input text-xs"
                      required
                      value={bookingName}
                      onChange={(e) => setBookingName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label text-xs">Contact Phone *</label>
                    <input
                      className="input text-xs"
                      required
                      value={bookingContact}
                      onChange={(e) => setBookingContact(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="label text-xs">Preferred Date *</label>
                  <input
                    type="date"
                    className="input text-xs"
                    required
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                  />
                </div>

                <div>
                  <label className="label text-xs">Matter Subject *</label>
                  <input
                    className="input text-xs"
                    required
                    placeholder="e.g. Tenancy Eviction Notice Reply"
                    value={bookingSubject}
                    onChange={(e) => setBookingSubject(e.target.value)}
                  />
                </div>

                <div>
                  <label className="label text-xs">Brief Facts</label>
                  <textarea
                    rows={3}
                    className="input text-xs"
                    placeholder="Describe your legal issue briefly..."
                    value={bookingMessage}
                    onChange={(e) => setBookingMessage(e.target.value)}
                  />
                </div>

                {bookingError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                    {bookingError}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button type="submit" disabled={bookingBusy} className="btn flex-1 text-xs py-2.5">
                    {bookingBusy ? "Sending..." : "Submit Request"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalMode("details")}
                    className="btn-ghost text-xs py-2.5"
                  >
                    Back
                  </button>
                </div>
              </form>
            ) : (
              <div className="py-8 text-center space-y-3">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <CheckCircle2 size={32} />
                </div>
                <h3 className="text-base font-black text-[#081a33]">Request Submitted!</h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Your {requestType} request has been saved and routed to {selectedAdvocate.displayName}. Track its status in your User Dashboard.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* External Public Listing Read-Only Source Detail Modal */}
      {selectedPublicListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <button
              type="button"
              onClick={() => setSelectedPublicListing(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X size={20} />
            </button>

            <div>
              <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                External Public Listing · Non-Affiliated
              </span>
              <h3 className="mt-2 text-lg font-black text-[#081a33]">{selectedPublicListing.fullName}</h3>
              <p className="text-xs text-slate-500">
                {selectedPublicListing.city}, {selectedPublicListing.state}
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900 leading-relaxed">
              This advocate is <strong>not registered on KanoonKOSH</strong>. In-app consultation booking, chat, and reviews are disabled to preserve strict functional separation. Please verify details directly at the attributed public source before contacting externally.
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-3.5 border border-slate-100 text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Attributed Source</p>
                <p className="font-bold text-slate-800 mt-0.5">{selectedPublicListing.sourceName}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Source Reliability</p>
                <p className="font-bold text-slate-800 mt-0.5 capitalize">
                  {selectedPublicListing.reliabilityTier} ({selectedPublicListing.reliabilityScore}%)
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Last Updated</p>
                <p className="font-bold text-slate-800 mt-0.5">
                  {new Date(selectedPublicListing.lastUpdatedAt).toLocaleDateString("en-IN")}
                  {selectedPublicListing.isOutdated ? " (Outdated)" : ""}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Public Enrolment No.</p>
                <p className="font-bold text-slate-800 mt-0.5">
                  {selectedPublicListing.enrolmentNo || "Not published"}
                </p>
              </div>
              {selectedPublicListing.publicAddress && (
                <div className="col-span-2">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Public Office Address</p>
                  <p className="font-semibold text-slate-800 mt-0.5">{selectedPublicListing.publicAddress}</p>
                </div>
              )}
              {(selectedPublicListing.publicPhone || selectedPublicListing.publicEmail) && (
                <div className="col-span-2">
                  <p className="text-[10px] font-bold uppercase text-slate-400">External Contact</p>
                  <p className="font-semibold text-slate-800 mt-0.5">
                    {[selectedPublicListing.publicPhone, selectedPublicListing.publicEmail]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <a
                href={selectedPublicListing.originalListingUrl || selectedPublicListing.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary flex-1 py-2.5 text-xs flex items-center justify-center gap-1.5"
              >
                <ExternalLink size={13} />
                <span>Open Original Source Record</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  const target = selectedPublicListing;
                  setSelectedPublicListing(null);
                  openCorrectionModal(target, "removal");
                }}
                className="btn-outline py-2.5 px-3 text-xs text-rose-700 border-rose-200"
              >
                Request Correction / Removal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Public Listing Correction & Removal Request Modal */}
      {corrOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <button
              type="button"
              onClick={() => setCorrOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X size={20} />
            </button>

            <div>
              <h3 className="text-lg font-black text-[#081a33]">
                Public Listing Correction / Removal Request
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Advocates or representatives may request updates or complete opt-out removal of an external directory listing.
              </p>
            </div>

            <form onSubmit={handleCorrectionSubmit} className="space-y-3 text-xs">
              <div>
                <label className="label text-xs">Request Type</label>
                <select
                  className="input text-xs"
                  value={corrType}
                  onChange={(e) => setCorrType(e.target.value as any)}
                >
                  <option value="correction">Update / Correct Public Particulars</option>
                  <option value="removal">Remove External Public Listing (Opt-Out)</option>
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  className="input text-xs"
                  placeholder="Advocate Full Name *"
                  value={corrName}
                  onChange={(e) => setCorrName(e.target.value)}
                />
                <input
                  className="input text-xs"
                  placeholder="Enrolment No. (if applicable)"
                  value={corrEnrol}
                  onChange={(e) => setCorrEnrol(e.target.value)}
                />
                <input
                  required
                  type="email"
                  className="input text-xs"
                  placeholder="Your Contact Email *"
                  value={corrEmail}
                  onChange={(e) => setCorrEmail(e.target.value)}
                />
                <input
                  className="input text-xs"
                  placeholder="Phone (optional)"
                  value={corrPhone}
                  onChange={(e) => setCorrPhone(e.target.value)}
                />
              </div>
              <textarea
                required={corrType === "correction"}
                rows={2}
                className="input text-xs"
                placeholder={
                  corrType === "removal"
                    ? "Confirm removal scope (e.g. remove entire external record)..."
                    : "Specify exact corrected office address, courts, phone, or city..."
                }
                value={corrChanges}
                onChange={(e) => setCorrChanges(e.target.value)}
              />
              <textarea
                required
                rows={2}
                className="input text-xs"
                placeholder="Reason for correction or removal request *"
                value={corrReason}
                onChange={(e) => setCorrReason(e.target.value)}
              />

              {corrFeedback && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800">
                  {corrFeedback}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={corrBusy} className="btn-primary flex-1 py-2.5 text-xs">
                  {corrBusy ? "Submitting..." : "Submit Governance Request"}
                </button>
                <button type="button" onClick={() => setCorrOpen(false)} className="btn-ghost py-2.5 text-xs">
                  Close
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
