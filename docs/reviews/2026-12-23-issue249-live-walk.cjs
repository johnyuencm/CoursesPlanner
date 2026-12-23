// Live walk for #249: once the loading box shows, it stays at least 500 ms. With JS off, the planner and Explore say only true things.
// W1 catalog late: the catalog comes 50 ms after the box shows. The box stays at least 500 ms (planner, Explore).
// W2 map code late: the Explore map code comes 50 ms after the box shows. The box of the map takes the place of the box of its fallback
//    with no new fade-in, and the two boxes stay at least 500 ms together.
// W3 Try again: the first catalog request fails 50 ms after the box shows, so the failure card comes only after the box showed 500 ms.
//    Then Try again gets its answer in 120 ms. The box shows at once and stays at least 500 ms after the press. Keyboard (Tab, Enter) and pointer (click).
// W4 fast load: a load that ends before the box shows shows no box (#212). A load that ends after it keeps the box at least 500 ms.
//    A note gives the times that decide it: the content, the catalog and script responses, the long tasks and the boxes.
// W5 4x CPU: no flash. Each box that shows stays at least 500 ms.
// W6 JS off: no loading words, the planner says why its plan and backup need JavaScript, and Explore keeps its heading.
//    The course index link stays in its sentence (no 44 px box), has an underline, and opens with Enter and with a click.
// A box "shows" from the start of its fade-in (the start time of its animation plus its delay), or from when it comes into the page, if that is later.
// The box keeps its place on screen until it leaves the page. The walk reads the animation, because the fade-in runs off the main thread.
// Any server works. For #249 it ran on `next dev` and on the production runtime (`npx vite preview` of `npm run build`, workerd).
// See docs/reviews/2026-12-23-issue249-verification.md.
// Playwright is not in package.json. The cloud image has it, and Node finds it through NODE_PATH. Elsewhere: npm install -g playwright.
// Run from the repository root, with the server running:
//   1. npm run build, then npx vite preview --port 4249 --strictPort --host 127.0.0.1   (leave it running)
//   2. node docs/reviews/2026-12-23-issue249-live-walk.cjs http://127.0.0.1:4249 [runs at 4x CPU, default 5]
//   3. Stop the server by its process group (npm exec, sh, vite, workerd).
// Exit 0: every check passes. Exit 1: a check failed.
// KNOWN lines do not fail the walk. Each one names a known limit, and the verification record explains it:
//   hydration replay: on Next, `dynamic(ssr: false)` puts a new box with a new fade-in in place of the box of the server HTML at hydration.
//     vinext hydrates the box of the server HTML, so the next box continues its fade-in (#238). Production runs vinext.
//   straddle: the render that put the content in place started before the box showed, so the hold could not act.
//     The main thread was busy for the whole showing (one long task covers it), and the box faded in on the compositor.
const { chromium } = require("playwright");

