"use client";

import type { CSSProperties, ReactNode } from "react";
import { useEffect, useRef } from "react";

interface RevealOnScrollProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
  resetKey?: string | number;
}

/**
 * Lightweight, GPU-composited scroll-reveal wrapper using IntersectionObserver.
 * Keeps elements visible in SSR, reduced-motion mode, and above-the-fold viewports,
 * revealing offscreen items with a subtle upward fade as the user scrolls.
 */
export function RevealOnScroll({
  children,
  className = "",
  delayMs = 0,
  resetKey,
}: RevealOnScrollProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (
      prefersReducedMotion ||
      typeof IntersectionObserver === "undefined"
    ) {
      el.dataset.revealState = "visible";
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight + 40) {
      el.dataset.revealState = "visible";
      return;
    }

    el.dataset.revealState = "ready";

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (
            entry.isIntersecting ||
            entry.boundingClientRect.top <= window.innerHeight + 40
          ) {
            el.dataset.revealState = "visible";
            observer.unobserve(el);
            break;
          }
        }
      },
      {
        threshold: 0.01,
        rootMargin: "0px 0px 40px 0px",
      }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, [resetKey]);

  const style =
    delayMs > 0
      ? ({ "--reveal-delay": `${delayMs}ms` } as CSSProperties)
      : undefined;

  return (
    <div
      ref={ref}
      className={`reveal-on-scroll ${className}`.trim()}
      style={style}
    >
      {children}
    </div>
  );
}

interface ScrollParallaxProps {
  children: ReactNode;
  className?: string;
  maxShift?: number;
}

/**
 * Subtle vertical scroll parallax wrapper clamped to a few pixels so layouts
 * stay crisp with zero horizontal overflow or layout shift.
 */
export function ScrollParallax({
  children,
  className = "",
  maxShift = 10,
}: ScrollParallaxProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;

    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      el.style.transform = "";
      return;
    }

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const rect = el.getBoundingClientRect();
      const viewportHeight = window.innerHeight || 1;
      const effectiveShift = window.innerWidth < 768 ? Math.min(maxShift, 6) : maxShift;
      const elementCenter = rect.top + rect.height / 2;
      const normalizedOffset = (elementCenter - viewportHeight / 2) / viewportHeight;
      const clampedOffset = Math.max(-1, Math.min(1, normalizedOffset));
      const shiftY = Number((clampedOffset * -effectiveShift).toFixed(2));
      el.style.transform = `translate3d(0, ${shiftY}px, 0)`;
    };

    const scheduleUpdate = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [maxShift]);

  return (
    <div ref={ref} className={`parallax-float-target ${className}`.trim()}>
      {children}
    </div>
  );
}
