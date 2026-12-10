"use client";

import { Suspense } from "react";
import RoleGuard from "@/components/RoleGuard";
import UserDashboardView from "@/components/dashboards/UserDashboardView";

export default function UserDashboardPage() {
  return (
    <RoleGuard requiredRole="citizen">
      <Suspense fallback={<div className="min-h-screen bg-[#f4f6fb]" />}>
        <UserDashboardView />
      </Suspense>
    </RoleGuard>
  );
}
