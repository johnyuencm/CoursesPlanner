// Browser proof for #226 on the production runtime. The planner server HTML has the loading text, and the box fades in after the delay.
// So with slow or no JS, the user sees the loading text, not an empty box (N1). A fast load still shows and says nothing (#212).
// The status region says the text on the JS clock, as before (#140, #212). The box gets its delay from LOADING_DELAY (N6).
// It also runs on the code before #226, where the box itself was the status region. There, the N1 and N6 checks fail.
// Playwright is not in package.json. The cloud image has it preinstalled (Playwright with Chromium),
// and Node finds it through NODE_PATH. Elsewhere: npm install -g playwright.
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3226 --ip 127.0.0.1   (leave it running)
//   3. node docs/reviews/2026-12-14-issue226-browser-proof.cjs http://127.0.0.1:3226 [program path]
//   4. Stop wrangler dev before the next build. It keeps files in dist/server, and the build fails with ENOTEMPTY.
// [program path] defaults to /northeastern/computer-science-mscs-sea-8b0d00dbda. Exit 0: every check passes. Exit 1: a check failed.
const { chromium } = require("playwright");

const [base, program = "/northeastern/computer-science-mscs-sea-8b0d00dbda"] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-14-issue226-browser-proof.cjs <base URL, such as http://127.0.0.1:3226> [program path]");
  process.exit(2);
}
const MESSAGE = "Course map loaded.";
const LOADING = "Loading the course map";
const DELAY = 300; // LOADING_DELAY in components/ui.tsx
const FADE = 220; // --dur in app/globals.css
const SEEN = 0.01; // A box opacity above this counts as visible.
const EARLY = 20; // Timer and frame jitter, in ms.
const CATALOG = "**/api/catalog?key=**";
const SCRIPTS = /\/_next\/static\/chunks\/[^/]+\.js$/;
const html503 = { status: 503, contentType: "text/html", body: "<html>Service Unavailable</html>" };
const viewports = [["desktop", { width: 1280, height: 800 }], ["phone", { width: 390, height: 844 }]];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
const notes = [];
let view = "";
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${view} ${name}${detail ? ` (${detail})` : ""}`); };

/** Runs in the page before its own scripts. Times are performance.now() in ms.
 *  boxes: each loading box, from the time it came into the page (seen) to the time it went out (gone). start: when its fade-in animation started.
 *  firstVisible: the first frame with box opacity above 0.01. maxOpacity: the most in any frame.
 *  textShown: the first frame with box opacity 0.99 or more and the loading heading in the box. An empty box does not count.
 *  A frame runs on the main thread. A long task can hold it, but the fade-in can go on in the compositor. So no frame sample is no proof that nothing showed.
 *  statusChanges: each DOM change inside a status region. A screen reader reads these changes. "loading" is the status of the loading box.
 *  catalogFetches: when the page asks for the catalog. The planner asks at hydration, in the commit that starts the status clock.
 *  landed: when the board or the map legend came into the page. */
function watch(loading) {
  const now = () => Math.round(performance.now() * 10) / 10;
  const proof = { boxes: [], statusChanges: [], catalogFetches: [], landed: null, maxOpacity: 0, firstVisible: null, textShown: null };
  window.proof = proof;
  let box = null;
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      const target = mutation.target.nodeType === Node.ELEMENT_NODE ? mutation.target : mutation.target.parentElement;
      const region = target && target.closest('[role="status"]');
      if (region) proof.statusChanges.push({ at: now(), region: region.closest(".loading-state") ? "loading" : region.className, text: region.textContent.replace(/\s+/g, " ").trim() });
    }
    const next = document.querySelector(".loading-state");
    if (next !== box) {
      if (box) proof.boxes[proof.boxes.length - 1].gone = now();
      if (next) proof.boxes.push({ seen: now(), gone: null, start: null });
      box = next;
    }
    if (proof.landed === null && document.querySelector(".semester-board, .graph-legend")) proof.landed = now();
  }).observe(document, { subtree: true, childList: true, characterData: true });
  const frame = () => {
    const current = document.querySelector(".loading-state");
    if (current) {
      const record = proof.boxes[proof.boxes.length - 1];
      const fade = current.getAnimations()[0];
      if (record && record.start === null && fade && fade.startTime !== null) record.start = Math.round(fade.startTime * 10) / 10;
      const opacity = Number(getComputedStyle(current).opacity);
      proof.maxOpacity = Math.max(proof.maxOpacity, opacity);
      if (opacity > 0.01 && proof.firstVisible === null) proof.firstVisible = now();
      const heading = current.querySelector("h2");
      if (opacity >= 0.99 && proof.textShown === null && heading && heading.textContent.startsWith(loading) && heading.getClientRects().length) proof.textShown = now();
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

/** The status regions that a screen reader can reach and that hold text, so they speak. An empty region stays silent (#140).
 *  checkVisibility() leaves out the roadmap selector's status: it is in a closed disclosure. */
const speaking = (page) => page.$$eval('[role="status"]', (elements) => elements.filter((element) => element.checkVisibility()).map((element) => element.textContent.replace(/\s+/g, " ").trim()).filter(Boolean).map((text) => text.slice(0, 60)));
const proofOf = (page) => page.evaluate(() => window.proof);
const loadingSaid = (proof) => proof.statusChanges.filter((change) => change.region === "loading" && change.text.startsWith(LOADING));
const loadedSaid = (proof) => proof.statusChanges.filter((change) => change.region === "sr-only" && change.text === MESSAGE).length;
/** The box that was in the page at `at`. */
const boxAt = (proof, at) => proof.boxes.find((box) => box.seen <= at && (box.gone === null || box.gone >= at));
const lived = (box) => (box && box.gone !== null ? Math.round(box.gone - box.seen) : null);
/** For each box: how long its fade-in ran before the box went out, from the animation clock. 0: the box went out within the delay. */
const fadeRan = (proof) => proof.boxes.map((box) => (box.gone === null || box.start === null ? null : Math.max(0, Math.round(box.gone - box.start - DELAY))));
/** The most opacity that the compositor can show in `ran` ms of the linear fade-in. A frame sample can miss it in a long task. */
const peak = (ran) => (ran === null ? null : Math.round(Math.min(1, ran / FADE) * 100) / 100);
/** The status region of the loading box. It also matches the box itself: before #226 the box was the status region. */
const BOX_STATUS = '.loading-state[role="status"], .loading-state [role="status"]';
/** Waits until the status of the loading box says the loading text. */
const loadingSpoke = (page, timeout) => page.waitForFunction(({ selector, text }) => [...document.querySelectorAll(selector)].some((element) => element.textContent.startsWith(text)), { selector: BOX_STATUS, text: LOADING }, { timeout });

async function newPage(browser, size, options = {}) {
  const context = await browser.newContext({ viewport: size, ...options });
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  await page.addInitScript(watch, LOADING);
  return page;
}

/** Waits until the view landed and a late timer had time to fire. */
async function settle(page) {
  await page.locator(".semester-board, .graph-legend").first().waitFor({ timeout: 20000 });
  await wait(DELAY + FADE + 100);
  return proofOf(page);
}

/** The rule of #212 for speech: the page says "Course map loaded." once if the status said the loading text, and else nothing. */
async function speechRule(page, proof, flow) {
  const said = loadingSaid(proof).length > 0;
  const region = (await page.locator('main p.sr-only[role="status"]').first().textContent()) ?? "";
  check(`${flow}: ${said ? "the status said the loading text, then" : "the status did not say the loading text, and"} the page said "${MESSAGE}" ${said ? "once" : "nothing"}`,
    loadedSaid(proof) === (said ? 1 : 0) && region === (said ? MESSAGE : ""), JSON.stringify(proof.statusChanges.map((change) => [Math.round(change.at), change.region, change.text.slice(0, 40)])));
  if (said) check(`${flow}: the status said the loading text after the delay on the JS clock`, proof.catalogFetches.length === 0 || loadingSaid(proof)[0].at - proof.catalogFetches[0] >= DELAY - EARLY, `${Math.round(loadingSaid(proof)[0].at - (proof.catalogFetches[0] ?? 0))} ms after the clock start`);
  return said;
}

/** The visible rule: the box shows only when its fade-in starts, after the delay. A box that goes out first never shows. */
function visibleRule(proof, flow) {
  if (proof.firstVisible === null) return false;
  const box = boxAt(proof, proof.firstVisible);
  const from = box ? box.start ?? box.seen : null;
  check(`${flow}: the loading box showed only after its delay`, from !== null && proof.firstVisible - from >= DELAY - EARLY, `${from === null ? "?" : Math.round(proof.firstVisible - from)} ms after the fade-in clock of the box started`);
  return true;
}

/** With JS off, the planner shows the loading text after the delay. The page runs no script, so this reads the box from Playwright. */
async function noJs(browser, size) {
  const flow = "planner with JS off";
  const context = await browser.newContext({ viewport: size, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${base}${program}/planner`, { waitUntil: "domcontentloaded" });
  const read = () => page.evaluate(() => {
    const box = document.querySelector(".loading-state");
    if (!box) return null;
    const [animation] = box.getAnimations();
    const rect = box.getBoundingClientRect();
    return { now: performance.now(), opacity: Number(getComputedStyle(box).opacity), name: animation?.animationName, delay: animation?.effect.getTiming().delay, fill: animation?.effect.getTiming().fill,
      start: animation?.startTime ?? null, canShow: box.checkVisibility(), top: Math.round(rect.top), height: Math.round(rect.height), screen: innerHeight, text: box.innerText.replace(/\s+/g, " ").trim() };
  });
  // Until the stylesheet loads, the box has no animation. The page does not paint then: the stylesheet link in the head blocks rendering.
  // So only styled samples count. Read until the fade-in ends, for at most 4 s.
  const samples = [];
  let unstyled = 0;
  for (const end = Date.now() + 4000; Date.now() < end;) {
    const sample = await read();
    if (!sample) break;
    if (!sample.name) { unstyled += 1; continue; }
    samples.push(sample);
    if (sample.start !== null && sample.now > sample.start + DELAY + FADE + 150) break;
  }
  const last = samples[samples.length - 1];
  // The animation starts with the first style of the page. Before that, its start time is null.
  const start = samples.find((sample) => sample.start !== null)?.start ?? null;
  check(`${flow}: the server HTML has the loading box, and it can show`, Boolean(last?.canShow && last.height > 0), JSON.stringify(last ?? null));
  if (!last) return context.close();
  check(`${flow}: the box fades in after the delay, and stays hidden until then`, last.name === "fade-in" && last.delay === DELAY && last.fill === "both", `${last.name}, delay ${last.delay} ms, fill ${last.fill}`);
  const early = start === null ? [] : samples.filter((sample) => sample.now < start + DELAY - EARLY);
  check(`${flow}: before the delay ends, the box is hidden`, early.length > 0 && early.every((sample) => sample.opacity <= SEEN), `${early.length} samples, most opacity ${Math.max(0, ...early.map((sample) => sample.opacity))}`);
  const visible = samples.find((sample) => sample.opacity > SEEN);
  notes.push(`${view} ${flow}: fade-in started at ${start === null ? "?" : Math.round(start)} ms, first visible sample ${visible && start !== null ? Math.round(visible.now - start) : "never"} ms after that, ${samples.length} styled samples, ${unstyled} before the stylesheet`);
  check(`${flow}: after the fade-in, the user sees the loading text`, last.opacity === 1 && last.text.startsWith(LOADING), `opacity ${last.opacity}, "${last.text.slice(0, 60)}"`);
  check(`${flow}: the loading text is in the first screen`, last.top + 40 < last.screen, `top ${last.top} px of ${last.screen} px`);
  await context.close();
}

