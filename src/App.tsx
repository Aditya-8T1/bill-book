import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { billDate, billPng, billUpiLink, downloadBlob, shareBill } from "./lib/billImage";
import { computeTotals, lineAmount, qtyLabel, rupees, toPaise, type Discount, type Line } from "./lib/money";
import { EMPTY, SAMPLE, dayKey, uid, useData, type Bill, type Data, type Item, type Shop } from "./lib/store";
import { isUpiId } from "./lib/upi";

type Tab = "bill" | "today" | "items" | "shop";
const UNITS = ["pc", "kg", "g", "L", "ml", "pack", "dozen"];
const TAXES = [0, 5, 12, 18, 28];

interface Draft {
  lines: Line[];
  discount: Discount;
  taxPct: number;
  payment: "upi" | "cash";
  customer: { name: string; phone: string };
}
const newDraft = (shop: Shop | null): Draft => ({ lines: [], discount: { type: "pct", value: 0 }, taxPct: shop?.defaultTax ?? 0, payment: "upi", customer: { name: "", phone: "" } });

export default function App() {
  const { data, setData, saveFailed } = useData();
  const [tab, setTab] = useState<Tab>(data.shop ? "bill" : "shop");
  const [viewing, setViewing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(() => newDraft(data.shop));
  const online = useOnline();
  const install = useInstallPrompt();

  const update = (fn: (d: Data) => Data) => setData((d) => fn(d));
  const bill = viewing ? data.bills.find((b) => b.id === viewing) : null;

  const saveBill = () => {
    const totals = computeTotals(draft.lines, draft.discount, draft.taxPct);
    const b: Bill = { id: uid(), no: data.nextNo, createdAt: new Date().toISOString(), ...draft, totals };
    update((d) => ({ ...d, bills: [b, ...d.bills], nextNo: d.nextNo + 1 }));
    setDraft(newDraft(data.shop));
    setViewing(b.id);
  };

  return (
    <div className="app">
      <header className="bar">
        <div className="brand">
          <Logo />
          <div>
            <strong>{data.shop?.name || "Bill Book"}</strong>
            <span>{online ? "Saved on this phone" : "Offline · bills still save"}</span>
          </div>
        </div>
        {install && (
          <button className="btn small ghost" onClick={install}>
            Install app
          </button>
        )}
      </header>
      {saveFailed && <p className="banner bad">This phone's storage is full or blocked, so new bills may not be saved.</p>}

      <main className="screen">
        {bill && data.shop ? (
          <BillView
            bill={bill}
            shop={data.shop}
            onBack={() => setViewing(null)}
            onNew={() => {
              setViewing(null);
              setTab("bill");
            }}
          />
        ) : tab === "bill" ? (
          data.shop ? (
            <>
              {data.sample && (
                <p className="banner info small">
                  You're trying a sample shop.{" "}
                  <button className="link" onClick={() => setTab("shop")}>
                    Set up your own shop
                  </button>
                </p>
              )}
              <NewBill items={data.items} shop={data.shop} draft={draft} setDraft={setDraft} onSave={saveBill} nextNo={data.nextNo} goItems={() => setTab("items")} />
            </>
          ) : (
            <Empty title="Set up your shop first" body="Add your shop name and UPI ID, then your items." action="Set up shop" onAction={() => setTab("shop")} />
          )
        ) : tab === "today" ? (
          <Today bills={data.bills} shopName={data.shop?.name ?? "shop"} onOpen={setViewing} onNew={() => setTab("bill")} />
        ) : tab === "items" ? (
          <Items items={data.items} setItems={(items) => update((d) => ({ ...d, items }))} />
        ) : (
          <ShopScreen
            key={data.shop ? "edit" : "new"}
            data={data}
            onSave={(shop) => {
              update((d) => ({ ...d, shop, sample: false }));
              setDraft((dr) => (dr.lines.length ? dr : newDraft(shop)));
              setTab(data.items.length ? "bill" : "items");
            }}
            onSample={() => {
              update((d) => ({ ...d, shop: SAMPLE.shop, sample: true, items: d.items.length ? d.items : SAMPLE.items.map((i) => ({ ...i, id: uid() })) }));
              setDraft(newDraft(SAMPLE.shop));
              setTab("bill");
            }}
            onRemove={() => {
              update(() => ({ ...EMPTY }));
              setDraft(newDraft(null));
              setViewing(null);
              setTab("shop");
            }}
            install={install}
          />
        )}
      </main>

      {!bill && (
        <nav className="tabs" aria-label="Sections">
          {(
            [
              ["bill", "New bill", IconBill],
              ["today", "Sales", IconChart],
              ["items", "Items", IconList],
              ["shop", "Shop", IconShop],
            ] as const
          ).map(([k, label, Icon]) => (
            <button key={k} className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}>
              <Icon />
              {label}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}

/* ---------------- New bill ---------------- */

function NewBill({ items, shop, draft, setDraft, onSave, nextNo, goItems }: { items: Item[]; shop: Shop; draft: Draft; setDraft: (d: Draft) => void; onSave: () => void; nextNo: number; goItems: () => void }) {
  const [q, setQ] = useState("");
  const [custom, setCustom] = useState<{ name: string; price: string } | null>(null);
  const [showCustomer, setShowCustomer] = useState(!!(draft.customer.name || draft.customer.phone));
  const totals = computeTotals(draft.lines, draft.discount, draft.taxPct);
  const shown = items.filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase()));
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });

  const add = (it: { name: string; unit: string; price: number }) => {
    const i = draft.lines.findIndex((l) => l.name === it.name && l.price === it.price);
    if (i >= 0) set({ lines: draft.lines.map((l, j) => (j === i ? { ...l, qty: l.qty + 1 } : l)) });
    else set({ lines: [...draft.lines, { ...it, qty: 1 }] });
  };
  const setLine = (i: number, patch: Partial<Line>) => set({ lines: draft.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) });

  return (
    <div className="stack">
      <div className="title-row">
        <h1>New bill</h1>
        <span className="muted">#{nextNo}</span>
      </div>

      <section className="card">
        <input className="search" type="search" placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search items" />
        {items.length === 0 ? (
          <p className="muted small">
            No items yet.{" "}
            <button className="link" onClick={goItems}>
              Add your item list
            </button>{" "}
            or add an item below.
          </p>
        ) : (
          <div className="chips">
            {shown.map((it) => (
              <button key={it.id} className="chip" onClick={() => add(it)}>
                <span>{it.name}</span>
                <small>
                  {rupees(it.price)}/{it.unit}
                </small>
              </button>
            ))}
            {shown.length === 0 && <p className="muted small">No item called “{q}”.</p>}
          </div>
        )}
        {custom ? (
          <form
            className="custom"
            onSubmit={(e) => {
              e.preventDefault();
              const price = toPaise(custom.price);
              if (!custom.name.trim() || !(price > 0)) return;
              add({ name: custom.name.trim(), unit: "pc", price });
              setCustom(null);
            }}
          >
            <input autoFocus placeholder="Item name" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} aria-label="Item name" />
            <input inputMode="decimal" placeholder="₹ Price" value={custom.price} onChange={(e) => setCustom({ ...custom, price: e.target.value })} aria-label="Price in rupees" />
            <button className="btn small">Add</button>
          </form>
        ) : (
          <button className="link" onClick={() => setCustom({ name: "", price: "" })}>
            + Item not in the list
          </button>
        )}
      </section>

      <section className="card">
        {draft.lines.length === 0 ? (
          <p className="muted center">Tap items above to add them to the bill.</p>
        ) : (
          <ul className="lines">
            {draft.lines.map((l, i) => {
              const step = ["kg", "L"].includes(l.unit) ? 0.25 : 1;
              return (
                <li key={i}>
                  <div className="line-top">
                    <strong>{l.name}</strong>
                    <span className="amt">{rupees(lineAmount(l))}</span>
                  </div>
                  <div className="line-ctl">
                    <div className="stepper">
                      <button aria-label={`Less ${l.name}`} onClick={() => (l.qty - step <= 0 ? set({ lines: draft.lines.filter((_, j) => j !== i) }) : setLine(i, { qty: +(l.qty - step).toFixed(3) }))}>
                        −
                      </button>
                      <NumField value={l.qty} onValue={(v) => setLine(i, { qty: v })} min={0.001} label={`Quantity of ${l.name}`} />
                      <button aria-label={`More ${l.name}`} onClick={() => setLine(i, { qty: +(l.qty + step).toFixed(3) })}>
                        +
                      </button>
                    </div>
                    <span className="muted small">{l.unit}</span>
                    <span className="muted small">×</span>
                    <NumField className="price" value={l.price / 100} onValue={(v) => setLine(i, { price: Math.round(v * 100) })} min={0} label={`Price of ${l.name}`} prefix="₹" />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card form">
        <div className="row">
          <label>Discount</label>
          <div className="seg" role="group" aria-label="Discount type">
            <button className={draft.discount.type === "pct" ? "on" : ""} onClick={() => set({ discount: { ...draft.discount, type: "pct" } })}>
              %
            </button>
            <button className={draft.discount.type === "amt" ? "on" : ""} onClick={() => set({ discount: { ...draft.discount, type: "amt" } })}>
              ₹
            </button>
          </div>
          <NumField value={draft.discount.value} onValue={(v) => set({ discount: { ...draft.discount, value: v } })} min={0} max={draft.discount.type === "pct" ? 100 : undefined} label="Discount" />
        </div>
        <div className="row">
          <label htmlFor="tax">Tax (GST)</label>
          <select id="tax" value={draft.taxPct} onChange={(e) => set({ taxPct: Number(e.target.value) })}>
            {TAXES.map((t) => (
              <option key={t} value={t}>
                {t === 0 ? "No tax" : `${t}%`}
              </option>
            ))}
          </select>
        </div>
        <div className="row">
          <label>Payment</label>
          <div className="seg" role="group" aria-label="Payment mode">
            <button className={draft.payment === "upi" ? "on" : ""} onClick={() => set({ payment: "upi" })}>
              UPI
            </button>
            <button className={draft.payment === "cash" ? "on" : ""} onClick={() => set({ payment: "cash" })}>
              Cash
            </button>
          </div>
        </div>
        {showCustomer ? (
          <div className="row two">
            <input placeholder="Customer name" value={draft.customer.name} onChange={(e) => set({ customer: { ...draft.customer, name: e.target.value } })} aria-label="Customer name" />
            <input inputMode="tel" placeholder="WhatsApp number" value={draft.customer.phone} onChange={(e) => set({ customer: { ...draft.customer, phone: e.target.value } })} aria-label="Customer WhatsApp number" />
          </div>
        ) : (
          <button className="link" onClick={() => setShowCustomer(true)}>
            + Customer name and number
          </button>
        )}
        {draft.payment === "upi" && !isUpiId(shop.upiId) && <p className="banner warn small">Add your UPI ID in Shop to show a payment QR on bills.</p>}
      </section>

      <section className="summary">
        <SumRow label="Subtotal" value={totals.subtotal} />
        {totals.discount > 0 && <SumRow label={`Discount${draft.discount.type === "pct" ? ` (${draft.discount.value}%)` : ""}`} value={-totals.discount} />}
        {totals.tax > 0 && <SumRow label={`GST (${draft.taxPct}%)`} value={totals.tax} />}
        <div className="total-row">
          <span>Total</span>
          <strong data-testid="draft-total">{rupees(totals.total)}</strong>
        </div>
        <button className="btn primary big" disabled={draft.lines.length === 0} onClick={onSave}>
          Save bill
        </button>
      </section>
    </div>
  );
}

/* ---------------- One bill ---------------- */

function BillView({ bill, shop, onBack, onNew }: { bill: Bill; shop: Shop; onBack: () => void; onNew: () => void }) {
  const link = bill.payment === "upi" ? billUpiLink(bill, shop) : null;
  const qr = useRef<HTMLCanvasElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (link && qr.current) QRCode.toCanvas(qr.current, link, { width: 220, margin: 1, errorCorrectionLevel: "M" });
  }, [link]);

  return (
    <div className="stack">
      <div className="title-row">
        <button className="link" onClick={onBack}>
          ← Back
        </button>
        <span className="muted small">{bill.payment === "upi" ? "UPI" : "Cash"}</span>
      </div>
      <article className="receipt" aria-label={`Bill ${bill.no}`}>
        <header>
          <div>
            <h2>{shop.name}</h2>
            {(shop.address || shop.phone) && <p className="muted small">{[shop.address, shop.phone && `Ph ${shop.phone}`].filter(Boolean).join(" · ")}</p>}
            {shop.gstin && <p className="muted small">GSTIN {shop.gstin}</p>}
          </div>
          <span className="no">#{bill.no}</span>
        </header>
        <p className="muted small">
          {billDate(bill.createdAt)}
          {(bill.customer.name || bill.customer.phone) && ` · ${[bill.customer.name, bill.customer.phone].filter(Boolean).join(", ")}`}
        </p>
        <table>
          <tbody>
            {bill.lines.map((l, i) => (
              <tr key={i}>
                <td>
                  {l.name}
                  <small>
                    {qtyLabel(l.qty)}
                    {l.unit !== "pc" ? ` ${l.unit}` : ""} × {rupees(l.price)}
                  </small>
                </td>
                <td className="amt">{rupees(lineAmount(l))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="sums">
          <SumRow label="Subtotal" value={bill.totals.subtotal} />
          {bill.totals.discount > 0 && <SumRow label={`Discount${bill.discount.type === "pct" ? ` (${bill.discount.value}%)` : ""}`} value={-bill.totals.discount} />}
          {bill.totals.tax > 0 && <SumRow label={`GST (${bill.taxPct}%)`} value={bill.totals.tax} />}
          <div className="total-row">
            <span>Total</span>
            <strong data-testid="bill-total">{rupees(bill.totals.total)}</strong>
          </div>
        </div>
        {link ? (
          <div className="qr">
            <canvas ref={qr} data-upi={link} aria-label={`UPI QR code for ${rupees(bill.totals.total)}`} />
            <p>
              Scan to pay <strong>{rupees(bill.totals.total)}</strong> with any UPI app
            </p>
            <p className="muted small">{shop.upiId}</p>
          </div>
        ) : bill.payment === "upi" ? (
          <p className="banner warn small">No UPI ID set in Shop, so there's no QR on this bill.</p>
        ) : (
          <p className="muted center">Paid in cash</p>
        )}
      </article>
      <div className="actions">
        <button
          className="btn whatsapp big"
          onClick={async () => {
            setMsg(null);
            const r = await shareBill(bill, shop);
            if (r === "fallback") setMsg(navigator.onLine ? "Bill image saved. WhatsApp is opening; attach the image there." : "Bill image saved to your phone. Share it on WhatsApp when you're back online.");
          }}
        >
          <IconWhatsApp /> Share on WhatsApp
        </button>
        <div className="two-btn">
          <button className="btn ghost" onClick={async () => downloadBlob(await billPng(bill, shop), `${shop.name.replace(/\W+/g, "-")}-bill-${bill.no}.png`)}>
            Save image
          </button>
          <button className="btn ghost" onClick={onNew}>
            + New bill
          </button>
        </div>
        {msg && (
          <p className="muted small center" role="status">
            {msg}
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------------- Sales history ---------------- */

function Today({ bills, shopName, onOpen, onNew }: { bills: Bill[]; shopName: string; onOpen: (id: string) => void; onNew: () => void }) {
  const [day, setDay] = useState(() => new Date());
  const key = dayKey(day);
  const today = dayKey(new Date());
  const list = useMemo(() => bills.filter((b) => dayKey(new Date(b.createdAt)) === key), [bills, key]);
  const total = list.reduce((s, b) => s + b.totals.total, 0);
  const upi = list.filter((b) => b.payment === "upi").reduce((s, b) => s + b.totals.total, 0);
  const top = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of list) for (const l of b.lines) m.set(l.name, (m.get(l.name) ?? 0) + lineAmount(l));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  }, [list]);
  const shift = (n: number) => setDay((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
  const label = key === today ? "Today" : key === dayKey(new Date(Date.now() - 864e5)) ? "Yesterday" : day.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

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
    <div className="stack">
      <div className="title-row">
        <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous day">
          ‹
        </button>
        <h1>{label}</h1>
        <button className="icon-btn" onClick={() => shift(1)} disabled={key === today} aria-label="Next day">
          ›
        </button>
      </div>
      <section className="card hero">
        <span className="muted">Total sales</span>
        <strong data-testid="day-total">{rupees(total)}</strong>
        <div className="split">
          <span>
            {list.length} bill{list.length === 1 ? "" : "s"}
          </span>
          <span>UPI {rupees(upi)}</span>
          <span>Cash {rupees(total - upi)}</span>
        </div>
      </section>
      {top.length > 0 && (
        <section className="card">
          <h3>Top items</h3>
          <ul className="plain">
            {top.map(([n, v]) => (
              <li key={n}>
                <span>{n}</span>
                <span className="amt">{rupees(v)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="card">
        {list.length === 0 ? (
          <p className="muted center">No bills {label === "Today" ? "yet today" : `on ${label}`}.</p>
        ) : (
          <ul className="bills">
            {list.map((b) => (
              <li key={b.id}>
                <button onClick={() => onOpen(b.id)}>
                  <span>
                    <strong>#{b.no}</strong>
                    <small>
                      {new Date(b.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })} · {b.lines.length} item{b.lines.length === 1 ? "" : "s"}
                      {b.customer.name ? ` · ${b.customer.name}` : ""} · {b.payment === "upi" ? "UPI" : "Cash"}
                    </small>
                  </span>
                  <span className="amt">{rupees(b.totals.total)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="two-btn">
        <button className="btn ghost" disabled={list.length === 0} onClick={exportCsv}>
          Export CSV
        </button>
        <button className="btn primary" onClick={onNew}>
          + New bill
        </button>
      </div>
    </div>
  );
}

/* ---------------- Item list ---------------- */

function Items({ items, setItems }: { items: Item[]; setItems: (i: Item[]) => void }) {
  const blank = { id: "", name: "", unit: "pc", price: "" };
  const [form, setForm] = useState<{ id: string; name: string; unit: string; price: string }>(blank);
  const price = toPaise(form.price);
  const valid = form.name.trim() && price > 0;
  return (
    <div className="stack">
      <div className="title-row">
        <h1>Items</h1>
        <span className="muted">{items.length}</span>
      </div>
      <form
        className="card form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          const it: Item = { id: form.id || uid(), name: form.name.trim(), unit: form.unit, price };
          setItems(form.id ? items.map((x) => (x.id === form.id ? it : x)) : [...items, it]);
          setForm(blank);
        }}
      >
        <h3>{form.id ? "Edit item" : "Add an item"}</h3>
        <input placeholder="Item name (e.g. Rice)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-label="Item name" />
        <div className="row two">
          <input inputMode="decimal" placeholder="₹ Price" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} aria-label="Price in rupees" />
          <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} aria-label="Unit">
            {UNITS.map((u) => (
              <option key={u} value={u}>
                per {u}
              </option>
            ))}
          </select>
        </div>
        <div className="two-btn">
          {form.id && (
            <button type="button" className="btn ghost" onClick={() => setForm(blank)}>
              Cancel
            </button>
          )}
          <button className="btn primary" disabled={!valid}>
            {form.id ? "Save item" : "Add item"}
          </button>
        </div>
      </form>
      <section className="card">
        {items.length === 0 ? (
          <p className="muted center">Your price list shows here.</p>
        ) : (
          <ul className="plain items">
            {[...items]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((it) => (
                <li key={it.id}>
                  <span>
                    {it.name}
                    <small>
                      {rupees(it.price)} per {it.unit}
                    </small>
                  </span>
                  <span className="item-actions">
                    <button className="link" onClick={() => setForm({ id: it.id, name: it.name, unit: it.unit, price: String(it.price / 100) })}>
                      Edit
                    </button>
                    <button className="link danger" onClick={() => setItems(items.filter((x) => x.id !== it.id))} aria-label={`Delete ${it.name}`}>
                      Delete
                    </button>
                  </span>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------------- Shop profile ---------------- */

function ShopScreen({ data, onSave, onSample, onRemove, install }: { data: Data; onSave: (s: Shop) => void; onSample: () => void; onRemove: () => void; install: (() => void) | null }) {
  const [confirm, setConfirm] = useState(false);
  const [s, setS] = useState<Shop>(data.shop ?? { name: "", address: "", phone: "", upiId: "", upiName: "", gstin: "", defaultTax: 0 });
  const upiOk = !s.upiId || isUpiId(s.upiId);
  const f = (k: keyof Shop) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: e.target.value });
  return (
    <div className="stack">
      <div className="title-row">
        <h1>{data.shop ? "Shop" : "Set up your shop"}</h1>
      </div>
      {data.sample && (
        <section className="card intro">
          <p>This is a sample shop with sample items{data.bills.length ? ` and ${data.bills.length} test bill${data.bills.length === 1 ? "" : "s"}` : ""}. Remove it to start fresh with your own shop.</p>
          <button className="btn primary" onClick={onRemove}>
            Remove sample, set up my shop
          </button>
        </section>
      )}
      {!data.shop && (
        <section className="card intro">
          <p>Make bills, show a UPI QR for the exact amount, and share bills on WhatsApp. Works without internet; everything stays on this phone.</p>
          <button className="btn ghost" onClick={onSample}>
            Try with a sample shop
          </button>
        </section>
      )}
      <form
        className="card form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!s.name.trim() || !upiOk) return;
          onSave({ ...s, name: s.name.trim(), upiId: s.upiId.trim() });
        }}
      >
        <label className="field">
          <span>Shop name</span>
          <input value={s.name} onChange={f("name")} placeholder="Sharma Stores" required />
        </label>
        <label className="field">
          <span>Address</span>
          <input value={s.address} onChange={f("address")} placeholder="Street, area, city" />
        </label>
        <label className="field">
          <span>Phone</span>
          <input inputMode="tel" value={s.phone} onChange={f("phone")} />
        </label>
        <label className="field">
          <span>UPI ID (for the payment QR)</span>
          <input value={s.upiId} onChange={f("upiId")} placeholder="yourname@okaxis" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          {!upiOk && <small className="bad">That doesn't look like a UPI ID (name@bank).</small>}
        </label>
        <label className="field">
          <span>Name shown in UPI apps</span>
          <input value={s.upiName} onChange={f("upiName")} placeholder={s.name || "Same as shop name"} />
        </label>
        <div className="row two">
          <label className="field">
            <span>GSTIN (optional)</span>
            <input value={s.gstin} onChange={f("gstin")} autoCapitalize="characters" />
          </label>
          <label className="field">
            <span>Default tax</span>
            <select value={s.defaultTax} onChange={(e) => setS({ ...s, defaultTax: Number(e.target.value) })}>
              {TAXES.map((t) => (
                <option key={t} value={t}>
                  {t === 0 ? "No tax" : `${t}% GST`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className="btn primary big" disabled={!s.name.trim() || !upiOk}>
          Save shop
        </button>
      </form>
      <section className="card">
        <h3>Install on your phone</h3>
        {install ? (
          <button className="btn ghost" onClick={install}>
            Install Bill Book
          </button>
        ) : (
          <p className="muted small">In Chrome: menu ⋮ → “Add to Home screen” / “Install app”. On iPhone (Safari): Share → “Add to Home Screen”.</p>
        )}
        <p className="muted small">
          {data.bills.length} bill{data.bills.length === 1 ? "" : "s"} saved on this phone. Bills are never uploaded.
        </p>
      </section>
      {data.shop && (
        <section className="card danger-zone">
          <h3>Remove shop</h3>
          {confirm ? (
            <>
              <p className="small">
                This deletes {data.shop.name}, its {data.items.length} item{data.items.length === 1 ? "" : "s"} and {data.bills.length} bill{data.bills.length === 1 ? "" : "s"} from this phone. It can't be undone.
                {data.bills.length > 0 && !data.sample && " Export your sales as CSV first if you need them."}
              </p>
              <div className="two-btn">
                <button className="btn ghost" onClick={() => setConfirm(false)}>
                  Cancel
                </button>
                <button className="btn danger" onClick={onRemove}>
                  Yes, remove
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="muted small">Delete this shop and everything saved with it, then set up a new one.</p>
              <button className="btn ghost danger-text" onClick={() => setConfirm(true)}>
                Remove shop
              </button>
            </>
          )}
        </section>
      )}
    </div>
  );
}

/* ---------------- Small pieces ---------------- */

function SumRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="sum-row">
      <span>{label}</span>
      <span>{value < 0 ? "−" + rupees(-value) : rupees(value)}</span>
    </div>
  );
}

/** Number box you can clear and retype; the value is applied as you type when valid. */
function NumField({ value, onValue, min, max, label, prefix, className }: { value: number; onValue: (v: number) => void; min?: number; max?: number; label: string; prefix?: string; className?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const ok = (n: number) => Number.isFinite(n) && (min === undefined || n >= min) && (max === undefined || n <= max);
  return (
    <span className={`num ${className ?? ""}`}>
      {prefix && <span className="prefix">{prefix}</span>}
      <input
        inputMode="decimal"
        aria-label={label}
        value={draft ?? String(Math.round(value * 1000) / 1000)}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = Number(e.target.value.replace(/,/g, ""));
          if (e.target.value.trim() !== "" && ok(n)) onValue(n);
        }}
        onBlur={() => setDraft(null)}
        onFocus={(e) => e.target.select()}
      />
    </span>
  );
}

function Empty({ title, body, action, onAction }: { title: string; body: string; action: string; onAction: () => void }) {
  return (
    <section className="card center empty">
      <h2>{title}</h2>
      <p className="muted">{body}</p>
      <button className="btn primary" onClick={onAction}>
        {action}
      </button>
    </section>
  );
}

function useOnline() {
  const [on, setOn] = useState(navigator.onLine);
  useEffect(() => {
    const a = () => setOn(true);
    const b = () => setOn(false);
    window.addEventListener("online", a);
    window.addEventListener("offline", b);
    return () => {
      window.removeEventListener("online", a);
      window.removeEventListener("offline", b);
    };
  }, []);
  return on;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}
/** Chrome on Android offers an install prompt; this exposes it as a button. */
function useInstallPrompt() {
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      e.preventDefault();
      setEvt(e as BeforeInstallPromptEvent);
    };
    const done = () => setEvt(null);
    window.addEventListener("beforeinstallprompt", on);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", on);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  return evt
    ? () => {
        evt.prompt();
        setEvt(null);
      }
    : null;
}

/* ---------------- Icons ---------------- */

function Logo() {
  return (
    <svg className="logo" viewBox="0 0 40 40" aria-hidden>
      <rect width="40" height="40" rx="10" fill="var(--ink)" />
      <path d="M12 9h16v22l-2.7-1.8L22.7 31 20 29.2 17.3 31l-2.6-1.8L12 31z" fill="var(--paper)" />
      <rect x="15" y="14" width="10" height="2" rx="1" fill="var(--accent)" />
      <rect x="15" y="19" width="7" height="2" rx="1" fill="var(--ink)" opacity=".5" />
      <rect x="15" y="23" width="9" height="2" rx="1" fill="var(--ink)" opacity=".5" />
    </svg>
  );
}
const Ico = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const IconBill = () => <Ico d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3" />;
const IconChart = () => <Ico d="M4 20V10M10 20V4M16 20v-7M22 20H2" />;
const IconList = () => <Ico d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />;
const IconShop = () => <Ico d="M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6" />;
function IconWhatsApp() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden>
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3a.4.4 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z" />
    </svg>
  );
}