const [base, runsText = "5"] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-23-issue249-live-walk.cjs <base URL, such as http://127.0.0.1:3249> [runs at 4x CPU]");
  process.exit(2);
}
const runs = Number(runsText);
const PROGRAM = "/northeastern/computer-science-mscs-sea-8b0d00dbda";
const MIN_SHOW = 500; // MIN_SHOW in components/ui.tsx
const SLACK = 1; // ms: the walk rounds nothing, but the timer and the clocks can differ by less than this.
const CATALOG = "**/api/catalog?key=**";
const SCRIPTS = /\/_next\/static\/chunks\/.+\.js(\?.*)?$/;
const MAP_CODE = "graph-legend"; // A class name that only the map code (components/course-graph.tsx) has.
const CONTENT = ".semester-board, .graph-legend";
const html503 = { status: 503, contentType: "text/html", body: "<html>Service Unavailable</html>" };
const LOADING_WORDS = ["Loading the course map", "Reading the official catalog", "Loading universities", "while the catalog loads", "Wait for the catalog"];
const viewports = [["phone", { width: 390, height: 844 }], ["desktop", { width: 1280, height: 800 }]];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
const notes = [];
let view = "";
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${view} ${name}${detail ? ` (${detail})` : ""}`); };
const known = (name, detail = "") => { results.push(`KNOWN ${view} ${name}${detail ? ` (${detail})` : ""}`); };
const ms = (value) => Math.round(value);

/** Runs in the page before its own scripts. Times are performance.now() in ms, the clock of the animation start times too.
 *  boxes: each loading box, with the time it came into the page, the start of its fade-in, the time it left, and the most opacity a frame showed.
 *  drops: a frame where the box had less than 0.5 opacity, just after a frame where a box had 0.99 or more.
 *  retryAt: the press of Try again. shownAfterRetry: the first frame after it with box opacity 0.99 or more.
 *  card: the failure card came. content: the plan board or the map came. */
function watch() {
  const now = () => performance.now();
  const proof = { boxes: [], drops: [], longtasks: [], most: 0, retryAt: null, shownAfterRetry: null, card: null, content: null };
  window.proof = proof;
  let box = null;
  let record = null;
  const fadeStart = (element) => {
    const [animation] = element.getAnimations();
    if (!animation) return null;
    // A new animation has no start time before its first frame. It starts in that frame, so "now" is the start within one frame.
    const start = typeof animation.startTime === "number" ? animation.startTime : document.timeline.currentTime - (animation.currentTime ?? 0);
    return start + Number(animation.effect.getTiming().delay || 0);
  };
  const look = () => {
    const next = document.querySelector(".loading-state");
    if (next !== box) {
      const at = now();
      if (record) record.removed = at;
      box = next;
      // `server`: the HTML parser put the box in the page, so it is the box of the server HTML.
      record = next ? { inserted: at, fadeStart: fadeStart(next), removed: null, most: 0, server: document.readyState === "loading" } : null;
      if (record) proof.boxes.push(record);
    }
    if (proof.card === null && document.querySelector('[role="alert"]')?.textContent.includes("The course catalog did not load")) proof.card = now();
    if (proof.content === null && document.querySelector(".semester-board, .graph-legend")) proof.content = now();
  };
  new MutationObserver(look).observe(document, { subtree: true, childList: true });
  // A long task blocks the main thread for 50 ms or more. Then no frame runs here, but the compositor can still run the fade-in.
  new PerformanceObserver((list) => { for (const task of list.getEntries()) proof.longtasks.push([task.startTime, task.startTime + task.duration]); }).observe({ type: "longtask", buffered: true });
  // The box on screen has started its fade-in. The route handlers wait for this.
  window.boxShowing = () => Boolean(box && record && record.fadeStart !== null && now() >= record.fadeStart);
  const mark = (event) => {
    if (event.target instanceof Element && event.target.closest("button")?.textContent.includes("Try again")) { proof.retryAt = now(); proof.shownAfterRetry = null; }
  };
  document.addEventListener("click", mark, true);
  let last = 0;
  let lastRecord = null;
  const frame = () => {
    if (box && record) {
      // The exact start time comes in the first frame of the animation.
      const [animation] = box.getAnimations();
      if (animation && typeof animation.startTime === "number") record.fadeStart = animation.startTime + Number(animation.effect.getTiming().delay || 0);
      const opacity = box.getClientRects().length ? Number(getComputedStyle(box).opacity) : 0;
      record.most = Math.max(record.most, opacity);
      proof.most = Math.max(proof.most, opacity);
      // `hydration`: the drop came when a new box took the place of the box of the server HTML.
      if (last >= 0.99 && opacity < 0.5) proof.drops.push({ at: Math.round(now()), from: last, to: opacity, hydration: Boolean(lastRecord && lastRecord !== record && lastRecord.server) });
      if (proof.retryAt !== null && proof.shownAfterRetry === null && opacity >= 0.99) proof.shownAfterRetry = now();
      last = opacity;
      lastRecord = record;
    } else last = 0;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** The times the loading box was on screen. A box that takes the place of a box on screen in one commit, and shows at once, continues the same showing.
 *  A box that left the page before its fade-in started never showed. */
function showings(proof) {
  const list = [];
  let current = null;
  for (const box of proof.boxes) {
    const from = Math.max(box.inserted, box.fadeStart ?? Infinity);
    const to = box.removed ?? Infinity;
    // `replayed`: a box with a new fade-in took the place of this showing, so the box went back to hidden (the #238 class), not the content or the card.
    if (current && current.to === box.inserted && from > box.inserted) current.replayed = true;
    if (!(from < to)) { current = null; continue; }
    if (current && current.to === box.inserted && from === box.inserted) {
      current.to = to;
      current.boxes += 1;
      current.most = Math.max(current.most, box.most);
    } else {
      current = { from, to, boxes: 1, most: box.most, replayed: false, server: box.server };
      list.push(current);
    }
  }
  return list.map((item) => ({ ...item, length: item.to - item.from }));
}
const describe = (list) => JSON.stringify(list.map((item) => ({ ms: ms(item.length), boxes: item.boxes, most: Math.round(item.most * 100) / 100, ...(item.replayed ? { replayed: item.server ? "hydration" : true } : {}) })));
/** A showing of the box of the server HTML that a new box with a new fade-in took the place of. Next only: see the KNOWN note at the top. */
const hydrationReplay = (item) => item.replayed && item.server;
/** The showings that the walk checks: all but the hydration replays. */
const checked = (list) => list.filter((item) => !hydrationReplay(item));
/** One long task covers the whole showing, so the render that ended it started before the box showed. */
const straddle = (proof, item) => proof.longtasks.some(([start, end]) => start <= item.from + 1 && end >= item.to - 2);
const ownDrops = (proof) => proof.drops.filter((drop) => !drop.hydration);
/** Names each hydration replay of `list` in a KNOWN line. */
const knownReplays = (flow, list, proof) => {
  const replays = list.filter(hydrationReplay);
  if (replays.length) known(`${flow}: hydration replay of the box of the server HTML`, `showings ${describe(replays)}, ${proof.drops.length - ownDrops(proof).length} drops at hydration`);
};
const proofOf = (page) => page.evaluate(() => window.proof);
const pageNow = (page) => page.evaluate(() => performance.now());

/** Waits until the box on screen has started its fade-in, then `after` ms more. Returns the page time at the end, or null if no box showed in 15 s. */
async function afterShowing(page, after) {
  for (let tries = 0; tries < 1500; tries += 1) {
    if (await page.evaluate(() => window.boxShowing())) {
      await wait(after);
      return pageNow(page);
    }
    await wait(10);
  }
  return null;
}

/** Opens a page with the watcher. It keeps the page errors, and the console errors that `expected` does not match. */
async function newPage(browser, size, flow, expected = null) {
  const context = await browser.newContext({ viewport: size });
  context.setDefaultTimeout(10000);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`page error: ${String(error.message).split("\n")[0]}`));
  page.on("console", (message) => { if (message.type() === "error" && !(expected && expected.test(message.text()))) errors.push(`console: ${message.text().slice(0, 120)}`); });
  page.flowErrors = () => check(`${flow}: no page error and no unexpected console error`, errors.length === 0, errors.slice(0, 3).join(" | "));
  await page.addInitScript(watch);
  return page;
}

/** W1. The catalog comes 50 ms after the box shows. */
async function catalogLate(page, route) {
  const flow = `${route}, catalog late`;
  let released = null;
  await page.route(CATALOG, async (request) => { released = await afterShowing(page, 50); return request.continue(); });
  await page.goto(`${base}${PROGRAM}/${route}`);
  await page.locator(CONTENT).first().waitFor({ timeout: 20000 });
  await wait(100);
  const proof = await proofOf(page);
  const all = showings(proof);
  knownReplays(flow, all, proof);
  const list = checked(all);
  const first = list[0];
  notes.push(`${view} ${flow}: catalog came ${released === null || !first ? "?" : ms(released - first.from)} ms after the box showed; showings ${describe(list)}; content ${first ? ms(proof.content - first.from) : "?"} ms after the box showed`);
  check(`${flow}: the box showed, and the catalog came less than 500 ms after (the test case happened)`, Boolean(first) && released !== null && released - first.from < MIN_SHOW - 50, first ? `${ms(released - first.from)} ms` : "no box showed");
  check(`${flow}: the box stayed at least ${MIN_SHOW} ms, and the content came only after it`, list.length === 1 && first.length >= MIN_SHOW - SLACK && proof.content >= first.to, `showings ${describe(list)}`);
  check(`${flow}: the box reached full opacity, with no drop`, list.length === 1 && first.most >= 0.99 && ownDrops(proof).length === 0, `most ${first?.most}, ${ownDrops(proof).length} drops`);
}

/** W2. The catalog is ready, and the map code comes 50 ms after the box shows. */
async function mapCodeLate(page) {
  const flow = "explore, map code late";
  let released = null;
  await page.route(SCRIPTS, async (request) => {
    const response = await request.fetch();
    const body = await response.text();
    if (body.includes(MAP_CODE)) released = await afterShowing(page, 50);
    return request.fulfill({ response, body });
  });
  await page.goto(`${base}${PROGRAM}/explore`);
  await page.locator(".graph-legend").waitFor({ timeout: 20000 });
  await wait(100);
  const proof = await proofOf(page);
  const all = showings(proof);
  knownReplays(flow, all, proof);
  const list = checked(all);
  const first = list[0];
  notes.push(`${view} ${flow}: map code came ${released === null || !first ? "?" : ms(released - first.from)} ms after the box showed; ${proof.boxes.length} boxes; showings ${describe(list)}; drops ${JSON.stringify(proof.drops)}`);
  check(`${flow}: the box showed, the map code came less than 500 ms after, and a second box took its place (the test case happened)`,
    Boolean(first) && released !== null && released - first.from < MIN_SHOW - 50 && first.boxes >= 2, first ? `${ms(released - first.from)} ms, ${first.boxes} boxes in the showing` : "no box showed");
  check(`${flow}: the second box showed at once, with no new fade-in: one showing of all boxes, and no drop`, list.length === 1 && first.boxes >= 2 && ownDrops(proof).length === 0, `showings ${describe(list)}, ${ownDrops(proof).length} drops`);
  check(`${flow}: the boxes stayed at least ${MIN_SHOW} ms, and the map came only after them`, list.length === 1 && first.length >= MIN_SHOW - SLACK && proof.content >= first.to, `showings ${describe(list)}`);
}

/** W3. The first request fails 50 ms after the box shows. Then Try again, by keyboard or pointer, gets its answer in 120 ms. */
async function tryAgain(page, route, input) {
  const flow = `${route} Try again by ${input}`;
  let requests = 0;
  await page.route(CATALOG, async (request) => {
    requests += 1;
    if (requests === 1) { await afterShowing(page, 50); return request.fulfill(html503); }
    await wait(120);
    return request.continue();
  });
  await page.goto(`${base}${PROGRAM}/${route}`);
  const again = page.getByRole("button", { name: "Try again" });
  await again.waitFor({ timeout: 20000 });
  let proof = await proofOf(page);
  const before = showings(proof);
  check(`${flow}: the failure card came only after the box showed at least ${MIN_SHOW} ms`, before.length === 1 && before[0].length >= MIN_SHOW - SLACK && proof.card >= before[0].to, `showings ${describe(before)}`);
  await wait(300);
  if (input === "keyboard") {
    let presses = 0;
    while (presses < 80 && !(await page.evaluate(() => document.activeElement?.tagName === "BUTTON" && document.activeElement.textContent.includes("Try again")))) { await page.keyboard.press("Tab"); presses += 1; }
    check(`${flow}: Tab reaches Try again`, presses < 80, `${presses} presses`);
    await page.keyboard.press("Enter");
  } else {
    await again.click();
  }
  await page.locator(CONTENT).first().waitFor({ timeout: 20000 });
  await wait(100);
  proof = await proofOf(page);
  const after = showings(proof).filter((item) => item.to > proof.retryAt);
  const last = after[0];
  notes.push(`${view} ${flow}: box at full opacity ${proof.shownAfterRetry === null ? "never" : `${ms(proof.shownAfterRetry - proof.retryAt)} ms`} after the press; showings after it ${describe(after)}; box left ${last ? ms(last.to - proof.retryAt) : "?"} ms after the press`);
  check(`${flow}: the press was seen, and the box showed at once after it (#238)`, proof.retryAt !== null && proof.shownAfterRetry !== null && proof.shownAfterRetry - proof.retryAt < 100, proof.shownAfterRetry === null ? "no full box" : `${ms(proof.shownAfterRetry - proof.retryAt)} ms`);
  check(`${flow}: the box stayed at least ${MIN_SHOW} ms after the press, though the answer came in 120 ms (F2)`, after.length === 1 && last.to - proof.retryAt >= MIN_SHOW - SLACK && proof.content >= last.to, `left ${last ? ms(last.to - proof.retryAt) : "?"} ms after the press`);
}

