import { useState } from "react";
import { Download, Smartphone, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Card, Input, Label } from "@/components/ui/misc";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TAXES } from "@/lib/draft";
import type { Data, Shop } from "@/lib/store";
import { isUpiId } from "@/lib/upi";

const EMPTY_SHOP: Shop = { name: "", address: "", phone: "", upiId: "", upiName: "", gstin: "", defaultTax: 0 };

export function ShopScreen({
  data,
  onSave,
  onSample,
  onRemove,
  install,
}: {
  data: Data;
  onSave: (s: Shop) => void;
  onSample: () => void;
  onRemove: () => void;
  install: (() => void) | null;
}) {
  const [s, setS] = useState<Shop>(data.shop ?? EMPTY_SHOP);
  const upiOk = !s.upiId || isUpiId(s.upiId);
  const f = (k: keyof Shop) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: e.target.value });
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-[28px] font-semibold">{data.shop ? "Shop" : "Set up your shop"}</h1>

      {!data.shop && (
        <Card className="gap-3 px-4">
          <p className="leading-relaxed">Make a bill, show a UPI QR for the exact amount and send it on WhatsApp. Works without internet, and everything stays on this phone.</p>
          <Button variant="outline" size="lg" className="w-fit" onClick={onSample}>
            <Sparkles /> Try with a sample shop
          </Button>
        </Card>
      )}

      {data.sample && (
        <Card className="gap-3 border-haldi/50 bg-haldi/10 px-4">
          <p className="leading-relaxed">
            This is a sample shop with sample items{data.bills.length ? ` and ${plural(data.bills.length, "test bill")}` : ""}. Remove it to start fresh with your own shop.
          </p>
          <Button size="lg" className="w-fit" onClick={onRemove}>
            Remove sample, set up my shop
          </Button>
        </Card>
      )}

      <Card className="px-4">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!s.name.trim() || !upiOk) return;
            onSave({ ...s, name: s.name.trim(), upiId: s.upiId.trim() });
          }}
        >
          <Field id="shop-name" label="Shop name">
            <Input id="shop-name" value={s.name} onChange={f("name")} placeholder="e.g. Lakshmi Stores" required />
          </Field>
          <Field id="shop-address" label="Address">
            <Input id="shop-address" value={s.address} onChange={f("address")} placeholder="Street, area, city" />
          </Field>
          <Field id="shop-phone" label="Phone">
            <Input id="shop-phone" inputMode="tel" value={s.phone} onChange={f("phone")} />
          </Field>
          <Field id="shop-upi" label="UPI ID (for the payment QR)" error={!upiOk ? "That doesn't look like a UPI ID (name@bank)." : undefined}>
            <Input id="shop-upi" value={s.upiId} onChange={f("upiId")} placeholder="yourname@okaxis" autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-invalid={!upiOk} />
          </Field>
          <Field id="shop-upiname" label="Name shown in UPI apps">
            <Input id="shop-upiname" value={s.upiName} onChange={f("upiName")} placeholder={s.name || "Same as shop name"} />
          </Field>
          <Field id="shop-gstin" label="GSTIN (optional)">
            <Input id="shop-gstin" value={s.gstin} onChange={f("gstin")} autoCapitalize="characters" />
          </Field>
          <div className="grid gap-2">
            <span className="text-sm font-medium">Default GST on new bills</span>
            <ToggleGroup
              type="single"
              variant="outline"
              spacing={1.5}
              aria-label="Default tax"
              className="w-full"
              value={String(s.defaultTax)}
              onValueChange={(v) => v && setS({ ...s, defaultTax: Number(v) })}
            >
              {TAXES.map((t) => (
                <ToggleGroupItem key={t} value={String(t)} className="h-10 flex-1 rounded-lg data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:text-accent-foreground">
                  {t === 0 ? "None" : `${t}%`}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <Button size="xl" disabled={!s.name.trim() || !upiOk}>
            Save shop
          </Button>
        </form>
      </Card>

      <Card className="gap-3 px-4">
        <h3 className="flex items-center gap-2 font-semibold">
          <Smartphone className="size-4 text-primary" /> Install on your phone
        </h3>
        {install ? (
          <Button variant="outline" size="lg" className="w-fit" onClick={install}>
            <Download /> Install Bill Book
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">In Chrome: menu ⋮ → “Add to Home screen” or “Install app”. On iPhone (Safari): Share → “Add to Home Screen”.</p>
        )}
        <p className="text-sm text-muted-foreground">{plural(data.bills.length, "bill")} saved on this phone. Bills are never uploaded.</p>
      </Card>

      {data.shop && (
        <Card className="gap-3 px-4">
          <h3 className="font-semibold">Remove shop</h3>
          <p className="text-sm text-muted-foreground">Delete this shop and everything saved with it, then set up a new one.</p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="lg" className="w-fit border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive">
                <Trash2 /> Remove shop
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove {data.shop.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  This deletes {data.shop.name}, its {plural(data.items.length, "item")} and {plural(data.bills.length, "bill")} from this phone. It can't be undone.
                  {data.bills.length > 0 && !data.sample && " Export your sales as CSV first if you need them."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={onRemove}>
                  Yes, remove
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </Card>
      )}
    </div>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <small className="text-sm text-destructive">{error}</small>}
    </div>
  );
}
