"use client";

import { ReactNode } from "react";
import PageBreadcrumb, { BreadcrumbItem } from "@/components/PageBreadcrumb";

interface PageHeaderProps {
  breadcrumbs: BreadcrumbItem[];
  eyebrow?: string;
  title: ReactNode;
  subtitle?: string;
  actions?: ReactNode;
  centered?: boolean;
}

/**
 * Shared light-theme-first civic header used across public KanoonKOSH pages
 * to keep vertical rhythm, typography hierarchy, and contrast consistent.
 */
export default function PageHeader({
  breadcrumbs,
  eyebrow,
  title,
  subtitle,
  actions,
  centered = false,
}: PageHeaderProps) {
  return (
    <section className="border-b border-slate-200/80 bg-white py-10 sm:py-12">
      <div className="page-container">
        <div className={centered ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
          <div className={`mb-4 flex ${centered ? "justify-center" : "justify-start"}`}>
            <PageBreadcrumb items={breadcrumbs} />
          </div>

          {eyebrow && (
            <span className="hero-reveal-up inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#faf9f6] px-3 py-1 text-xs font-semibold text-[#0f2342]">
              {eyebrow}
            </span>
          )}

          <h1
            className="hero-reveal-up font-editorial mt-3 text-3xl font-bold tracking-tight text-[#0f2342] sm:text-4xl leading-tight"
            style={{ animationDelay: "70ms" }}
          >
            {title}
          </h1>

          {subtitle && (
            <p
              className="hero-reveal-up mt-3 text-sm sm:text-base leading-relaxed text-[#475569]"
              style={{ animationDelay: "130ms" }}
            >
              {subtitle}
            </p>
          )}

          {actions && (
            <div
              className={`hero-reveal-up mt-6 flex flex-wrap gap-3 ${
                centered ? "justify-center" : "justify-start"
              }`}
              style={{ animationDelay: "180ms" }}
            >
              {actions}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
