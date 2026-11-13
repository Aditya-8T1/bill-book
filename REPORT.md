# Bill Book: Project Report

**Project 7, Week 2: BSERC GenAI Internship**
Aditya Tomar

- Live app: https://bill-book-jade.vercel.app
- Code: https://github.com/Aditya-8T1/bill-book (private)

## The brief

A billing app for a neighbourhood shop where the network comes and goes. The app makes a bill, shows a UPI QR code and shares the bill on WhatsApp.

| Asked for | Where it is |
|---|---|
| Shop profile and item list with prices | **Shop** tab (name, address, phone, UPI ID, GSTIN, default tax) and **Items** tab (name, price, unit; add, edit, delete) |
| Bills with quantity, discount and tax | **New bill** tab: decimal quantities, discount as % or ₹, GST 0/5/12/18/28% |
| UPI QR for the exact total | Every UPI bill shows a QR built from `upi://pay?pa=…&am=<total>` |
| Share a bill as an image | **Share on WhatsApp** opens the phone's share sheet with a PNG of the bill; **Save image** downloads it |
| Bill history and daily total | **Sales** tab: day by day, total sales, UPI and Cash split, every bill, CSV export |

Extras: the customer's name and WhatsApp number on a bill, top items for the day, a sample shop for a quick demo, and an Install button.

## Done when…

### 1. Totals match a hand calculation on 5 bills ✅

Bills made with the sample shop's prices:

| # | Items | Subtotal | Discount | Tax | **Hand total** | **App total** |
|---|---|---|---|---|---|---|
| 101 | Rice 2 kg × ₹60 = 120; Oil 1 L × ₹165 = 165 | 285.00 | 0 | 0% → 0 | **₹285.00** | ₹285 |
| 102 | Sugar 1.5 kg × ₹48 = 72; Milk 3 × ₹28 = 84; Bread 2 × ₹45 = 90 | 246.00 | 10% → 24.60 | 5% of 221.40 = 11.07 | **₹232.47** | ₹232.47 |
| 103 | Atta 5 kg × ₹52 = 260; Toor dal 2 kg × ₹118.50 = 237 | 497.00 | ₹20 → 20.00 | 12% of 477.00 = 57.24 | **₹534.24** | ₹534.24 |
| 104 | Soap 4 × ₹38 = 152; Toothpaste 2 × ₹99.50 = 199; Biscuits 6 × ₹10 = 60 | 411.00 | 0 | 18% of 411.00 = 73.98 | **₹484.98** | ₹484.98 |
| 105 | Tea 0.25 kg × ₹480 = 120; Eggs 12 × ₹6.50 = 78 | 198.00 | 5% → 9.90 | 5% of 188.10 = 9.405 → 9.41 | **₹197.51** | ₹197.51 |

Daily total: 285 + 232.47 + 534.24 + 484.98 + 197.51 = **₹1,734.20**. The app's Sales tab shows ₹1,734.20.

All 5 bills match. Bill 105 checks rounding: 9.405 rounds to 9.41. The same 5 bills are written as unit tests (`src/lib/money.test.ts`) and are also made by clicking through the app in a browser (`docs/e2e-check.cjs`).

### 2. Works in flight mode, and old bills stay saved ✅

- On the first visit, a service worker saves the whole app (HTML, JS, CSS, icons) on the phone.
- Bills, items and the shop are saved in the phone's browser storage after every change. The app also asks the browser to keep that storage when the phone is low on space.
- **Test:** bills 101–103 were made online. Then the network was switched off (flight mode) and bills 104 and 105 were made offline. The app was reloaded while still offline. It opened normally, the top bar showed "Offline · bills still save", and all 5 bills and the ₹1,734.20 daily total were still there.

![Sales tab, offline](docs/sales-offline.png)

### 3. A UPI app scans the QR and shows the right amount ✅ (automated) · 📱 (phone check below)

The QR holds a standard UPI payment link:

```
upi://pay?pa=sharmastores@okaxis&pn=Sharma%20Stores&am=232.47&cu=INR&tn=Bill%20%23102%20Sharma%20Stores
```

- `pa` is the shop's UPI ID, `pn` the name shown in the UPI app, and `am` the exact bill total with 2 decimals.
- `cu=INR` sets the currency, and `tn` is a note the payer sees.

**Automated check:** the QR on screen was decoded with a QR reader (jsQR) for each UPI bill. It read `am=285.00`, `232.47`, `534.24` and `197.51`, which are exactly the bill totals. The cash bill (104) correctly has no QR.

**Phone check:** set your own UPI ID in Shop, make a bill, and scan it with GPay, PhonePe or Paytm. The payment screen opens with the amount already filled in. Do not pay.

_(add screenshot of the UPI app showing the amount)_

![Bill with UPI QR](docs/bill-qr.png)

### 4. It installs on a real phone ✅ (installable) · 📱 (phone check below)

- The app has a web app manifest, 192 px and 512 px icons (plus a maskable icon) and a service worker.
- Chrome's own install check (`Page.getInstallabilityErrors`) reports **no errors**.
- On Android, Chrome shows an **Install app** button in the top bar.
- On iPhone, use Safari: Share → Add to Home Screen.

_(add screenshot of Bill Book on your home screen)_

## Sharing on WhatsApp

**Share on WhatsApp** draws the bill as a PNG. It shows the shop details, every line with quantity × rate, the discount, GST and total, and the QR with "Scan to pay ₹x". The image is passed to the phone's share sheet, where you pick WhatsApp. If a browser can't share files, the image is saved and WhatsApp opens to the customer's number with a short text.

![Shared bill image](docs/shared-bill-image.png)

## How it's built

- **Vite + React + TypeScript.** It is a static site with no server and no login, and it has nothing to send anywhere.
- **Interface.** shadcn/ui components (Radix UI + Tailwind CSS) and Framer Motion: the total rolls as items are added, a saved bill prints out like a receipt, and item editing uses bottom sheets. The design takes its colours from a red cloth-bound khata ledger.
- **Installable like a store app.** The web app manifest has screenshots and shortcuts (New bill, Today's sales), so Android shows a full install sheet.
- **Money in paise.** All amounts are whole numbers of paise, so values like 0.1 + 0.2 never go wrong. Each step rounds to the nearest paisa.
- **QR made on the phone.** The `qrcode` package is bundled into the app, so the QR is drawn without internet.
- **Offline.** A small service worker, generated at build time, lists every built file and caches it on the first visit.

![New bill screen](docs/new-bill.png)

## Tests

- `npm test` runs 12 unit tests: the 5 hand-calculated bills, discount limits, rounding, Indian rupee formatting, the UPI link and UPI ID checks.
- `docs/e2e-check.cjs` runs 22 browser checks on a Pixel 7-sized screen:
  - the 5 bills through the real app
  - QR decoding
  - flight mode and reload
  - sharing the image
  - installability
  - no sideways scrolling at 360 px width
  - no errors in the browser console
