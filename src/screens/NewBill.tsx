import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Banknote, ChevronDown, Minus, PackagePlus, Plus, QrCode, ReceiptText, Search, UserRound, X } from "lucide-react";
import { NumField, RollingAmount, tick } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Card, Collapsible, CollapsibleContent, CollapsibleTrigger, Input, Label } from "@/components/ui/misc";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TAXES, type Draft } from "@/lib/draft";
import { computeTotals, lineAmount, qtyLabel, rupees, toPaise, type Line } from "@/lib/money";
import type { Data } from "@/lib/store";
import { isUpiId } from "@/lib/upi";
import { cn } from "@/lib/utils";

export function NewBill({
  data,
  draft,
  setDraft,
  onSave,
  goItems,
  goShop,
}: {
  data: Data;
  draft: Draft;
  setDraft: (d: Draft) => void;
  onSave: () => void;
  goItems: () => void;
  goShop: () => void;
}) {
  const shop = data.shop;
  const [q, setQ] = useState("");
  const [custom, setCustom] = useState(false);
  const totals = computeTotals(draft.lines, draft.discount, draft.taxPct);
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });

  if (!shop) {
    return (
      <Card className="items-center gap-3 px-6 py-10 text-center">
        <ReceiptText className="size-10 text-primary" strokeWidth={1.5} />
        <h1 className="font-display text-2xl font-semibold">Set up your shop first</h1>
        <p className="text-muted-foreground">Add your shop name and UPI ID, then your items.</p>
        <Button size="lg" onClick={goShop}>
          Set up shop
        </Button>
      </Card>
    );
  }

  const items = data.items;
  const shown = items.filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase()));
  const inBill = (name: string, price: number) => draft.lines.find((l) => l.name === name && l.price === price)?.qty ?? 0;

  const add = (it: { name: string; unit: string; price: number }) => {
    tick();
    const i = draft.lines.findIndex((l) => l.name === it.name && l.price === it.price);
    if (i >= 0) set({ lines: draft.lines.map((l, j) => (j === i ? { ...l, qty: l.qty + 1 } : l)) });
    else set({ lines: [...draft.lines, { ...it, qty: 1 }] });
  };
  const setLine = (i: number, patch: Partial<Line>) => set({ lines: draft.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const removeLine = (i: number) => set({ lines: draft.lines.filter((_, j) => j !== i) });

  return (
    <div className="flex flex-col gap-4">
      {data.sample && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-haldi/15 px-3.5 py-2.5 text-sm">
          <span>You're trying a sample shop.</span>
          <button className="shrink-0 font-semibold text-primary underline-offset-2 hover:underline" onClick={goShop}>
            Set up your own shop
          </button>
        </div>
      )}

      <div className="flex items-baseline justify-between">
        <h1 className="font-display text-[28px] font-semibold">New bill</h1>
        <span className="font-display tnum text-lg text-muted-foreground">#{data.nextNo}</span>
      </div>

      {/* Item picker */}
      <section className="flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" className="pl-9" placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search items" />
        </div>
        {items.length === 0 ? (
          <Card className="items-start gap-2 px-4">
            <p className="text-sm text-muted-foreground">Your price list is empty.</p>
            <Button variant="outline" onClick={goItems}>
              <PackagePlus /> Add your items
            </Button>
          </Card>
        ) : (
          <div className="relative">
            <div className="-m-1.5 grid max-h-[296px] grid-cols-2 gap-2 overflow-y-auto p-1.5 min-[400px]:grid-cols-3">
              {shown.map((it) => {
                const n = inBill(it.name, it.price);
                return (
                  <motion.button
                    key={it.id}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => add(it)}
                    className={cn(
                      "chip relative flex min-h-[64px] flex-col items-start justify-center rounded-xl border bg-card px-3 py-2 text-left shadow-xs transition-colors",
                      n > 0 && "border-primary/40 bg-accent",
                    )}
                  >
                    <span className="line-clamp-1 text-[15px] font-semibold">{it.name}</span>
                    <small className="tnum text-xs text-muted-foreground">
                      {rupees(it.price)} / {it.unit}
                    </small>
                    <AnimatePresence>
                      {n > 0 && (
                        <motion.span
                          key="n"
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          exit={{ scale: 0 }}
                          transition={{ type: "spring", stiffness: 600, damping: 22 }}
                          className="tnum absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground"
                        >
                          {qtyLabel(n)}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                );
              })}
              {shown.length === 0 && <p className="col-span-full py-3 text-sm text-muted-foreground">No item called “{q}”.</p>}
            </div>
          </div>
        )}
        <Button variant="ghost" className="w-fit px-1 text-primary hover:bg-transparent hover:text-primary" onClick={() => setCustom(true)}>
          <Plus /> Item not in the list
        </Button>
      </section>

      {/* Lines on this bill */}
      <Card className="gap-0 py-1">
        {draft.lines.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">Tap items above to add them to the bill.</p>
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {draft.lines.map((l, i) => {
                const step = ["kg", "L"].includes(l.unit) ? 0.25 : 1;
                return (
                  <motion.li
                    key={l.name + l.price}
                    layout
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden border-b border-dashed last:border-b-0"
                  >
                    <div className="px-4 py-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <strong className="truncate font-semibold">{l.name}</strong>
                        <div className="flex items-center gap-1">
                          <span className="tnum font-semibold">{rupees(lineAmount(l))}</span>
                          <button aria-label={`Remove ${l.name}`} className="-mr-1.5 rounded-md p-1.5 text-muted-foreground hover:bg-muted" onClick={() => removeLine(i)}>
                            <X className="size-4" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center rounded-lg border bg-muted/60 p-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Less ${l.name}`}
                            onClick={() => (l.qty - step <= 0 ? removeLine(i) : setLine(i, { qty: +(l.qty - step).toFixed(3) }))}
                          >
                            <Minus />
                          </Button>
                          <NumField className="w-16 [&_input]:h-9 [&_input]:border-0 [&_input]:bg-transparent [&_input]:text-center [&_input]:shadow-none" value={l.qty} onValue={(v) => setLine(i, { qty: v })} min={0.001} label={`Quantity of ${l.name}`} />
                          <Button variant="ghost" size="icon" aria-label={`More ${l.name}`} onClick={() => setLine(i, { qty: +(l.qty + step).toFixed(3) })}>
                            <Plus />
                          </Button>
                        </div>
                        <span className="text-xs text-muted-foreground">{l.unit} ×</span>
                        <NumField className="w-24" value={l.price / 100} onValue={(v) => setLine(i, { price: Math.round(v * 100) })} min={0} label={`Price of ${l.name}`} prefix="₹" />
                      </div>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </Card>

      {/* Discount, tax, payment, customer */}
      <Card className="gap-4 px-4">
        <Row label="Discount">
          <ToggleGroup
            type="single"
            variant="outline"
            aria-label="Discount type"
            value={draft.discount.type}
            onValueChange={(v) => v && set({ discount: { ...draft.discount, type: v as "pct" | "amt" } })}
          >
            <ToggleGroupItem value="pct" aria-label="%" className="data-[state=on]:bg-foreground data-[state=on]:text-background">
              %
            </ToggleGroupItem>
            <ToggleGroupItem value="amt" aria-label="₹" className="data-[state=on]:bg-foreground data-[state=on]:text-background">
              ₹
            </ToggleGroupItem>
          </ToggleGroup>
          <NumField className="w-20" value={draft.discount.value} onValue={(v) => set({ discount: { ...draft.discount, value: v } })} min={0} max={draft.discount.type === "pct" ? 100 : undefined} label="Discount" />
        </Row>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">GST</span>
          <ToggleGroup
            type="single"
            variant="outline"
            spacing={1.5}
            aria-label="Tax (GST)"
            className="w-full"
            value={String(draft.taxPct)}
            onValueChange={(v) => v && set({ taxPct: Number(v) })}
          >
            {TAXES.map((t) => (
              <ToggleGroupItem key={t} value={String(t)} className="h-10 flex-1 rounded-lg data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:text-accent-foreground">
                {t === 0 ? "None" : `${t}%`}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <Row label="Payment">
          <ToggleGroup type="single" variant="outline" aria-label="Payment mode" value={draft.payment} onValueChange={(v) => v && set({ payment: v as "upi" | "cash" })}>
            <ToggleGroupItem value="upi" aria-label="UPI" className="px-3.5 data-[state=on]:bg-foreground data-[state=on]:text-background">
              <QrCode /> UPI
            </ToggleGroupItem>
            <ToggleGroupItem value="cash" aria-label="Cash" className="px-3.5 data-[state=on]:bg-foreground data-[state=on]:text-background">
              <Banknote /> Cash
            </ToggleGroupItem>
          </ToggleGroup>
        </Row>
        {draft.payment === "upi" && !isUpiId(shop.upiId) && (
          <p className="rounded-lg bg-haldi/15 px-3 py-2 text-sm">
            Add your UPI ID in{" "}
            <button className="font-semibold text-primary" onClick={goShop}>
              Shop
            </button>{" "}
            to show a payment QR on bills.
          </p>
        )}
        <Collapsible defaultOpen={!!(draft.customer.name || draft.customer.phone)}>
          <CollapsibleTrigger className="group flex w-full items-center gap-2 text-sm font-semibold text-primary">
            <UserRound className="size-4" /> Customer name and number
            <ChevronDown className="ml-auto size-4 transition-transform group-data-[state=open]:rotate-180" />
          </CollapsibleTrigger>
          <CollapsibleContent className="data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down overflow-hidden">
            <div className="grid grid-cols-2 gap-2 pt-3">
              <Input placeholder="Name" value={draft.customer.name} onChange={(e) => set({ customer: { ...draft.customer, name: e.target.value } })} aria-label="Customer name" />
              <Input inputMode="tel" placeholder="WhatsApp no." value={draft.customer.phone} onChange={(e) => set({ customer: { ...draft.customer, phone: e.target.value } })} aria-label="Customer WhatsApp number" />
            </div>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* Running total, always in reach */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-md px-3 pb-2">
        <div className="rounded-2xl border bg-card p-3 shadow-[0_-4px_24px_-8px_rgba(31,26,23,0.18)]">
          <div className="mb-2 flex flex-wrap gap-x-3 gap-y-0.5 px-1 text-xs text-muted-foreground">
            <span className="tnum">Subtotal {rupees(totals.subtotal)}</span>
            {totals.discount > 0 && (
              <span className="tnum">
                Discount{draft.discount.type === "pct" ? ` (${draft.discount.value}%)` : ""} −{rupees(totals.discount)}
              </span>
            )}
            {totals.tax > 0 && (
              <span className="tnum">
                GST ({draft.taxPct}%) {rupees(totals.tax)}
              </span>
            )}
            <span className="ml-auto">
              {draft.lines.length} item{draft.lines.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1 pl-1">
              <span className="block text-xs font-semibold text-muted-foreground">Total</span>
              <RollingAmount paise={totals.total} testId="draft-total" className="font-display text-[30px] leading-none font-bold text-foreground" />
            </div>
            <Button size="xl" disabled={draft.lines.length === 0} onClick={onSave} className="shadow-sm">
              <ReceiptText /> Save bill
            </Button>
          </div>
        </div>
      </div>

      <CustomItemDrawer open={custom} onOpenChange={setCustom} onAdd={add} />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex-1 text-sm font-semibold">{label}</span>
      {children}
    </div>
  );
}

function CustomItemDrawer({ open, onOpenChange, onAdd }: { open: boolean; onOpenChange: (o: boolean) => void; onAdd: (it: { name: string; unit: string; price: number }) => void }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const p = toPaise(price);
  const ok = name.trim() && p > 0;
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ok) return;
            onAdd({ name: name.trim(), unit: "pc", price: p });
            setName("");
            setPrice("");
            onOpenChange(false);
          }}
        >
          <DrawerHeader>
            <DrawerTitle>Item not in the list</DrawerTitle>
            <DrawerDescription>Added to this bill only. Save it in Items to reuse.</DrawerDescription>
          </DrawerHeader>
          <div className="grid grid-cols-[1fr_120px] gap-2 px-4">
            <div className="grid gap-1.5">
              <Label htmlFor="ci-name">Name</Label>
              <Input id="ci-name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Item name" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ci-price">Price (₹)</Label>
              <Input id="ci-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Price in rupees" />
            </div>
          </div>
          <DrawerFooter>
            <Button size="xl" disabled={!ok}>
              Add to bill
            </Button>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
