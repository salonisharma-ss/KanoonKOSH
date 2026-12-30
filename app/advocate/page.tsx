"use client";

import { useMutation, useQuery } from "convex/react";
import {
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Sparkles,
  IndianRupee,
  Eye,
  Clock,
} from "lucide-react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import RoleGuard from "@/components/RoleGuard";
import WorkspaceShell from "@/components/WorkspaceShell";
import { useLanguage } from "@/components/LanguageProvider";
import { getAdvocateWorkspaceNav } from "@/lib/workspaceNav";

const practiceAreas = [
  "Motor Vehicle",
  "Consumer Dispute",
  "Property / Tenancy",
  "Family Law",
  "Criminal Law",
  "Employment",
  "Cyber Law",
  "Intellectual Property",
  "Corporate & Commercial",
  "Arbitration & Mediation",
];

const languages = [
  "English",
  "Hindi",
  "Tamil",
  "Telugu",
  "Kannada",
  "Marathi",
  "Bengali",
  "Gujarati",
  "Punjabi",
  "Malayalam",
];

export default function AdvocatePortalPage() {
  const { t } = useLanguage();
  return (
    <RoleGuard requiredRole="advocate">
      <WorkspaceShell
        variant="advocate"
        roleLabel="Advocate Chambers"
        workspaceTitle="Public Chamber Profile Editor"
        workspaceSubtitle="Maintain your verified directory profile, consultation availability, and languages"
        navItems={getAdvocateWorkspaceNav(t)}
        activeId="profile"
      >
        <AdvocateProfileForm />
      </WorkspaceShell>
    </RoleGuard>
  );
}

