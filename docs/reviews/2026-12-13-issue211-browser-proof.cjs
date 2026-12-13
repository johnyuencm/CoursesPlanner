// Browser proof for #211 on the production runtime: when the Explore map lands after a load, one polite status says "Course map loaded." once.
// Playwright is not in package.json. The cloud image has it preinstalled (Playwright with Chromium),
// and Node finds it through NODE_PATH (/usr/local/lib/node_modules_global). Elsewhere: npm install -g playwright.
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3211 --ip 127.0.0.1   (leave it running)
//   3. node docs/reviews/2026-12-13-issue211-browser-proof.cjs http://127.0.0.1:3211 [program path]
//   4. Stop wrangler dev before the next build. It keeps files in dist/server, and the build fails with ENOTEMPTY.
// [program path] defaults to /northeastern/computer-science-mscs-sea-8b0d00dbda. Exit 0: every check passes. Exit 1: a check failed.
const { chromium } = require("playwright");

const [base, program = "/northeastern/computer-science-mscs-sea-8b0d00dbda"] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-13-issue211-browser-proof.cjs <base URL, such as http://127.0.0.1:3211> [program path]");
  process.exit(2);
}
const MESSAGE = "Course map loaded.";
const REGION = 'main p.sr-only[role="status"]';
const CATALOG = "**/api/catalog?key=**";
const html503 = { status: 503, contentType: "text/html", body: "<html>Service Unavailable</html>" };
const viewports = [["desktop", { width: 1280, height: 800 }], ["phone", { width: 390, height: 844 }]];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
const notes = [];
let view = "";
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${view} ${name}${detail ? ` (${detail})` : ""}`); };

/** Runs in the page before its own scripts. It logs each DOM change inside a status region: a screen reader reads these changes.
 *  A region that is added with its text already in it is not logged, because the change is outside the region. */
function logStatusChanges() {
  window.statusChanges = [];
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      const target = mutation.target.nodeType === Node.ELEMENT_NODE ? mutation.target : mutation.target.parentElement;
      const region = target && target.closest('[role="status"]');
      if (region) window.statusChanges.push({ path: location.pathname, region: region.className, text: region.textContent });
    }
  }).observe(document, { subtree: true, childList: true, characterData: true });
}

/** The status regions that a screen reader can reach and that hold text, so they speak. An empty region stays silent (#140).
 *  checkVisibility() leaves out the roadmap selector's status: it is in a closed disclosure. */
const speaking = (page) => page.$$eval('[role="status"]', (elements) => elements.filter((element) => element.checkVisibility()).map((element) => element.textContent.replace(/\s+/g, " ").trim()).filter(Boolean).map((text) => text.slice(0, 60)));
/** The DOM changes of the #211 region (class "sr-only") on Explore. */
const regionChanges = (page) => page.evaluate(() => window.statusChanges.filter((change) => change.region === "sr-only" && change.path.endsWith("/explore")).map((change) => change.text));
const onlyLoading = (texts) => texts.length === 1 && texts[0].startsWith("Loading the course map");
const mark = (region) => region.evaluate((element) => { element.markedBeforeLoad = true; }); // A property, not an attribute, so the mark does not change the DOM.
const marked = (region) => region.evaluate((element) => element.markedBeforeLoad === true);
const said = (page) => page.waitForFunction((selector) => document.querySelector(selector)?.textContent !== "", REGION, { timeout: 5000 }).catch(() => {});

async function newPage(browser, size) {
  const context = await browser.newContext({ viewport: size });
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  await page.addInitScript(logStatusChanges);
  return page;
}

/** Holds the map code (the file with the map legend) until the flow calls the function that this returns. */
async function holdMapCode(page) {
  let release = () => {};
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route("**/_next/static/chunks/*.js", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.includes("Map legend")) await gate;
    return route.fulfill({ response, body });
  });
  return release;
}

/** The checks after the map lands: the region that was in the page says the message once, and only that region says it. */
async function landed(page, region, flow) {
  await page.locator(".graph-legend").waitFor({ timeout: 15000 });
  await said(page);
  check(`${flow}: after the map lands, the region says the message`, (await region.textContent()) === MESSAGE, `"${await region.textContent()}"`);
  check(`${flow}: the region is the same node as before the map landed, so it was in the page before its text changed`, await marked(region));
  const texts = await speaking(page);
  check(`${flow}: one status region says the message`, texts.filter((text) => text === MESSAGE).length === 1, JSON.stringify(texts));
  check(`${flow}: the region changed once, to the message`, JSON.stringify(await regionChanges(page)) === JSON.stringify([MESSAGE]), JSON.stringify(await regionChanges(page)));
}

/** The catalog answers after 1.5 s, so the map code lands first (a warm cache does this). Then a later render and a page change. */
async function delayedCatalog(browser, size) {
  const page = await newPage(browser, size);
  await page.route(CATALOG, async (route) => { await wait(1500); return route.continue(); });
  await page.goto(`${base}${program}/explore`);
  await page.getByText("Loading the course map").waitFor();
  const region = page.locator(REGION);
  check("load: while the catalog loads, only the loading state speaks (#140)", onlyLoading(await speaking(page)), JSON.stringify(await speaking(page)));
  check("load: while the catalog loads, the region is in the page and silent", (await region.count()) === 1 && (await region.textContent()) === "", `count ${await region.count()}`);
  await mark(region);
  await landed(page, region, "load");
  check("load: the accessibility tree has one status with the message", (await page.getByRole("status").filter({ hasText: MESSAGE }).count()) === 1, await region.ariaSnapshot());
  const box = await region.boundingBox();
  const position = await region.evaluate((element) => getComputedStyle(element).position);
  check("load: the region is visually hidden and takes no layout space (#144)", position === "absolute" && box !== null && box.width <= 1 && box.height <= 1, `${position}, ${box && `${box.width}x${box.height}`}`);

  const readout = page.locator(".graph-zoom-readout");
  const zoom = await readout.textContent();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.waitForFunction((before) => document.querySelector(".graph-zoom-readout")?.textContent !== before, zoom, { timeout: 5000 });
  check("render: after Zoom in, the region did not change again", JSON.stringify(await regionChanges(page)) === JSON.stringify([MESSAGE]), `zoom ${zoom} -> ${await readout.textContent()}`);

  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("link", { name: "Plan" }).click();
  await page.getByRole("heading", { level: 1, name: "Build your plan" }).waitFor({ timeout: 15000 });
  await nav.getByRole("link", { name: "Explore" }).click();
  await page.locator(".graph-legend").waitFor({ timeout: 15000 });
  await wait(300);
  const fresh = await region.evaluate((element) => ({ text: element.textContent, marked: element.markedBeforeLoad === true }));
  check("page change: back on Explore, a new view has the region, and it is silent", fresh.text === "" && !fresh.marked, JSON.stringify(fresh));
  check("page change: the region did not speak again", JSON.stringify(await regionChanges(page)) === JSON.stringify([MESSAGE]), JSON.stringify(await regionChanges(page)));
  await page.context().close();
}

/** A first visit in the usual order: the catalog lands before the map code. The map code is held until the catalog is here. */
async function catalogFirst(browser, size) {
  const page = await newPage(browser, size);
  const release = await holdMapCode(page);
  const catalogDone = page.waitForEvent("requestfinished", { predicate: (request) => request.url().includes("/api/catalog?key="), timeout: 15000 });
  await page.goto(`${base}${program}/explore`, { waitUntil: "commit" });
  await catalogDone;
  await page.getByText("Loading the course map").waitFor();
  await wait(300); // The provider reads the response body after the request ends.
  const region = page.locator(REGION);
  check("catalog first: the catalog is here, and the map is not", (await page.locator(".graph-legend").count()) === 0);
  check("catalog first: until the map code lands, only the loading state speaks (#140)", onlyLoading(await speaking(page)), JSON.stringify(await speaking(page)));
  check("catalog first: until the map code lands, the region is in the page and silent", (await region.count()) === 1 && (await region.textContent()) === "", `count ${await region.count()}`);
  await mark(region);
  release();
  await landed(page, region, "catalog first");
  await page.context().close();
}

/** A cold load with no delay, as a first visit on this machine. It notes which landed first, the catalog or the map code. */
async function coldLoad(browser, size) {
  const page = await newPage(browser, size);
  const start = Date.now();
  const done = {};
  page.on("requestfinished", (request) => {
    if (request.url().includes("/api/catalog?key=")) done.catalog = Date.now() - start;
  });
  page.on("response", async (response) => {
    if (response.url().includes("/_next/static/chunks/") && (await response.text().catch(() => "")).includes("Map legend")) done.mapCode = Date.now() - start;
  });
  await page.goto(`${base}${program}/explore`);
  await page.locator(".graph-legend").waitFor({ timeout: 15000 });
  await said(page);
  notes.push(`${view} cold load: catalog ${done.catalog} ms, map code ${done.mapCode} ms, ${done.catalog < done.mapCode ? "catalog first" : "map code first"}`);
  const region = page.locator(REGION);
  check("cold load: the region says the message", (await region.textContent()) === MESSAGE, `"${await region.textContent()}"`);
  check("cold load: the region changed once, to the message, so it was in the page before its text changed", JSON.stringify(await regionChanges(page)) === JSON.stringify([MESSAGE]), JSON.stringify(await regionChanges(page)));
  await page.context().close();
}

/** The catalog loads on Plan. Then the first visit to Explore: the catalog is here, the map code is not, so the loading state shows.
 *  The map code is held until the loading state is on the screen. */
async function fromPlan(browser, size) {
  const page = await newPage(browser, size);
  const release = await holdMapCode(page);
  await page.goto(`${base}${program}/planner`, { waitUntil: "commit" });
  await page.locator(".semester-board").waitFor({ timeout: 15000 });
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Explore" }).click();
  await page.getByText("Loading the course map").waitFor();
  const region = page.locator(REGION);
  check("from Plan: while the map code loads, only the loading state speaks (#140)", onlyLoading(await speaking(page)), JSON.stringify(await speaking(page)));
  check("from Plan: while the map code loads, the region is in the page and silent", (await region.count()) === 1 && (await region.textContent()) === "", `count ${await region.count()}`);
  await mark(region);
  release();
  await landed(page, region, "from Plan");
  await page.context().close();
}

/** Failed load, then Try again: the retry answers after 1 s. */
async function retry(browser, size) {
  const page = await newPage(browser, size);
  let requests = 0;
  await page.route(CATALOG, async (route) => {
    requests += 1;
    if (requests === 1) return route.fulfill(html503);
    await wait(1000);
    return route.continue();
  });
  await page.goto(`${base}${program}/explore`);
  const again = page.getByRole("button", { name: "Try again" });
  await again.waitFor({ timeout: 15000 });
  const region = page.locator(REGION);
  // Alerts with text only: the framework's route announcer (<next-route-announcer>) is an empty alert until a page change.
  const alerts = (await page.getByRole("alert").allTextContents()).filter((text) => text.trim());
  check("retry: after the load fails, the region is silent and no status speaks", (await region.count()) === 1 && (await region.textContent()) === "" && (await speaking(page)).length === 0, JSON.stringify(await speaking(page)));
  check("retry: the failure card is the one alert that speaks", alerts.length === 1 && alerts[0].includes("The course catalog did not load"), JSON.stringify(alerts));
  await mark(region);
  await again.click();
  await page.getByText("Loading the course map").waitFor();
  check("retry: while the catalog loads again, only the loading state speaks (#140)", onlyLoading(await speaking(page)), JSON.stringify(await speaking(page)));
  await landed(page, region, "retry");
  await page.context().close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const [name, size] of viewports) {
      view = `[${name} ${size.width}px]`;
      for (const flow of [delayedCatalog, catalogFirst, coldLoad, fromPlan, retry]) {
        try { await flow(browser, size); } catch (error) { check(`${flow.name}: the flow ran to the end`, false, String(error.message).split("\n")[0]); }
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
