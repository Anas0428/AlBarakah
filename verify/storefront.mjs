import { chromium } from "playwright";

const BASE = "http://localhost:3000";
const VIEWPORTS = [375, 414, 768, 1440];

const browser = await chromium.launch();

async function overflow(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const sw = document.documentElement.scrollWidth;
    return { vw, sw, overflow: sw > vw + 1 };
  });
}

// Find a product URL
const ctx0 = await browser.newContext();
const p0 = await ctx0.newPage();
await p0.goto(BASE + "/catalog", { waitUntil: "networkidle" });
const href = await p0.evaluate(() => {
  const a = document.querySelector('a[href^="/product/"]');
  return a ? a.getAttribute("href") : null;
});
console.log("product:", href);
await ctx0.close();

for (const w of VIEWPORTS) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: 800 },
    isMobile: w < 500,
    hasTouch: w < 500,
  });
  const page = await ctx.newPage();

  // product detail
  if (href) {
    await page.goto(BASE + href, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    const r = await overflow(page);
    console.log(`${w} ${href}:`, JSON.stringify(r));
    // add to cart if button exists
    const addBtn = page.getByRole("button", { name: /add to cart|add item/i }).first();
    if (await addBtn.count()) {
      await addBtn.click().catch(() => {});
      await page.waitForTimeout(500);
    }
  }

  // cart
  await page.goto(BASE + "/cart", { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const rc = await overflow(page);
  console.log(`${w} /cart:`, JSON.stringify(rc));

  // checkout
  await page.goto(BASE + "/checkout", { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const rx = await overflow(page);
  console.log(`${w} /checkout:`, JSON.stringify(rx));

  await ctx.close();
}
await browser.close();
console.log("done");
