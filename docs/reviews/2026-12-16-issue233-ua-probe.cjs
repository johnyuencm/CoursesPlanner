// User advocate probe (#233): what a screen reader can hear on the Explore map, and what a sighted student sees.
// Run: npm run build; npx wrangler dev --config dist/server/wrangler.json --port 8793 --ip 127.0.0.1; then
//   NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-16-issue233-ua-probe.cjs http://127.0.0.1:8793 <shot-dir>
// A MutationObserver over [role=status],[aria-live] logs each text that a live region gets (a "speak" line), with the time from load.
const { chromium } = require("playwright");
const origin = process.argv[2] ?? "http://127.0.0.1:8793";
const shots = process.argv[3] ?? "";
const key = "northeastern/computer-science-mscs-sea-8b0d00dbda";

const observe = () => {
  window.__speech = [];
  const t0 = performance.now();
  const log = (el, how) => {
    if (!el.matches || !el.matches("[role=status],[aria-live],[role=alert]")) return;
    const text = el.textContent.trim();
    if (!text) return;
    const where = (el.closest("[class]") || el).className.toString().split(" ")[0];
    window.__speech.push({ ms: Math.round(performance.now() - t0), how, where, text });
  };
  const start = () => {
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "childList") for (const n of r.addedNodes) {
          if (n.nodeType !== 1) { const region = n.parentElement?.closest("[role=status],[aria-live],[role=alert]"); if (region) log(region, "change"); continue; }
          log(n, "mount");
          n.querySelectorAll?.("[role=status],[aria-live],[role=alert]").forEach((m) => log(m, "mount"));
          const region = n.parentElement?.closest("[role=status],[aria-live],[role=alert]"); if (region) log(region, "change");
        }
        if (r.type === "characterData") { const region = r.target.parentElement?.closest("[role=status],[aria-live],[role=alert]"); if (region) log(region, "change"); }
      }
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });
  };
  if (document.documentElement) start(); else document.addEventListener("DOMContentLoaded", start);
};

(async () => {
  const browser = await chromium.launch();
  const out = [];
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.route((url) => url.hostname !== "127.0.0.1", (route) => route.abort());
    await page.addInitScript(() => { Element.prototype.requestFullscreen = function () { return Promise.reject(new TypeError("blocked")); }; });
    await page.addInitScript(observe);
    await page.goto(origin + "/" + key + "/explore");
    await page.waitForSelector(".graph-zoom-readout", { timeout: 30000 });
    await page.waitForTimeout(2500);
    const steps = [];
    const visible = () => page.evaluate(() => ({
      readout: document.querySelector(".graph-zoom-readout")?.textContent,
      find: document.querySelector(".graph-find-count")?.textContent,
      fullscreen: document.querySelector(".graph-fullscreen-status")?.textContent,
      focus: document.activeElement?.getAttribute("aria-label") || document.activeElement?.id || document.activeElement?.textContent?.trim().slice(0, 30),
      describedBy: document.querySelector("#graph-find")?.getAttribute("aria-describedby"),
      describedByResolves: !!document.getElementById(document.querySelector("#graph-find")?.getAttribute("aria-describedby") || "x"),
      scrollWidth: document.documentElement.scrollWidth,
      headingHeight: Math.round(document.querySelector(".graph-panel-heading").getBoundingClientRect().height),
    }));
    let seen = 0;
    const step = async (name, act, wait = 400) => {
      if (act) await act();
      await page.waitForTimeout(wait);
      const speech = await page.evaluate(() => window.__speech);
      steps.push({ name, spoke: speech.slice(seen).map((s) => `${s.how}:${s.where}:"${s.text}"`), visible: await visible() });
      seen = speech.length;
    };
    await step("landing", null, 0);
    if (shots) await page.locator(".graph-panel-heading").screenshot({ path: `${shots}/head-${width}-landing.png` });
    // Keyboard path: Tab focus to Zoom in, press Enter, then Space.
    await step("kbd Zoom in (Enter)", async () => { await page.focus("button[aria-label='Zoom in']"); await page.keyboard.press("Enter"); });
    await step("kbd Zoom in (Space)", () => page.keyboard.press("Space"));
    await step("click Zoom out", () => page.click("button[aria-label='Zoom out']"));
    await step("click 100%", () => page.getByRole("button", { name: "100%" }).click());
    await step("click 100% again (no change)", () => page.getByRole("button", { name: "100%" }).click());
    await step("click Fit", () => page.getByRole("button", { name: "Fit" }).click(), 900);
    // Find: Ctrl+F, then type char by char, as a student does.
    await step("Ctrl+F", async () => { await page.click(".flow-canvas", { position: { x: 5, y: 5 } }).catch(() => {}); await page.keyboard.press("Control+f"); });
    await step("type 'c'", () => page.keyboard.type("c"));
    await step("type 's'", () => page.keyboard.type("s"));
    await step("type '5'", () => page.keyboard.type("5"));
    await step("Enter (next match)", () => page.keyboard.press("Enter"));
    if (shots) await page.locator(".graph-panel-heading").screenshot({ path: `${shots}/head-${width}-find.png` });
    await step("type 'zzzz' (no match)", () => page.keyboard.type("zzzz"), 600);
    await step("clear search", () => page.fill("#graph-find", ""));
    await step("Full screen (blocked)", () => page.click(".graph-fullscreen-toggle"), 600);
    if (shots) await page.locator(".graph-panel-heading").screenshot({ path: `${shots}/head-${width}-fullscreen.png` });
    await step("Full screen again (blocked)", () => page.click(".graph-fullscreen-toggle"), 600);
    out.push({ width, steps });
    await page.close();
  }
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})();
