// Browser proof for #153 on the production runtime: when the planner board lands after a load, one polite status says "Course map loaded." once.
// Playwright is not in package.json. The cloud image has it preinstalled (Playwright with Chromium),
// and Node finds it through NODE_PATH (/usr/local/lib/node_modules_global). Elsewhere: npm install -g playwright.
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3153 --ip 127.0.0.1   (leave it running)
//   3. node docs/reviews/2026-12-12-issue153-browser-proof.cjs http://127.0.0.1:3153 [program path]
//   4. Stop wrangler dev before the next build. It keeps files in dist/server, and the build fails with ENOTEMPTY.
// [program path] defaults to /northeastern/computer-science-mscs-sea-8b0d00dbda. Exit 0: every check passes. Exit 1: a check failed.
const { chromium } = require("playwright");

const [base, program = "/northeastern/computer-science-mscs-sea-8b0d00dbda"] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-12-issue153-browser-proof.cjs <base URL, such as http://127.0.0.1:3153> [program path]");
  process.exit(2);
}
const MESSAGE = "Course map loaded.";
const REGION = 'main p.sr-only[role="status"]';
const html503 = { status: 503, contentType: "text/html", body: "<html>Service Unavailable</html>" };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };

/** Runs in the page before its own scripts. It logs each DOM change inside a status region: a screen reader reads these changes. */
function logStatusChanges() {
  window.statusChanges = [];
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      const target = mutation.target.nodeType === Node.ELEMENT_NODE ? mutation.target : mutation.target.parentElement;
      const region = target && target.closest('[role="status"]');
      if (region) window.statusChanges.push({ region: region.className, text: region.textContent });
    }
  }).observe(document, { subtree: true, childList: true, characterData: true });
}

/** The status regions that hold text, so a screen reader says them. An empty region stays silent (#140). */
const speaking = (page) => page.$$eval('[role="status"]', (elements) => elements.map((element) => element.textContent.replace(/\s+/g, " ").trim()).filter(Boolean).map((text) => text.slice(0, 60)));
/** The DOM changes of the #153 region (class "sr-only"). */
const regionChanges = (page) => page.evaluate(() => window.statusChanges.filter((change) => change.region === "sr-only").map((change) => change.text));

