// Live proof for #238 on the production runtime (vinext on wrangler dev).
// U1: while the loading box shows, its heading is in the accessibility tree, and a screen reader can read each text once.
// U2: with no JavaScript, the planner says that the course map needs JavaScript, and links to the course index.
// U3: a new loading box of the same wait does not replay the fade-in. This occurs after Try again,
//     and when the Explore map code replaces the box of its fallback.
// It also prints the most box opacity per run at 4x CPU, so a reader can compare the faint flash on base and head.
// Give a compare URL too, and the 4x runs alternate between the two servers. Then both builds see the same machine load.
// It runs on the code before #238 too. There, the U1, U2 and U3 checks fail.
// Playwright is not in package.json. The cloud image has it preinstalled (Playwright with Chromium),
// and Node finds it through NODE_PATH. Elsewhere: npm install -g playwright.
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3238 --ip 127.0.0.1   (leave it running)
//   3. node docs/reviews/2026-12-15-issue238-live-proof.cjs http://127.0.0.1:3238 [runs at 4x CPU, default 5] [compare URL]
//   4. Stop wrangler dev before the next build. It keeps files in dist/server, and the build fails with ENOTEMPTY.
// Set SHOTS=<folder> to save a screenshot of each page with JS off. Exit 0: every check passes. Exit 1: a check failed.
const { chromium } = require("playwright");