function AdvocateProfileForm() {
  const existing = useQuery(api.marketplace.myLawyerProfile);
  const upsert = useMutation(api.marketplace.upsertLawyerProfile);

  const [displayName, setDisplayName] = useState("");
  const [bciEnrolmentNo, setBciEnrolmentNo] = useState("");
  const [stateBarCouncil, setStateBarCouncil] = useState("");
  const [yearsOfExperience, setYearsOfExperience] = useState("0");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [feeRange, setFeeRange] = useState("");
  const [selectedPracticeAreas, setSelectedPracticeAreas] = useState<string[]>([
    "Motor Vehicle",
    "Consumer Dispute",
  ]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(["English", "Hindi"]);
  const [listed, setListed] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (existing) {
      setDisplayName(existing.displayName || "");
      setBciEnrolmentNo(existing.bciEnrolmentNo || "");
      setStateBarCouncil(existing.stateBarCouncil || "");
      setYearsOfExperience(String(existing.yearsOfExperience ?? 0));
      setBio(existing.bio || "");
      setCity(existing.city || "");
      setFeeRange(existing.feeRange || "");
      if (existing.practiceAreas?.length) setSelectedPracticeAreas(existing.practiceAreas);
      if (existing.languages?.length) setSelectedLanguages(existing.languages);
      setListed(existing.listed);
    }
  }, [existing]);

  function toggleValue(list: string[], value: string, setter: (next: string[]) => void) {
    if (list.includes(value)) {
      setter(list.filter((item) => item !== value));
    } else {
      setter([...list, value]);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);

    try {
      await upsert({
        displayName: displayName.trim() || "Advocate Profile",
        bciEnrolmentNo: bciEnrolmentNo.trim() || undefined,
        stateBarCouncil: stateBarCouncil.trim() || undefined,
        yearsOfExperience: Number(yearsOfExperience) || 0,
        bio: bio.trim() || undefined,
        practiceAreas: selectedPracticeAreas,
        languages: selectedLanguages,
        city: city.trim() || undefined,
        feeRange: feeRange.trim() || undefined,
        listed,
      });
      setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <p className="section-label">ADVOCATE ENROLMENT & PROFILE</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-black text-[#081a33]">
            Professional Details & Directory Settings
          </h1>
        </div>

        <Link
          href="/marketplace"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3157d5] hover:underline"
        >
          <span>View Public Directory →</span>
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Column: Profile Form (7 cols) */}
        <section className="card space-y-6 lg:col-span-7">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-[#3157d5]">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#081a33]">Credentials & Practice Info</h2>
              <p className="text-xs text-slate-500">
                Information will be indexed in the KanoonKOSH advocate discovery directory
              </p>
            </div>
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label className="label text-xs">Full Name with Professional Title</label>
              <input
                className="input text-xs sm:text-sm"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Adv. Rajesh Sharma"
                required
              />
            </div>

            <div>
              <label className="label text-xs">State Bar Council Enrolment Number</label>
              <input
                className="input text-xs sm:text-sm"
                value={bciEnrolmentNo}
                onChange={(e) => setBciEnrolmentNo(e.target.value)}
                placeholder="e.g. D/1420/2018 or MAH/4892/2021"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Used to verify active advocate status and display the &ldquo;Verified&rdquo; seal.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label text-xs">Primary Chamber City</label>
                <div className="relative">
                  <MapPin
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    className="input pl-9 text-xs sm:text-sm"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="New Delhi"
                  />
                </div>
              </div>

              <div>
                <label className="label text-xs">Initial Consultation Fee Range</label>
                <div className="relative">
                  <IndianRupee
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    className="input pl-9 text-xs sm:text-sm"
                    value={feeRange}
                    onChange={(e) => setFeeRange(e.target.value)}
                    placeholder="₹2,000 – ₹4,000"
                  />
                </div>
              </div>
            </div>

            {/* Practice Areas Multi-Select */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="label text-xs mb-0">Specialized Practice Areas</label>
                <span className="text-[11px] text-slate-400">
                  {selectedPracticeAreas.length} selected
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {practiceAreas.map((area) => {
                  const active = selectedPracticeAreas.includes(area);
                  return (
                    <button
                      type="button"
                      key={area}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-[#3157d5] bg-blue-50 text-[#3157d5] shadow-xs"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                      onClick={() =>
                        toggleValue(selectedPracticeAreas, area, setSelectedPracticeAreas)
                      }
                    >
                      {active ? `✓ ${area}` : area}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Languages Multi-Select */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="label text-xs mb-0">Languages Spoken with Clients</label>
                <span className="text-[11px] text-slate-400">
                  {selectedLanguages.length} selected
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {languages.map((lang) => {
                  const active = selectedLanguages.includes(lang);
                  return (
                    <button
                      type="button"
                      key={lang}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 shadow-xs"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                      onClick={() => toggleValue(selectedLanguages, lang, setSelectedLanguages)}
                    >
                      {active ? `✓ ${lang}` : lang}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Listing Visibility Switch */}
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <p className="text-sm font-bold text-[#081a33]">Public Directory Listing</p>
                <p className="text-xs text-slate-500">
                  Make your profile discoverable to citizens searching for legal counsel
                </p>
              </div>
              <button
                type="button"
                onClick={() => setListed((v) => !v)}
                className={`relative h-7 w-12 rounded-full transition ${
                  listed ? "bg-emerald-600" : "bg-slate-300"
                }`}
                aria-label="Toggle directory listing"
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition ${
                    listed ? "left-6" : "left-1"
                  }`}
                />
              </button>
            </div>

            <button type="submit" className="btn w-full py-3 text-xs sm:text-sm" disabled={saving}>
              {saving ? "Saving Verified Profile..." : "Save & Update Advocate Profile"}
            </button>

            {saved && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs sm:text-sm font-semibold text-emerald-800 animate-in fade-in">
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                <span>
                  Your profile has been saved successfully and is now active in the directory!
                </span>
              </div>
            )}
          </form>
        </section>

        {/* Right Column: Live Marketplace Card Preview (5 cols) */}
        <aside className="space-y-6 lg:col-span-5">
          <div className="card space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Eye size={17} className="text-[#3157d5]" />
              <h3 className="text-sm font-bold text-[#081a33]">Live Marketplace Card Preview</h3>
            </div>
            <p className="text-xs text-slate-500">
              This is how your verified profile card appears to citizens browsing the directory:
            </p>

            {/* Simulated Live Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0f2342] text-lg font-bold text-white">
                    {displayName.trim() ? displayName.charAt(0).toUpperCase() : "A"}
                  </div>
                  <div>
                    <h4 className="text-base font-black text-[#081a33]">
                      {displayName.trim() || "Adv. Your Name"}
                    </h4>
                    <p className="flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                      <MapPin size={11} className="text-[#3157d5]" />
                      <span>{city.trim() || "Location"}</span>
                    </p>
                  </div>
                </div>

                {existing?.verified ? (
                  <span className="badge-success text-[10px] font-bold flex items-center gap-1">
                    <ShieldCheck size={11} /> Verified
                  </span>
                ) : (
                  <span className="badge-gold text-[10px] font-bold flex items-center gap-1">
                    <Clock size={11} /> Pending Review
                  </span>
                )}
              </div>

              {bciEnrolmentNo.trim() && (
                <div className="rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 border border-slate-100">
                  <span className="font-semibold text-slate-700">BCI:</span> {bciEnrolmentNo}
                </div>
              )}

              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Practice Areas
                </p>
                <div className="flex flex-wrap gap-1">
                  {selectedPracticeAreas.slice(0, 3).map((a) => (
                    <span key={a} className="badge text-[10px]">
                      {a}
                    </span>
                  ))}
                  {selectedPracticeAreas.length > 3 && (
                    <span className="text-[10px] text-slate-400 font-semibold self-center">
                      +{selectedPracticeAreas.length - 3} more
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-[11px]">
                <div>
                  <p className="text-slate-400 font-semibold">Languages</p>
                  <p className="font-bold text-slate-700 mt-0.5">
                    {selectedLanguages.join(", ") || "English"}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 font-semibold">Fee Range</p>
                  <p className="font-bold text-slate-700 mt-0.5">
                    {feeRange.trim() || "Contact for fee"}
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  className="btn w-full text-xs py-2 pointer-events-none opacity-80"
                >
                  Request Consultation (Preview)
                </button>
              </div>
            </div>
          </div>

          {/* Compliance & Standards Card */}
          <div className="kanoon-card-subtle space-y-2.5">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-[#b45309]" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0f2342]">
                Ethical Standard
              </h4>
            </div>
            <p className="text-xs leading-relaxed text-[#475569]">
              Profiles are listed in strict compliance with Section 36 of the Bar Council of India Rules. Listings are non-promotional and meant solely to facilitate access to justice.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