const describe = (proof) => `box life ${JSON.stringify(proof.boxes.map(lived))} ms, fade-in ran ${JSON.stringify(fadeRan(proof))} ms before the box went out (peak opacity ${JSON.stringify(fadeRan(proof).map(peak))}), most opacity in a frame ${Math.round(proof.maxOpacity * 1000) / 1000}, landed ${proof.catalogFetches.length ? Math.round(proof.landed - proof.catalogFetches[0]) : "?"} ms after the clock start`;

/** A load with no added delay. On this machine at 1x CPU it ends within the delay: the box goes out before its fade-in starts, and nothing speaks (#212). */
async function fastLoad(page, flow) {
  const proof = await settle(page);
  notes.push(`${view} ${flow}: ${describe(proof)}`);
  const ran = fadeRan(proof);
  check(`${flow}: each box went out before its fade-in could show it, so nothing showed`, proof.boxes.length > 0 && ran.every((ms) => ms !== null && peak(ms) <= SEEN) && proof.maxOpacity <= SEEN, describe(proof));
  check(`${flow}: the status did not say the loading text, and the page did not say "${MESSAGE}"`, !(await speechRule(page, proof, flow)));
}

/** A slow phone (4x CPU) with no added delay. Long tasks hold the JS delay, but not the CSS fade-in. Either path must follow both rules. */
async function slowCpuLoad(page, flow) {
  const proof = await settle(page);
  notes.push(`${view} ${flow}: ${describe(proof)}`);
  visibleRule(proof, flow);
  await speechRule(page, proof, flow);
}