/** Normal load: the catalog answers after 1.5 s. Then a later render (Add semester) and a page change (Explore, then Plan). */
async function loadFlow(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(logStatusChanges);
  await page.route("**/api/catalog?key=**", async (route) => { await wait(1500); return route.continue(); });
  await page.goto(`${base}${program}/planner`);
  await page.getByText("Loading the course map").waitFor();
  const region = page.locator(REGION);
  const loading = await speaking(page);
  check("load: while the catalog loads, only the loading state speaks (#140)", loading.length === 1 && loading[0].startsWith("Loading the course map"), JSON.stringify(loading));
  check("load: while the catalog loads, the region is in the page and silent", (await region.count()) === 1 && (await region.textContent()) === "", `count ${await region.count()}, text "${await region.textContent()}"`);
  // A JavaScript property, not an attribute, so the mark does not change the DOM. A new node after the load would not have it.
  await region.evaluate((element) => { element.markedBeforeLoad = true; });

  await page.locator(".semester-board").waitFor({ timeout: 15000 });
  await region.waitFor({ state: "attached" });
  await page.waitForFunction((selector) => document.querySelector(selector)?.textContent !== "", REGION, { timeout: 5000 }).catch(() => {});
  check("load: after the board lands, the region says the message", (await region.textContent()) === MESSAGE, `"${await region.textContent()}"`);
  check("load: the region is the same node as before the load, so it was in the page before its text changed", await region.evaluate((element) => element.markedBeforeLoad === true));
  const loaded = await speaking(page);
  check("load: after the board lands, only one status region speaks", JSON.stringify(loaded) === JSON.stringify([MESSAGE]), JSON.stringify(loaded));
  check("load: the accessibility tree has one status with the message", (await page.getByRole("status").filter({ hasText: MESSAGE }).count()) === 1, await region.ariaSnapshot());
  const box = await region.boundingBox();
  const position = await region.evaluate((element) => getComputedStyle(element).position);
  check("load: the region is visually hidden and takes no layout space (#144)", position === "absolute" && box !== null && box.width <= 1 && box.height <= 1, `${position}, ${box && `${box.width}x${box.height}`}`);
  const changes = await regionChanges(page);
  check("load: the region changed once, to the message", JSON.stringify(changes) === JSON.stringify([MESSAGE]), JSON.stringify(changes));

  const columns = page.locator(".semester-column");
  const before = await columns.count();
  await page.getByRole("button", { name: "Add semester" }).first().click();
  await page.waitForFunction((count) => document.querySelectorAll(".semester-column").length === count + 1, before, { timeout: 5000 });
  const afterRender = await regionChanges(page);
  check("render: after Add semester, the region did not change again", JSON.stringify(afterRender) === JSON.stringify([MESSAGE]), `columns ${before} -> ${await columns.count()}, changes ${JSON.stringify(afterRender)}`);

  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("link", { name: "Explore" }).click();
  await page.getByRole("heading", { level: 1, name: "Explore the course map" }).waitFor({ timeout: 15000 });
  await nav.getByRole("link", { name: "Plan" }).click();
  await page.locator(".semester-board").waitFor({ timeout: 15000 });
  const fresh = await region.evaluate((element) => ({ text: element.textContent, marked: element.markedBeforeLoad === true }));
  check("page change: back on Plan, a new board has the region, and it is silent", fresh.text === "" && !fresh.marked, JSON.stringify(fresh));
  const afterVisit = await speaking(page);
  check("page change: no status region speaks", afterVisit.length === 0, JSON.stringify(afterVisit));
  await page.close();
}

/** Failed load, then Try again: the retry answers after 1 s. */
async function retryFlow(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(logStatusChanges);
  let requests = 0;
  await page.route("**/api/catalog?key=**", async (route) => {
    requests += 1;
    if (requests === 1) return route.fulfill(html503);
    await wait(1000);
    return route.continue();
  });
  await page.goto(`${base}${program}/planner`);
  const retry = page.getByRole("button", { name: "Try again" });
  await retry.waitFor({ timeout: 15000 });
  const region = page.locator(REGION);
  const failed = await speaking(page);
  // Alerts with text only: the framework's route announcer (<next-route-announcer>) is an empty alert until a page change.
  const alerts = (await page.getByRole("alert").allTextContents()).filter((text) => text.trim());
  check("retry: after the load fails, the region is silent and no status speaks", (await region.textContent()) === "" && failed.length === 0, JSON.stringify(failed));
  check("retry: the failure card is the one alert that speaks", alerts.length === 1 && alerts[0].includes("The course catalog did not load"), JSON.stringify(alerts));
  await region.evaluate((element) => { element.markedBeforeLoad = true; });
  await retry.click();
  await page.getByText("Loading the course map").waitFor();
  const reloading = await speaking(page);
  check("retry: while the catalog loads again, only the loading state speaks (#140)", reloading.length === 1 && reloading[0].startsWith("Loading the course map"), JSON.stringify(reloading));
  await page.locator(".semester-board").waitFor({ timeout: 15000 });
  await page.waitForFunction((selector) => document.querySelector(selector)?.textContent !== "", REGION, { timeout: 5000 }).catch(() => {});
  check("retry: after the board lands, the same region says the message", (await region.textContent()) === MESSAGE && await region.evaluate((element) => element.markedBeforeLoad === true), `"${await region.textContent()}"`);
  const changes = await regionChanges(page);
  check("retry: the region changed once, to the message", JSON.stringify(changes) === JSON.stringify([MESSAGE]), JSON.stringify(changes));
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await loadFlow(browser);
    await retryFlow(browser);
  } finally {
    await browser.close();
  }
  for (const line of results) console.log(line);
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
