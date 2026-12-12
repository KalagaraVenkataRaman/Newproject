import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind class names, letting later classes override earlier ones. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a 0–1 probability as a whole-number percentage string. */
export function formatPercent(p: number): string {
  if (!Number.isFinite(p)) return "—";
  return `${Math.round(Math.min(Math.max(p, 0), 1) * 100)}%`;
}

/** Locale-aware short date, e.g. "12 Dec 2026". */
export function formatDate(iso: string, locale = "en-IN"): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
}
