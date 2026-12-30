"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import RoleGuard from "@/components/RoleGuard";
import WorkspaceShell from "@/components/WorkspaceShell";
import { useLanguage } from "@/components/LanguageProvider";
import { getAdvocateWorkspaceNav } from "@/lib/workspaceNav";
import {
  Users,
  Phone,
  Calendar,
  MapPin,
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  Copy,
  Check,
  Briefcase,
  AlertCircle,
} from "lucide-react";

const CATEGORY_LABEL: Record<string, string> = {
  motor_vehicle: "Motor Vehicle Accident / MACT",
  consumer: "Consumer Rights & Dispute",
  property: "Property & Tenancy",
  other: "General Legal Inquiry",
};

export default function LeadsPage() {
  const { t } = useLanguage();
  return (
    <RoleGuard requiredRole="advocate">
      <WorkspaceShell
        variant="advocate"
        roleLabel="Advocate Chambers"
        workspaceTitle="Consented Citizen Leads"
        workspaceSubtitle="Citizens who explicitly requested legal guidance and consented to share their intake summary"
        navItems={getAdvocateWorkspaceNav(t)}
        activeId="leads"
      >
        <Leads />
      </WorkspaceShell>
    </RoleGuard>
  );
}

function Leads() {
  const leads = useQuery(api.chat.leads, {});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  function copyPhone(id: string, text: string) {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3157d5] hover:underline"
            >
              <ArrowLeft size={14} />
              <span>Back to Workspace</span>
            </Link>
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black text-[#081a33]">
            Consented Citizen Inquiries
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Citizens who used the KanoonKOSH Assistant and explicitly consented to be contacted by verified advocates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="badge-success text-xs font-bold flex items-center gap-1">
            <ShieldCheck size={14} /> DPDP Act Compliant
          </span>
          <span className="badge text-xs font-bold">
            {leads ? `${leads.length} Active Lead${leads.length === 1 ? "" : "s"}` : "Loading..."}
          </span>
        </div>
      </div>

      {/* Compliance / Privacy notice */}
      <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-xs text-blue-900">
        <p className="font-bold flex items-center gap-1.5">
          <ShieldCheck size={16} className="text-[#3157d5]" />
          Verified Lead Handover Protocol:
        </p>
        <p className="mt-1 leading-relaxed text-blue-800">
          In compliance with Bar Council of India non-solicitation rules and digital privacy norms, these leads represent voluntary citizen inquiries where the individual explicitly requested to be contacted by an advocate for assistance with their legal matter.
        </p>
      </div>

      {/* Loading Skeleton */}
      {leads === undefined && (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="card animate-pulse p-6">
              <div className="h-4 w-32 rounded bg-slate-200 mb-3" />
              <div className="h-6 w-3/4 rounded bg-slate-200 mb-2" />
              <div className="h-4 w-full rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {leads && leads.length === 0 && (
        <div className="card text-center py-16">
          <Users size={36} className="mx-auto mb-3 text-slate-300" />
          <h3 className="text-base font-bold text-slate-700">No Consented Leads Yet</h3>
          <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
            When citizens use the Citizen Legal Assistant and grant consent to connect with an advocate, their contact information and redacted issue summary will appear here.
          </p>
          <Link href="/citizen" className="btn-ghost mt-5 text-xs">
            Test the Citizen Assistant Flow →
          </Link>
        </div>
      )}

      {/* Leads Grid */}
      <div className="grid gap-5 md:grid-cols-2">
        {leads?.map((lead: any) => (
          <div
            key={lead._id}
            className="card flex flex-col justify-between border-slate-200/90 shadow-sm transition hover:shadow-md"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <span className="badge-gold text-[10px] font-bold">
                  {CATEGORY_LABEL[lead.category] ?? lead.category}
                </span>

                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  {lead.location && (
                    <span className="flex items-center gap-1 font-semibold text-slate-600">
                      <MapPin size={12} className="text-[#3157d5]" />
                      {lead.location}
                    </span>
                  )}
                  <span>·</span>
                  <span className="flex items-center gap-1">
                    <Calendar size={12} />
                    {new Date(lead.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Citizen Legal Query Summary
                </p>
                <p className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-700">
                  {lead.summary}
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Client Name
                  </p>
                  <p className="text-sm font-black text-[#081a33]">
                    {lead.contactName || "Citizen Contact"}
                  </p>
                </div>

                {lead.contactPhone && (
                  <button
                    type="button"
                    onClick={() => copyPhone(lead._id, lead.contactPhone)}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                    title="Copy phone"
                  >
                    {copiedId === lead._id ? (
                      <>
                        <Check size={13} className="text-emerald-600" />
                        <span className="text-emerald-600">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {lead.contactPhone && (
                <div className="mt-3 flex items-center gap-2 border-t border-slate-200/60 pt-3">
                  <a
                    href={`tel:${lead.contactPhone}`}
                    className="btn w-full text-xs py-2 flex items-center justify-center gap-2"
                  >
                    <Phone size={14} />
                    <span>Call Client: {lead.contactPhone}</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}