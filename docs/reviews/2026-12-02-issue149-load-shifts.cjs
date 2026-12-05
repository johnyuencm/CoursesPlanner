// Load timeline and layout shifts of one page at 1280 x 800, for #149 (before and after).
// Playwright is not in package.json. The cloud image has it preinstalled (Playwright 1.63 with Chromium),
// and Node finds it through NODE_PATH (/usr/local/lib/node_modules_global). Elsewhere: npm install -g playwright.
// Run from the repository root, with wrangler dev running as in 2026-12-02-issue149-browser-proof.cjs (port 3149):
//   node docs/reviews/2026-12-02-issue149-load-shifts.cjs http://127.0.0.1:3149/northeastern/computer-science-mscs-sea-8b0d00dbda/explore 800
// The second argument holds each /api/catalog answer back for that many ms (default 0). The output is one line per event.
const { chromium } = require("playwright");

const [url, delay = "0"] = process.argv.slice(2);
if (!url || !/^\d+$/.test(delay)) {
  console.error("Usage: node docs/reviews/2026-12-02-issue149-load-shifts.cjs <page URL> [catalog delay in ms]");
  process.exit(2);
}

(async () => {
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
