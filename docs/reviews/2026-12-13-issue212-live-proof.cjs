// Live proof for #212 on the production runtime: the loading state shows only after a short delay (about 300 ms).
// A fast load shows and says nothing until the board or the map lands. A slow load still shows and says the loading state (#140),
// and then the page says "Course map loaded." once (#153, #211). On a slow phone (4x CPU), the page says that message only if the loading text showed.
// Playwright is not in package.json. The cloud image has it preinstalled (Playwright with Chromium),
// and Node finds it through NODE_PATH. Elsewhere: npm install -g playwright.
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3212 --ip 127.0.0.1   (leave it running)
//   3. node docs/reviews/2026-12-13-issue212-live-proof.cjs http://127.0.0.1:3212 [program path]
//   4. Stop wrangler dev before the next build. It keeps files in dist/server, and the build fails with ENOTEMPTY.
// [program path] defaults to /northeastern/computer-science-mscs-sea-8b0d00dbda. Exit 0: every check passes. Exit 1: a check failed.
const { chromium } = require("playwright");

const [base, program = "/northeastern/computer-science-mscs-sea-8b0d00dbda"] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-13-issue212-live-proof.cjs <base URL, such as http://127.0.0.1:3212> [program path]");
  process.exit(2);
}
const MESSAGE = "Course map loaded.";
const LOADING = "Loading the course map";
const REGION = 'main p.sr-only[role="status"]';
const CATALOG = "**/api/catalog?key=**";
const DELAY = 300;
const html503 = { status: 503, contentType: "text/html", body: "<html>Service Unavailable</html>" };
const viewports = [["desktop", { width: 1280, height: 800 }], ["phone", { width: 390, height: 844 }]];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
const notes = [];
let view = "";
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${view} ${name}${detail ? ` (${detail})` : ""}`); };

/** Runs in the page before its own scripts. Times are performance.now() in ms.
 *  statusChanges: each DOM change inside a status region. A screen reader reads these changes. A region that is added with its text is not logged.
 *  loading: each time the loading text comes into the page or goes out, so a flash or a gap shows.
 *  firstSeen: when the board, the map legend, the roadmap selector and the loading box first came into the page.
 *  emptyHeight, shownHeight: the height of the loading box in the last frame before its text came, and in the first frame with its text.
 *  catalogFetches: when the page asks for the catalog. */
function watchLoading() {
  const now = () => Math.round(performance.now());
  const proof = { statusChanges: [], loading: [], catalogFetches: [], firstSeen: {}, emptyHeight: null, shownHeight: null };
  window.proof = proof;
  let shown = false;
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      const target = mutation.target.nodeType === Node.ELEMENT_NODE ? mutation.target : mutation.target.parentElement;
      const region = target && target.closest('[role="status"]');
      if (region) proof.statusChanges.push({ at: now(), path: location.pathname, region: region.className, text: region.textContent.replace(/\s+/g, " ").trim() });
    }
    const next = [...document.querySelectorAll(".loading-state")].some((element) => element.textContent.trim() !== "");
    if (next !== shown) { shown = next; proof.loading.push({ at: now(), shown }); }
    for (const selector of [".semester-board", ".graph-legend", ".roadmap-selector", ".loading-state"]) if (proof.firstSeen[selector] === undefined && document.querySelector(selector)) proof.firstSeen[selector] = now();
  }).observe(document, { subtree: true, childList: true, characterData: true });
  const frame = () => {
    const box = document.querySelector(".loading-state");
    if (box) {
      const height = Math.round(box.getBoundingClientRect().height);
      if (box.textContent.trim() === "") proof.emptyHeight = height;
      else if (proof.shownHeight === null) proof.shownHeight = height;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  const fetch = window.fetch;
  window.fetch = function (input, init) {
    if (String(input instanceof Request ? input.url : input).includes("/api/catalog")) proof.catalogFetches.push(now());
    return fetch.call(this, input, init);
  };
}

/** Each view and the start of its clock.
 *  The planner board is in the server HTML. Its clock starts at hydration, in the commit that also asks for the catalog.
 *  Explore is not in the server HTML: it reads the URL query, so it renders in the browser after hydration (BAILOUT_TO_CLIENT_SIDE_RENDERING).
 *  Its clock starts when it mounts, with the roadmap selector at its top. */
const views = {
  planner: { path: "/planner", landed: ".semester-board", start: (proof) => proof.catalogFetches[0] },
  explore: { path: "/explore", landed: ".graph-legend", start: (proof) => proof.firstSeen[".roadmap-selector"] },
};

/** The status regions that a screen reader can reach and that hold text, so they speak. An empty region stays silent (#140).
 *  checkVisibility() leaves out the roadmap selector's status: it is in a closed disclosure. */
const speaking = (page) => page.$$eval('[role="status"]', (elements) => elements.filter((element) => element.checkVisibility()).map((element) => element.textContent.replace(/\s+/g, " ").trim()).filter(Boolean).map((text) => text.slice(0, 60)));
const proofOf = (page) => page.evaluate(() => window.proof);
const loadedChanges = (proof) => proof.statusChanges.filter((change) => change.region === "sr-only");
const saidLoaded = (proof) => loadedChanges(proof).filter((change) => change.text === MESSAGE).length;
const onlyLoading = (texts) => texts.length === 1 && texts[0].startsWith(LOADING);
const said = (page) => page.waitForFunction((selector) => document.querySelector(selector)?.textContent !== "", REGION, { timeout: 5000 }).catch(() => {});

async function newPage(browser, size) {
  const context = await browser.newContext({ viewport: size });
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  await page.addInitScript(watchLoading);
  return page;
}

/** Holds the map code (the file with the map legend) for `ms`. */
async function holdMapCode(page, ms) {
  await page.route("**/_next/static/chunks/*.js", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.includes("Map legend")) await wait(ms);
    return route.fulfill({ response, body });
  });
}

/** A page change from Plan to Explore: forget what the Plan page logged, then click Explore. */
async function toExplore(page) {
  await page.evaluate(() => Object.assign(window.proof, { statusChanges: [], loading: [], firstSeen: {}, emptyHeight: null, shownHeight: null }));
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Explore" }).click();
}

/** Waits until the view landed and a late timer had time to fire. Returns the log and the time the view waited. */
async function settle(page, name) {
  await page.locator(views[name].landed).waitFor({ timeout: 15000 });
  await wait(DELAY + 300); // A late timer would show the loading text or the message by now.
  const proof = await proofOf(page);
  return { proof, waited: proof.firstSeen[views[name].landed] - views[name].start(proof) };
}

/** A load that ends within the delay shows and says nothing about the load (#212). The flow must be fast: that is checked first. */
async function fastLoad(page, name, flow) {
  const { proof, waited } = await settle(page, name);
  notes.push(`${view} ${flow}: landed ${waited} ms after the clock start`);
  check(`${flow}: the view landed within the delay, so this is a fast load`, waited < DELAY, `${waited} ms`);
  check(`${flow}: the loading text never came into the page`, proof.loading.length === 0, JSON.stringify(proof.loading));
  check(`${flow}: no status region said the loading text`, !proof.statusChanges.some((change) => change.text.startsWith(LOADING)));
  check(`${flow}: the region did not say "${MESSAGE}"`, saidLoaded(proof) === 0 && (await page.locator(REGION).textContent()) === "", JSON.stringify(loadedChanges(proof)));
}

/** A load with no added delay that can end near the delay on this machine (the map code). Either path must follow the rule. */
async function anyLoad(page, name, flow) {
  const { proof, waited } = await settle(page, name);
  const slow = proof.loading.some((entry) => entry.shown);
  notes.push(`${view} ${flow}: landed ${waited} ms after the clock start, ${slow ? "slow path" : "fast path"}`);
  if (!slow) {
    check(`${flow} (fast path): the view landed within the delay`, waited < DELAY + 50, `${waited} ms; the clock stops a few ms after the map paints`);
    check(`${flow} (fast path): the region did not say "${MESSAGE}"`, saidLoaded(proof) === 0 && (await page.locator(REGION).textContent()) === "", JSON.stringify(loadedChanges(proof)));
  } else {
    const after = proof.loading[0].at - views[name].start(proof);
    check(`${flow} (slow path): the loading text came after the delay`, after >= DELAY - 50, `${after} ms after the clock start`);
    check(`${flow} (slow path): the region said "${MESSAGE}" once`, saidLoaded(proof) === 1 && (await page.locator(REGION).textContent()) === MESSAGE, JSON.stringify(loadedChanges(proof)));
  }
}

/** A load that takes longer than the delay. The loading text comes after the delay, into the region that was in the page (#140), then the message once. */
async function slowLoad(page, name, flow) {
  await page.getByText(LOADING).waitFor({ timeout: 15000 });
  const whileLoading = await speaking(page);
  check(`${flow}: while it loads, only the loading state speaks (#140)`, onlyLoading(whileLoading), JSON.stringify(whileLoading));
  await page.locator(views[name].landed).waitFor({ timeout: 15000 });
  await said(page);
  const proof = await proofOf(page);
  const first = proof.loading[0];
  const after = first ? first.at - views[name].start(proof) : null;
  check(`${flow}: the loading text came after the delay`, first?.shown === true && after >= DELAY - 50 && after <= DELAY + 300, `${after} ms after the clock start`);
  check(`${flow}: the loading text came into a status region that was in the page, silent, before`, proof.statusChanges.some((change) => change.region === "empty-state loading-state" && change.text.startsWith(LOADING)));
  check(`${flow}: the loading text showed once, with no gap, until the view landed`, proof.loading.length === 2 && proof.loading[1].shown === false && proof.loading[1].at >= proof.firstSeen[views[name].landed] - 50, JSON.stringify(proof.loading));
  check(`${flow}: the loading box keeps its height when its text comes, so nothing moves`, proof.emptyHeight !== null && Math.abs(proof.shownHeight - proof.emptyHeight) <= 1, `${proof.emptyHeight} px -> ${proof.shownHeight} px`);
  check(`${flow}: the region said "${MESSAGE}" once (#153, #211)`, saidLoaded(proof) === 1 && (await page.locator(REGION).textContent()) === MESSAGE, JSON.stringify(loadedChanges(proof)));
}