const [base, runsText = "5", compare] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-15-issue238-live-proof.cjs <base URL, such as http://127.0.0.1:3238> [runs at 4x CPU] [compare URL]");
  process.exit(2);
}
const runs = Number(runsText);
const PROGRAM = "/northeastern/computer-science-mscs-sea-8b0d00dbda";
const TITLE = "Loading the course map"; // The heading of the loading box (components/ui.tsx).
const DETAIL = "Reading the official catalog and the plan saved in this browser.";
const NOSCRIPT = "The course map needs JavaScript.";
const DELAY = 300; // LOADING_DELAY in components/ui.tsx
const FADE = 220; // --dur in app/globals.css
const CATALOG = "**/api/catalog?key=**";
const SCRIPTS = /\/_next\/static\/chunks\/[^/]+\.js$/;
const MAP_CODE = "graph-legend"; // A class name that only the map code (components/course-graph.tsx) has.
const html503 = { status: 503, contentType: "text/html", body: "<html>Service Unavailable</html>" };
const viewports = [["phone", { width: 390, height: 844 }], ["desktop", { width: 1280, height: 800 }]];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
const notes = [];
let view = "";
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${view} ${name}${detail ? ` (${detail})` : ""}`); };
const count = (text, part) => text.split(part).length - 1;

/** Runs in the page before its own scripts. Times are performance.now() in ms.
 *  boxes: each loading box that came into the page, with the most opacity that a frame showed for it.
 *  drops: a frame where the box had less than 0.5 opacity, just after a frame where a box had 0.99 or more. A new box that replays the fade-in does this.
 *  retryAt: when the user pressed Try again. shownAfterRetry: the first frame after that with box opacity 0.99 or more.
 *  content: when the plan board or the map came into the page. */
function watch() {
  const now = () => Math.round(performance.now());
  const proof = { boxes: [], drops: [], maxOpacity: 0, retryAt: null, shownAfterRetry: null, content: null };
  window.proof = proof;
  let box = null;
  new MutationObserver(() => {
    const next = document.querySelector(".loading-state");
    if (next && next !== box) proof.boxes.push({ seen: now(), most: 0 });
    box = next;
    if (proof.content === null && document.querySelector(".semester-board, .graph-legend")) proof.content = now();
  }).observe(document, { subtree: true, childList: true });
  document.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("button")?.textContent.includes("Try again")) { proof.retryAt = now(); proof.shownAfterRetry = null; }
  }, true);
  let last = 0;
  const frame = () => {
    const current = document.querySelector(".loading-state");
    const opacity = current ? Number(getComputedStyle(current).opacity) : 0;
    if (current) {
      const record = proof.boxes[proof.boxes.length - 1];
      if (record) record.most = Math.max(record.most, opacity);
      proof.maxOpacity = Math.max(proof.maxOpacity, opacity);
      if (last >= 0.99 && opacity < 0.5) proof.drops.push({ at: now(), from: last, to: opacity });
      if (proof.retryAt !== null && proof.shownAfterRetry === null && opacity >= 0.99) proof.shownAfterRetry = now();
    }
    last = opacity;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

const proofOf = (page) => page.evaluate(() => window.proof);
/** The nodes of the Chromium accessibility tree as "role: name", without ignored nodes.
 *  Playwright text and role locators skip noscript content, also with JS off. So this reads the tree of the browser. */
async function accessibilityTree(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  await cdp.detach();
  return nodes.filter((node) => !node.ignored).map((node) => `${node.role?.value}: ${node.name?.value ?? ""}`);
}
const holdCatalog = (page, ms) => page.route(CATALOG, async (route) => { await wait(ms); return route.continue(); });

/** Opens a page with the watcher. It keeps the page errors, and the console errors that `expected` does not match. */
async function newPage(browser, size, flow, expected = null) {
  const context = await browser.newContext({ viewport: size });
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`page error: ${String(error.message).split("\n")[0]}`));
  page.on("console", (message) => { if (message.type() === "error" && !(expected && expected.test(message.text()))) errors.push(`console: ${message.text().slice(0, 120)}`); });
  page.flowErrors = () => check(`${flow}: no page error and no unexpected console error`, errors.length === 0, errors.slice(0, 3).join(" | "));
  await page.addInitScript(watch);
  return page;
}

/** U1. The catalog waits 5 s. When the box shows and its status speaks, read what a screen reader can reach. */
async function headingWhileShown(page, route) {
  const flow = `${route}, slow catalog`;
  await holdCatalog(page, 5000);
  await page.goto(`${base}${PROGRAM}/${route}`);
  // The moment of the bug: the box is fully shown, and its status said its text. Before #238 the heading left the accessibility tree then.
  await page.waitForFunction(() => {
    const box = document.querySelector(".loading-state");
    return Boolean(box && Number(getComputedStyle(box).opacity) >= 0.99 && box.querySelector('[role="status"]')?.textContent.trim());
  }, null, { timeout: 4000 });
  const tree = await page.locator("main").ariaSnapshot();
  const status = (await page.locator('.loading-state [role="status"]').textContent()) ?? "";
  check(`${flow}: while the box shows, its heading is in the accessibility tree (WCAG 1.3.1)`, tree.includes(`heading "${TITLE}" [level=2]`), tree.split("\n").filter((line) => line.includes("heading")).map((line) => line.trim()).join("; "));
  check(`${flow}: the visible heading is also on screen`, await page.locator(".loading-state h2").isVisible());
  check(`${flow}: a screen reader can reach the heading text once and the detail once`, count(tree, TITLE) === 1 && count(tree, DETAIL) === 1, `heading text ${count(tree, TITLE)} times, detail ${count(tree, DETAIL)} times`);
  check(`${flow}: the status does not say the heading again`, !status.includes(TITLE), `status: "${status.slice(0, 70)}"`);
  const nodes = await accessibilityTree(page);
  check(`${flow}: with JS on, the noscript line does not show and is not in the accessibility tree`, !(await page.locator(".loading-state noscript").isVisible()) && !nodes.some((node) => node.includes("needs JavaScript")));
  await page.locator(".semester-board, .graph-legend").first().waitFor({ timeout: 20000 });
}

/** U2. With JS off, the planner box stays for ever. The noscript line says why, and its link opens the course index. */
async function noJs(browser, size) {
  const flow = "planner with JS off";
  const context = await browser.newContext({ viewport: size, javaScriptEnabled: false });
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  await page.goto(`${base}${PROGRAM}/planner`);
  await wait(DELAY + FADE + 300);
  const box = page.locator(".loading-state");
  const line = box.locator("noscript p");
  const shown = (await line.count()) === 1 && (await line.isVisible()) && (await line.innerText()).startsWith(NOSCRIPT);
  check(`${flow}: the loading box says that the course map needs JavaScript`, shown, `"${((await box.innerText().catch(() => "")) || "no box").replace(/\s+/g, " ").slice(0, 160)}"`);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/nojs-planner-${size.width}.png` });
  if (!shown) return context.close();
  const rect = await line.boundingBox();
  notes.push(`${view} ${flow}: the noscript line is at ${Math.round(rect.y)} to ${Math.round(rect.y + rect.height)} px, the screen is ${size.height} px high`);
  check(`${flow}: the noscript line is in the first screen`, rect.y + rect.height <= size.height, `${Math.round(rect.y + rect.height)} px of ${size.height} px`);
  const nodes = await accessibilityTree(page);
  check(`${flow}: a screen reader can reach the line and its link`, nodes.some((node) => node.startsWith("StaticText: ") && node.includes(NOSCRIPT)) && nodes.includes("link: course index"), nodes.filter((node) => /JavaScript|course index/.test(node)).join(" | "));
  const link = line.locator("a");
  check(`${flow}: the line links to the course index of this program`, (await link.getAttribute("href")) === `${PROGRAM}/courses`, await link.getAttribute("href"));
  await link.click();
  await page.getByRole("heading", { name: "Course index" }).waitFor();
  const courses = await page.locator(".course-index .static-list li").count();
  check(`${flow}: the link opens the course index, and it lists the courses with JS off`, courses > 100, `${courses} courses`);
  await context.close();
}

