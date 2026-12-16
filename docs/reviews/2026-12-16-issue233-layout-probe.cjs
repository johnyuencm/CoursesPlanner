// Layout and live region probe (#233): the Explore map heading must look the same before and after the change.
// Run: npm run build, then wrangler dev (npm start, or --port 3233), then:
//   node docs/reviews/2026-12-16-issue233-layout-probe.cjs "$(npm root -g)" http://127.0.0.1:3233 > out.json
// Run it on the base build and on the head build, and compare the "layout" parts of the two outputs.
// An optional fourth argument is CSS that the probe adds to the page, for example to undo one #233 rule (a CSS mutant).
const { chromium } = require(process.argv[2] + "/playwright");
const origin = process.argv[3] ?? "http://127.0.0.1:3000";
const extraCss = process.argv[4] ?? "";
const key = "northeastern/computer-science-mscs-sea-8b0d00dbda";

// Sizes in CSS pixels, to 0.01 px.
const measure = () => {
  const round = (n) => Math.round(n * 100) / 100;
  const box = (element) => {
    if (!element) return null;
    const r = element.getBoundingClientRect();
    return { x: round(r.x), y: round(r.y), width: round(r.width), height: round(r.height) };
  };
  // The box of the text glyphs in an element, also when the text is in a nested region: the union of a range on each text node, so element boxes do not count.
  // Base renders the readout as two text nodes ("100" and "%"), head as one ("100%").
  const text = (element) => {
    if (!element) return null;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.data) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      left = Math.min(left, r.left); top = Math.min(top, r.top); right = Math.max(right, r.right); bottom = Math.max(bottom, r.bottom);
    }
    if (left === Infinity) return null;
    return { x: round(left), y: round(top), width: round(right - left), height: round(bottom - top) };
  };
  const q = (selector) => document.querySelector(selector);
  return {
    heading: box(q(".graph-panel-heading")),
    findField: box(q(".graph-find-field")),
    findInput: box(q("#graph-find")),
    findKbd: box(q(".graph-find-kbd")),
    findNav: box(q(".graph-find-nav")),
    findCountText: text(q(".graph-find-count")),
    summary: box(q(".graph-summary")),
    toolbar: box(q(".graph-view-toolbar")),
    readout: box(q(".graph-zoom-readout")),
    readoutText: text(q(".graph-zoom-readout")),
    fullscreenText: text(q(".graph-fullscreen-status")),
    scrollWidth: document.documentElement.scrollWidth,
  };
};
// What a screen reader can hear: each live region in the heading, its text, and whether it speaks (role or aria-live).
const live = () => [...document.querySelectorAll(".graph-panel-heading [role=status], .graph-panel-heading [aria-live]")]
  .map((element) => ({ in: element.closest("[class]")?.className ?? "", text: element.textContent }));
const visible = () => ({
  readout: document.querySelector(".graph-zoom-readout")?.textContent ?? null,
  find: document.querySelector(".graph-find-count")?.textContent ?? null,
  fullscreen: document.querySelector(".graph-fullscreen-status")?.textContent ?? null,
});

(async () => {
  const browser = await chromium.launch();
  const out = [];
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const external = [];
    await page.route((url) => url.hostname !== "127.0.0.1", (route) => { external.push(route.request().url()); route.abort(); });
    // The browser blocks full screen, so the map shows its message.
    await page.addInitScript(() => { Element.prototype.requestFullscreen = function () { return Promise.reject(new TypeError("blocked by the probe")); }; });
    await page.goto(origin + "/" + key + "/explore");
    await page.waitForSelector(".graph-zoom-readout", { timeout: 30000 });
    await page.waitForTimeout(1500);
    if (extraCss) await page.addStyleTag({ content: extraCss });
    const states = {};
    const snap = async (name) => { states[name] = { layout: await page.evaluate(measure), visible: await page.evaluate(visible), live: await page.evaluate(live) }; };
    await snap("landing");
    await page.click("button[aria-label='Zoom in']");
    await page.waitForTimeout(300);
    await snap("zoomIn");
    await page.click("button[aria-label='Zoom out']");
    await page.waitForTimeout(300);
    await snap("zoomBack");
    await page.fill("#graph-find", "zzz");
    await page.waitForTimeout(300);
    await snap("findNoMatch");
    await page.fill("#graph-find", "");
    await page.waitForTimeout(300);
    await snap("findCleared");
    await page.click(".graph-fullscreen-toggle");
    await page.waitForTimeout(500);
    await snap("fullscreenBlocked");
    out.push({ width, external: external.length, states });
    await page.close();
  }
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})();