/** The first catalog request fails. The user reads the alert, then presses Try again. The retry answers after 1 s.
 *  The view clock ran during the failure, so the new loading state shows at once. */
async function retry(page, name, flow) {
  const again = page.getByRole("button", { name: "Try again" });
  await again.waitFor({ timeout: 15000 });
  await wait(DELAY + 300); // The user reads the alert.
  // Alerts with text only: the framework's route announcer (<next-route-announcer>) is an empty alert until a page change.
  const alerts = (await page.getByRole("alert").allTextContents()).filter((text) => text.trim());
  check(`${flow}: after the load fails, the failure card is the one alert, and no status speaks`, alerts.length === 1 && alerts[0].includes("The course catalog did not load") && (await speaking(page)).length === 0, JSON.stringify([alerts, await speaking(page)]));
  const clickAt = await page.evaluate(() => performance.now());
  await again.click();
  await page.getByText(LOADING).waitFor();
  const whileLoading = await speaking(page);
  check(`${flow}: after Try again, only the loading state speaks (#140)`, onlyLoading(whileLoading), JSON.stringify(whileLoading));
  await page.locator(views[name].landed).waitFor({ timeout: 15000 });
  await said(page);
  const proof = await proofOf(page);
  const shownAt = proof.loading.find((entry) => entry.shown)?.at;
  check(`${flow}: after Try again, the loading text came at once, with no second delay`, shownAt !== undefined && shownAt - clickAt < 150, `${Math.round(shownAt - clickAt)} ms after the click`);
  check(`${flow}: the region said "${MESSAGE}" once`, saidLoaded(proof) === 1 && (await page.locator(REGION).textContent()) === MESSAGE, JSON.stringify(loadedChanges(proof)));
}

