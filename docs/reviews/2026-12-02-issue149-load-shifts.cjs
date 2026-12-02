// Load timeline and layout shifts of one page, for #149 (before and after). Run it against wrangler dev:
// node docs/reviews/2026-12-02-issue149-load-shifts.cjs <page url> [catalog delay in ms]
const { chromium } = require("playwright");

(async () => {
  const [url, delay = "0"] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  if (Number(delay) > 0) {
    await page.route("**/api/catalog**", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, Number(delay)));
      await route.continue();
    });
  }
  await page.addInitScript(() => {
    const t0 = performance.now();
    window.__events = [];
    const log = (what) => window.__events.push(`${Math.round(performance.now() - t0)}ms ${what}`);
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) log(`layout-shift ${entry.value.toFixed(4)}`);
    }).observe({ type: "layout-shift", buffered: true });
    const seen = new WeakSet();
    new MutationObserver(() => {
      for (const selector of [".loading-state", "main h1", ".graph-legend", ".explorer-toolbar", ".empty-state h3"]) {
        for (const element of document.querySelectorAll(selector)) {
          if (!seen.has(element)) { seen.add(element); log(`added ${selector} "${element.textContent.slice(0, 40)}"`); }
        }
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const events = await page.evaluate(() => window.__events);
  console.log(events.join("\n"));
  await browser.close();
})().catch((error) => { console.error(error); process.exit(1); });
