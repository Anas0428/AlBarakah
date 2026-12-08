import { chromium } from "playwright";
import fs from "node:fs";

const BASE = "http://localhost:3000";
const OUT = "C:/Users/muhammad.anus/AppData/Local/Temp/shots";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 375, height: 812 },
  isMobile: true,
  hasTouch: true,
});
const page = await ctx.newPage();

await page.goto(BASE + "/admin/login", { waitUntil: "networkidle" });
await page.fill("#login-email", "hamza@albarakahtextile.com");
await page.fill("#login-password", "Albarakah@2026");
await page.click('button[type="submit"]');
await page.waitForURL((u) => u.pathname === "/admin", { timeout: 15000 });

async function checkModal(name) {
  const rep = await page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return { found: false };
    const vw = document.documentElement.clientWidth;
    const dr = dlg.getBoundingClientRect();
    let innerBad = [];
    dlg.querySelectorAll("*").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > vw + 1 || r.right > vw + 1 || r.left < -1) {
        innerBad.push(
          `${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className ?? "").slice(0, 60)} w=${Math.round(r.width)} right=${Math.round(r.right)} left=${Math.round(r.left)}`
        );
      }
    });
    return {
      found: true,
      vw,
      dlgW: Math.round(dr.width),
      dlgLeft: Math.round(dr.left),
      dlgRight: Math.round(dr.right),
      pageSw: document.documentElement.scrollWidth,
      innerBad: innerBad.slice(0, 8),
    };
  });
  console.log(name, JSON.stringify(rep, null, 1));
  await page.screenshot({ path: `${OUT}/modal-${name}.png` });
}

// Product editor modal
await page.goto(BASE + "/admin/catalog", { waitUntil: "networkidle" });
await page.getByRole("button", { name: /Create Product/i }).click();
await page.waitForTimeout(500);
await checkModal("product-editor");
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

// Order detail modal
await page.goto(BASE + "/admin/orders", { waitUntil: "networkidle" });
const inspect = page.getByRole("button", { name: /Inspect/i }).first();
if (await inspect.count()) {
  await inspect.click();
  await page.waitForTimeout(800);
  await checkModal("order-detail");
} else {
  console.log("order-detail: no orders to inspect");
}

await browser.close();
console.log("done");