/** Slow JS: each script file takes 2 s more. Before, the box stayed empty until hydration + 300 ms. Now the text shows before hydration. */
async function slowJs(page, flow) {
  const proof = await settle(page);
  const hydration = proof.catalogFetches[0];
  notes.push(`${view} ${flow}: box came at ${Math.round(proof.boxes[0]?.seen)} ms, fade-in started at ${Math.round(proof.boxes[0]?.start)} ms, box first visible at ${proof.firstVisible === null ? "never" : Math.round(proof.firstVisible)} ms, text fully shown at ${proof.textShown === null ? "never" : Math.round(proof.textShown)} ms, hydration at ${Math.round(hydration)} ms, landed at ${Math.round(proof.landed)} ms`);
  visibleRule(proof, flow);
  check(`${flow}: the user saw the loading text before the scripts ran, not an empty box`, proof.textShown !== null && proof.textShown < hydration, `text fully shown at ${proof.textShown === null ? "never" : Math.round(proof.textShown)} ms, hydration at ${Math.round(hydration)} ms`);
  await speechRule(page, proof, flow);
}

/** A slow catalog (1.5 s). The text shows after the delay, the status says it, and then the page says the message once. */
async function slowLoad(page, flow) {
  await loadingSpoke(page, 15000);
  const whileLoading = await speaking(page);
  check(`${flow}: while it loads, only the loading state speaks (#140)`, whileLoading.length === 1 && whileLoading[0].startsWith(LOADING), JSON.stringify(whileLoading));
  // A copy of the words outside the status region must be hidden from a screen reader. Before #226 the words were only in the status region.
  const copies = await page.$$eval(".loading-state h2, .loading-state p:not([role])", (elements) => elements.filter((element) => !element.closest('[role="status"]')).map((element) => element.getAttribute("aria-hidden")));
  check(`${flow}: after the status speaks, the visible text outside it is hidden from a screen reader, so it does not hear the words twice`, copies.every((value) => value === "true"), JSON.stringify(copies));
  const proof = await settle(page);
  visibleRule(proof, flow);
  check(`${flow}: the user saw the loading text before the view landed`, proof.textShown !== null && proof.textShown < proof.landed, `text fully shown at ${proof.textShown === null ? "never" : Math.round(proof.textShown)} ms, landed at ${Math.round(proof.landed)} ms`);
  const said = await speechRule(page, proof, flow);
  check(`${flow}: the status said the loading text`, said);
}

