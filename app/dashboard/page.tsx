"use client";

import { Suspense } from "react";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import RoleGuard from "@/components/RoleGuard";
import LawyerDashboardView from "@/components/dashboards/LawyerDashboardView";

export default function Dashboard() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-[#081a33]">
      <Nav />
      <main className="page-container flex-1 py-8">
        <RoleGuard requiredRole="advocate">
          <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-white" />}>
            <LawyerDashboardView />
          </Suspense>
        </RoleGuard>
      </main>
      <Footer />
    </div>
  );
}
