"use client";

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
          <LawyerDashboardView />
        </RoleGuard>
      </main>
      <Footer />
    </div>
  );
}