/** U3. The first catalog request fails. After the status clock is slow, the user presses Try again. The retry waits 2 s. */
async function retryShowsAtOnce(page, route) {
  const flow = `${route} Try again`;
  let requests = 0;
  await page.route(CATALOG, async (request) => { requests += 1; if (requests === 1) return request.fulfill(html503); await wait(2000); return request.continue(); });
  await page.goto(`${base}${PROGRAM}/${route}`);
  const again = page.getByRole("button", { name: "Try again" });
  await again.waitFor({ timeout: 15000 });
  await wait(DELAY + FADE + 200);
  await again.click();
  await page.waitForFunction(() => window.proof.shownAfterRetry !== null, null, { timeout: 3000 });
  const proof = await proofOf(page);
  const ms = proof.shownAfterRetry - proof.retryAt;
  notes.push(`${view} ${flow}: the box was at full opacity ${ms} ms after the click`);
  // The status says its text at once after Try again (useSlowLoad: one wait per mount). The box now shows at once too.
  check(`${flow}: the loading box shows at once, as its status speaks at once, and does not wait for the delay again`, ms < 100, `${ms} ms from the click to full opacity`);
  await page.locator(".semester-board, .graph-legend").first().waitFor({ timeout: 20000 });
}

/** U3. The map code comes 1.5 s late and the catalog 4 s late. So the box of the fallback shows, then the box of the map replaces it. */
async function exploreSwap(page) {
  const flow = "explore, late map code";
  await holdCatalog(page, 4000);
  await page.route(SCRIPTS, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.includes(MAP_CODE)) await wait(1500);
    return route.fulfill({ response, body });
  });
  await page.goto(`${base}${PROGRAM}/explore`);
  await page.locator(".graph-legend").waitFor({ timeout: 20000 });
  await wait(100);
  const proof = await proofOf(page);
  const most = proof.boxes.map((box) => Math.round(box.most * 100) / 100);
  notes.push(`${view} ${flow}: ${proof.boxes.length} boxes, most opacity per box ${JSON.stringify(most)}, drops ${JSON.stringify(proof.drops)}`);
  check(`${flow}: the fallback box showed fully, then a second box replaced it (the test case happened)`, proof.boxes.length >= 2 && most[0] >= 0.99, `${proof.boxes.length} boxes, ${JSON.stringify(most)}`);
  check(`${flow}: the new box did not replay the fade-in: the box did not go back to hidden`, proof.drops.length === 0 && most.every((value) => value >= 0.99), `${proof.drops.length} drops`);
}