/** W4. A load with no added delay. If it ends before the fade-in starts, no box shows (#212). If it ends later, the box stays at least MIN_SHOW ms.
 *  A production build ends within the delay here. A dev build can be slower, so the walk checks the case that happened. */
async function fastLoad(page, route) {
  await page.goto(`${base}${PROGRAM}/${route}`);
  await page.locator(CONTENT).first().waitFor({ timeout: 20000 });
  await wait(900);
  const proof = await proofOf(page);
  const all = showings(proof);
  knownReplays(`${route} load`, all, proof);
  const list = checked(all);
  const last = proof.boxes[proof.boxes.length - 1];
  const fast = Boolean(last) && proof.content <= (last.fadeStart ?? Infinity);
  // Why a box showed or not: the content needs the catalog and its scripts. Neither can land before its response ends.
  const ends = await page.evaluate(() => {
    const entries = performance.getEntriesByType("resource");
    const end = (test) => Math.max(...entries.filter((entry) => test(entry.name)).map((entry) => entry.responseEnd));
    return { catalog: end((name) => name.includes("/api/catalog?key=")), scripts: end((name) => /\/_next\/static\/chunks\/.+\.js/.test(name)) };
  });
  const after = (time) => (last?.fadeStart && Number.isFinite(time) ? ms(time - last.fadeStart) : "?");
  const tasks = proof.longtasks.filter(([, end]) => end <= proof.content + 1).map(([start, end]) => `[${after(start)},${after(end)}]`).join(" ");
  notes.push(`${view} ${route} load: content ${after(proof.content)} ms after the fade-in start of the last box; catalog response end ${after(ends.catalog)} ms, last script response end ${after(ends.scripts)} ms after it; long tasks before the content ${tasks || "none"}; ${proof.boxes.length} boxes, in the page at ${proof.boxes.map((box) => after(box.inserted)).join(", ")} ms; showings ${describe(list)}`);
  const straddles = list.filter((item) => item.length < MIN_SHOW - SLACK && straddle(proof, item));
  if (straddles.length) known(`${route} load: straddle`, `showings ${describe(straddles)}`);
  const own = list.filter((item) => !straddles.includes(item));
  if (fast) check(`${route} load within the delay: no loading box showed (#212)`, own.length === 0, `showings ${describe(own)}`);
  else check(`${route} load slower than the delay: the box stayed at least ${MIN_SHOW} ms, and the content came only after it`, list.length >= 1 && own.every((item) => item.length >= MIN_SHOW - SLACK) && proof.content >= list[list.length - 1].to, `showings ${describe(list)}`);
}