/** The first catalog request fails. The user reads the alert, then presses Try again. The retry answers after 1 s. */
async function retry(page, flow) {
  const again = page.getByRole("button", { name: "Try again" });
  await again.waitFor({ timeout: 15000 });
  await wait(DELAY + FADE);
  const alerts = (await page.getByRole("alert").allTextContents()).filter((text) => text.trim());
  check(`${flow}: after the load fails, the failure card is the one alert, and no status speaks`, alerts.length === 1 && alerts[0].includes("The course catalog did not load") && (await speaking(page)).length === 0, JSON.stringify([alerts, await speaking(page)]));
  await again.click();
  await loadingSpoke(page, 2000);
  const whileLoading = await speaking(page);
  check(`${flow}: after Try again, only the loading state speaks (#140)`, whileLoading.length === 1 && whileLoading[0].startsWith(LOADING), JSON.stringify(whileLoading));
  const proof = await settle(page);
  check(`${flow}: the page said "${MESSAGE}" once`, loadedSaid(proof) === 1, JSON.stringify(proof.statusChanges.map((change) => [change.region, change.text.slice(0, 40)])));
}

/** A slow phone: Chrome runs the page 4 times slower (DevTools CPU throttling). */
async function slowCpu(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
}

const delayCatalog = (page, ms) => page.route(CATALOG, async (route) => { await wait(ms); return route.continue(); });
const delayScripts = (page, ms) => page.route(SCRIPTS, async (route) => { await wait(ms); return route.continue(); });
const failThenDelay = (page) => {
  let requests = 0;
  return page.route(CATALOG, async (route) => { requests += 1; if (requests === 1) return route.fulfill(html503); await wait(1000); return route.continue(); });
};

