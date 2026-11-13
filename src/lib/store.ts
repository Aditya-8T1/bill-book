// Everything is saved on the phone (localStorage), so bills survive flight
// mode, closing the app and restarting the phone. Nothing goes to a server.

import { useEffect, useState } from "react";
import type { Discount, Line, Totals } from "./money";

export interface Shop {
  name: string;
  address: string;
  phone: string;
  upiId: string;
  upiName: string;
  gstin: string;
  defaultTax: number;
}

export interface Item {
  id: string;
  name: string;
  unit: string;
  price: number; // paise
}

export interface Bill {
  id: string;
  no: number;
  createdAt: string; // ISO time
  customer: { name: string; phone: string };
  lines: Line[];
  discount: Discount;
  taxPct: number;
  totals: Totals;
  payment: "upi" | "cash";
}

export interface Data {
  shop: Shop | null;
  items: Item[];
  bills: Bill[];
  nextNo: number;
  /** True while the demo shop and items from SAMPLE are loaded. */
  sample?: boolean;
}

const KEY = "billbook.v1";
export const EMPTY: Data = { shop: null, items: [], bills: [], nextNo: 101 };

export function load(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const d: Data = { ...EMPTY, ...(JSON.parse(raw) as Data) };
    // Sample shops loaded before the "sample" flag existed.
    if (d.sample === undefined && d.shop?.upiId === "sharmastores@okaxis") d.sample = true;
    return d;
  } catch {
    return EMPTY;
  }
}

function save(d: Data): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
    return true;
  } catch {
    return false;
  }
}

/** App state that writes itself to the phone on every change. */
export function useData() {
  const [data, setData] = useState<Data>(load);
  const [saveFailed, setSaveFailed] = useState(false);
  useEffect(() => {
    setSaveFailed(!save(data));
  }, [data]);
  useEffect(() => {
    // Ask the browser not to clear our storage when the phone is low on space.
    navigator.storage?.persist?.().catch(() => {});
  }, []);
  return { data, setData, saveFailed };
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** Local calendar day, e.g. "2026-11-13". */
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const SAMPLE: { shop: Shop; items: Omit<Item, "id">[] } = {
  shop: {
    name: "Sharma Stores",
    address: "12, 4th Cross, Jayanagar, Bengaluru",
    phone: "98450 12345",
    upiId: "sharmastores@okaxis",
    upiName: "Sharma Stores",
    gstin: "",
    defaultTax: 0,
  },
  items: [
    { name: "Rice", unit: "kg", price: 6000 },
    { name: "Sunflower oil", unit: "L", price: 16500 },
    { name: "Atta", unit: "kg", price: 5200 },
    { name: "Toor dal", unit: "kg", price: 11850 },
    { name: "Sugar", unit: "kg", price: 4800 },
    { name: "Milk", unit: "pc", price: 2800 },
    { name: "Bread", unit: "pc", price: 4500 },
    { name: "Eggs", unit: "pc", price: 650 },
    { name: "Tea powder", unit: "kg", price: 48000 },
    { name: "Bath soap", unit: "pc", price: 3800 },
    { name: "Toothpaste", unit: "pc", price: 9950 },
    { name: "Biscuits", unit: "pack", price: 1000 },
  ],
};
