"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { Authenticated, Unauthenticated, useConvexAuth, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/components/LanguageProvider";
import {
  Scale,
  Menu,
  X,
  User,
  Briefcase,
  LogOut,
  ArrowRight,
  ChevronDown,
  Globe,
  LayoutDashboard,
} from "lucide-react";

export default function Nav() {
  const { signOut } = useAuthActions();
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.accounts.me);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const { lang, setLang, t } = useLanguage();

  const assistantHref = !isAuthenticated
    ? "/signup"
    : me?.accountType === "advocate"
      ? "/dashboard?tab=assistant"
      : "/citizen";
  const summarizerHref = !isAuthenticated ? "/signup" : "/summarizer";

  const navItems = [
    { label: t.nav.home, href: "/", key: "home" },
    { label: t.nav.about, href: "/about", key: "about" },
    { label: t.nav.services, href: "/services", key: "services" },
    { label: t.nav.assistant, href: assistantHref, key: "assistant" },
    { label: t.nav.summarizer, href: summarizerHref, key: "summarizer" },
    { label: t.nav.findLawyer, href: "/marketplace", key: "marketplace" },
    { label: lang === "HI" ? "मूल्य निर्धारण" : "Pricing", href: "/pricing", key: "pricing" },
    { label: t.nav.contact, href: "/contact", key: "contact" },
  ];

  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setLangOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setLangOpen(false);
  }, [pathname]);

  const dashboardHref = me?.accountType === "advocate" ? "/dashboard" : "/user-dashboard";
  const dashboardLabel = me?.accountType === "advocate" ? t.nav.lawyerDashboard : t.nav.userDashboard;

  async function handleSignOut() {
    await signOut();
    router.push("/");
  }

  return (
    <header
      ref={navRef}
      className={`sticky top-0 z-50 transition-all duration-200 ${
        scrolled
          ? "border-b border-white/10 bg-[#06101e]/95 shadow-xl backdrop-blur-md"
          : "border-b border-white/10 bg-[#06101e] backdrop-blur-sm"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 transition shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md">
            <Scale size={20} className="text-white" />
          </div>
          <span className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap">
            Kanoon<span className="text-blue-400">KOSH</span>
          </span>
        </Link>

        {/* Primary Desktop Navigation */}
        <nav className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const baseHref = item.href.split("?")[0];
            const isActive =
              item.key === "home"
                ? pathname === "/"
                : item.href !== "/signup" &&
                  (pathname === baseHref || pathname.startsWith(`${baseHref}/`));
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                  isActive
                    ? "text-white bg-white/15"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="hidden items-center gap-2.5 md:flex shrink-0">
          {/* Language Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setLangOpen(!langOpen)}
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition"
            >
              <Globe size={13} className="text-amber-400" />
              <span>{lang}</span>
              <ChevronDown size={11} className="text-slate-400" />
            </button>

            {langOpen && (
              <div className="absolute right-0 top-full mt-2 w-32 rounded-xl border border-slate-700 bg-[#071325] p-1.5 shadow-xl z-50">
                <button
                  type="button"
                  onClick={() => {
                    setLang("EN");
                    setLangOpen(false);
                  }}
                  className={`w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    lang === "EN" ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-white/10"
                  }`}
                >
                  English (EN)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLang("HI");
                    setLangOpen(false);
                  }}
                  className={`w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    lang === "HI" ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-white/10"
                  }`}
                >
                  हिन्दी (Hindi)
                </button>
              </div>
            )}
          </div>

          {/* Authenticated Controls */}
          <Authenticated>
            <Link
              href={dashboardHref}
              className="btn-primary text-xs px-3.5 py-2 flex items-center gap-1.5 font-bold shadow-md shadow-blue-600/30 whitespace-nowrap"
            >
              {me?.accountType === "advocate" ? <Briefcase size={14} /> : <LayoutDashboard size={14} />}
              <span>{dashboardLabel}</span>
            </Link>

            <Link
              href="/profile"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20 transition overflow-hidden"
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
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-slate-300 hover:bg-red-500/20 hover:text-red-400 transition"
              title={t.nav.signOut}
            >
              <LogOut size={15} />
            </button>
          </Authenticated>

          {/* Unauthenticated Controls */}
          <Unauthenticated>
            <Link
              href="/login"
              className="rounded-xl border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/10 transition whitespace-nowrap"
            >
              {t.nav.login}
            </Link>

            <Link
              href="/signup"
              className="btn-primary text-xs px-3.5 py-2 font-bold shadow-md shadow-blue-600/25 whitespace-nowrap"
            >
              <span>{t.nav.signUp}</span>
              <ArrowRight size={13} />
            </Link>
          </Unauthenticated>
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white lg:hidden"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#06101e] px-4 py-5 lg:hidden max-h-[85vh] overflow-y-auto shadow-2xl">
          <nav className="flex flex-col gap-1.5 text-sm text-slate-200">
            {navItems.map((item) => {
              const baseHref = item.href.split("?")[0];
              const isActive =
                item.key === "home"
                  ? pathname === "/"
                  : item.href !== "/signup" &&
                    (pathname === baseHref || pathname.startsWith(`${baseHref}/`));
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                    isActive
                      ? "bg-blue-600 text-white"
                      : "text-slate-200 hover:bg-white/10"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            <div className="mt-4 pt-4 border-t border-white/10">
              <Authenticated>
                <div className="flex flex-col gap-2">
                  <Link
                    href={dashboardHref}
                    onClick={() => setMobileOpen(false)}
                    className="btn-primary w-full justify-center text-xs py-2.5"
                  >
                    {dashboardLabel}
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="btn-outline-dark w-full justify-center text-xs py-2 flex items-center gap-2"
                  >
                    {me?.photoUrl && (
                      <img
                        src={me.photoUrl}
                        alt={me?.name || "Profile"}
                        className="h-5 w-5 rounded-full object-cover"
                      />
                    )}
                    <span>{t.nav.profileSettings}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      void handleSignOut();
                    }}
                    className="btn-outline-dark w-full justify-center text-xs py-2 text-red-400 hover:bg-red-500/10"
                  >
                    {t.nav.signOut}
                  </button>
                </div>
              </Authenticated>

              <Unauthenticated>
                <div className="flex flex-col gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="btn-outline-dark w-full justify-center text-xs py-2"
                  >
                    {t.nav.login}
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileOpen(false)}
                    className="btn-primary w-full justify-center text-xs py-2.5"
                  >
                    {t.nav.signUpFree}
                  </Link>
                </div>
              </Unauthenticated>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
