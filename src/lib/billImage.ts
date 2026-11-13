// Draws a bill as a PNG (receipt style) for sharing on WhatsApp.

import QRCode from "qrcode";
import { lineAmount, qtyLabel, rupees } from "./money";
import type { Bill, Shop } from "./store";
import { isUpiId, upiLink } from "./upi";

export const billUpiLink = (bill: Bill, shop: Shop) =>
  isUpiId(shop.upiId) ? upiLink({ upiId: shop.upiId, payee: shop.upiName || shop.name, amountPaise: bill.totals.total, note: `Bill #${bill.no} ${shop.name}`.slice(0, 50) }) : null;

export const billDate = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export async function billPng(bill: Bill, shop: Shop): Promise<Blob> {
  const W = 720;
  const pad = 44;
  const link = bill.payment === "upi" ? billUpiLink(bill, shop) : null;
  const rows = bill.lines.length;
  const extraRows = (bill.totals.discount ? 1 : 0) + (bill.totals.tax ? 1 : 0);
  const H = 330 + rows * 46 + extraRows * 34 + 120 + (link ? 400 : 60) + (bill.customer.name || bill.customer.phone ? 34 : 0);
  const c = document.createElement("canvas");
  const s = 2; // crisp on phone screens
  c.width = W * s;
  c.height = H * s;
  const g = c.getContext("2d")!;
  g.scale(s, s);
  const font = (w: number, px: number) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const ink = "#16213a";
  const muted = "#5b6478";

  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#1f3fbf";
  g.fillRect(0, 0, W, 10);

  let y = 66;
  g.fillStyle = ink;
  g.font = font(800, 34);
  g.fillText(shop.name, pad, y);
  g.font = font(600, 22);
  g.textAlign = "right";
  g.fillStyle = muted;
  g.fillText(`#${bill.no}`, W - pad, y);
  g.textAlign = "left";
  g.font = font(400, 19);
  y += 32;
  const sub = [shop.address, shop.phone && `Ph ${shop.phone}`, shop.gstin && `GSTIN ${shop.gstin}`].filter(Boolean).join(" · ");
  if (sub) {
    g.fillText(sub.slice(0, 70), pad, y);
    y += 28;
  }
  g.fillText(billDate(bill.createdAt), pad, y);
  if (bill.customer.name || bill.customer.phone) {
    y += 30;
    g.fillText(`Customer: ${[bill.customer.name, bill.customer.phone].filter(Boolean).join(", ")}`, pad, y);
  }
  y += 26;
  dashed(g, pad, y, W - pad);

  y += 42;
  g.font = font(600, 17);
  g.fillStyle = muted;
  g.fillText("ITEM", pad, y);
  g.textAlign = "right";
  g.fillText("QTY × RATE", W - pad - 170, y);
  g.fillText("AMOUNT", W - pad, y);
  g.textAlign = "left";
  for (const l of bill.lines) {
    y += 46;
    g.fillStyle = ink;
    g.font = font(500, 22);
    g.fillText(l.name.slice(0, 26), pad, y);
    g.textAlign = "right";
    g.fillStyle = muted;
    g.font = font(400, 19);
    g.fillText(`${qtyLabel(l.qty)}${l.unit && l.unit !== "pc" ? " " + l.unit : ""} × ${rupees(l.price)}`, W - pad - 170, y);
    g.fillStyle = ink;
    g.font = font(600, 22);
    g.fillText(rupees(lineAmount(l)), W - pad, y);
    g.textAlign = "left";
  }
  y += 28;
  dashed(g, pad, y, W - pad);

  const sumRow = (label: string, value: string, bold = false) => {
    y += bold ? 48 : 34;
    g.fillStyle = bold ? ink : muted;
    g.font = font(bold ? 800 : 500, bold ? 30 : 20);
    g.fillText(label, pad, y);
    g.textAlign = "right";
    g.fillText(value, W - pad, y);
    g.textAlign = "left";
  };
  sumRow("Subtotal", rupees(bill.totals.subtotal));
  if (bill.totals.discount) sumRow(`Discount${bill.discount.type === "pct" ? ` (${bill.discount.value}%)` : ""}`, "−" + rupees(bill.totals.discount));
  if (bill.totals.tax) sumRow(`GST (${bill.taxPct}%)`, rupees(bill.totals.tax));
  sumRow("Total", rupees(bill.totals.total), true);

  if (link) {
    y += 34;
    const qr = document.createElement("canvas");
    await QRCode.toCanvas(qr, link, { width: 280, margin: 1, errorCorrectionLevel: "M" });
    g.drawImage(qr, (W - 280) / 2, y);
    y += 300;
    g.textAlign = "center";
    g.fillStyle = ink;
    g.font = font(700, 22);
    g.fillText(`Scan to pay ${rupees(bill.totals.total)} with any UPI app`, W / 2, y);
    y += 28;
    g.fillStyle = muted;
    g.font = font(400, 18);
    g.fillText(`UPI: ${shop.upiId}`, W / 2, y);
  } else {
    y += 40;
    g.textAlign = "center";
    g.fillStyle = muted;
    g.font = font(500, 20);
    g.fillText(bill.payment === "cash" ? "Paid in cash · Thank you!" : "Thank you!", W / 2, y);
  }
  g.textAlign = "left";
  // Trim the canvas to what was drawn.
  const used = Math.min(H, Math.ceil(y + 44));
  const out = document.createElement("canvas");
  out.width = c.width;
  out.height = used * s;
  const og = out.getContext("2d")!;
  og.fillStyle = "#ffffff";
  og.fillRect(0, 0, out.width, out.height);
  og.drawImage(c, 0, 0);
  return new Promise((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error("Image failed"))), "image/png"));
}

function dashed(g: CanvasRenderingContext2D, x1: number, y: number, x2: number) {
  g.save();
  g.strokeStyle = "#c9cfdb";
  g.setLineDash([8, 6]);
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x1, y);
  g.lineTo(x2, y);
  g.stroke();
  g.restore();
}

/**
 * Share the bill image. On phones this opens the share sheet (pick WhatsApp).
 * Where sharing files isn't supported, it saves the image and opens WhatsApp
 * with a text summary instead.
 */
export async function shareBill(bill: Bill, shop: Shop): Promise<"shared" | "fallback" | "cancelled"> {
  const blob = await billPng(bill, shop);
  const file = new File([blob], `${shop.name.replace(/\W+/g, "-")}-bill-${bill.no}.png`, { type: "image/png" });
  const text = `${shop.name} · Bill #${bill.no} · Total ${rupees(bill.totals.total)}`;
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `Bill #${bill.no}`, text });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
    }
  }
  downloadBlob(blob, file.name);
  const phone = bill.customer.phone.replace(/\D/g, "");
  const to = phone.length === 10 ? "91" + phone : phone;
  window.open(`https://wa.me/${to}?text=${encodeURIComponent(text + "\n(Bill image saved to your phone. Attach it here.)")}`, "_blank", "noopener");
  return "fallback";
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
