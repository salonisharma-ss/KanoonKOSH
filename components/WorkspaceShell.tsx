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
      isActive
        ? "bg-[#eff6ff] text-[#1d4ed8] border border-blue-200/80 shadow-xs"
        : "text-[#475569] hover:bg-[#f2f4f8] hover:text-[#0f2342]"
    }`;

    const content = (
      <>
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            size={16}
            className={`shrink-0 ${
              isActive ? "text-[#1d4ed8]" : "text-slate-400 group-hover:text-[#0f2342]"
            }`}
          />
          {!compact && <span className="truncate leading-snug">{item.label}</span>}
        </span>
        {!compact && item.badge !== undefined && Number(item.badge) > 0 && (
          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-[#b45309] border border-amber-200">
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
    <div className="min-h-screen flex bg-[#faf9f6] text-[#111827]">
      {/* Desktop Collapsible Light Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-white text-[#0f2342] border-r border-slate-200 transition-all duration-200 sticky top-0 h-screen ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between px-4 border-b border-slate-200">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0f2342] text-white shadow-xs">
              <Scale size={19} />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-sm font-extrabold tracking-tight leading-none whitespace-nowrap text-[#0f2342]">
                  Kanoon<span className="text-[#1d4ed8]">KOSH</span>
                </p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-[#b45309] truncate">
                  {roleLabel}
                </p>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0f2342] transition"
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
                    className={`px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 ${
                      idx === 0 ? "pb-1" : "pt-3 pb-1"
                    }`}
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
        <div className="border-t border-slate-200 p-3 space-y-1">
          {!collapsed && (
            <p className="px-3 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {t.nav.groups.portalsFeeds}
            </p>
          )}
          <Link
            href="/marketplace"
            title={collapsed ? t.nav.findLawyer : undefined}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#475569] hover:bg-[#f2f4f8] hover:text-[#0f2342] transition"
          >
            <Users size={15} className="text-slate-400 shrink-0" />
            {!collapsed && <span className="truncate">{t.nav.findLawyer}</span>}
          </Link>
          <Link
            href="/updates"
            title={collapsed ? (lang === "HI" ? "कानूनी अपडेट" : "Legal Updates") : undefined}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#475569] hover:bg-[#f2f4f8] hover:text-[#0f2342] transition"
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
                  ? "bg-amber-50 text-[#b45309] border border-amber-200"
                  : "text-[#b45309] hover:bg-amber-50"
              }`}
            >
              <Building2 size={15} className="shrink-0" />
              {!collapsed && <span className="truncate">{lang === "HI" ? "लॉ फर्म एडमिन" : "Law Firm Admin"}</span>}
            </Link>
          )}
        </div>

        {/* User Footer Card */}
        <div className="border-t border-slate-200 p-3">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#faf9f6] p-2">
            <Link href="/profile" className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eff6ff] text-[#1d4ed8] overflow-hidden border border-blue-100">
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
                  <p className="text-xs font-bold text-[#0f2342] truncate">
                    {me?.name || t.common.defaultUser}
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {t.nav.profileSettings}
                  </p>
                </div>
              )}
            </Link>
            {!collapsed && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700 transition shrink-0"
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
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white text-[#0f2342] h-full shadow-2xl border-r border-slate-200">
            <div className="flex h-16 items-center justify-between px-4 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0f2342] text-white">
                  <Scale size={18} />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#0f2342]">Kanoon<span className="text-[#1d4ed8]">KOSH</span></p>
                  <p className="text-[10px] font-bold uppercase text-[#b45309]">{roleLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={t.common.closeNav}
                title={t.common.closeNav}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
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
                        className={`px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 ${
                          idx === 0 ? "pb-1" : "pt-3 pb-1"
                        }`}
                      >
                        {item.group}
                      </p>
                    )}
                    {renderNavButton(item, false)}
                  </div>
                );
              })}
            </nav>

            <div className="border-t border-slate-200 p-3 space-y-1.5">
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {t.nav.groups.portalsFeeds}
              </p>
              <Link
                href="/marketplace"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#475569] hover:bg-[#f2f4f8] hover:text-[#0f2342]"
              >
                <Users size={14} /> {t.nav.findLawyer}
              </Link>
              <Link
                href="/updates"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#475569] hover:bg-[#f2f4f8] hover:text-[#0f2342]"
              >
                <BookOpen size={14} /> {lang === "HI" ? "कानूनी अपडेट" : "Legal Updates"}
              </Link>
              {me?.accountType === "advocate" && me?.role === "firm_admin" && (
                <Link
                  href="/firm-admin"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#b45309] hover:bg-amber-50"
                >
                  <Building2 size={14} /> {lang === "HI" ? "लॉ फर्म एडमिन" : "Law Firm Admin"}
                </Link>
              )}
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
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
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#081a33] lg:hidden"
              aria-label={t.common.openNav}
              title={t.common.openNav}
            >
              <Menu size={18} />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="hidden md:inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600 shrink-0">
                  {roleLabel}
                </span>
                <h1 className="text-sm sm:text-base font-black text-[#081a33] truncate">
                  {workspaceTitle}
                </h1>
                {me?.accountType === "advocate" && me?.lawyerProfile?.verified && (
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700 shrink-0">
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-[#081a33] hover:bg-slate-100 transition"
              title={lang === "HI" ? "भाषा बदलें (English / हिन्दी)" : "Switch Language (English / Hindi)"}
            >
              <Globe size={13} className="text-[#3157d5]" />
              <span>{lang}</span>
            </button>

            {onSelect && navItems.some((i) => i.id === "notifications") && (
              <button
                type="button"
                onClick={() => onSelect("notifications")}
                aria-label={t.dashboards.userTabs.notifications}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition"
                title={t.dashboards.userTabs.notifications}
              >
                <Bell size={16} />
                {unreadNotifs > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#3157d5] px-1 text-[9px] font-black text-white">
                    {unreadNotifs}
                  </span>
                )}
              </button>
            )}

            <Link
              href="/profile"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-[#081a33] overflow-hidden hover:ring-2 hover:ring-blue-500/30 transition"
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
              className="hidden sm:flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition"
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
