import { describe, expect, it } from "vitest";
import { computeTotals, rupees, toPaise, upiAmount, type Line } from "./money";
import { isUpiId, upiLink } from "./upi";

const L = (name: string, qty: number, rupeesEach: number): Line => ({ name, unit: "", qty, price: toPaise(rupeesEach) });

// The same 5 bills worked out by hand in REPORT.md.
const HAND = [
  { lines: [L("Rice", 2, 60), L("Oil", 1, 165)], disc: { type: "pct", value: 0 }, tax: 0, expect: { subtotal: 28500, discount: 0, tax: 0, total: 28500 } },
  { lines: [L("Sugar", 1.5, 48), L("Milk", 3, 28), L("Bread", 2, 45)], disc: { type: "pct", value: 10 }, tax: 5, expect: { subtotal: 24600, discount: 2460, tax: 1107, total: 23247 } },
  { lines: [L("Atta", 5, 52), L("Toor dal", 2, 118.5)], disc: { type: "amt", value: 20 }, tax: 12, expect: { subtotal: 49700, discount: 2000, tax: 5724, total: 53424 } },
  { lines: [L("Soap", 4, 38), L("Toothpaste", 2, 99.5), L("Biscuits", 6, 10)], disc: { type: "pct", value: 0 }, tax: 18, expect: { subtotal: 41100, discount: 0, tax: 7398, total: 48498 } },
  { lines: [L("Tea", 0.25, 480), L("Eggs", 12, 6.5)], disc: { type: "pct", value: 5 }, tax: 5, expect: { subtotal: 19800, discount: 990, tax: 941, total: 19751 } },
] as const;

describe("bill totals match hand calculation", () => {
  HAND.forEach((b, i) =>
    it(`bill ${i + 1}: total ${rupees(b.expect.total)}`, () => {
      const t = computeTotals([...b.lines], { ...b.disc }, b.tax);
      expect(t).toMatchObject(b.expect);
      expect(t.taxable).toBe(t.subtotal - t.discount);
    }),
  );
});

describe("money edge cases", () => {
  it("never lets a flat discount go below zero", () => {
    expect(computeTotals([L("A", 1, 50)], { type: "amt", value: 80 }, 5).total).toBe(0);
  });
  it("clamps percent discounts to 0-100", () => {
    expect(computeTotals([L("A", 1, 50)], { type: "pct", value: 150 }, 0).total).toBe(0);
  });
  it("avoids floating-point drift (0.1 + 0.2)", () => {
    expect(computeTotals([L("A", 1, 0.1), L("B", 1, 0.2)], { type: "pct", value: 0 }, 0).total).toBe(30);
  });
  it("formats rupees the Indian way", () => {
    expect(rupees(486000)).toBe("₹4,860");
    expect(rupees(12345678)).toBe("₹1,23,456.78");
    expect(upiAmount(28500)).toBe("285.00");
  });
  it("parses typed amounts", () => {
    expect(toPaise("1,250.75")).toBe(125075);
    expect(toPaise("abc")).toBeNaN();
  });
});

describe("UPI", () => {
  it("builds a standard upi://pay link with the exact amount", () => {
    const link = upiLink({ upiId: "sharmastores@okaxis", payee: "Sharma Stores", amountPaise: 23247, note: "Bill #102" });
    expect(link).toBe("upi://pay?pa=sharmastores@okaxis&pn=Sharma%20Stores&am=232.47&cu=INR&tn=Bill%20%23102");
  });
  it("checks UPI ID format", () => {
    expect(isUpiId("sharmastores@okaxis")).toBe(true);
    expect(isUpiId("9845012345@ybl")).toBe(true);
    expect(isUpiId("not an id")).toBe(false);
    expect(isUpiId("@okaxis")).toBe(false);
  });
});
