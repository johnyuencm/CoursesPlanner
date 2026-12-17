// Timing check for #253: when a cold load of Explore shows the map, and if the loading box shows on a fast load.
// It is the evidence for UNSEEN in the fast-load case of docs/reviews/2026-12-14-issue218-browser-proof.cjs.
// Playwright is not in package.json. Node finds the preinstalled Playwright through NODE_PATH (/usr/local/lib/node_modules_global).
// Run from the repository root, on a build that wrangler dev serves as for the #218 proof:
//   node docs/reviews/2026-12-17-issue253-fast-load-timing.cjs <base URL> [loads per width, default 60] [hold of the map code in ms, default 0]
// Each load uses a new browser context, so the cache is empty. Times are in ms after Explore mounted (its roadmap selector came into the page).
//   map code, catalog: the response ended.   shown: the map summary came into the page.
//   late: the time from the start of the visible fade-in to the time the loading box went. A negative value: the box went first.
//   opacity: the highest opacity of a loading box in any frame.
const { chromium } = require("playwright");

const [base, loads = "60", hold = "0"] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-17-issue253-fast-load-timing.cjs <base URL> [loads per width] [hold in ms]");
  process.exit(2);
}
const program = "/northeastern/computer-science-mscs-sea-8b0d00dbda";
const MAP_CODE = "Map legend"; // The same text as MAP_CODE in the #218 proof.
const DELAY = 300; // The animation delay of the loading box (LOADING_DELAY in components/ui.tsx).
const widths = [1280, 390];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs in the page before its own scripts. */
function watch() {
  const t = { mounted: null, shown: null, gone: null, fadeStart: null, opacity: 0 };
  window.timing = t;
  new MutationObserver(() => {
    const now = performance.now();
    if (t.mounted === null && document.querySelector(".roadmap-selector")) t.mounted = now;
    if (t.shown === null && document.querySelector(".graph-summary")) t.shown = now;
    if (t.mounted !== null && t.gone === null && !document.querySelector(".loading-state")) t.gone = now;
  }).observe(document, { subtree: true, childList: true });
  const frame = () => {
    const box = document.querySelector(".loading-state");
    if (box) {
      const [animation] = box.getAnimations();
      if (t.fadeStart === null && animation && animation.startTime !== null) t.fadeStart = animation.startTime;
      t.opacity = Math.max(t.opacity, Number(getComputedStyle(box).opacity));
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

async function load(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  await page.addInitScript(watch);
  let mapCode = null;
  page.on("response", async (response) => {
    if (response.url().endsWith(".js") && (await response.text().catch(() => "")).includes(MAP_CODE)) mapCode = response.url();
  });
  if (Number(hold) > 0) {
    await page.route((url) => url.href.startsWith(base) && url.pathname.endsWith(".js"), async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      if (body.includes(MAP_CODE)) await wait(Number(hold));
      return route.fulfill({ response, body });
    });
  }
  await page.goto(`${base}${program}/explore`);
  await page.locator(".graph-summary").waitFor({ timeout: 15000 });
  await page.waitForTimeout(DELAY + 400);
  const row = await page.evaluate(({ mapCode, DELAY }) => {
    const t = window.timing;
    const ended = (entry) => (entry ? Math.round(entry.responseEnd - t.mounted) : null);
    return {
      mapCode: ended(mapCode && performance.getEntriesByName(mapCode)[0]),
      catalog: ended(performance.getEntriesByType("resource").find((entry) => entry.name.includes("/api/catalog"))),
      shown: Math.round(t.shown - t.mounted),
      late: t.fadeStart === null || t.gone === null ? null : Math.round(t.gone - (t.fadeStart + DELAY)),
      opacity: t.opacity,
    };
  }, { mapCode, DELAY });
  await page.context().close();
  return row;
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of widths) {
      const rows = [];
      for (let index = 0; index < Number(loads); index += 1) rows.push(await load(browser, width));
      for (const row of rows.filter((row) => row.opacity > 0)) console.log(`ROW ${width}px ${JSON.stringify(row)}`);
      const values = (key) => rows.map((row) => row[key]).filter((value) => value !== null);
      const seen = values("opacity").filter((value) => value > 0);
      console.log(`${width}px, hold ${hold} ms, ${rows.length} loads: map code ended at ${Math.max(...values("mapCode"))} ms at most, catalog at ${Math.max(...values("catalog"))} ms at most;`
        + ` shown ${Math.min(...values("shown"))} to ${Math.max(...values("shown"))} ms; late ${Math.max(...values("late"))} ms at most;`
        + ` loading box opacity above 0 in ${seen.length} loads, ${seen.length ? Math.max(...seen) : 0} at most`);
    }
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exit(1); });