/** #212 stays true: a load with no added delay ends within the delay here, so no box shows. */
async function fastLoad(page, route) {
  await page.goto(`${base}${PROGRAM}/${route}`);
  await page.locator(".semester-board, .graph-legend").first().waitFor({ timeout: 20000 });
  await wait(DELAY + FADE + 100);
  const proof = await proofOf(page);
  check(`${route} fast load: no loading box showed (#212)`, proof.maxOpacity <= 0.01, `${proof.boxes.length} boxes, most opacity ${proof.maxOpacity}`);
}

/** At 4x CPU (DevTools CPU throttling), the most box opacity in a frame per run. Above 0 with a landed view is the faint flash.
 *  With a compare URL, the runs alternate between the two servers. The flash changes a lot with the machine load. */
async function slowCpuPeaks(browser, size, route, peaks) {
  const servers = [[base, ""], ...(compare ? [[compare, " (compare)"]] : [])];
  const found = new Map(servers.map(([, label]) => [label, []]));
  for (let run = 0; run < runs; run += 1) {
    for (const [url, label] of run % 2 ? [...servers].reverse() : servers) {
      const page = await newPage(browser, size, `${route} at 4x CPU`);
      await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await page.goto(`${url}${PROGRAM}/${route}`);
      await page.locator(".semester-board, .graph-legend").first().waitFor({ timeout: 30000 });
      await wait(800);
      const proof = await proofOf(page);
      const landed = proof.content - (proof.boxes[0]?.seen ?? proof.content);
      found.get(label).push({ peak: Math.round(proof.maxOpacity * 100) / 100, boxes: proof.boxes.length, landed, drops: proof.drops.length });
      await page.context().close();
    }
  }
  for (const [label, list] of found) {
    const of = (key) => JSON.stringify(list.map((item) => item[key]));
    notes.push(`${view} ${route} at 4x CPU${label}, ${runs} runs: most box opacity in a frame ${of("peak")}, boxes ${of("boxes")}, content ms after the first box ${of("landed")}, drops ${of("drops")}`);
    peaks[`${route} ${size.width}px${label}`] = list.map((item) => item.peak);
  }
}

const flows = [
  ["planner slow catalog", (page) => headingWhileShown(page, "planner")],
  ["explore slow catalog", (page) => headingWhileShown(page, "explore")],
  ["planner Try again", (page) => retryShowsAtOnce(page, "planner"), /503|Service Unavailable|not valid JSON|catalog/i],
  ["explore Try again", (page) => retryShowsAtOnce(page, "explore"), /503|Service Unavailable|not valid JSON|catalog/i],
  ["explore late map code", exploreSwap],
  ["planner fast load", (page) => fastLoad(page, "planner")],
  ["explore fast load", (page) => fastLoad(page, "explore")],
];

(async () => {
  const browser = await chromium.launch();
  const peaks = {};
  try {
    for (const [name, size] of viewports) {
      view = `[${name} ${size.width}px]`;
      try { await noJs(browser, size); } catch (error) { check("planner with JS off: the flow ran to the end", false, String(error.message).split("\n")[0]); }
      for (const [flowName, flow, expected] of flows) {
        const page = await newPage(browser, size, flowName, expected);
        try { await flow(page); page.flowErrors(); } catch (error) { check(`${flowName}: the flow ran to the end`, false, String(error.message).split("\n")[0]); }
        await page.context().close();
      }
      for (const route of ["planner", "explore"]) await slowCpuPeaks(browser, size, route, peaks);
    }
  } finally {
    await browser.close();
  }
  console.log(results.join("\n"));
  console.log("\nNotes:\n" + notes.join("\n"));
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`\n4x CPU peaks: ${JSON.stringify(peaks)}`);
  console.log(`\n${results.length - failed} of ${results.length} checks pass.`);
  process.exit(failed ? 1 : 0);
})();
