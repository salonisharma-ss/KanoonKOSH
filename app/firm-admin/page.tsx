"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import Nav from "@/components/Nav";
import RoleGuard from "@/components/RoleGuard";
import FirmAdminPanel from "@/components/dashboards/FirmAdminPanel";
import { api } from "@/convex/_generated/api";

export default function FirmAdminPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f6f8fc] text-[#081a33]">
      <Nav />
      <main className="page-container flex-1 py-8">
        <RoleGuard requiredRole="advocate">
          <FirmAdminLoader />
        </RoleGuard>
      </main>
    </div>
  );
}

function FirmAdminLoader() {
  const me = useQuery(api.firms.me);
  if (me === undefined) {
    return (
      <div className="card max-w-lg mx-auto p-8 text-center text-xs text-slate-500">
        Loading Firm Admin Console…
      </div>
    );
  }
  if (!me?.firmId || me.role !== "firm_admin") {
    return (
      <div className="card max-w-lg mx-auto p-8 text-center space-y-3">
        <h1 className="text-lg font-black text-[#081a33]">Firm Admin Access Required</h1>
        <p className="text-xs text-slate-600">
          Only Law Firm Administrators (`firm_admin`) can access the multi-advocate firm console.
        </p>
        <Link href="/dashboard" className="btn-primary text-xs inline-block">
          Return to Advocate Dashboard
        </Link>
      </div>
    );
  }
  return <FirmAdminPanel firmId={me.firmId} />;
}
