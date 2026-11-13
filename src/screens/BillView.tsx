import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import QRCode from "qrcode";
import { ArrowLeft, Banknote, ImageDown, Plus, QrCode } from "lucide-react";
import { SumRow } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { billDate, billPng, billUpiLink, downloadBlob, shareBill } from "@/lib/billImage";
import { lineAmount, qtyLabel, rupees } from "@/lib/money";
import type { Bill, Shop } from "@/lib/store";

export function BillView({ bill, shop, fresh, onBack, onNew }: { bill: Bill; shop: Shop; fresh: boolean; onBack: () => void; onNew: () => void }) {
  const link = bill.payment === "upi" ? billUpiLink(bill, shop) : null;
  const qr = useRef<HTMLCanvasElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (link && qr.current) QRCode.toCanvas(qr.current, link, { width: 232, margin: 1, errorCorrectionLevel: "M" });
  }, [link]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Button variant="ghost" className="-ml-2 text-primary hover:text-primary" onClick={onBack}>
          <ArrowLeft /> Back
        </Button>
        <Badge variant={bill.payment === "upi" ? "success" : "secondary"} className="px-2.5 py-1">
          {bill.payment === "upi" ? <QrCode /> : <Banknote />}
          {bill.payment === "upi" ? "UPI" : "Cash"}
        </Badge>
      </div>

      {/* A freshly saved bill prints out of the slot; old bills just open. */}
      <div className="relative pt-1.5">
        <div aria-hidden className="absolute inset-x-0 top-0 h-3 rounded-full bg-foreground/85 shadow-inner" />
        <motion.article
          aria-label={`Bill ${bill.no}`}
          initial={fresh ? { clipPath: "inset(0 0 100% 0)", y: -24 } : false}
          animate={{ clipPath: "inset(0 0 0% 0)", y: 0 }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="receipt-edge relative mx-2 mb-3 rounded-b-sm bg-card px-5 pt-5 pb-6 shadow-[0_8px_24px_-12px_rgba(31,26,23,0.35)]"
        >
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-2xl leading-tight font-semibold">{shop.name}</h2>
              {(shop.address || shop.phone) && <p className="mt-1 text-sm text-muted-foreground">{[shop.address, shop.phone && `Ph ${shop.phone}`].filter(Boolean).join(" · ")}</p>}
              {shop.gstin && <p className="text-sm text-muted-foreground">GSTIN {shop.gstin}</p>}
            </div>
            <span className="font-display tnum rounded-md bg-muted px-2 py-1 text-sm font-semibold text-muted-foreground">#{bill.no}</span>
          </header>
          <p className="mt-3 border-b border-dashed pb-3 text-sm text-muted-foreground">
            {billDate(bill.createdAt)}
            {(bill.customer.name || bill.customer.phone) && ` · ${[bill.customer.name, bill.customer.phone].filter(Boolean).join(", ")}`}
          </p>

          <table className="my-1 w-full">
            <tbody>
              {bill.lines.map((l, i) => (
                <tr key={i} className="border-b border-dashed">
                  <td className="py-2.5 align-top">
                    <span className="font-medium">{l.name}</span>
                    <small className="tnum block text-[13px] text-muted-foreground">
                      {qtyLabel(l.qty)}
                      {l.unit !== "pc" ? ` ${l.unit}` : ""} × {rupees(l.price)}
                    </small>
                  </td>
                  <td className="tnum py-2.5 text-right align-top font-semibold whitespace-nowrap">{rupees(lineAmount(l))}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex flex-col gap-1 pt-2">
            <SumRow label="Subtotal" value={bill.totals.subtotal} />
            {bill.totals.discount > 0 && <SumRow label={`Discount${bill.discount.type === "pct" ? ` (${bill.discount.value}%)` : ""}`} value={-bill.totals.discount} />}
            {bill.totals.tax > 0 && <SumRow label={`GST (${bill.taxPct}%)`} value={bill.totals.tax} />}
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-semibold">Total</span>
              <strong data-testid="bill-total" className="font-display tnum text-[32px] leading-none font-bold">
                {rupees(bill.totals.total)}
              </strong>
            </div>
          </div>

          {link ? (
            <div className="qr mt-5 flex flex-col items-center gap-1 border-t border-dashed pt-5">
              <div className="rounded-xl border-2 border-foreground p-2">
                <canvas ref={qr} data-upi={link} aria-label={`UPI QR code for ${rupees(bill.totals.total)}`} className="block size-[232px] [image-rendering:pixelated]" />
              </div>
              <p className="mt-2 text-center">
                Scan to pay <strong className="tnum">{rupees(bill.totals.total)}</strong> with any UPI app
              </p>
              <p className="text-sm text-muted-foreground">{shop.upiId}</p>
            </div>
          ) : bill.payment === "upi" ? (
            <p className="mt-4 rounded-lg bg-haldi/15 px-3 py-2 text-sm">No UPI ID set in Shop, so there's no QR on this bill.</p>
          ) : (
            <p className="mt-4 border-t border-dashed pt-4 text-center text-muted-foreground">Paid in cash · Thank you!</p>
          )}
        </motion.article>
      </div>

      <div className="mt-2 flex flex-col gap-2.5">
        <Button
          size="xl"
          className="bg-success text-white hover:bg-success/90"
          onClick={async () => {
            setMsg(null);
            const r = await shareBill(bill, shop);
            if (r === "fallback") setMsg(navigator.onLine ? "Bill image saved. WhatsApp is opening; attach the image there." : "Bill image saved to your phone. Share it on WhatsApp when you're back online.");
          }}
        >
          <WhatsApp /> Share on WhatsApp
        </Button>
        <div className="grid grid-cols-2 gap-2.5">
          <Button size="lg" variant="outline" onClick={async () => downloadBlob(await billPng(bill, shop), `${shop.name.replace(/\W+/g, "-")}-bill-${bill.no}.png`)}>
            <ImageDown /> Save image
          </Button>
          <Button size="lg" variant="outline" onClick={onNew}>
            <Plus /> New bill
          </Button>
        </div>
        {msg && (
          <p className="text-center text-sm text-muted-foreground" role="status">
            {msg}
          </p>
        )}
      </div>
    </div>
  );
}

function WhatsApp() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3a.4.4 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z" />
    </svg>
  );
}
