// Browser proof for #218 on the production runtime: the map summary does not speak when the map lands, and it speaks each later change.
// Fix round F1: a full screen message keeps its own full line in the map heading.
// #253: the cold load holds the map code for 600 ms. Then it lasts longer than the 300 ms delay (#212), also on a fast local server.
// A second cold load at each width has no hold. Its map code and catalog come within the delay, so it shows and says nothing (#212).
// Playwright is not in package.json. The cloud image has it preinstalled (Playwright with Chromium),
// and Node finds it through NODE_PATH (/usr/local/lib/node_modules_global). Elsewhere: npm install -g playwright.
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3218 --ip 127.0.0.1   (leave it running)
//   3. node docs/reviews/2026-12-14-issue218-browser-proof.cjs http://127.0.0.1:3218 [program path]
//   4. Stop wrangler dev before the next build. It keeps files in dist/server, and the build fails with ENOTEMPTY.
// [program path] defaults to /northeastern/computer-science-mscs-sea-8b0d00dbda. Exit 0: every check passes. Exit 1: a check failed.
// Exit 2: no base URL, or no script had the map code text (MAP_CODE), so the proof did not hold the map code.
const { chromium } = require("playwright");

const [base, program = "/northeastern/computer-science-mscs-sea-8b0d00dbda"] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-14-issue218-browser-proof.cjs <base URL, such as http://127.0.0.1:3218> [program path]");
  process.exit(2);
}
const MESSAGE = "Course map loaded.";
const LOADING = "Reading the official catalog and the plan saved in this browser.";
const DELAY = 300;
// The loading box fades in after the delay, from opacity 0 to 1 in 220 ms (--dur). React shows the map no sooner than 300 ms after its Suspense fallback (the React fallback throttle).
// So a fast load shows the map when the fade-in starts, and the frame at that time can paint the box at almost opacity 0.
// docs/reviews/2026-12-17-issue253-verification.md: 6 of 240 fast loads painted the box, at opacity 0.000377 at most.
// The check fails when a frame paints the box more than 22 ms (0.1 x 220 ms) into its fade-in.
const UNSEEN = 0.1;
const SUMMARY = /^\d+ courses\. \d+ relationships?\. Selected [A-Z]+ \d+[A-Z]?, \d+ in focus/;
// Only the map code has this text (the label of the map legend). A match by text, not by file name, stays true after a new build hash.
const MAP_CODE = "Map legend";
const HOLD = 600;
const viewports = [["desktop", { width: 1280, height: 800 }], ["phone", { width: 390, height: 844 }]];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const unheld = [];
const results = [];
let view = "";
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${view} ${name}${detail ? ` (${detail})` : ""}`); };

/** Runs in the page before its own scripts. It logs what a screen reader can hear from status regions:
 *  "changed": a DOM change inside a region that was in the page. Every screen reader reads it.
 *  "added": a region added with its text already in it. Some screen readers read it (#218). */
function logStatus() {
  window.statusLog = [];
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      const target = mutation.target.nodeType === Node.ELEMENT_NODE ? mutation.target : mutation.target.parentElement;
      const region = target && target.closest('[role="status"]');
      if (region) window.statusLog.push({ kind: "changed", text: region.textContent });
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        for (const added of [node, ...node.querySelectorAll('[role="status"]')]) if (added.matches('[role="status"]') && added.textContent) window.statusLog.push({ kind: "added", text: added.textContent });
      }
    }
  }).observe(document, { subtree: true, childList: true, characterData: true });
}
/** Runs in the page before its own scripts, for the fast load. It logs the highest opacity of a loading box in any frame. */
function watchLoadingBox() {
  window.loadingOpacity = 0;
  const frame = () => {
    for (const box of document.querySelectorAll(".loading-state")) window.loadingOpacity = Math.max(window.loadingOpacity, Number(getComputedStyle(box).opacity));
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
/** Reads the log since the last read. */
const heard = (page) => page.evaluate(() => window.statusLog.splice(0));
const summaryHeard = (log) => log.filter((entry) => SUMMARY.test(entry.text));

/** Holds each script of this site that has the map code text for `ms`. Returns the count of held scripts. */
async function holdMapCode(page, ms) {
  const held = { count: 0 };
  await page.route((url) => url.href.startsWith(base) && url.pathname.endsWith(".js"), async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.includes(MAP_CODE)) { held.count += 1; await wait(ms); }
    return route.fulfill({ response, body });
  });
  return held;
}

async function flow(browser, size) {
  const page = await browser.newPage({ viewport: size });
  await page.addInitScript(logStatus);
  const summary = page.locator(".graph-summary");
  const region = summary.locator('[role="status"]');
  const held = await holdMapCode(page, HOLD);

  // A cold load: the map lands after the loading state. The held map code makes the load slow, so the loading text shows (#212).
  await page.goto(`${base}${program}/explore`);
  await summary.waitFor({ timeout: 15000 });
  if (held.count === 0) unheld.push(view);
  await page.waitForFunction((message) => document.querySelector('main p.sr-only[role="status"]')?.textContent === message, MESSAGE, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  const landing = await heard(page);
  const shown = await summary.textContent();
  check("land: the map summary shows", SUMMARY.test(shown), shown);
  check("land: the summary region is in the page, and it is empty", (await region.count()) === 1 && (await region.textContent()) === "");
  check("land: Course map loaded. speaks", landing.some((entry) => entry.kind === "changed" && entry.text === MESSAGE), JSON.stringify(landing));
  check("land: the map summary does not speak", summaryHeard(landing).length === 0, JSON.stringify(summaryHeard(landing)));
  const layout = await summary.evaluate((element) => {
    const heading = element.parentElement;
    const padding = parseFloat(getComputedStyle(heading).paddingLeft) + parseFloat(getComputedStyle(heading).paddingRight);
    return { display: getComputedStyle(element).display, order: getComputedStyle(element).order, width: Math.round(element.getBoundingClientRect().width), line: Math.round(heading.getBoundingClientRect().width - padding) };
  });
  check("land: the summary has its own full line in the heading", layout.display === "block" && layout.order === "1" && layout.width === layout.line, JSON.stringify(layout));

  // A later change: Show > Entire program.
  await page.locator(".graph-depth-label select").selectOption("program");
  await page.waitForFunction(() => document.querySelector('.graph-summary [role="status"]')?.textContent !== "", null, { timeout: 5000 }).catch(() => {});
  const scoped = await heard(page);
  const said = await region.textContent();
  check("Entire program: the summary region says the new summary", SUMMARY.test(said) && said !== shown && scoped.some((entry) => entry.kind === "changed" && entry.text === said), said);
  check("Entire program: Course map loaded. does not speak again", !scoped.some((entry) => entry.text === MESSAGE), JSON.stringify(scoped));
  const text = await region.evaluate((element) => {
    const [inner, outer] = [element, element.parentElement].map((node) => ({ size: getComputedStyle(node).fontSize, line: getComputedStyle(node).lineHeight, color: getComputedStyle(node).color }));
    return { inner, outer, filled: Math.round(element.getBoundingClientRect().width) === Math.round(element.parentElement.getBoundingClientRect().width) };
  });
  check("Entire program: the text in the region looks the same as the first text", JSON.stringify(text.inner) === JSON.stringify(text.outer) && text.filled, JSON.stringify(text));

  // A Find result: focus stays in the find field, so the summary region is what names the selected course.
  await page.locator("#graph-find").fill("CS");
  const hit = page.locator("#graph-find-results button").filter({ hasNotText: "CS 5010" }).first();
  await hit.waitFor({ timeout: 5000 });
  const code = (await hit.locator("strong").textContent()).trim();
  await hit.click();
  await page.waitForFunction((selected) => document.querySelector('.graph-summary [role="status"]')?.textContent.includes(selected), `Selected ${code},`, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  const found = await heard(page);
  check(`Find: the summary region says "Selected ${code}"`, found.some((entry) => entry.kind === "changed" && entry.text.includes(`Selected ${code},`)), JSON.stringify(summaryHeard(found)));
  check("Find: focus stays in the find field", await page.evaluate(() => document.activeElement?.id === "graph-find"));

  // A page change: the catalog and the map code are here, so the map shows at once, and nothing speaks.
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("link", { name: "Plan" }).click();
  await page.getByRole("heading", { level: 1, name: "Build your plan" }).waitFor({ timeout: 15000 });
  await heard(page);
  await nav.getByRole("link", { name: "Explore" }).click();
  await summary.waitFor({ timeout: 15000 });
  await page.waitForTimeout(500);
  const back = await heard(page);
  check("page change: the map summary shows, and its region is empty", SUMMARY.test(await summary.textContent()) && (await region.textContent()) === "");
  check("page change: nothing speaks", !back.some((entry) => SUMMARY.test(entry.text) || entry.text === MESSAGE), JSON.stringify(back));

  // Fix round F1: the full screen message keeps its own full line in the heading, as on base. The proof blocks full screen to show it.
  await page.evaluate(() => { Element.prototype.requestFullscreen = () => Promise.reject(new TypeError("The proof blocks full screen.")); });
  await page.locator(".graph-fullscreen-toggle").click();
  const blocked = page.locator(".graph-panel-heading > .graph-fullscreen-status");
  await blocked.waitFor({ timeout: 5000 });
  const own = await blocked.evaluate((element) => {
    const heading = element.parentElement;
    const padding = parseFloat(getComputedStyle(heading).paddingLeft) + parseFloat(getComputedStyle(heading).paddingRight);
    const style = getComputedStyle(element);
    return { text: element.textContent, display: style.display, order: style.order, size: style.fontSize, summarySize: getComputedStyle(heading.querySelector(".graph-summary")).fontSize, width: Math.round(element.getBoundingClientRect().width), line: Math.round(heading.getBoundingClientRect().width - padding) };
  });
  check("full screen blocked: the message has its own full line in the heading, in the summary font size", own.text.startsWith("Full screen was blocked.") && own.display === "block" && own.order === "1" && own.width === own.line && own.size === own.summarySize, JSON.stringify(own));
  await page.context().close();
}

/** A cold load with no hold. On a fast local server the map code and the catalog come within the delay, so the load shows and says nothing (#212). */
async function fastLoad(browser, size) {
  const page = await browser.newPage({ viewport: size });
  await page.addInitScript(logStatus);
  await page.addInitScript(watchLoadingBox);
  await page.goto(`${base}${program}/explore`);
  await page.locator(".graph-summary").waitFor({ timeout: 15000 });
  await page.waitForTimeout(DELAY + 300); // A late timer would show the loading text or say the message by now.
  const log = await heard(page);
  const opacity = await page.evaluate(() => window.loadingOpacity);
  check("fast load: no loading text shows or speaks", opacity < UNSEEN && !log.some((entry) => entry.text.includes(LOADING)), `highest opacity of the loading box ${opacity}; heard ${JSON.stringify(log.filter((entry) => entry.text.includes(LOADING)))}`); // Both causes in the detail (review 2026-12-17, finding 1).
  check("fast load: Course map loaded. does not speak", !log.some((entry) => entry.text === MESSAGE), JSON.stringify(log));
  await page.context().close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const [name, size] of viewports) {
      view = `[${name} ${size.width}px]`;
      // The fast load comes second, so it does not pay for the first request to a new server.
      for (const run of [flow, fastLoad]) {
        try { await run(browser, size); } catch (error) { check(`${run.name} ran to the end`, false, String(error.message).split("\n")[0]); }
      }
    }
  } finally {
    await browser.close();
  }
  for (const line of results) console.log(line);
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  if (unheld.length) {
    console.error(`ERROR ${unheld.join(" ")}: no script had the text "${MAP_CODE}", so the proof did not hold the map code. Put a text that only the map code has in MAP_CODE.`);
    process.exit(2);
  }
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
