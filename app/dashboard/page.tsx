"use client";

import { Suspense } from "react";
import RoleGuard from "@/components/RoleGuard";
import LawyerDashboardView from "@/components/dashboards/LawyerDashboardView";

export default function Dashboard() {
  return (
    <RoleGuard requiredRole="advocate">
      <Suspense fallback={<div className="min-h-screen bg-[#f4f6fb]" />}>
        <LawyerDashboardView />
      </Suspense>
    </RoleGuard>
  );
}
