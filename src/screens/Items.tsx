import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Card, Input, Label } from "@/components/ui/misc";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { UNITS } from "@/lib/draft";
import { rupees, toPaise } from "@/lib/money";
import { uid, type Item } from "@/lib/store";

type Form = { id: string; name: string; unit: string; price: string };
const BLANK: Form = { id: "", name: "", unit: "pc", price: "" };

export function ItemsScreen({ items, setItems }: { items: Item[]; setItems: (i: Item[]) => void }) {
  const [form, setForm] = useState<Form | null>(null);
  const [q, setQ] = useState("");
  const sorted = [...items].sort((a, b) => a.name.localeCompare(b.name)).filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[28px] font-semibold">
          Items <span className="tnum text-lg text-muted-foreground">{items.length}</span>
        </h1>
        <Button size="lg" onClick={() => setForm(BLANK)}>
          <Plus /> Add item
        </Button>
      </div>

      {items.length > 8 && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" className="pl-9" placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search your items" />
        </div>
      )}

      {items.length === 0 ? (
        <Card className="items-center gap-3 px-6 py-10 text-center">
          <Package className="size-10 text-primary" strokeWidth={1.5} />
          <h2 className="font-display text-xl font-semibold">Add your price list</h2>
          <p className="text-muted-foreground">Rice per kg, milk per packet, soap per piece. You tap these when making a bill.</p>
          <Button size="lg" onClick={() => setForm(BLANK)}>
            <Plus /> Add first item
          </Button>
        </Card>
      ) : (
        <Card className="gap-0 py-1">
          <ul>
            <AnimatePresence initial={false}>
              {sorted.map((it) => (
                <motion.li key={it.id} layout exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.18 }} className="overflow-hidden border-b last:border-b-0">
                  <div className="flex items-center gap-2 py-2.5 pr-2 pl-4">
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-semibold">{it.name}</span>
                      <small className="tnum text-[13px] text-muted-foreground">
                        {rupees(it.price)} per {it.unit}
                      </small>
                    </div>
                    <Button variant="ghost" size="icon-lg" aria-label={`Edit ${it.name}`} onClick={() => setForm({ id: it.id, name: it.name, unit: it.unit, price: String(it.price / 100) })}>
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-lg"
                      className="text-destructive hover:text-destructive"
                      aria-label={`Delete ${it.name}`}
                      onClick={() => {
                        setItems(items.filter((x) => x.id !== it.id));
                        toast(`${it.name} deleted`, { action: { label: "Undo", onClick: () => setItems(items) } });
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </Card>
      )}

      <Drawer open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DrawerContent>{form && <ItemForm form={form} setForm={setForm} items={items} setItems={setItems} />}</DrawerContent>
      </Drawer>
    </div>
  );
}

function ItemForm({ form, setForm, items, setItems }: { form: Form; setForm: (f: Form | null) => void; items: Item[]; setItems: (i: Item[]) => void }) {
  const price = toPaise(form.price);
  const valid = !!form.name.trim() && price > 0;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        const it: Item = { id: form.id || uid(), name: form.name.trim(), unit: form.unit, price };
        setItems(form.id ? items.map((x) => (x.id === form.id ? it : x)) : [...items, it]);
        toast.success(form.id ? `${it.name} updated` : `${it.name} added`);
        setForm(form.id ? null : BLANK);
      }}
    >
      <DrawerHeader>
        <DrawerTitle>{form.id ? "Edit item" : "Add an item"}</DrawerTitle>
        <DrawerDescription>{form.id ? "Changes apply to new bills." : "The drawer stays open so you can add the next one."}</DrawerDescription>
      </DrawerHeader>
      <div className="flex flex-col gap-4 px-4">
        <div className="grid gap-1.5">
          <Label htmlFor="it-name">Name</Label>
          <Input id="it-name" placeholder="e.g. Rice" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-label="Item name" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="it-price">Price (₹)</Label>
          <Input id="it-price" inputMode="decimal" placeholder="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} aria-label="Price in rupees" />
        </div>
        <div className="grid gap-2">
          <span className="text-sm font-medium">Sold per</span>
          <ToggleGroup type="single" variant="outline" spacing={1.5} aria-label="Unit" className="flex-wrap" value={form.unit} onValueChange={(v) => v && setForm({ ...form, unit: v })}>
            {UNITS.map((u) => (
              <ToggleGroupItem key={u} value={u} className="h-10 rounded-lg px-3.5 data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:text-accent-foreground">
                {u}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>
      <DrawerFooter>
        <Button size="xl" disabled={!valid}>
          {form.id ? "Save item" : "Add item"}
        </Button>
      </DrawerFooter>
    </form>
  );
}
