// End-to-end check for Bill Book: 5 hand-calculated bills, QR amount, flight mode, share image, installability.
const { chromium, devices } = require("playwright");
const jsQR = require("jsqr");
const fs = require("fs");
// Run: npm run build && npx vite preview --port 4174, then: node docs/e2e-check.cjs out
// Needs Playwright with Chromium (npm i -D playwright && npx playwright install chromium).
const URL = process.env.URL || "http://localhost:4174/";
const OUT = process.argv[2] || "e2e-out";
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
let fails = 0;
const check = (ok, msg) => { log((ok ? "PASS " : "FAIL ") + msg); if (!ok) fails++; };

const BILLS = [
  { items: [["Rice", 2], ["Sunflower oil", 1]], disc: ["pct", 0], tax: 0, total: "₹285", am: "285.00" },
  { items: [["Sugar", 1.5], ["Milk", 3], ["Bread", 2]], disc: ["pct", 10], tax: 5, total: "₹232.47", am: "232.47" },
  { items: [["Atta", 5], ["Toor dal", 2]], disc: ["amt", 20], tax: 12, total: "₹534.24", am: "534.24" },
  { items: [["Bath soap", 4], ["Toothpaste", 2], ["Biscuits", 6]], disc: ["pct", 0], tax: 18, total: "₹484.98", am: "484.98", cash: true },
  { items: [["Tea powder", 0.25], ["Eggs", 12]], disc: ["pct", 5], tax: 5, total: "₹197.51", am: "197.51" },
];

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices["Pixel 7"], acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto(URL);
  await page.screenshot({ path: OUT + "/0-setup.png" });
  await page.getByRole("button", { name: "Try with a sample shop" }).click();

  // Service worker ready (app saved for offline)
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  check(true, "service worker controls the page");

  for (let n = 0; n < BILLS.length; n++) {
    const b = BILLS[n];
    if (n === 3) { await ctx.setOffline(true); log("-- flight mode ON from bill 4 --"); }
    for (const [name, qty] of b.items) {
      await page.locator(".chip", { hasText: name }).first().click();
      if (qty !== 1) {
        const f = page.getByLabel(`Quantity of ${name}`);
        await f.fill(String(qty));
        await f.blur();
      }
    }
    await page.getByRole("group", { name: "Discount type" }).getByRole("button", { name: b.disc[0] === "pct" ? "%" : "₹" }).click();
    const d = page.getByLabel("Discount", { exact: true });
    await d.fill(String(b.disc[1]));
    await d.blur();
    await page.locator("#tax").selectOption(String(b.tax));
    await page.getByRole("group", { name: "Payment mode" }).getByRole("button", { name: b.cash ? "Cash" : "UPI" }).click();
    if (n === 1) {
      await page.getByRole("button", { name: "+ Customer name and number" }).click();
      await page.getByLabel("Customer name").fill("Ravi");
      await page.getByLabel("Customer WhatsApp number").fill("98860 11223");
      await page.screenshot({ path: OUT + "/1-new-bill.png" });
    }
    const draft = await page.getByTestId("draft-total").innerText();
    await page.getByRole("button", { name: "Save bill" }).click();
    const shown = await page.getByTestId("bill-total").innerText();
    check(draft === b.total && shown === b.total, `bill ${n + 1}: app shows ${shown}, hand calc ${b.total}`);

    if (!b.cash) {
      // Decode the QR straight from the on-screen canvas.
      const res = await page.evaluate(() => {
        const c = document.querySelector(".qr canvas");
        const g = c.getContext("2d");
        return { w: c.width, h: c.height, data: Array.from(g.getImageData(0, 0, c.width, c.height).data), link: c.dataset.upi };
      });
      const code = jsQR(Uint8ClampedArray.from(res.data), res.w, res.h);
      const am = code && new URLSearchParams(code.data.split("?")[1]).get("am");
      check(!!code && am === b.am, `bill ${n + 1}: QR decodes to am=${am} (${code && code.data})`);
    } else {
      check((await page.locator(".qr canvas").count()) === 0, `bill ${n + 1}: cash bill has no QR`);
    }
    if (n === 1) await page.screenshot({ path: OUT + "/2-bill-qr.png" });
    if (n === 4) {
      // Share: headless Chromium has no file sharing, so the fallback saves the PNG.
      const popupP = ctx.waitForEvent("page", { timeout: 3000 }).catch(() => null);
      const dl = page.waitForEvent("download");
      await page.getByRole("button", { name: "Share on WhatsApp" }).click();
      const file = await dl;
      const p = OUT + "/shared-" + file.suggestedFilename();
      await file.saveAs(p);
      const buf = fs.readFileSync(p);
      check(buf.slice(1, 4).toString() === "PNG", `share saved image ${file.suggestedFilename()} (${(buf.length / 1024).toFixed(0)} KB)`);
      const popup = await popupP;
      log("   wa.me opened:", popup ? popup.url() : "(blocked offline / none)");
      if (popup) await popup.close();
    }
    await page.getByRole("button", { name: "+ New bill" }).click();
  }

  // Still offline: reload the whole app, bills must still be there.
  await page.reload();
  await page.getByRole("button", { name: "Sales", exact: true }).click();
  const day = await page.getByTestId("day-total").innerText();
  const expectDay = (285 + 232.47 + 534.24 + 484.98 + 197.51).toFixed(2);
  check(day.replace(/[₹,]/g, "") === expectDay, `offline reload: daily total ${day} = ₹${expectDay}, bills kept: ${await page.locator(".bills li").count()}`);
  await page.screenshot({ path: OUT + "/3-sales-offline.png" });
  await ctx.setOffline(false);

  // Bill image from the bill with a customer (bill 102) for the report.
  await page.locator(".bills button", { hasText: "#102" }).click();
  const dl2 = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save image" }).click();
  await (await dl2).saveAs(OUT + "/bill-102.png");
  const png = fs.readFileSync(OUT + "/bill-102.png");
  check(png.length > 10000, "bill image saved (bill-102.png)");

  // Installability, as Chrome judges it.
  const cdp = await ctx.newCDPSession(page);
  const inst = await cdp.send("Page.getInstallabilityErrors");
  check(inst.installabilityErrors.length === 0, "installable PWA: " + JSON.stringify(inst.installabilityErrors));
  const man = await cdp.send("Page.getAppManifest");
  check(man.errors.length === 0, "manifest has no errors");

  // Items + shop screens
  await page.getByRole("button", { name: "← Back" }).click();
  await page.getByRole("button", { name: "Items", exact: true }).click();
  await page.screenshot({ path: OUT + "/4-items.png" });
  await page.getByRole("button", { name: "Shop", exact: true }).click();
  await page.screenshot({ path: OUT + "/5-shop.png" });

  // Small phone: nothing may spill sideways on any screen.
  await page.setViewportSize({ width: 360, height: 740 });
  for (const t of ["New bill", "Sales", "Items", "Shop"]) {
    await page.getByRole("button", { name: t, exact: true }).click();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(over <= 0, `360px wide, ${t}: no sideways scroll (${over})`);
  }
  await page.getByRole("button", { name: "Sales", exact: true }).click();
  await page.locator(".bills button").first().click();
  check((await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, "360px wide, bill view: no sideways scroll");
  await page.screenshot({ path: OUT + "/6-bill-360.png" });

  check(errors.length === 0, "no page errors " + (errors.length ? JSON.stringify(errors) : ""));
  await browser.close();
  log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
  process.exit(fails ? 1 : 0);
})();
