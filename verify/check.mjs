import { chromium } from "playwright";
import fs from "node:fs";

const BASE = "http://localhost:3000";
const OUT = "C:/Users/muhammad.anus/AppData/Local/Temp/shots";
fs.mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "375", width: 375, height: 812 },
  { name: "414", width: 414, height: 896 },
  { name: "768", width: 768, height: 1024 },
  { name: "1440", width: 1440, height: 900 },
];

const PUBLIC_PAGES = ["/", "/catalog", "/cart", "/checkout", "/policies"];
const ADMIN_PAGES = ["/admin", "/admin/orders", "/admin/catalog", "/admin/inventory", "/admin/customers", "/admin/promotions", "/admin/staff", "/manager", "/manager/orders"];

async function overflowReport(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const sw = document.documentElement.scrollWidth;
    const bad = [];
    if (sw > vw + 1) {
      document.querySelectorAll("*").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width > vw + 1 || r.right > vw + 1) {
          const cls = String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || "").slice(0, 80);
          bad.push(`${el.tagName.toLowerCase()}.${cls} w=${Math.round(r.width)} right=${Math.round(r.right)}`);
        }
      });
    }
    return { vw, sw, overflow: sw > vw + 1, bad: bad.slice(0, 8) };
  });
}

const browser = await chromium.launch();

const loginCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const lp = await loginCtx.newPage();
await lp.goto(BASE + "/admin/login", { waitUntil: "networkidle" });
await lp.fill("#login-email", "hamza@albarakahtextile.com");
await lp.fill("#login-password", "Albarakah@2026");
await lp.click('button[type="submit"]');
await lp.waitForURL((u) => u.pathname === "/admin", { timeout: 15000 });
await lp.waitForLoadState("networkidle");
const state = await loginCtx.storageState();
await loginCtx.close();

const results = {};
for (const vp of VIEWPORTS) {
  results[vp.name] = {};
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    storageState: state,
    isMobile: vp.width < 500,
    hasTouch: vp.width < 500,
  });
  const page = await ctx.newPage();
  for (const path of ADMIN_PAGES) {
    try {
      await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 30000 });
      await page.waitForTimeout(600);
      const rep = await overflowReport(page);
      results[vp.name][path] = rep;
      const slug = (path === "/" ? "home" : path.slice(1).replace(/\//g, "_"));
      await page.screenshot({ path: `${OUT}/${slug}-${vp.name}.png`, fullPage: false });
    } catch (e) {
      results[vp.name][path] = { error: String(e).slice(0, 200) };
    }
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(OUT + "/report.json", JSON.stringify(results, null, 2));
for (const [vp, pages] of Object.entries(results)) {
  for (const [p, r] of Object.entries(pages)) {
    if (r.overflow) console.log(`OVERFLOW ${vp}px ${p}: scrollWidth=${r.sw} clientWidth=${r.vw}`);
    if (r.error) console.log(`ERROR ${vp}px ${p}: ${r.error}`);
  }
}
console.log("done");
