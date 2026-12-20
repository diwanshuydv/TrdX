import type { Currency } from "@/lib/types/domain";

/**
 * Number formatting. Every formatter is deterministic and locale-pinned so
 * server and client render identical strings (no hydration drift), and
 * negative numbers use a true minus sign (U+2212) for clean tabular columns.
 */

const MINUS = "−";
const cache = new Map<string, Intl.NumberFormat>();

function nf(locale: string, opts: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = locale + JSON.stringify(opts);
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, opts);
    cache.set(key, f);
  }
  return f;
}

const fixMinus = (s: string) => s.replace(/-/g, MINUS);

export const localeFor = (currency: Currency) => (currency === "INR" ? "en-IN" : "en-US");

export interface MoneyOptions {
  decimals?: number;
  compact?: boolean;
  signed?: boolean;
}

export function formatMoney(value: number, currency: Currency, opts: MoneyOptions = {}): string {
  const { decimals = 0, compact = false, signed = false } = opts;
  const f = nf(localeFor(currency), {
    style: "currency",
    currency,
    notation: compact ? "compact" : "standard",
    minimumFractionDigits: compact ? 0 : decimals,
    maximumFractionDigits: compact ? 1 : decimals,
    signDisplay: signed ? "exceptZero" : "auto",
  });
  return fixMinus(f.format(Number.isFinite(value) ? value : 0));
}

export function formatNumber(value: number, decimals = 0, locale = "en-US"): string {
  return fixMinus(
    nf(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(
      Number.isFinite(value) ? value : 0,
    ),
  );
}

export function formatCompact(value: number, locale = "en-US"): string {
  return fixMinus(nf(locale, { notation: "compact", maximumFractionDigits: 1 }).format(value));
}

export function formatPct(value: number, decimals = 2, signed = true): string {
  const f = nf("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    signDisplay: signed ? "exceptZero" : "auto",
  });
  return `${fixMinus(f.format(Number.isFinite(value) ? value : 0))}%`;
}

export function formatPrice(value: number, precision: number): string {
  return formatNumber(value, precision);
}

/** mm:ss countdown. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function signClass(value: number): "text-profit" | "text-loss" | "text-mid" {
  if (value > 0) return "text-profit";
  if (value < 0) return "text-loss";
  return "text-mid";
}
