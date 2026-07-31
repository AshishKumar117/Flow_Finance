import { CURRENCIES, type CurrencyMeta } from "./constants";

/**
 * Money helpers.
 *
 * All monetary values are stored in the database as INTEGER amounts in the
 * smallest currency unit (e.g. cents for USD/EUR). We never store or compute
 * with raw floating-point dollars, which avoids the classic
 * 0.1 + 0.2 !== 0.3 class of rounding bugs in financial code.
 */

export type Rate = {
  baseCurrency: string;
  targetCurrency: string;
  rate: number;
};

/** Parse a user-supplied decimal string like "1,234.56" into integer cents. */
export function parseAmountToCents(input: string | number): number {
  if (typeof input === "number") return Math.round(input * 100);
  const cleaned = String(input).trim().replace(/,/g, "");
  const m = cleaned.match(/^(-?)(\d+)(?:\.(\d+))?$/);
  if (!m) throw new Error(`Invalid amount: "${input}"`);
  const sign = m[1] === "-" ? -1 : 1;
  const whole = parseInt(m[2] || "0", 10);
  const fracRaw = m[3] ?? "";
  const frac = Math.round(parseFloat(`0.${fracRaw}`) * 100);
  return sign * (whole * 100 + frac);
}

/** Format integer cents for display, e.g. formatMoney(123456, "USD") -> "$1,234.56". */
export function formatMoney(cents: number, currency: string = "USD"): string {
  const meta: CurrencyMeta = CURRENCIES[currency] ?? CURRENCIES.USD;
  const neg = cents < 0;
  const abs = Math.abs(cents);
  const raw = abs.toFixed(meta.decimals);
  const [whole, dec] = raw.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const amount = dec ? `${grouped}.${dec}` : grouped;
  return `${neg ? "-" : ""}${meta.symbol}${amount}`;
}

/** Format a decimal number (e.g. for charts/tooltips). */
export function formatDecimal(value: number, currency: string = "USD"): string {
  const meta: CurrencyMeta = CURRENCIES[currency] ?? CURRENCIES.USD;
  return value.toLocaleString("en-US", {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  });
}

/** Integer cents -> decimal number (safe for charting only). */
export function centsToNumber(cents: number): number {
  return cents / 100;
}

/** Convert an amount of `cents` in currency `from` to currency `to` using the rates table. */
export function convertAmount(
  cents: number,
  from: string,
  to: string,
  rates: Rate[]
): number {
  if (from === to) return cents;
  const direct = rates.find((r) => r.baseCurrency === from && r.targetCurrency === to);
  if (direct) return cents * direct.rate;
  const inverse = rates.find((r) => r.baseCurrency === to && r.targetCurrency === from);
  if (inverse) return cents / inverse.rate;
  // fall back through a shared base (first available base currency)
  const base = rates.find((r) => r.baseCurrency === from)?.baseCurrency;
  if (base) {
    const via = convertAmount(cents, from, base, rates);
    return convertAmount(via, base, to, rates);
  }
  return cents;
}
