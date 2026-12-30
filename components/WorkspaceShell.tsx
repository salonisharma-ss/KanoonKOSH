"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import { ReactNode, useEffect, useState } from "react";
import {
  Scale,
  Menu,
  X,
  User,
  LogOut,
  Globe,
  ChevronLeft,
  ChevronRight,
  Bell,
  Building2,
  BookOpen,
  Users,
  ShieldCheck,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/components/LanguageProvider";

export interface WorkspaceNavItem {
  id: string;
  label: string;
  icon: any;
  href?: string;
  badge?: number | string;
  group?: string;
}

interface WorkspaceShellProps {
  roleLabel: string;
  workspaceTitle: string;
  workspaceSubtitle?: string;
  navItems: WorkspaceNavItem[];
  activeId?: string;
  onSelect?: (id: string) => void;
  quickActions?: ReactNode;
  variant?: "citizen" | "advocate" | "admin";
  children: ReactNode;
}

export default function WorkspaceShell({
  roleLabel,
  workspaceTitle,
  workspaceSubtitle,
  navItems,
  activeId,
  onSelect,
  quickActions,
  variant,
  children,
}: WorkspaceShellProps) {
  const { signOut } = useAuthActions();
  const router = useRouter();
  const pathname = usePathname();
  const me = useQuery(api.accounts.me);
  const notifications = useQuery(api.notifications.listMine);
  const recordSignIn = useMutation(api.security.recordSignInActivity);
  const { lang, setLang, t } = useLanguage();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [mobileOpen]);

  useEffect(() => {
    if (!me?.userId || typeof window === "undefined") return;
    const key = `kanoonkosh_session_logged_${me.userId}`;
    if (!window.sessionStorage.getItem(key)) {
      window.sessionStorage.setItem(key, "1");
      void recordSignIn({ summary: `Workspace opened (${pathname || "/"})` }).catch(() => {});
    }
  }, [me?.userId]);

  const unreadNotifs = notifications?.filter((n: any) => !n.read).length ?? 0;
  const resolvedVariant = variant ?? (me?.accountType === "advocate" ? "advocate" : "citizen");
  const isDarkRail = resolvedVariant !== "citizen";

  async function handleSignOut() {
    await signOut();
    router.push("/");
  }

  function renderNavButton(item: WorkspaceNavItem, compact: boolean) {
    const Icon = item.icon;
    const isActive =
      activeId !== undefined
        ? activeId === item.id
        : item.href
          ? pathname === item.href.split("?")[0]
          : false;

    const baseClasses = `group flex w-full items-center justify-between rounded-md px-3 py-2.5 text-xs font-semibold transition-all ${
      isDarkRail
        ? isActive
          ? "bg-[#252525] text-white border border-[#3a3a3a]"
          : "text-[#d8d5ce] hover:bg-white/10 hover:text-white"
        : isActive
          ? "bg-[#f5f3ee] text-[#111111] border border-[#d8d5ce]"
          : "text-[#4a4945] hover:bg-[#f5f3ee]/70 hover:text-[#111111]"
    }`;

    const content = (
      <>
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            size={16}
            className={`shrink-0 ${
              isDarkRail
                ? isActive
                  ? "text-white"
                  : "text-[#a3a098] group-hover:text-white"
                : isActive
                  ? "text-[#762b3c]"
                  : "text-[#7a7770] group-hover:text-[#111111]"
            }`}
          />
          {!compact && <span className="truncate leading-snug">{item.label}</span>}
        </span>
        {!compact && item.badge !== undefined && Number(item.badge) > 0 && (
          <span
            className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold border ${
              isDarkRail
                ? "bg-[#762b3c]/25 text-white border-[#762b3c]/55"
                : "bg-[#f5ecee] text-[#762b3c] border-[#e2c5cb]"
            }`}
          >
            {item.badge}
          </span>
        )}
      </>
    );

    if (onSelect && !item.href) {
      return (
        <button
          key={item.id}
          type="button"
          title={item.label}
          aria-current={isActive ? "page" : undefined}
          onClick={() => {
            onSelect(item.id);
            setMobileOpen(false);
          }}
          className={baseClasses}
        >
          {content}
        </button>
      );
    }

    return (
      <Link
        key={item.id}
        href={item.href || "#"}
        title={item.label}
        aria-current={isActive ? "page" : undefined}
        onClick={() => setMobileOpen(false)}
        className={baseClasses}
      >
        {content}
      </Link>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#f5f3ee] text-[#111111]">
      {/* Desktop Collapsible Role-Differentiated Sidebar (Paper White for Citizen, Ink Black for Chambers/Admin) */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 transition-all duration-200 sticky top-0 h-screen ${
          isDarkRail
            ? "bg-[#111111] text-[#f5f3ee] border-r border-[#252525]"
            : "bg-white text-[#111111] border-r border-[#d8d5ce]"
        } ${collapsed ? "w-20" : "w-64"}`}
      >
        {/* Brand Header */}
        <div
          className={`flex h-16 items-center justify-between px-4 border-b ${
            isDarkRail ? "border-[#252525]" : "border-[#d8d5ce]"
          }`}
        >
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                isDarkRail
                  ? "bg-[#252525] text-white border border-[#3a3a3a]"
                  : "bg-[#111111] text-white"
              }`}
            >
              <Scale size={18} />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p
                  className={`font-editorial text-sm font-bold tracking-tight leading-none whitespace-nowrap ${
                    isDarkRail ? "text-white" : "text-[#111111]"
                  }`}
                >
                  KanoonKOSH
                </p>
                <p
                  className={`mt-1 text-[10px] font-bold uppercase tracking-wider truncate ${
                    isDarkRail ? "text-[#d8d5ce]" : "text-[#762b3c]"
                  }`}
                >
                  {roleLabel}
                </p>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className={`rounded-md p-1.5 transition ${
              isDarkRail
                ? "text-[#a3a098] hover:bg-white/10 hover:text-white"
                : "text-[#4a4945] hover:bg-[#f5f3ee] hover:text-[#111111]"
            }`}
            title={collapsed ? t.common.expandNav : t.common.collapseNav}
            aria-label={collapsed ? t.common.expandNav : t.common.collapseNav}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {/* Workspace Navigation (Categorized Judicial Sections) */}
        <nav
          aria-label={lang === "HI" ? "कार्यक्षेत्र नेविगेशन" : "Workspace Navigation"}
          className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
        >
          {navItems.map((item, idx) => {
            const prevGroup = idx > 0 ? navItems[idx - 1].group : undefined;
            const showGroupHeader = !collapsed && item.group && item.group !== prevGroup;
            return (
              <div key={item.id}>
                {showGroupHeader && (
                  <p
                    className={`px-3 text-[10px] font-bold uppercase tracking-wider ${
                      isDarkRail ? "text-[#8a8780]" : "text-[#7a7770]"
                    } ${idx === 0 ? "pb-1" : "pt-3 pb-1"}`}
                  >
                    {item.group}
                  </p>
                )}
                {renderNavButton(item, collapsed)}
              </div>
            );
          })}
        </nav>

        {/* Cross-Workspace Directories & Feeds */}
        <div
          className={`border-t p-3 space-y-1 ${
            isDarkRail ? "border-[#252525]" : "border-[#d8d5ce]"
          }`}
        >
          {!collapsed && (
            <p
              className={`px-3 pb-0.5 text-[10px] font-bold uppercase tracking-wider ${
                isDarkRail ? "text-[#8a8780]" : "text-[#7a7770]"
              }`}
            >
              {t.nav.groups.portalsFeeds}
            </p>
          )}
          <Link
            href="/marketplace"
            title={collapsed ? t.nav.findLawyer : undefined}
            className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-semibold transition ${
              isDarkRail
                ? "text-[#d8d5ce] hover:bg-white/10 hover:text-white"
                : "text-[#4a4945] hover:bg-[#f5f3ee] hover:text-[#111111]"
            }`}
          >
            <Users size={15} className="opacity-70 shrink-0" />
            {!collapsed && <span className="truncate">{t.nav.findLawyer}</span>}
          </Link>
          <Link
            href="/updates"
            title={collapsed ? (lang === "HI" ? "कानूनी अपडेट" : "Legal Updates") : undefined}
            className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-semibold transition ${
              isDarkRail
                ? "text-[#d8d5ce] hover:bg-white/10 hover:text-white"
                : "text-[#4a4945] hover:bg-[#f5f3ee] hover:text-[#111111]"
            }`}
          >
            <BookOpen size={15} className="opacity-70 shrink-0" />
            {!collapsed && <span className="truncate">{lang === "HI" ? "कानूनी अपडेट" : "Legal Updates"}</span>}
          </Link>
          {me?.accountType === "advocate" && me?.role === "firm_admin" && (
            <Link
              href="/firm-admin"
              title={collapsed ? (lang === "HI" ? "लॉ फर्म एडमिन" : "Law Firm Admin") : undefined}
              className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-semibold transition ${
                pathname === "/firm-admin"
                  ? isDarkRail
                    ? "bg-[#762b3c] text-white"
                    : "bg-[#f5ecee] text-[#762b3c] border border-[#e2c5cb]"
                  : isDarkRail
                    ? "text-[#f5f3ee] hover:bg-white/10"
                    : "text-[#762b3c] hover:bg-[#f5f3ee]"
              }`}
            >
              <Building2 size={15} className="shrink-0" />
              {!collapsed && <span className="truncate">{lang === "HI" ? "लॉ फर्म एडमिन" : "Law Firm Admin"}</span>}
            </Link>
          )}
        </div>

        {/* User Footer Card */}
        <div
          className={`border-t p-3 ${
            isDarkRail ? "border-[#252525]" : "border-[#d8d5ce]"
          }`}
        >
          <div
            className={`flex items-center justify-between gap-2 rounded-lg border p-2 ${
              isDarkRail
                ? "border-[#252525] bg-[#181818] text-[#f5f3ee]"
                : "border-[#d8d5ce] bg-[#f5f3ee]"
            }`}
          >
            <Link href="/profile" className="flex items-center gap-2.5 min-w-0">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md overflow-hidden border ${
                  isDarkRail
                    ? "bg-[#252525] text-white border-[#3a3a3a]"
                    : "bg-white text-[#111111] border-[#d8d5ce]"
                }`}
              >
                {me?.photoUrl ? (
                  <img
                    src={me.photoUrl}
                    alt={me.name || "User"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User size={15} />
                )}
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p
                    className={`text-xs font-bold truncate ${
                      isDarkRail ? "text-white" : "text-[#111111]"
                    }`}
                  >
                    {me?.name || t.common.defaultUser}
                  </p>
                  <p
                    className={`text-[10px] truncate ${
                      isDarkRail ? "text-[#a3a098]" : "text-[#5a5852]"
                    }`}
                  >
                    {t.nav.profileSettings}
                  </p>
                </div>
              )}
            </Link>
            {!collapsed && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className={`rounded-md p-1.5 transition shrink-0 ${
                  isDarkRail
                    ? "text-[#a3a098] hover:bg-rose-500/20 hover:text-rose-200"
                    : "text-[#4a4945] hover:bg-rose-50 hover:text-rose-700"
                }`}
                title={t.nav.signOut}
              >
                <LogOut size={14} />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t.common.openNav}
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            className={`relative z-10 flex w-72 max-w-[85vw] flex-col h-full shadow-2xl border-r ${
              isDarkRail
                ? "bg-[#111111] text-[#f5f3ee] border-[#252525]"
                : "bg-white text-[#111111] border-[#d8d5ce]"
            }`}
          >
            <div
              className={`flex h-16 items-center justify-between px-4 border-b ${
                isDarkRail ? "border-[#252525]" : "border-[#d8d5ce]"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-md ${
                    isDarkRail
                      ? "bg-[#252525] text-white border border-[#3a3a3a]"
                      : "bg-[#111111] text-white"
                  }`}
                >
                  <Scale size={17} />
                </div>
                <div>
                  <p
                    className={`font-editorial text-sm font-bold ${
                      isDarkRail ? "text-white" : "text-[#111111]"
                    }`}
                  >
                    KanoonKOSH
                  </p>
                  <p
                    className={`text-[10px] font-bold uppercase ${
                      isDarkRail ? "text-[#d8d5ce]" : "text-[#762b3c]"
                    }`}
                  >
                    {roleLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={t.common.closeNav}
                title={t.common.closeNav}
                className={`rounded-md p-1.5 ${
                  isDarkRail
                    ? "text-[#d8d5ce] hover:bg-white/10"
                    : "text-[#4a4945] hover:bg-[#f5f3ee]"
                }`}
              >
                <X size={18} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item, idx) => {
                const prevGroup = idx > 0 ? navItems[idx - 1].group : undefined;
                const showGroupHeader = item.group && item.group !== prevGroup;
                return (
                  <div key={item.id}>
                    {showGroupHeader && (
                      <p
                        className={`px-3 text-[10px] font-bold uppercase tracking-wider ${
                          isDarkRail ? "text-[#8a8780]" : "text-[#7a7770]"
                        } ${idx === 0 ? "pb-1" : "pt-3 pb-1"}`}
                      >
                        {item.group}
                      </p>
                    )}
                    {renderNavButton(item, false)}
                  </div>
                );
              })}
            </nav>

            <div
              className={`border-t p-3 space-y-1.5 ${
                isDarkRail ? "border-[#252525]" : "border-[#d8d5ce]"
              }`}
            >
              <p
                className={`px-3 text-[10px] font-bold uppercase tracking-wider ${
                  isDarkRail ? "text-[#8a8780]" : "text-[#7a7770]"
                }`}
              >
                {t.nav.groups.portalsFeeds}
              </p>
              <Link
                href="/marketplace"
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold ${
                  isDarkRail
                    ? "text-[#d8d5ce] hover:bg-white/10 hover:text-white"
                    : "text-[#4a4945] hover:bg-[#f5f3ee] hover:text-[#111111]"
                }`}
              >
                <Users size={14} /> {t.nav.findLawyer}
              </Link>
              <Link
                href="/updates"
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold ${
                  isDarkRail
                    ? "text-[#d8d5ce] hover:bg-white/10 hover:text-white"
                    : "text-[#4a4945] hover:bg-[#f5f3ee] hover:text-[#111111]"
                }`}
              >
                <BookOpen size={14} /> {lang === "HI" ? "कानूनी अपडेट" : "Legal Updates"}
              </Link>
              {me?.accountType === "advocate" && me?.role === "firm_admin" && (
                <Link
                  href="/firm-admin"
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold ${
                    isDarkRail ? "text-[#f5f3ee] hover:bg-white/10" : "text-[#762b3c] hover:bg-[#f5f3ee]"
                  }`}
                >
                  <Building2 size={14} /> {lang === "HI" ? "लॉ फर्म एडमिन" : "Law Firm Admin"}
                </Link>
              )}
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold ${
                  isDarkRail
                    ? "text-rose-200 hover:bg-rose-500/20"
                    : "text-rose-700 hover:bg-rose-50"
                }`}
              >
                <LogOut size={14} /> {t.nav.signOut}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Concept A Workspace Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#d8d5ce] bg-white/95 px-4 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-[#d8d5ce] bg-white text-[#111111] lg:hidden"
              aria-label={t.common.openNav}
              title={t.common.openNav}
            >
              <Menu size={18} />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`hidden md:inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide shrink-0 ${
                    isDarkRail
                      ? "bg-[#111111] text-white"
                      : "bg-[#f5f3ee] text-[#111111] border border-[#d8d5ce]"
                  }`}
                >
                  {roleLabel}
                </span>
                <h1 className="text-sm sm:text-base font-bold text-[#111111] truncate">
                  {workspaceTitle}
                </h1>
                {me?.accountType === "advocate" && me?.lawyerProfile?.verified && (
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800 shrink-0">
                    <ShieldCheck size={11} /> {t.dashboards.verifiedBadge}
                  </span>
                )}
              </div>
              {workspaceSubtitle && (
                <p className="hidden sm:block text-[11px] text-[#5a5852] truncate">
                  {workspaceSubtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {quickActions}

            <button
              type="button"
              onClick={() => setLang(lang === "EN" ? "HI" : "EN")}
              aria-label={lang === "HI" ? "भाषा बदलें (अंग्रेजी या हिंदी)" : "Switch Language (English / Hindi)"}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d8d5ce] bg-[#f5f3ee] px-2.5 py-1.5 text-xs font-bold text-[#111111] hover:bg-white transition"
              title={lang === "HI" ? "भाषा बदलें (English / हिन्दी)" : "Switch Language (English / Hindi)"}
            >
              <Globe size={13} className="text-[#762b3c]" />
              <span>{lang}</span>
            </button>

            {onSelect && navItems.some((i) => i.id === "notifications") && (
              <button
                type="button"
                onClick={() => onSelect("notifications")}
                aria-label={t.dashboards.userTabs.notifications}
                className="relative flex h-9 w-9 items-center justify-center rounded-md border border-[#d8d5ce] bg-white text-[#111111] hover:bg-[#f5f3ee] transition"
                title={t.dashboards.userTabs.notifications}
              >
                <Bell size={16} />
                {unreadNotifs > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#762b3c] px-1 text-[9px] font-bold text-white">
                    {unreadNotifs}
                  </span>
                )}
              </button>
            )}

            <Link
              href="/profile"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-[#d8d5ce] bg-[#f5f3ee] text-[#111111] overflow-hidden hover:border-[#111111] transition"
              title={t.nav.profileSettings}
            >
              {me?.photoUrl ? (
                <img
                  src={me.photoUrl}
                  alt={me?.name || "Profile"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User size={16} />
              )}
            </Link>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="hidden sm:flex h-9 items-center gap-1.5 rounded-md border border-[#d8d5ce] bg-white px-3 text-xs font-bold text-[#4a4945] hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 transition"
            >
              <LogOut size={14} />
              <span className="hidden md:inline">{t.nav.signOut}</span>
            </button>
          </div>
        </header>

        {/* Full-Width Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
