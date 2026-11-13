import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, FileSpreadsheet, Plus, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/misc";
import { downloadBlob } from "@/lib/billImage";
import { lineAmount, qtyLabel, rupees } from "@/lib/money";
import { dayKey, type Bill } from "@/lib/store";

export function Sales({ bills, shopName, onOpen, onNew }: { bills: Bill[]; shopName: string; onOpen: (id: string) => void; onNew: () => void }) {
  const [day, setDay] = useState(() => new Date());
  const key = dayKey(day);
  const today = dayKey(new Date());
  const list = useMemo(() => bills.filter((b) => dayKey(new Date(b.createdAt)) === key), [bills, key]);
  const total = list.reduce((s, b) => s + b.totals.total, 0);
  const upi = list.filter((b) => b.payment === "upi").reduce((s, b) => s + b.totals.total, 0);
  const cash = total - upi;
  const top = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of list) for (const l of b.lines) m.set(l.name, (m.get(l.name) ?? 0) + lineAmount(l));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  }, [list]);
  const shift = (n: number) => setDay((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
  const label = key === today ? "Today" : key === dayKey(new Date(Date.now() - 864e5)) ? "Yesterday" : day.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  const upiShare = total ? upi / total : 0;

  const exportCsv = () => {
    const rows = [["Bill", "Time", "Customer", "Items", "Subtotal", "Discount", "Tax", "Total", "Payment"]];
    for (const b of [...list].reverse())
      rows.push([
        String(b.no),
        new Date(b.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }),
        b.customer.name,
        b.lines.map((l) => `${l.name} x${qtyLabel(l.qty)}`).join("; "),
        ...[b.totals.subtotal, b.totals.discount, b.totals.tax, b.totals.total].map((p) => (p / 100).toFixed(2)),
        b.payment.toUpperCase(),
      ]);
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    downloadBlob(new Blob([csv], { type: "text/csv" }), `${shopName.replace(/\W+/g, "-")}-sales-${key}.csv`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Button variant="outline" size="icon-lg" className="rounded-full" onClick={() => shift(-1)} aria-label="Previous day">
          <ChevronLeft />
        </Button>
        <h1 className="font-display text-[26px] font-semibold">{label}</h1>
        <Button variant="outline" size="icon-lg" className="rounded-full" onClick={() => shift(1)} disabled={key === today} aria-label="Next day">
          <ChevronRight />
        </Button>
      </div>

      <Card className="gap-3 px-5 py-5">
        <span className="text-sm font-medium text-muted-foreground">Total sales</span>
        <strong data-testid="day-total" className="font-display tnum -mt-1 text-[44px] leading-none font-bold text-primary">
          {rupees(total)}
        </strong>
        <span className="text-sm text-muted-foreground">
          {list.length} bill{list.length === 1 ? "" : "s"}
        </span>
        {total > 0 && (
          <div className="mt-1 flex flex-col gap-2">
            <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden>
              <motion.span className="h-full bg-success" initial={{ width: 0 }} animate={{ width: `${upiShare * 100}%` }} transition={{ duration: 0.5, ease: "easeOut" }} />
              <span className="h-full flex-1 bg-foreground/80" />
            </div>
            <div className="flex justify-between text-sm">
              <span className="flex items-center gap-1.5">
                <i className="size-2 rounded-full bg-success" /> UPI <b className="tnum font-semibold">{rupees(upi)}</b>
              </span>
              <span className="flex items-center gap-1.5">
                <i className="size-2 rounded-full bg-foreground/80" /> Cash <b className="tnum font-semibold">{rupees(cash)}</b>
              </span>
            </div>
          </div>
        )}
      </Card>

      {top.length > 0 && (
        <Card className="gap-1 px-4">
          <h3 className="mb-1 text-sm font-semibold text-muted-foreground">Top items</h3>
          {top.map(([n, v], i) => (
            <div key={n} className="flex items-center gap-3 py-1.5">
              <span className="font-display tnum w-4 text-sm text-muted-foreground">{i + 1}</span>
              <span className="flex-1">{n}</span>
              <span className="tnum font-semibold">{rupees(v)}</span>
            </div>
          ))}
        </Card>
      )}

      <Card className="gap-0 py-1">
        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
            <ReceiptText className="size-8 text-muted-foreground" strokeWidth={1.5} />
            <p className="text-muted-foreground">No bills {label === "Today" ? "yet today" : `on ${label}`}.</p>
          </div>
        ) : (
          <ul className="bills">
            {list.map((b, i) => (
              <motion.li key={b.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i, 8) * 0.025 }} className="border-b last:border-b-0">
                <button onClick={() => onOpen(b.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-muted/60">
                  <span className="font-display tnum flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-semibold">#{b.no}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <strong className="truncate font-semibold">{b.customer.name || `${b.lines.length} item${b.lines.length === 1 ? "" : "s"}`}</strong>
                    <small className="truncate text-[13px] text-muted-foreground">
                      {new Date(b.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })} · {b.lines.length} item{b.lines.length === 1 ? "" : "s"} ·{" "}
                      {b.payment === "upi" ? "UPI" : "Cash"}
                    </small>
                  </span>
                  <span className="tnum font-semibold">{rupees(b.totals.total)}</span>
                </button>
              </motion.li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-2.5">
        <Button size="lg" variant="outline" disabled={list.length === 0} onClick={exportCsv}>
          <FileSpreadsheet /> Export CSV
        </Button>
        <Button size="lg" onClick={onNew}>
          <Plus /> New bill
        </Button>
      </div>
    </div>
  );
}
