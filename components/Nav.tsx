"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { Authenticated, Unauthenticated, useConvexAuth, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/components/LanguageProvider";
import LegalUpdatesTicker from "@/components/LegalUpdatesTicker";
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
  BrainCircuit,
  FileSearch,
  BookOpen,
  ShieldCheck,
  Users,
  Phone,
  Info,
} from "lucide-react";

type OpenMenu = "services" | "resources" | "lang" | null;

export default function Nav() {
  const { signOut } = useAuthActions();
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.accounts.me);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const { lang, setLang, t } = useLanguage();

  const assistantHref = !isAuthenticated
    ? "/signup"
    : me?.accountType === "advocate"
      ? "/dashboard?tab=assistant"
      : "/citizen";
  const summarizerHref = !isAuthenticated ? "/signup" : "/summarizer";
  const updatesHref = isAuthenticated
    ? "/updates"
    : `/login?redirect=${encodeURIComponent("/updates")}`;

  const servicesMenu = [
    {
      key: "services-overview",
      label: t.nav.servicesOverview,
      desc: t.nav.servicesOverviewDesc,
      href: "/services",
      icon: Scale,
    },
    {
      key: "assistant",
      label: t.nav.assistant,
      desc: t.nav.assistantDesc,
      href: assistantHref,
      icon: BrainCircuit,
    },
    {
      key: "summarizer",
      label: t.nav.summarizer,
      desc: t.nav.summarizerDesc,
      href: summarizerHref,
      icon: FileSearch,
    },
    {
      key: "citizen-portal",
      label: t.nav.citizenPortal,
      desc: t.nav.citizenPortalDesc,
      href: isAuthenticated && me?.accountType === "citizen" ? "/user-dashboard" : "/signup?role=citizen",
      icon: Users,
    },
    {
      key: "advocate-portal",
      label: t.nav.advocatePortal,
      desc: t.nav.advocatePortalDesc,
      href: isAuthenticated && me?.accountType === "advocate" ? "/dashboard" : "/signup?role=advocate",
      icon: Briefcase,
    },
  ];

  const resourcesMenu = [
    {
      key: "updates",
      label: t.nav.updates,
      desc: t.nav.updatesDesc,
      href: updatesHref,
      icon: BookOpen,
    },
    {
      key: "privacy",
      label: t.nav.privacy,
      desc: t.nav.privacyDesc,
      href: "/privacy",
      icon: ShieldCheck,
    },
    {
      key: "about",
      label: t.nav.about,
      desc: t.nav.aboutDesc,
      href: "/about",
      icon: Info,
    },
    {
      key: "contact",
      label: t.nav.contact,
      desc: t.nav.contactDesc,
      href: "/contact",
      icon: Phone,
    },
  ];

  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setOpenMenu(null);
  }, [pathname]);

  const dashboardHref = me?.accountType === "advocate" ? "/dashboard" : "/user-dashboard";
  const dashboardLabel = me?.accountType === "advocate" ? t.nav.lawyerDashboard : t.nav.userDashboard;

  const isServicesActive =
    pathname === "/services" ||
    pathname.startsWith("/services/") ||
    pathname === "/citizen" ||
    pathname === "/summarizer";

  const isResourcesActive = ["/updates", "/privacy", "/about", "/contact"].some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );

  async function handleSignOut() {
    await signOut();
    router.push("/");
  }

  return (
    <div ref={navRef} className="sticky top-0 z-50">
      {/* Concept A Approved Option A Placement: Slim Verified Legal Updates Ticker Above Navbar */}
      <LegalUpdatesTicker />

      <header
        className={`transition-all duration-200 border-b border-[#D8D5CE] ${
          scrolled
            ? "bg-white/95 shadow-sm backdrop-blur-md"
            : "bg-white"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 transition shrink-0">
            <div className="flex h-8 w-8 items-center justify-center bg-[#111111] text-white">
              <Scale size={17} aria-hidden="true" />
            </div>
            <span className="font-editorial text-lg sm:text-xl font-bold tracking-tight text-[#111111] whitespace-nowrap">
              KanoonKOSH
            </span>
          </Link>

          {/* Concept A Clean Editorial Navigation */}
          <nav
            aria-label={lang === "HI" ? "मुख्य नेविगेशन" : "Primary Navigation"}
            className="hidden items-center gap-1 lg:flex shrink-0"
          >
            <Link
              href="/"
              className={`rounded-md px-2.5 xl:px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                pathname === "/"
                  ? "text-[#762B3C] bg-[#F5F3EE]"
                  : "text-[#252525] hover:text-[#762B3C] hover:bg-[#F5F3EE]"
              }`}
            >
              {t.nav.home}
            </Link>

            {/* Services Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "services"}
                aria-haspopup="true"
                onClick={() => setOpenMenu((m) => (m === "services" ? null : "services"))}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 xl:px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                  isServicesActive || openMenu === "services"
                    ? "text-[#762B3C] bg-[#F5F3EE]"
                    : "text-[#252525] hover:text-[#762B3C] hover:bg-[#F5F3EE]"
                }`}
              >
                <span>{t.nav.services}</span>
                <ChevronDown
                  size={12}
                  className={`transition-transform ${openMenu === "services" ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>

              {openMenu === "services" && (
                <div className="absolute left-0 top-full mt-2 w-80 rounded-xl border border-[#D8D5CE] bg-white p-2 shadow-xl z-50">
                  <div className="px-2.5 py-1.5 border-b border-[#D8D5CE] mb-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#762B3C]">
                      {t.nav.services}
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    {servicesMenu.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.key}
                          href={item.href}
                          onClick={() => setOpenMenu(null)}
                          className="flex items-start gap-2.5 rounded-lg px-2.5 py-2 transition hover:bg-[#F5F3EE] group"
                        >
                          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#D8D5CE] bg-[#F5F3EE] text-[#111111] group-hover:bg-[#111111] group-hover:text-white transition">
                            <Icon size={14} aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#111111] leading-tight">{item.label}</p>
                            <p className="mt-0.5 text-[11px] text-[#4A4945] leading-snug">{item.desc}</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/marketplace"
              className={`rounded-md px-2.5 xl:px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                pathname === "/marketplace" || pathname.startsWith("/marketplace/")
                  ? "text-[#762B3C] bg-[#F5F3EE]"
                  : "text-[#252525] hover:text-[#762B3C] hover:bg-[#F5F3EE]"
              }`}
            >
              {t.nav.findLawyer}
            </Link>

            {/* Legal Resources Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "resources"}
                aria-haspopup="true"
                onClick={() => setOpenMenu((m) => (m === "resources" ? null : "resources"))}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 xl:px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                  isResourcesActive || openMenu === "resources"
                    ? "text-[#762B3C] bg-[#F5F3EE]"
                    : "text-[#252525] hover:text-[#762B3C] hover:bg-[#F5F3EE]"
                }`}
              >
                <span>{t.nav.resources}</span>
                <ChevronDown
                  size={12}
                  className={`transition-transform ${openMenu === "resources" ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>

              {openMenu === "resources" && (
                <div className="absolute left-0 top-full mt-2 w-80 rounded-xl border border-[#D8D5CE] bg-white p-2 shadow-xl z-50">
                  <div className="px-2.5 py-1.5 border-b border-[#D8D5CE] mb-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#762B3C]">
                      {t.nav.resources}
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    {resourcesMenu.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.key}
                          href={item.href}
                          onClick={() => setOpenMenu(null)}
                          className="flex items-start gap-2.5 rounded-lg px-2.5 py-2 transition hover:bg-[#F5F3EE] group"
                        >
                          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#D8D5CE] bg-[#F5F3EE] text-[#111111] group-hover:bg-[#762B3C] group-hover:text-white transition">
                            <Icon size={14} aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#111111] leading-tight">{item.label}</p>
                            <p className="mt-0.5 text-[11px] text-[#4A4945] leading-snug">{item.desc}</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/pricing"
              className={`rounded-md px-2.5 xl:px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                pathname === "/pricing" || pathname.startsWith("/pricing/")
                  ? "text-[#762B3C] bg-[#F5F3EE]"
                  : "text-[#252525] hover:text-[#762B3C] hover:bg-[#F5F3EE]"
              }`}
            >
              {t.nav.pricing}
            </Link>
          </nav>

          {/* Right Actions */}
          <div className="hidden items-center gap-2 md:flex shrink-0">
            {/* Language Selector */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "lang"}
                aria-haspopup="true"
                onClick={() => setOpenMenu((m) => (m === "lang" ? null : "lang"))}
                className="flex items-center gap-1.5 rounded-md border border-[#D8D5CE] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111111] hover:border-[#111111] transition"
              >
                <Globe size={13} className="text-[#762B3C]" aria-hidden="true" />
                <span>{lang}</span>
                <ChevronDown size={11} className="text-[#4A4945]" aria-hidden="true" />
              </button>

              {openMenu === "lang" && (
                <div className="absolute right-0 top-full mt-2 w-36 rounded-lg border border-[#D8D5CE] bg-white p-1.5 shadow-xl z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setLang("EN");
                      setOpenMenu(null);
                    }}
                    className={`w-full text-left rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                      lang === "EN" ? "bg-[#111111] text-white font-bold" : "text-[#252525] hover:bg-[#F5F3EE]"
                    }`}
                  >
                    English (EN)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLang("HI");
                      setOpenMenu(null);
                    }}
                    className={`w-full text-left rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                      lang === "HI" ? "bg-[#111111] text-white font-bold" : "text-[#252525] hover:bg-[#F5F3EE]"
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
                className="rounded-md bg-[#111111] text-white hover:bg-[#762B3C] transition text-xs font-semibold px-3.5 py-2 flex items-center gap-1.5 whitespace-nowrap"
              >
                {me?.accountType === "advocate" ? <Briefcase size={14} /> : <LayoutDashboard size={14} />}
                <span>{dashboardLabel}</span>
              </Link>

              <Link
                href="/profile"
                className="flex h-9 w-9 items-center justify-center rounded-md border border-[#D8D5CE] bg-[#F5F3EE] text-[#111111] hover:border-[#111111] transition overflow-hidden"
                title={t.nav.profileSettings}
                aria-label={t.nav.profileSettings}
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
                className="flex h-9 w-9 items-center justify-center rounded-md border border-[#D8D5CE] bg-white text-[#4A4945] hover:border-rose-300 hover:text-rose-700 transition"
                title={t.nav.signOut}
                aria-label={t.nav.signOut}
              >
                <LogOut size={15} />
              </button>
            </Authenticated>

            {/* Unauthenticated Controls */}
            <Unauthenticated>
              <Link
                href="/login"
                className="rounded-md border border-[#D8D5CE] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] hover:border-[#111111] transition whitespace-nowrap"
              >
                {t.nav.login}
              </Link>

              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#111111] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#762B3C] transition whitespace-nowrap"
              >
                <span>{t.nav.signUp}</span>
                <ArrowRight size={13} />
              </Link>
            </Unauthenticated>
          </div>

          {/* Mobile actions + menu trigger */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setLang(lang === "EN" ? "HI" : "EN")}
              aria-label={lang === "HI" ? "भाषा बदलें (EN / HI)" : "Switch Language (EN / HI)"}
              className="flex md:hidden items-center gap-1 rounded-md border border-[#D8D5CE] bg-white px-2.5 py-1.5 text-xs font-bold text-[#111111]"
            >
              <Globe size={13} className="text-[#762B3C]" aria-hidden="true" />
              <span>{lang}</span>
            </button>
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-[#D8D5CE] bg-white text-[#111111]"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Organized Category Mobile Drawer */}
        {mobileOpen && (
          <div className="border-t border-[#D8D5CE] bg-white px-4 py-5 lg:hidden max-h-[85vh] overflow-y-auto shadow-xl">
            <nav className="flex flex-col gap-4 text-sm text-[#111111]">
              <div className="space-y-1">
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[42px] items-center rounded-md px-3 py-2.5 text-xs font-bold transition ${
                    pathname === "/" ? "bg-[#F5F3EE] text-[#762B3C]" : "text-[#252525] hover:bg-[#F5F3EE]"
                  }`}
                >
                  {t.nav.home}
                </Link>
                <Link
                  href="/marketplace"
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[42px] items-center rounded-md px-3 py-2.5 text-xs font-bold transition ${
                    pathname === "/marketplace" ? "bg-[#F5F3EE] text-[#762B3C]" : "text-[#252525] hover:bg-[#F5F3EE]"
                  }`}
                >
                  {t.nav.findLawyer}
                </Link>
                <Link
                  href="/pricing"
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[42px] items-center rounded-md px-3 py-2.5 text-xs font-bold transition ${
                    pathname === "/pricing" ? "bg-[#F5F3EE] text-[#762B3C]" : "text-[#252525] hover:bg-[#F5F3EE]"
                  }`}
                >
                  {t.nav.pricing}
                </Link>
              </div>

              <div className="space-y-1 border-t border-[#D8D5CE] pt-3">
                <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#762B3C]">
                  {t.nav.services}
                </p>
                {servicesMenu.map((item) => (
                  <Link
                    key={item.key}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[40px] items-center rounded-md px-3 py-2 text-xs font-semibold text-[#252525] hover:bg-[#F5F3EE] transition"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>

              <div className="space-y-1 border-t border-[#D8D5CE] pt-3">
                <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#762B3C]">
                  {t.nav.resources}
                </p>
                {resourcesMenu.map((item) => (
                  <Link
                    key={item.key}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[40px] items-center rounded-md px-3 py-2 text-xs font-semibold text-[#252525] hover:bg-[#F5F3EE] transition"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>

              <div className="pt-3 border-t border-[#D8D5CE]">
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
                      className="btn-outline w-full justify-center text-xs py-2 flex items-center gap-2"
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
                      className="btn-outline w-full justify-center text-xs py-2 text-rose-700"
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
                      className="btn-outline w-full justify-center text-xs py-2"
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
    </div>
  );
}
