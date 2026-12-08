"use client";

import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import RoleGuard from "@/components/RoleGuard";
import UserDashboardView from "@/components/dashboards/UserDashboardView";

export default function UserDashboardPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-[#081a33]">
      <Nav />
      <main className="page-container flex-1 py-8">
        <RoleGuard requiredRole="citizen">
          <UserDashboardView />
        </RoleGuard>
      </main>
      <Footer />
    </div>
  );
}
