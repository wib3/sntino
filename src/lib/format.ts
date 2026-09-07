import { site } from "./site";

/** Format a numeric price as currency (e.g. $14.00). */
export function formatMoney(value: number | string | null | undefined): string {
  const n = typeof value === "string" ? Number(value) : (value ?? 0);
  return new Intl.NumberFormat(site.locale, {
    style: "currency",
    currency: site.currency,
  }).format(Number.isFinite(n) ? n : 0);
}

/** Format an ISO timestamp as a short date (e.g. Sep 7, 2026). */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(site.locale, {
    dateStyle: "medium",
  }).format(d);
}

/** Format an ISO timestamp with time (e.g. Sep 7, 2026, 2:45 PM). */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(site.locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

/** Date input min (today) — used to keep pickup dates in the future. */
export function todayISO(): string {
  return new Date().toISOString().split("T")[0];
}

/**
 * Pretty-print a phone. We store phones as digits only, so this formats them
 * for display — e.g. "15550147886" → "(555) 014-7886".
 */
export function prettyPhone(phone: string | null | undefined): string {
  const d = (phone ?? "").replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("1")) {
    return `+1 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}`;
  }
  if (d.length === 10) {
    return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  }
  return phone ?? "—";
}
