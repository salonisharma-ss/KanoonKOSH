"use client";

import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export default function PageBreadcrumb({
  items,
  dark = false,
}: {
  items: BreadcrumbItem[];
  dark?: boolean;
}) {
  const { lang, t } = useLanguage();
  return (
    <nav
      aria-label={lang === "HI" ? "नेविगेशन पथ" : "Breadcrumb"}
      className={`inline-flex flex-wrap items-center gap-1.5 text-xs font-medium ${
        dark ? "text-slate-300" : "text-slate-500"
      }`}
    >
      <Link
        href="/"
        className={`inline-flex items-center gap-1 transition ${
          dark ? "hover:text-white" : "hover:text-[#0f2342]"
        }`}
      >
        <Home size={13} aria-hidden="true" />
        <span>{t.nav.home}</span>
      </Link>
      {items.map((item, idx) => (
        <span key={idx} className="inline-flex items-center gap-1.5">
          <ChevronRight size={13} className="opacity-50" />
          {item.href ? (
            <Link
              href={item.href}
              className={`transition ${
                dark ? "hover:text-white" : "hover:text-[#0f2342]"
              }`}
            >
              {item.label}
            </Link>
          ) : (
            <span className={dark ? "text-amber-300 font-semibold" : "text-[#0f2342] font-semibold"}>
              {item.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}