const flows = {
  async plannerFast(page) { await page.goto(`${base}${program}/planner`); await fastLoad(page, "planner fast load"); },
  async plannerSlowJs(page) { await delayScripts(page, 2000); await page.goto(`${base}${program}/planner`, { waitUntil: "commit" }); await slowJs(page, "planner with slow JS (+2 s)"); },
  async plannerSlowCatalog(page) { await delayCatalog(page, 1500); await page.goto(`${base}${program}/planner`); await slowLoad(page, "planner slow catalog (+1.5 s)"); },
  async plannerRetry(page) { await failThenDelay(page); await page.goto(`${base}${program}/planner`); await retry(page, "planner retry"); },
  // A first visit with no added delay. React shows the map no earlier than 300 ms after its fallback, so it lands at about the delay.
  async exploreFirstVisit(page) { await page.goto(`${base}${program}/explore`); await fastLoad(page, "explore first visit"); },
  async exploreSlowCatalog(page) { await delayCatalog(page, 1500); await page.goto(`${base}${program}/explore`); await slowLoad(page, "explore slow catalog (+1.5 s)"); },
  // A slow phone with no added delay. Long tasks hold the JS delay, but not the CSS fade-in.
  async plannerSlowCpu(page) { await slowCpu(page); await page.goto(`${base}${program}/planner`); await slowCpuLoad(page, "planner at 4x CPU"); },
  async exploreSlowCpu(page) { await slowCpu(page); await page.goto(`${base}${program}/explore`); await slowCpuLoad(page, "explore first visit at 4x CPU"); },
};

(async () => {
  view = "[server]";
  const html = await (await fetch(`${base}${program}/planner`)).text();
  const box = html.match(/<div class="empty-state loading-state"[^]*?<\/div>/)?.[0] ?? "";
  check("planner HTML: the loading box has the delay as an inline style", box.startsWith('<div class="empty-state loading-state" style="animation-delay:300ms">'), box.slice(0, 80));
  check("planner HTML: the loading box has the loading text", box.includes(`<h2>${LOADING}</h2>`) && box.includes("Reading the official catalog and the plan saved in this browser."));
  check("planner HTML: the loading box has a status region, and it is empty, so it is silent (#140)", /role="status"/.test(box) && !/role="status"[^>]*>(?!<\/)/.test(box), box.slice(-60));
  check("planner HTML: no status region speaks", !/role="status"[^>]*>(?!<\/)/.test(html));
  check("planner HTML: the box is not in a hidden part that only a script can show", !/<div hidden id="S:/.test(html));

  const browser = await chromium.launch();
  try {
    for (const [name, size] of viewports) {
      view = `[${name} ${size.width}px]`;
      try { await noJs(browser, size); } catch (error) { check("noJs: the flow ran to the end", false, String(error.message).split("\n")[0]); }
      for (const [flowName, flow] of Object.entries(flows)) {
        const page = await newPage(browser, size);
        try { await flow(page); } catch (error) { check(`${flowName}: the flow ran to the end`, false, String(error.message).split("\n")[0]); }
        await page.context().close();
      }
    }
  } finally {
    await browser.close();
  }
  console.log(results.join("\n"));
  console.log("\nNotes:\n" + notes.join("\n"));
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`\n${results.length - failed} of ${results.length} checks pass.`);
  process.exit(failed ? 1 : 0);
})();