/** On a slow CPU, a long task can hold the delay past its time. Then React can render the end of the delay and the content together,
 *  and the loading text never shows. The rule for each path: the region says the message once if the loading text showed, and else nothing (#212). */
async function slowCpuLoad(page, name, flow) {
  const { proof, waited } = await settle(page, name);
  const shown = proof.loading.some((entry) => entry.shown);
  notes.push(`${view} ${flow}: landed ${waited} ms after the clock start, ${shown ? "the loading text showed" : "no loading text"}`);
  if (shown) {
    const after = proof.loading[0].at - views[name].start(proof);
    check(`${flow} (loading text showed): it came after the delay`, after >= DELAY - 50, `${after} ms after the clock start`);
    check(`${flow} (loading text showed): the region said "${MESSAGE}" once`, saidLoaded(proof) === 1 && (await page.locator(REGION).textContent()) === MESSAGE, JSON.stringify(loadedChanges(proof)));
  } else {
    check(`${flow} (no loading text): the region did not say "${MESSAGE}"`, saidLoaded(proof) === 0 && (await page.locator(REGION).textContent()) === "", JSON.stringify(loadedChanges(proof)));
  }
}

/** A slow phone: Chrome runs the page 4 times slower (DevTools CPU throttling). */
async function slowCpu(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
}