/** W5. At 4x CPU (DevTools CPU throttling), each box that shows stays at least MIN_SHOW ms. A shorter showing is a flash. */
async function slowCpu(browser, size, route) {
  const found = [];
  for (let run = 0; run < runs; run += 1) {
    const page = await newPage(browser, size, `${route} at 4x CPU`);
    await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.goto(`${base}${PROGRAM}/${route}`);
    await page.locator(CONTENT).first().waitFor({ timeout: 40000 });
    await wait(1200);
    const proof = await proofOf(page);
    const list = showings(proof).map((item) => ({ ...item, straddle: !hydrationReplay(item) && item.length < MIN_SHOW - SLACK && straddle(proof, item) }));
    found.push({ list, drops: ownDrops(proof).length, hydrationDrops: proof.drops.length - ownDrops(proof).length, most: proof.most });
    await page.context().close();
  }
  // A flash: a showing that the content took the place of in less than MIN_SHOW ms. This is what #249 fixes.
  // A replay: a box with a new fade-in took the place of a box on screen (the #238 class). Hydration replays and straddles are KNOWN: see the top.
  const flashes = found.filter((run) => run.list.some((item) => !item.replayed && !item.straddle && item.length < MIN_SHOW - SLACK)).length;
  const replays = found.filter((run) => run.list.some((item) => item.replayed && !item.server)).length;
  const drops = found.reduce((sum, run) => sum + run.drops, 0);
  const hydrationRuns = found.filter((run) => run.list.some(hydrationReplay)).length;
  const straddleRuns = found.filter((run) => run.list.some((item) => item.straddle)).length;
  const tag = (item) => (hydrationReplay(item) ? " hydration replay" : item.replayed ? " replayed" : item.straddle ? " straddle" : "");
  notes.push(`${view} ${route} at 4x CPU, ${runs} runs: showings per run ${JSON.stringify(found.map((run) => run.list.map((item) => `${ms(item.length)} ms${tag(item)}`)))}, most opacity per run ${JSON.stringify(found.map((run) => Math.round(run.most * 100) / 100))}, drops ${drops}, drops at hydration ${found.reduce((sum, run) => sum + run.hydrationDrops, 0)}`);
  check(`${route} at 4x CPU: no flash, each box that the content took the place of stayed at least ${MIN_SHOW} ms`, flashes === 0, `${flashes} of ${runs} runs with a flash`);
  check(`${route} at 4x CPU: no box replayed its fade-in, and no drop`, replays === 0 && drops === 0, `${replays} of ${runs} runs with a replay, ${drops} drops`);
  if (hydrationRuns) known(`${route} at 4x CPU: hydration replay of the box of the server HTML`, `${hydrationRuns} of ${runs} runs`);
  if (straddleRuns) known(`${route} at 4x CPU: straddle`, `${straddleRuns} of ${runs} runs`);
}

