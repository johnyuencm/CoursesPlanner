// User advocate walk for #226 (loading state of the planner and Explore). Runs on the production runtime (wrangler dev).
// Usage: node docs/reviews/2026-12-14-issue226-user-walk.cjs <base URL> [label]
// It prints what a student sees and what a screen reader can reach, per flow and per width. It asserts nothing: a reviewer reads the output.
const { chromium } = require("playwright");
const [base, label = ""] = process.argv.slice(2);
const P = "/northeastern/computer-science-mscs-sea-8b0d00dbda";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [];
const log = (...a) => { const s = `${label} ${a.join(" ")}`; out.push(s); console.log(s); };

/** What a screen reader can reach in main: the heading list and the status texts. */
async function sr(page) {
  const snap = await page.locator("main").ariaSnapshot().catch(() => "");
  const headings = snap.split("\n").filter((l) => /- heading /.test(l)).map((l) => l.trim().replace(/^- heading /, "").slice(0, 50));
  const statuses = await page.$$eval('[role="status"]', (els) => els.filter((e) => e.checkVisibility()).map((e) => e.textContent.trim()).filter(Boolean).map((t) => t.slice(0, 40)));
  return `headings=${JSON.stringify(headings)} statuses=${JSON.stringify(statuses)}`;
}
async function box(page) {
  return page.evaluate(() => {
    const b = document.querySelector(".loading-state");
    if (!b) return "no box";
    const r = b.getBoundingClientRect();
    return `box opacity=${getComputedStyle(b).opacity} h=${Math.round(r.height)} text="${b.innerText.replace(/\s+/g, " ").trim().slice(0, 40)}"`;
  });
}

async function slowCatalog(b, size, route, extra = {}) {
  const ctx = await b.newContext({ viewport: size, ...extra });
  const page = await ctx.newPage();
  await page.route((u) => u.toString().includes("/api/catalog"), async (r) => { await wait(3000); r.continue(); });
  const t0 = Date.now();
  await page.goto(`${base}${P}/${route}`, { waitUntil: "commit" });
  for (const at of [100, 250, 450, 700, 1500, 4500]) {
    await wait(Math.max(0, at - (Date.now() - t0)));
    log(`[${size.width}] ${route} slow catalog${extra.reducedMotion ? " reduced motion" : ""} t=${at}ms: ${await box(page)} | ${await sr(page)}`);
  }
  await ctx.close();
}

async function noJs(b, size) {
  const ctx = await b.newContext({ viewport: size, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${base}${P}/planner`);
  await wait(10000);
  const spin = await page.evaluate(() => { const s = document.querySelector(".loading-state .spin"); return s ? s.getAnimations().map((a) => a.playState).join(",") : "none"; });
  log(`[${size.width}] planner JS off after 10 s: ${await box(page)} spinner=${spin} noscript=${await page.locator("noscript").count()} | ${await sr(page)}`);
  await page.screenshot({ path: `${process.env.SHOTS || "."}/${label.replace(/\W/g, "")}-nojs-${size.width}.png` });
  await ctx.close();
}

/** Slow JS and a slow catalog: the text shows before hydration, then the status speaks once at hydration + 300 ms. */
async function slowJsSlowCatalog(b, size) {
  const ctx = await b.newContext({ viewport: size });
  const page = await ctx.newPage();
  await page.route(/\/_next\/static\/chunks\/[^/]+\.js$/, async (r) => { await wait(2000); r.continue(); });
  await page.route((u) => u.toString().includes("/api/catalog"), async (r) => { await wait(1500); r.continue(); });
  await page.addInitScript(() => { window.__said = []; new MutationObserver(() => { for (const e of document.querySelectorAll('[role="status"]')) { const t = e.textContent.trim(); if (t && window.__said.at(-1) !== t) window.__said.push(t.slice(0, 40)); } }).observe(document, { subtree: true, childList: true, characterData: true }); });
  const t0 = Date.now();
  await page.goto(`${base}${P}/planner`, { waitUntil: "commit" });
  for (const at of [600, 1800, 2700, 5000]) {
    await wait(Math.max(0, at - (Date.now() - t0)));
    log(`[${size.width}] planner slow JS + slow catalog t=${at}ms: ${await box(page)} | ${await sr(page)}`);
  }
  log(`[${size.width}] planner slow JS + slow catalog: status texts in order ${JSON.stringify(await page.evaluate(() => window.__said))}`);
  await ctx.close();
}

/** 4x CPU: sample the box opacity on many frames and count how often a student can see a partial box that then goes. */
async function cpu4(b, size, route, runs = 5) {
  const peaks = [];
  for (let i = 0; i < runs; i++) {
    const ctx = await b.newContext({ viewport: size });
    const page = await ctx.newPage();
    await (await ctx.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => { window.__max = 0; const f = () => { const b = document.querySelector(".loading-state"); if (b) window.__max = Math.max(window.__max, +getComputedStyle(b).opacity); requestAnimationFrame(f); }; requestAnimationFrame(f); });
    await page.goto(`${base}${P}/${route}`);
    await page.locator(".semester-board, .graph-legend").first().waitFor({ timeout: 20000 });
    await wait(800);
    peaks.push(Math.round((await page.evaluate(() => window.__max)) * 100) / 100);
    await ctx.close();
  }
  log(`[${size.width}] ${route} 4x CPU, ${runs} runs: most box opacity in a frame ${JSON.stringify(peaks)}`);
}

(async () => {
  const b = await chromium.launch();
  for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    await slowCatalog(b, size, "planner");
    await slowCatalog(b, size, "explore");
    await slowCatalog(b, size, "planner", { reducedMotion: "reduce" });
    await noJs(b, size);
    await slowJsSlowCatalog(b, size);
    await cpu4(b, size, "planner");
    await cpu4(b, size, "explore");
  }
  await b.close();
})();
