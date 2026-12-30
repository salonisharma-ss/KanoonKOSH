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

    const baseClasses = `group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ${
      isDarkRail
        ? isActive
          ? "bg-[#1a2e4d] text-[#f3eee5] border border-[#b99a62]/55 shadow-sm"
          : "text-slate-300 hover:bg-white/10 hover:text-white"
        : isActive
          ? "bg-[#f3eee5] text-[#101d32] border border-[#b99a62]/55 shadow-xs"
          : "text-[#475569] hover:bg-[#faf7f2] hover:text-[#101d32]"
    }`;

    const content = (
      <>
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            size={16}
            className={`shrink-0 ${
              isDarkRail
                ? isActive
                  ? "text-[#d4b47a]"
                  : "text-slate-400 group-hover:text-[#d4b47a]"
                : isActive
                  ? "text-[#286c66]"
                  : "text-slate-400 group-hover:text-[#101d32]"
            }`}
          />
          {!compact && <span className="truncate leading-snug">{item.label}</span>}
        </span>
        {!compact && item.badge !== undefined && Number(item.badge) > 0 && (
          <span
            className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold border ${
              isDarkRail
                ? "bg-[#b99a62]/20 text-[#e6cf9f] border-[#b99a62]/45"
                : "bg-amber-50 text-[#b45309] border-amber-200"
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
    <div className={`min-h-screen flex text-[#111827] ${isDarkRail ? "bg-[#f4f1ea]" : "bg-[#faf7f2]"}`}>
      {/* Desktop Collapsible Role-Differentiated Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 transition-all duration-200 sticky top-0 h-screen ${
          isDarkRail
            ? "bg-[#101d32] text-[#f3eee5] border-r border-[#b99a62]/25"
            : "bg-white text-[#101d32] border-r border-[#e5dfd4]"
        } ${collapsed ? "w-20" : "w-64"}`}
      >
        {/* Brand Header */}
        <div
          className={`flex h-16 items-center justify-between px-4 border-b ${
            isDarkRail ? "border-white/10" : "border-[#e5dfd4]"
          }`}
        >
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-xs ${
                isDarkRail
                  ? "bg-[#1a2e4d] text-[#d4b47a] border border-[#b99a62]/40"
                  : "bg-[#101d32] text-[#d4b47a]"
              }`}
            >
              <Scale size={19} />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p
                  className={`text-sm font-extrabold tracking-tight leading-none whitespace-nowrap ${
                    isDarkRail ? "text-[#f3eee5]" : "text-[#101d32]"
                  }`}
                >
                  Kanoon<span className={isDarkRail ? "text-[#d4b47a]" : "text-[#286c66]"}>KOSH</span>
                </p>
                <p
                  className={`mt-1 text-[10px] font-bold uppercase tracking-wider truncate ${
                    isDarkRail ? "text-[#d4b47a]" : "text-[#b99a62]"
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
            className={`rounded-lg p-1.5 transition ${
              isDarkRail
                ? "text-slate-300 hover:bg-white/10 hover:text-white"
                : "text-slate-400 hover:bg-[#f3eee5] hover:text-[#101d32]"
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
                      isDarkRail ? "text-[#d4b47a]/75" : "text-slate-400"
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
            isDarkRail ? "border-white/10" : "border-[#e5dfd4]"
          }`}
        >
          {!collapsed && (
            <p
              className={`px-3 pb-0.5 text-[10px] font-bold uppercase tracking-wider ${
                isDarkRail ? "text-[#d4b47a]/75" : "text-slate-400"
              }`}
            >
              {t.nav.groups.portalsFeeds}
            </p>
          )}
          <Link
            href="/marketplace"
            title={collapsed ? t.nav.findLawyer : undefined}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              isDarkRail
                ? "text-slate-300 hover:bg-white/10 hover:text-white"
                : "text-[#475569] hover:bg-[#faf7f2] hover:text-[#101d32]"
            }`}
          >
            <Users size={15} className="text-slate-400 shrink-0" />
            {!collapsed && <span className="truncate">{t.nav.findLawyer}</span>}
          </Link>
          <Link
            href="/updates"
            title={collapsed ? (lang === "HI" ? "कानूनी अपडेट" : "Legal Updates") : undefined}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              isDarkRail
                ? "text-slate-300 hover:bg-white/10 hover:text-white"
                : "text-[#475569] hover:bg-[#faf7f2] hover:text-[#101d32]"
            }`}
          >
            <BookOpen size={15} className="text-slate-400 shrink-0" />
            {!collapsed && <span className="truncate">{lang === "HI" ? "कानूनी अपडेट" : "Legal Updates"}</span>}
          </Link>
          {me?.accountType === "advocate" && me?.role === "firm_admin" && (
            <Link
              href="/firm-admin"
              title={collapsed ? (lang === "HI" ? "लॉ फर्म एडमिन" : "Law Firm Admin") : undefined}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                pathname === "/firm-admin"
                  ? isDarkRail
                    ? "bg-[#b99a62]/20 text-[#e6cf9f] border border-[#b99a62]/45"
                    : "bg-amber-50 text-[#b45309] border border-amber-200"
                  : isDarkRail
                    ? "text-[#e6cf9f] hover:bg-white/10"
                    : "text-[#b45309] hover:bg-amber-50"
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
            isDarkRail ? "border-white/10" : "border-[#e5dfd4]"
          }`}
        >
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border p-2 ${
              isDarkRail
                ? "border-white/15 bg-[#0a1322] text-[#f3eee5]"
                : "border-[#e5dfd4] bg-[#faf7f2]"
            }`}
          >
            <Link href="/profile" className="flex items-center gap-2.5 min-w-0">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg overflow-hidden border ${
                  isDarkRail
                    ? "bg-[#1a2e4d] text-[#d4b47a] border-[#b99a62]/30"
                    : "bg-[#f3eee5] text-[#101d32] border-[#e5dfd4]"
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
                      isDarkRail ? "text-[#f3eee5]" : "text-[#101d32]"
                    }`}
                  >
                    {me?.name || t.common.defaultUser}
                  </p>
                  <p
                    className={`text-[10px] truncate ${
                      isDarkRail ? "text-slate-400" : "text-slate-500"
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
                className={`rounded-lg p-1.5 transition shrink-0 ${
                  isDarkRail
                    ? "text-slate-400 hover:bg-rose-500/20 hover:text-rose-200"
                    : "text-slate-400 hover:bg-rose-50 hover:text-rose-700"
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
            className="fixed inset-0 bg-[#0a1322]/55 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            className={`relative z-10 flex w-72 max-w-[85vw] flex-col h-full shadow-2xl border-r ${
              isDarkRail
                ? "bg-[#101d32] text-[#f3eee5] border-[#b99a62]/25"
                : "bg-white text-[#101d32] border-[#e5dfd4]"
            }`}
          >
            <div
              className={`flex h-16 items-center justify-between px-4 border-b ${
                isDarkRail ? "border-white/10" : "border-[#e5dfd4]"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                    isDarkRail
                      ? "bg-[#1a2e4d] text-[#d4b47a] border border-[#b99a62]/40"
                      : "bg-[#101d32] text-[#d4b47a]"
                  }`}
                >
                  <Scale size={18} />
                </div>
                <div>
                  <p
                    className={`text-sm font-extrabold ${
                      isDarkRail ? "text-[#f3eee5]" : "text-[#101d32]"
                    }`}
                  >
                    Kanoon<span className={isDarkRail ? "text-[#d4b47a]" : "text-[#286c66]"}>KOSH</span>
                  </p>
                  <p
                    className={`text-[10px] font-bold uppercase ${
                      isDarkRail ? "text-[#d4b47a]" : "text-[#b99a62]"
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
                className={`rounded-lg p-1.5 ${
                  isDarkRail
                    ? "text-slate-300 hover:bg-white/10"
                    : "text-slate-500 hover:bg-[#f3eee5]"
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
                          isDarkRail ? "text-[#d4b47a]/75" : "text-slate-400"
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
                isDarkRail ? "border-white/10" : "border-[#e5dfd4]"
              }`}
            >
              <p
                className={`px-3 text-[10px] font-bold uppercase tracking-wider ${
                  isDarkRail ? "text-[#d4b47a]/75" : "text-slate-400"
                }`}
              >
                {t.nav.groups.portalsFeeds}
              </p>
              <Link
                href="/marketplace"
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                  isDarkRail
                    ? "text-slate-300 hover:bg-white/10 hover:text-white"
                    : "text-[#475569] hover:bg-[#faf7f2] hover:text-[#101d32]"
                }`}
              >
                <Users size={14} /> {t.nav.findLawyer}
              </Link>
              <Link
                href="/updates"
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                  isDarkRail
                    ? "text-slate-300 hover:bg-white/10 hover:text-white"
                    : "text-[#475569] hover:bg-[#faf7f2] hover:text-[#101d32]"
                }`}
              >
                <BookOpen size={14} /> {lang === "HI" ? "कानूनी अपडेट" : "Legal Updates"}
              </Link>
              {me?.accountType === "advocate" && me?.role === "firm_admin" && (
                <Link
                  href="/firm-admin"
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                    isDarkRail ? "text-[#e6cf9f] hover:bg-white/10" : "text-[#b45309] hover:bg-amber-50"
                  }`}
                >
                  <Building2 size={14} /> {lang === "HI" ? "लॉ फर्म एडमिन" : "Law Firm Admin"}
                </Link>
              )}
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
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
        {/* Clean SaaS Top Bar (No Public Marketing Nav) */}
        <header
          className={`sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#e5dfd4] px-4 sm:px-6 backdrop-blur-md ${
            isDarkRail ? "bg-[#faf7f2]/95" : "bg-white/95"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e5dfd4] bg-white text-[#101d32] lg:hidden"
              aria-label={t.common.openNav}
              title={t.common.openNav}
            >
              <Menu size={18} />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`hidden md:inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide shrink-0 ${
                    isDarkRail
                      ? "bg-[#101d32] text-[#e6cf9f]"
                      : "bg-[#f3eee5] text-[#101d32] border border-[#e5dfd4]"
                  }`}
                >
                  {roleLabel}
                </span>
                <h1 className="text-sm sm:text-base font-black text-[#101d32] truncate">
                  {workspaceTitle}
                </h1>
                {me?.accountType === "advocate" && me?.lawyerProfile?.verified && (
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#286c66] shrink-0">
                    <ShieldCheck size={11} /> {t.dashboards.verifiedBadge}
                  </span>
                )}
              </div>
              {workspaceSubtitle && (
                <p className="hidden sm:block text-[11px] text-slate-500 truncate">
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5dfd4] bg-[#faf7f2] px-2.5 py-1.5 text-xs font-bold text-[#101d32] hover:bg-[#f3eee5] transition"
              title={lang === "HI" ? "भाषा बदलें (English / हिन्दी)" : "Switch Language (English / Hindi)"}
            >
              <Globe size={13} className="text-[#286c66]" />
              <span>{lang}</span>
            </button>

            {onSelect && navItems.some((i) => i.id === "notifications") && (
              <button
                type="button"
                onClick={() => onSelect("notifications")}
                aria-label={t.dashboards.userTabs.notifications}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#e5dfd4] bg-white text-[#101d32] hover:bg-[#faf7f2] transition"
                title={t.dashboards.userTabs.notifications}
              >
                <Bell size={16} />
                {unreadNotifs > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#101d32] px-1 text-[9px] font-black text-[#d4b47a]">
                    {unreadNotifs}
                  </span>
                )}
              </button>
            )}

            <Link
              href="/profile"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e5dfd4] bg-[#f3eee5] text-[#101d32] overflow-hidden hover:ring-2 hover:ring-[#b99a62]/40 transition"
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
              className="hidden sm:flex h-9 items-center gap-1.5 rounded-xl border border-[#e5dfd4] bg-white px-3 text-xs font-bold text-[#475569] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition"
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