/** W6. With JS off: true texts only, and the course index link works by keyboard and pointer. */
async function noJs(browser, size, route) {
  const flow = `${route} with JS off`;
  const context = await browser.newContext({ viewport: size, javaScriptEnabled: false });
  context.setDefaultTimeout(10000);
  const page = await context.newPage();
  const open = () => page.goto(`${base}${PROGRAM}/${route}`).then(() => wait(900));
  await open();
  const text = await page.locator("body").innerText();
  const said = LOADING_WORDS.filter((words) => text.includes(words));
  check(`${flow}: no text says that something loads`, said.length === 0, said.join(" | "));
  check(`${flow}: no spinner shows`, !(await page.locator(".spin").first().isVisible().catch(() => false)));
  const line = page.locator(".loading-state noscript p");
  check(`${flow}: the loading box says only that the course map needs JavaScript`, (await line.isVisible()) && (await line.innerText()).startsWith("The course map needs JavaScript."), (await page.locator(".loading-state").first().innerText().catch(() => "no box")).replace(/\s+/g, " ").slice(0, 160));
  if (route === "planner") {
    check(`${flow}: the description says why the plan needs JavaScript`, text.includes("Your local plan stays in this browser. Turn on JavaScript to see it or download a backup."));
    check(`${flow}: the backup says that it needs JavaScript`, text.includes("Turn on JavaScript to download or restore a backup."));
  } else {
    check(`${flow}: the page keeps its heading`, await page.getByRole("heading", { level: 1, name: "Explore the course map" }).isVisible());
  }
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/nojs-${route}-${size.width}.png` });
  const link = line.locator("a");
  const shape = await link.evaluate((element) => {
    const style = getComputedStyle(element);
    return { display: style.display, underline: style.textDecorationLine, line: parseFloat(getComputedStyle(element.parentElement).lineHeight), heights: [...element.getClientRects()].map((rect) => Math.round(rect.height)) };
  });
  notes.push(`${view} ${flow}: course index link ${JSON.stringify(shape)}`);
  check(`${flow}: the course index link stays in its sentence: no line box taller than the line height (F4)`, shape.display === "inline" && shape.heights.every((height) => height <= shape.line), JSON.stringify(shape));
  check(`${flow}: the course index link has an underline (F4)`, shape.underline.includes("underline"), shape.underline);
  const index = page.getByRole("heading", { level: 2, name: "Course index", exact: true });
  let presses = 0;
  while (presses < 80 && !(await page.evaluate(() => document.activeElement?.textContent === "course index"))) { await page.keyboard.press("Tab"); presses += 1; }
  await page.keyboard.press("Enter");
  check(`${flow}: Tab reaches the course index link (${presses} presses), and Enter opens the course index`, presses < 80 && (await index.waitFor().then(() => true, () => false)) && page.url().endsWith(`${PROGRAM}/courses`), page.url());
  await open();
  await link.click();
  check(`${flow}: a click on the link opens the course index`, (await index.waitFor().then(() => true, () => false)) && page.url().endsWith(`${PROGRAM}/courses`), page.url());
  await context.close();
}

const failure = /503|Service Unavailable|not valid JSON|catalog/i;
const flows = [
  ["planner catalog late", (page) => catalogLate(page, "planner")],
  ["explore catalog late", (page) => catalogLate(page, "explore")],
  ["explore map code late", mapCodeLate],
  ["planner Try again by keyboard", (page) => tryAgain(page, "planner", "keyboard"), failure],
  ["planner Try again by pointer", (page) => tryAgain(page, "planner", "pointer"), failure],
  ["explore Try again by keyboard", (page) => tryAgain(page, "explore", "keyboard"), failure],
  ["explore Try again by pointer", (page) => tryAgain(page, "explore", "pointer"), failure],
  ["planner fast load", (page) => fastLoad(page, "planner")],
  ["explore fast load", (page) => fastLoad(page, "explore")],
];

(async () => {
  const browser = await chromium.launch();
  try {
    // The first request of each route can be slow on a dev server. These loads are not checked.
    for (const route of ["planner", "explore"]) {
      const page = await newPage(browser, viewports[1][1], "warm-up");
      await page.goto(`${base}${PROGRAM}/${route}`);
      await page.locator(CONTENT).first().waitFor({ timeout: 60000 }).catch((error) => notes.push(`warm-up ${route}: ${String(error.message).split("\n")[0]}`));
      await page.context().close();
    }
    for (const [name, size] of viewports) {
      view = `[${name} ${size.width}px]`;
      for (const route of ["planner", "explore"]) {
        try { await noJs(browser, size, route); } catch (error) { check(`${route} with JS off: the flow ran to the end`, false, String(error.message).split("\n")[0]); }
      }
      for (const [flowName, flow, expected] of flows) {
        const page = await newPage(browser, size, flowName, expected);
        try { await flow(page); page.flowErrors(); } catch (error) { check(`${flowName}: the flow ran to the end`, false, String(error.message).split("\n")[0]); }
        await page.context().close();
      }
      for (const route of ["planner", "explore"]) await slowCpu(browser, size, route);
    }
  } finally {
    await browser.close();
  }
  console.log(results.join("\n"));
  console.log("\nNotes:\n" + notes.join("\n"));
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  const counted = results.filter((line) => !line.startsWith("KNOWN")).length;
  console.log(`\n${counted - failed} of ${counted} checks pass. ${results.length - counted} KNOWN lines.`);
  process.exit(failed ? 1 : 0);
})();
