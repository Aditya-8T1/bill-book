import { upiAmount } from "./money";

/** UPI IDs look like name@bank (e.g. sharmastores@okaxis). */
export const isUpiId = (id: string) => /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,64}$/.test(id.trim());

/**
 * UPI payment link (NPCI "upi://pay" format). Scanning its QR opens any UPI app
 * with the payee and the exact amount filled in.
 *   pa = payee UPI ID, pn = payee name, am = amount (2 decimals),
 *   cu = currency, tn = note shown to the payer.
 */
export function upiLink(opts: { upiId: string; payee: string; amountPaise: number; note: string }): string {
  const params = [
    ["pa", opts.upiId.trim()],
    ["pn", opts.payee.trim()],
    ["am", upiAmount(opts.amountPaise)],
    ["cu", "INR"],
    ["tn", opts.note],
  ];
  // Keep "@" readable in the UPI ID, as printed UPI QRs do; some apps don't decode %40.
  return "upi://pay?" + params.map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%40/g, "@")}`).join("&");
}
