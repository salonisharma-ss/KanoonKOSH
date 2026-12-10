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
  Sparkles,
  Bookmark,
  Clock,
  Landmark,
  Briefcase,
  AlertCircle,
  Star,
  GraduationCap,
} from "lucide-react";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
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

export default function MarketplacePage() {
  const { t } = useLanguage();
  const me = useQuery(api.accounts.me);
  const savedLawyers = useQuery(api.marketplace.listSavedLawyers);

  const [searchQuery, setSearchQuery] = useState("");
  const [city, setCity] = useState("");
  const [practiceArea, setPracticeArea] = useState("");
  const [minExperience, setMinExperience] = useState(0);

  const [selectedAdvocate, setSelectedAdvocate] = useState<any | null>(null);
  const [modalMode, setModalMode] = useState<"details" | "book">("details");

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

  const seed = useMutation(api.marketplace.seedSampleLawyers);
  const requestBooking = useMutation(api.marketplace.requestBooking);
  const toggleSavedLawyer = useMutation(api.marketplace.toggleSavedLawyer);
  const reportImpersonation = useMutation(api.barVerification.reportImpersonation);

  const results = useQuery(api.marketplace.searchDirectory, {
    searchQuery: searchQuery.trim() || undefined,
    city: city.trim() || undefined,
    practiceArea: practiceArea && practiceArea !== "All" ? practiceArea : undefined,
    minExperience: minExperience > 0 ? minExperience : undefined,
  });

  const selectedReviews = useQuery(
    api.marketplace.getLawyerReviews,
    selectedAdvocate?._id ? { lawyerProfileId: selectedAdvocate._id } : "skip",
  );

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
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-[#081a33]">
      <Nav />

      <main className="page-container flex-1 py-8">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-[#081a33] p-6 text-white shadow-2xl sm:p-10">
          <Image
            src="/images/photo-1589578527966-fdac0f44566c.avif"
            alt="Verified Advocate Network"
            fill
            priority
            className="object-cover opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#081a33] via-[#081a33]/80 to-transparent" />

          <div className="relative max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1 text-xs font-bold text-amber-300 backdrop-blur-md">
              <Award size={14} />
              <span>NyayaSetu Lawyer Chamber · Verified Advocates Only</span>
            </div>

            <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
              {t.pages.marketplaceHeroTitle}
            </h1>

            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-slate-300">
              Explore Bar Council–verified advocates in the Lawyer Chamber. Review qualifications, court admissions, cases handled, client ratings, consultation charges, and availability before connecting.
            </p>
          </div>
        </section>

        {/* Search & Filter Bar */}
        <section className="kanoon-card mt-6 space-y-4">
          <div className="flex items-center gap-2">
            <Search size={18} className="text-[#3157d5]" />
            <h2 className="text-sm font-black text-[#081a33]">Explore Verified Lawyer Chamber</h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              className="input text-xs sm:text-sm"
              placeholder="Search name, court, or keywords..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            <div className="relative">
              <MapPin
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                className="input !pl-10 text-xs sm:text-sm"
                placeholder="City (e.g. Delhi, Mumbai)"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <input
              className="input text-xs sm:text-sm"
              placeholder="Specialization (e.g. Property, Criminal)"
              value={practiceArea}
              onChange={(e) => setPracticeArea(e.target.value)}
            />

            <select
              className="input text-xs sm:text-sm"
              value={minExperience}
              onChange={(e) => setMinExperience(Number(e.target.value))}
            >
              <option value={0}>Any Experience</option>
              <option value={3}>3+ Years Experience</option>
              <option value={5}>5+ Years Experience</option>
              <option value={10}>10+ Years Experience</option>
            </select>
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
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all duration-150 ${
                    isSelected
                      ? "bg-[#081a33] text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {area}
                </button>
              );
            })}

            {(city || practiceArea || searchQuery || minExperience > 0) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setCity("");
                  setPracticeArea("");
                  setMinExperience(0);
                }}
                className="ml-auto text-xs font-bold text-red-600 hover:underline"
              >
                Clear Filters
              </button>
            )}
          </div>
        </section>

        {/* Directory Results Header */}
        <section className="mt-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="section-label">VERIFIED DIRECTORY</p>
            <h2 className="mt-1 text-2xl font-black text-[#081a33]">Available Legal Counsel</h2>
          </div>

          <p className="text-xs sm:text-sm font-semibold text-slate-500">
            {results === undefined
              ? "Loading advocates..."
              : `${results.length} verified advocate${results.length === 1 ? "" : "s"} listed`}
          </p>
        </section>

        {/* Loading Skeleton */}
        {results === undefined && (
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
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
        {results && results.length > 0 && (
          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            {results.map((profile: any) => {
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

                      {profile.verified && (
                        <span className="badge-success text-[10px] font-bold flex items-center gap-1 shrink-0">
                          <ShieldCheck size={12} /> Verified Chamber
                        </span>
                      )}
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
        )}

        {/* Empty State */}
        {results && results.length === 0 && (
          <div className="kanoon-card mt-6 text-center py-16">
            <Scale size={36} className="mx-auto text-slate-300" />
            <h3 className="mt-3 text-lg font-black text-[#081a33]">
              No Verified Advocates Found with Selected Filters
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
              Try changing the city or clearing the specialization, or load sample verified advocates for demonstration:
            </p>
            <button
              type="button"
              className="btn mt-5 text-xs py-2.5 px-5"
              onClick={() => void seed()}
            >
              <Sparkles size={14} className="mr-1.5 text-amber-300" />
              <span>Load Sample Advocates</span>
            </button>
          </div>
        )}

        <p className="mx-auto mt-10 max-w-xl text-center text-[11px] text-slate-400 leading-relaxed">
          <strong>BCI Compliance Notice:</strong> In accordance with Bar Council of India Rule 36, advocate listings are neutral and non-promotional. Unverified profiles are never displayed as verified counsel.
        </p>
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
                        setReportMsg("Report submitted to NyayaSetu Continuous Monitoring.");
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

      <Footer />
    </div>
  );
}
