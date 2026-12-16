// User advocate walk for #238 on the production runtime (vinext on wrangler dev).
// It walks the loading box as a student: what the eye sees and when, what the heading list and the live region say,
// Try again after a failed load, JS off, reduced motion, and a fast load.
// Run from the repository root, with a server from: npx wrangler dev --config dist/server/wrangler.json --port 3438 --ip 127.0.0.1
//   node docs/reviews/2026-12-15-issue238-ux-walk.cjs http://127.0.0.1:3438 [label]
// Set SHOTS=<folder> to save screenshots. It prints JSON lines. It does not pass or fail; a human reads the output.
const { chromium } = require("playwright");

const [base, label = "run"] = process.argv.slice(2);
const PROGRAM = "/northeastern/computer-science-mscs-sea-8b0d00dbda";
const CATALOG = "**/api/catalog?key=**";
const shots = process.env.SHOTS;
const out = (o) => console.log(JSON.stringify({ label, ...o }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Samples every frame: box opacity, status text, heading role names in order. Times are ms from navigation start.
function sampler() {
  const log = [];
  window.walk = log;
  const tick = () => {
    const box = document.querySelector(".loading-state");
    const status = [...document.querySelectorAll('[role="status"]')].map((n) => n.textContent.trim()).filter(Boolean).join(" | ");
    log.push({ t: Math.round(performance.now()), box: box ? Number(getComputedStyle(box).opacity).toFixed(2) : null, status });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function axHeadings(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const heads = nodes.filter((n) => !n.ignored && n.role?.value === "heading").map((n) => n.name?.value);
  const live = nodes.filter((n) => !n.ignored && n.role?.value === "status").map((n) => n.name?.value || "");
  const loadText = nodes.filter((n) => !n.ignored && n.role?.value === "StaticText" && /Loading the course map|Reading the official catalog/.test(n.name?.value || "")).map((n) => n.name.value);
  await cdp.detach();
  return { heads, live, loadText };
}

function summarize(log) {
  const first = log.find((s) => s.box !== null);
  const visible = log.find((s) => s.box !== null && Number(s.box) >= 0.5);
  const full = log.find((s) => s.box !== null && Number(s.box) >= 0.99);
  const gone = first ? log.find((s) => s.t > first.t && s.box === null) : null;
  const statuses = [...new Set(log.map((s) => s.status))];
  return { boxInDom: first?.t ?? null, boxHalf: visible?.t ?? null, boxFull: full?.t ?? null, boxGone: gone?.t ?? null, statuses };
}

async function slow(browser, vp, route, opts = {}) {
  const ctx = await browser.newContext({ viewport: vp, reducedMotion: opts.reduced ? "reduce" : "no-preference" });
  await ctx.addInitScript(sampler);
  const page = await ctx.newPage();
  await page.route(CATALOG, async (r) => { await wait(2500); await r.continue(); });
  await page.goto(`${base}${PROGRAM}/${route}`, { waitUntil: "commit" });
  await page.waitForSelector(".loading-state", { state: "attached" });
  const early = await axHeadings(page);
  await wait(1200);
  const mid = await axHeadings(page);
  const rect = await page.locator(".loading-state").boundingBox().catch(() => null);
  if (shots) await page.screenshot({ path: `${shots}/${label}-${route}-${vp.width}-slow${opts.reduced ? "-rm" : ""}.png` });
  await page.waitForSelector(".loading-state", { state: "detached", timeout: 15000 });
  await wait(600);
  const after = await axHeadings(page);
  const log = await page.evaluate(() => window.walk);
  out({ flow: `${route} slow catalog${opts.reduced ? " reduced motion" : ""}`, width: vp.width, ...summarize(log), early, mid, after: { live: after.live }, boxRect: rect && { y: Math.round(rect.y), h: Math.round(rect.height) } });
  await ctx.close();
}

async function retry(browser, vp, route) {
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.addInitScript(sampler);
  const page = await ctx.newPage();
  let fail = true;
  await page.route(CATALOG, async (r) => {
    if (fail) return r.fulfill({ status: 503, contentType: "text/html", body: "<html>Service Unavailable</html>" });
    await wait(2000); await r.continue();
  });
  await page.goto(`${base}${PROGRAM}/${route}`);
  const btn = page.getByRole("button", { name: /Try again/ });
  await btn.waitFor({ timeout: 15000 });
  const card = await page.locator(".error-state, .empty-state").first().boundingBox();
  const errorText = (await page.locator("main").innerText()).split("\n").filter((l) => /catalog|again|load/i.test(l)).slice(0, 4);
  const below = page.locator(".backup-panel, .plan-backup, details").first();
  const belowBefore = await below.boundingBox().catch(() => null);
  fail = false;
  const clickAt = await page.evaluate(() => Math.round(performance.now()));
  await btn.click();
  await wait(150);
  const boxRect = await page.locator(".loading-state").boundingBox().catch(() => null);
  const belowAfter = await below.boundingBox().catch(() => null);
  const focus = await page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName.toLowerCase()}${a.className ? "." + String(a.className).split(" ")[0] : ""} "${(a.textContent || "").trim().slice(0, 40)}"` : null; });
  if (shots) await page.screenshot({ path: `${shots}/${label}-${route}-${vp.width}-retry.png` });
  await page.waitForSelector(".loading-state", { state: "detached", timeout: 15000 });
  await wait(400);
  const log = (await page.evaluate(() => window.walk)).filter((s) => s.t >= clickAt);
  const firstBox = log.find((s) => s.box !== null);
  const full = log.find((s) => s.box !== null && Number(s.box) >= 0.99);
  const minAfterFull = full ? Math.min(...log.filter((s) => s.t > full.t && s.box !== null).map((s) => Number(s.box))) : null;
  out({ flow: `${route} Try again`, width: vp.width, errorText, failCardH: card && Math.round(card.height), loadBoxH: boxRect && Math.round(boxRect.height),
    belowShift: belowBefore && belowAfter ? Math.round(belowAfter.y - belowBefore.y) : "n/a", focusAfterClick: focus,
    boxAfterClick: firstBox ? firstBox.t - clickAt : null, fullAfterClick: full ? full.t - clickAt : null, firstOpacity: firstBox?.box, minAfterFull,
    statuses: [...new Set(log.map((s) => s.status))] });
  await ctx.close();
}

async function noJs(browser, vp, route) {
  const ctx = await browser.newContext({ viewport: vp, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${base}${PROGRAM}/${route}`);
  const text = (await page.locator("main").innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
  const spinner = await page.locator(".loading-state .spin").count();
  const ns = page.locator(".loading-state noscript p");
  const nsBox = await ns.boundingBox().catch(() => null);
  const color = await ns.evaluate((n) => { const s = getComputedStyle(n); return `${s.color} ${s.fontSize}`; }).catch(() => null);
  const buttons = await page.locator("main button, main [role=button]").allInnerTexts();
  if (shots) await page.screenshot({ path: `${shots}/${label}-${route}-${vp.width}-nojs.png`, fullPage: true });
  let linkResult = null;
  const link = ns.locator("a");
  if (await link.count()) {
    await page.goto(`${base}${PROGRAM}/${route}`); // a full-page screenshot resizes the view; load again so the link is still
    await wait(800);
    await link.click();
    await page.waitForLoadState();
    linkResult = { url: page.url().replace(base, ""), h1: await page.locator("h1").first().innerText(), items: await page.locator(".course-index .static-list li").count() };
  }
  out({ flow: `${route} JS off`, width: vp.width, noscriptRect: nsBox && { y: Math.round(nsBox.y), bottom: Math.round(nsBox.y + nsBox.height) }, color, spinner, buttons, mainText: text.slice(0, 40), linkResult });
  await ctx.close();
}

async function fast(browser, vp, route) {
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.addInitScript(sampler);
  const page = await ctx.newPage();
  await page.goto(`${base}${PROGRAM}/${route}`);
  await page.waitForSelector(".semester-board, .graph-legend", { timeout: 15000 });
  await wait(800);
  const log = await page.evaluate(() => window.walk);
  const maxOpacity = Math.max(0, ...log.filter((s) => s.box !== null).map((s) => Number(s.box)));
  out({ flow: `${route} fast load`, width: vp.width, maxOpacity, statuses: [...new Set(log.map((s) => s.status))] });
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    for (const route of ["planner", "explore"]) {
      await slow(browser, vp, route);
      await retry(browser, vp, route);
      await noJs(browser, vp, route);
      await fast(browser, vp, route);
    }
    await slow(browser, vp, "planner", { reduced: true });
    await retry(browser, vp, "planner");
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
