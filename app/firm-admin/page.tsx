"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import RoleGuard from "@/components/RoleGuard";
import FirmAdminPanel from "@/components/dashboards/FirmAdminPanel";
import WorkspaceShell from "@/components/WorkspaceShell";
import { useLanguage } from "@/components/LanguageProvider";
import { getAdvocateWorkspaceNav } from "@/lib/workspaceNav";
import { api } from "@/convex/_generated/api";

export default function FirmAdminPage() {
  const { t } = useLanguage();
  return (
    <RoleGuard requiredRole="advocate">
      <WorkspaceShell
        variant="advocate"
        roleLabel="Law Firm Admin"
        workspaceTitle="Law Firm Operations Console"
        workspaceSubtitle="Manage advocates, assign matters & tasks, govern firm documents, and audit compliance"
        navItems={getAdvocateWorkspaceNav(t, { isFirmAdmin: true })}
        activeId="firm-admin"
      >
        <FirmAdminLoader />
      </WorkspaceShell>
    </RoleGuard>
  );
}

function FirmAdminLoader() {
  const me = useQuery(api.firms.me);
  if (me === undefined) {
    return (
      <div className="card max-w-lg mx-auto p-8 text-center text-xs text-slate-500">
        Loading Law Firm Operations Console…
      </div>
    );
  }
  if (!me?.firmId || me.role !== "firm_admin") {
    return (
      <div className="card max-w-lg mx-auto p-8 text-center space-y-3">
        <h1 className="text-lg font-black text-[#081a33]">Firm Admin Access Required</h1>
        <p className="text-xs text-slate-600">
          Only Law Firm Administrators can access the multi-advocate firm console.
        </p>
        <Link href="/dashboard" className="btn-primary text-xs inline-block">
          Return to Advocate Chambers
        </Link>
      </div>
    );
  }
  return <FirmAdminPanel firmId={me.firmId} />;
}
