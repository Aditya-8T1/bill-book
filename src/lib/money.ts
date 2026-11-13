// All money is kept in paise (integers) so totals never pick up floating-point
// errors like 0.1 + 0.2. Rounding is to the nearest paisa, halves up.

export interface Line {
  name: string;
  unit: string;
  /** Price per unit, in paise. */
  price: number;
  /** Quantity; can be a decimal for loose goods (1.5 kg). */
  qty: number;
}

export type Discount = { type: "pct" | "amt"; value: number };

export interface Totals {
  subtotal: number;
  discount: number;
  taxable: number;
  tax: number;
  total: number;
}

export const lineAmount = (l: Line) => Math.round(l.qty * l.price);

export function computeTotals(lines: Line[], discount: Discount, taxPct: number): Totals {
  const subtotal = lines.reduce((s, l) => s + lineAmount(l), 0);
  const raw = discount.type === "pct" ? Math.round((subtotal * clamp(discount.value, 0, 100)) / 100) : Math.round(Math.max(0, discount.value) * 100);
  const disc = Math.min(subtotal, raw);
  const taxable = subtotal - disc;
  const tax = Math.round((taxable * Math.max(0, taxPct)) / 100);
  return { subtotal, discount: disc, taxable, tax, total: taxable + tax };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const group = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const group2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₹4,860 or ₹232.47 (paise shown only when there are any). */
export function rupees(paise: number): string {
  const neg = paise < 0 ? "−" : "";
  const p = Math.abs(paise);
  return `${neg}₹${p % 100 === 0 ? group.format(p / 100) : group2.format(p / 100)}`;
}

/** Exact amount with two decimals, as UPI expects: "232.47". */
export const upiAmount = (paise: number) => (paise / 100).toFixed(2);

/** Parse "120", "99.5" or "1,250.75" typed by the user into paise. */
export function toPaise(input: string | number): number {
  const n = typeof input === "number" ? input : Number(String(input).replace(/,/g, "").trim());
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

export const qtyLabel = (q: number) => (Number.isInteger(q) ? String(q) : String(Math.round(q * 1000) / 1000));