const delayCatalog = (page, ms) => page.route(CATALOG, async (route) => { await wait(ms); return route.continue(); });
const failThenDelay = (page) => {
  let requests = 0;
  return page.route(CATALOG, async (route) => { requests += 1; if (requests === 1) return route.fulfill(html503); await wait(1000); return route.continue(); });
};

const flows = {
  async plannerFast(page) { await page.goto(`${base}${program}/planner`); await fastLoad(page, "planner", "planner fast load"); },
  async plannerSlow(page) { await delayCatalog(page, 1500); await page.goto(`${base}${program}/planner`); await slowLoad(page, "planner", "planner slow load"); },
  async plannerRetry(page) { await failThenDelay(page); await page.goto(`${base}${program}/planner`); await retry(page, "planner", "planner retry"); },
  // A first visit with no added delay. The catalog and the map code both load.
  async exploreFirstVisit(page) { await page.goto(`${base}${program}/explore`); await anyLoad(page, "explore", "explore first visit"); },
  // The catalog answers after 1.5 s, so the map code lands first: the map's own loading state takes the place of the fallback.
  async exploreSlow(page) { await delayCatalog(page, 1500); await page.goto(`${base}${program}/explore`); await slowLoad(page, "explore", "explore slow load"); },
  // The catalog loads on Plan. Then the first visit to Explore: only the map code loads, with no added delay.
  async exploreFromPlan(page) {
    await page.goto(`${base}${program}/planner`);
    await page.locator(".semester-board").waitFor({ timeout: 15000 });
    await toExplore(page);
    await anyLoad(page, "explore", "from Plan, map code only");
  },
  // The same, but the map code takes 1 s more.
  async exploreFromPlanSlow(page) {
    await holdMapCode(page, 1000);
    await page.goto(`${base}${program}/planner`);
    await page.locator(".semester-board").waitFor({ timeout: 15000 });
    await toExplore(page);
    await slowLoad(page, "explore", "from Plan, slow map code");
  },
  // Explore, Plan, then Explore again: the catalog and the map code are here, so the map lands at once.
  async exploreAgain(page) {
    await page.goto(`${base}${program}/explore`);
    await page.locator(".graph-legend").waitFor({ timeout: 15000 });
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Plan" }).click();
    await page.locator(".semester-board").waitFor({ timeout: 15000 });
    await toExplore(page);
    await fastLoad(page, "explore", "back on Explore");
  },
  async exploreRetry(page) { await failThenDelay(page); await page.goto(`${base}${program}/explore`); await retry(page, "explore", "explore retry"); },
  // A slow phone with no added delay. Long tasks hold the delay, so either path, or the one render of both, can come.
  async plannerSlowCpu(page) { await slowCpu(page); await page.goto(`${base}${program}/planner`); await slowCpuLoad(page, "planner", "planner at 4x CPU"); },
  async exploreSlowCpu(page) { await slowCpu(page); await page.goto(`${base}${program}/explore`); await slowCpuLoad(page, "explore", "explore first visit at 4x CPU"); },
};

(async () => {
  const browser = await chromium.launch();
  try {
    for (const [name, size] of viewports) {
      view = `[${name} ${size.width}px]`;
      for (const [flowName, flow] of Object.entries(flows)) {
        const page = await newPage(browser, size);
        try { await flow(page); } catch (error) { check(`${flowName}: the flow ran to the end`, false, String(error.message).split("\n")[0]); }
        await page.context().close();
      }
    }
  } finally {
    await browser.close();
  }
  for (const line of results) console.log(line);
  for (const line of notes) console.log(`NOTE ${line}`);
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
