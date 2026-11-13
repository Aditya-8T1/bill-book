import type { Discount, Line } from "./money";
import type { Shop } from "./store";

export interface Draft {
  lines: Line[];
  discount: Discount;
  taxPct: number;
  payment: "upi" | "cash";
  customer: { name: string; phone: string };
}

export const newDraft = (shop: Shop | null): Draft => ({
  lines: [],
  discount: { type: "pct", value: 0 },
  taxPct: shop?.defaultTax ?? 0,
  payment: "upi",
  customer: { name: "", phone: "" },
});

export const UNITS = ["pc", "kg", "g", "L", "ml", "pack", "dozen"];
export const TAXES = [0, 5, 12, 18, 28];
