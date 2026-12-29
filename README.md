# Bill Book

Live: https://bill-book-jade.vercel.app

A billing app for a small shop. Make a bill, show a UPI QR code for the exact total, and share the bill on WhatsApp as an image. It keeps working when the network drops.

BSERC GenAI Internship, Week 2, Project 7.

## What it does

- **Shop profile and item list.** Shop name, address, phone, UPI ID (checked as you type), an optional GSTIN and a default tax. Items have a price and a unit (kg, L, pc, pack and so on), and you can add, edit or delete them.
- **Bills.** Tap items to add them. Quantities can be decimals (0.25 kg) and you can change the price on any line. Discount can be a percent or a rupee amount. GST can be 0, 5, 12, 18 or 28%. Each bill is marked UPI or Cash and can have a customer name and number.
- **UPI QR for the exact total.** The app builds a standard `upi://pay` link from your UPI ID and the bill total and draws it as a QR code. The QR is made on the phone, so no internet is needed.
- **Share as an image.** The bill is drawn as a PNG receipt with the QR on it. On phones the share sheet opens so you can pick WhatsApp. Where file sharing isn't supported, the image is saved and WhatsApp opens with a short text.
- **History and daily total.** You can move between days, see each day's total split into UPI and Cash, see the top items, open any old bill and export the day as a CSV file.
- **Offline and installable.** A service worker saves the whole app on the first visit, and bills are stored on the phone. It can be installed to the home screen on Android and iPhone.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 12 unit tests (money maths, UPI link)
npm run build      # production build in dist/ (+ dist/sw.js)
```

The end-to-end check in `docs/e2e-check.cjs` makes the 5 test bills in a real browser, decodes each QR, switches to flight mode, reloads and checks that bills are kept, and checks that the app can be installed.

## How the maths works

Every amount is kept as a whole number of paise, so no floating-point errors creep in:

```
line     = round(qty × price)
subtotal = sum of lines
discount = round(subtotal × % ÷ 100)   or a flat ₹ amount, never more than the subtotal
tax      = round((subtotal − discount) × GST% ÷ 100)
total    = subtotal − discount + tax
```

Rounding is to the nearest paisa, with half a paisa rounded up.

## UPI link

```
upi://pay?pa=<your UPI ID>&pn=<shop name>&am=<total, 2 decimals>&cu=INR&tn=Bill #<no> <shop>
```

## Stack

Vite, React 18 and TypeScript. The interface uses shadcn/ui components (Radix UI + Tailwind CSS) and Framer Motion for animation, with the fonts bundled so they work offline. The `qrcode` package draws the QR. The service worker is generated at build time and needs no other library. There is no server and no account: data stays in the browser's storage on the phone.

## Licence

Copyright © 2026 Aditya Tomar. All rights reserved.

This repository is public so the work can be viewed as part of my portfolio. It is not open source: please don't copy, reuse or resubmit it without my permission. Details are in [LICENSE](LICENSE). Third-party parts keep their own licences.
