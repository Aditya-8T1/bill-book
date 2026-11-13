import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChartColumnBig, Download, Package, ReceiptText, Store } from "lucide-react";
import { toast } from "sonner";
import { Logo, useInstallPrompt, useOnline } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/misc";
import { newDraft, type Draft } from "@/lib/draft";
import { computeTotals } from "@/lib/money";
import { EMPTY, SAMPLE, uid, useData, type Bill } from "@/lib/store";
import { cn } from "@/lib/utils";
import { BillView } from "@/screens/BillView";
import { ItemsScreen } from "@/screens/Items";
import { NewBill } from "@/screens/NewBill";
import { Sales } from "@/screens/Sales";
import { ShopScreen } from "@/screens/Shop";

type Tab = "bill" | "today" | "items" | "shop";
const TABS = [
  ["bill", "New bill", ReceiptText],
  ["today", "Sales", ChartColumnBig],
  ["items", "Items", Package],
  ["shop", "Shop", Store],
] as const;

export default function App() {
  const { data, setData, saveFailed } = useData();
  const [tab, setTab] = useState<Tab>(() => {
    // Home-screen shortcuts open /?tab=today etc.
    const t = new URLSearchParams(location.search).get("tab") as Tab | null;
    return !data.shop ? "shop" : t && TABS.some(([k]) => k === t) ? t : "bill";
  });
  const [viewing, setViewing] = useState<{ id: string; fresh: boolean } | null>(null);
  const [draft, setDraft] = useState<Draft>(() => newDraft(data.shop));
  const online = useOnline();
  const install = useInstallPrompt();

  const bill = viewing ? data.bills.find((b) => b.id === viewing.id) : null;

  const saveBill = () => {
    const totals = computeTotals(draft.lines, draft.discount, draft.taxPct);
    const b: Bill = { id: uid(), no: data.nextNo, createdAt: new Date().toISOString(), ...draft, totals };
    setData((d) => ({ ...d, bills: [b, ...d.bills], nextNo: d.nextNo + 1 }));
    setDraft(newDraft(data.shop));
    setViewing({ id: b.id, fresh: true });
  };

  const removeShop = () => {
    setData(() => ({ ...EMPTY }));
    setDraft(newDraft(null));
    setViewing(null);
    setTab("shop");
    toast("Shop removed. Set up a new one.");
  };

  const screenKey = bill ? `bill-${bill.id}` : tab;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-background">
      <header className="sticky top-0 z-30 bg-primary pt-[env(safe-area-inset-top)] text-primary-foreground">
        <div className="flex h-15 items-center gap-3 px-4">
          <Logo className="size-9 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-display truncate text-[19px] leading-tight font-semibold">{data.shop?.name || "Bill Book"}</p>
            <p className="flex items-center gap-1.5 text-xs text-primary-foreground/80">
              <span className={cn("size-1.5 rounded-full", online ? "bg-haldi" : "bg-white/60")} />
              {online ? "Saved on this phone" : "Offline · bills still save"}
            </p>
          </div>
          {install && (
            <Button size="sm" className="bg-primary-foreground text-primary hover:bg-primary-foreground/90" onClick={install}>
              <Download /> Install app
            </Button>
          )}
        </div>
        {/* the stitched binding of a khata */}
        <div aria-hidden className="h-[3px] bg-[repeating-linear-gradient(90deg,var(--haldi)_0_12px,transparent_12px_18px)] opacity-90" />
      </header>

      {saveFailed && (
        <p className="mx-4 mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">This phone's storage is full or blocked, so new bills may not be saved.</p>
      )}

      <main className={cn("flex-1 px-4 pt-4", bill ? "pb-8" : tab === "bill" && data.shop ? "pb-52" : "pb-28")}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={screenKey} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16, ease: "easeOut" }}>
            {bill && data.shop ? (
              <BillView
                bill={bill}
                shop={data.shop}
                fresh={!!viewing?.fresh}
                onBack={() => setViewing(null)}
                onNew={() => {
                  setViewing(null);
                  setTab("bill");
                }}
              />
            ) : tab === "bill" ? (
              <NewBill data={data} draft={draft} setDraft={setDraft} onSave={saveBill} goItems={() => setTab("items")} goShop={() => setTab("shop")} />
            ) : tab === "today" ? (
              <Sales bills={data.bills} shopName={data.shop?.name ?? "shop"} onOpen={(id) => setViewing({ id, fresh: false })} onNew={() => setTab("bill")} />
            ) : tab === "items" ? (
              <ItemsScreen items={data.items} setItems={(items) => setData((d) => ({ ...d, items }))} />
            ) : (
              <ShopScreen
                key={data.shop ? "edit" : "new"}
                data={data}
                install={install}
                onSave={(shop) => {
                  const first = !data.shop;
                  setData((d) => ({ ...d, shop, sample: false }));
                  setDraft((dr) => (dr.lines.length ? dr : newDraft(shop)));
                  toast.success(first ? `${shop.name} is ready` : "Shop details saved");
                  setTab(data.items.length ? "bill" : "items");
                }}
                onSample={() => {
                  setData((d) => ({ ...d, shop: SAMPLE.shop, sample: true, items: d.items.length ? d.items : SAMPLE.items.map((i) => ({ ...i, id: uid() })) }));
                  setDraft(newDraft(SAMPLE.shop));
                  setTab("bill");
                }}
                onRemove={removeShop}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {!bill && (
        <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-md grid-cols-4 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          {TABS.map(([k, label, Icon]) => {
            const on = tab === k;
            return (
              <button
                key={k}
                aria-current={on ? "page" : undefined}
                onClick={() => setTab(k)}
                className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors", on ? "text-primary" : "text-muted-foreground")}
              >
                <span className="relative flex h-7 w-14 items-center justify-center">
                  {on && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-full bg-accent" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                  <Icon className="relative size-[19px]" strokeWidth={on ? 2.3 : 1.9} />
                </span>
                {label}
              </button>
            );
          })}
        </nav>
      )}
      <Toaster offset={76} />
    </div>
  );
}
