// Live walk for PR #348: the Explore map shows on the production runtime, also when its code lands at a different time.
// Run against `npx vite preview --port <PORT> --strictPort` of a fresh `npm run build`.
// The walk holds the map code (the chunk that has the map text) to control when it lands.
// At a narrow size (390 x 844, touch) and a wide size (1280 x 800), on Explore of the default program:
// 1. First visit, map code held 2 s: the loading box shows, then the map replaces it. The status says "Course map loaded.".
// 2. Later visit. Pointer: Plan in the main navigation. Keyboard: Enter on Explore. The map shows with no loading box,
//    the status stays empty, and the browser does not load the map code again.
// 3. Map code that lands near the return. Each run is a new tab: hold the map code, open Explore, leave it (pointer)
//    before the code lands, come back (keyboard). Let the code land before the return, at the return, 25 or 100 ms after it,
//    or after the view shows the loading box again. The map shows each time. The walk cannot see which order React used.
//    The last run also proves that the box watch of step 2 sees a loading box when one shows.
// Every step: no page error and no console error.
// Usage: node docs/reviews/2026-12-24-pr348-live-walk.cjs <PORT>.
// PLAYWRIGHT points at the playwright package (default: /opt/node-tools/node_modules/playwright).
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const PORT = process.argv[2];
if (!PORT) { console.error('Usage: node docs/reviews/2026-12-24-pr348-live-walk.cjs <PORT>'); process.exit(2); }
const KEY = 'northeastern/computer-science-mscs-sea-8b0d00dbda';
const URL = `http://localhost:${PORT}/${KEY}/explore`;
const MAP_TEXT = 'Course prerequisite relationships';
const MAP = 'section.graph-panel';
const BOX = '.route-view .board-placeholder';
const STATUS = '.route-view > p.sr-only[role="status"]';
const NAV = 'nav[aria-label="Main navigation"] a';
let fails = 0;
const check = (ok, text) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${text}`); };
const info = (text) => console.log(`INFO ${text}`);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The hold on the map code. `release` lets the held response go to the browser.
let hold = null;
let mapRequests = 0;
function makeHold(onRequest) {
  let release;
  const done = new Promise((resolve) => { release = resolve; });
  return { done, release, onRequest, requested: false };
}

// In the page: record each loading box that the route view adds, and each status text, from now on.
const watch = () => {
  window.__walk = { boxes: 0, statuses: [] };
  const status = () => document.querySelector('.route-view > p.sr-only[role="status"]')?.textContent ?? null;
  new MutationObserver((records) => {
    for (const record of records) for (const node of record.addedNodes) {
      if (node.nodeType === 1 && (node.matches('.board-placeholder') || node.querySelector('.board-placeholder')) && node.closest('.route-view, main')) window.__walk.boxes++;
    }
    const text = status();
    if (text && window.__walk.statuses.at(-1) !== text) window.__walk.statuses.push(text);
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
};
const watched = (page) => page.evaluate(() => window.__walk);
const statusText = (page) => page.evaluate((s) => document.querySelector(s)?.textContent ?? null, STATUS);
const navLink = (page, label) => page.locator(NAV, { hasText: label });

async function pointerOn(locator, pointer) {
  if (pointer === 'touch') await locator.tap();
  else await locator.click();
}

async function leaveForPlan(page, pointer) {
  await pointerOn(navLink(page, 'Plan'), pointer);
  await page.waitForURL(/\/planner$/, { timeout: 10000 });
  await page.waitForSelector(MAP, { state: 'detached', timeout: 10000 });
}

async function backWithKeyboard(page) {
  await navLink(page, 'Explore').focus();
  await page.keyboard.press('Enter');
}

async function newPage(ctx, errors, label) {
  const page = await ctx.newPage();
  page.on('pageerror', (error) => errors.push(`${label}: ${error.message}`));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(`${label}: ${message.text()}`); });
  return page;
}

async function walk(browser, name, context, pointer) {
  const ctx = await browser.newContext(context);
  const errors = [];
  // Keep the walk on this machine.
  await ctx.route((url) => !['localhost', '127.0.0.1'].includes(url.hostname), (route) => route.abort());
  // Routing turns off the HTTP cache, so each new tab asks for the map code again.
  await ctx.route(/\/_next\/static\/chunks\/[^/]+\.js$/, async (route) => {
    const response = await route.fetch();
    const body = await response.body();
    if (body.includes(MAP_TEXT)) {
      mapRequests++;
      const current = hold;
      if (current) {
        current.requested = true;
        current.onRequest?.();
        await current.done;
      }
    }
    await route.fulfill({ response, body });
  });

  // 1. First visit with slow map code.
  hold = makeHold(() => setTimeout(() => hold.release(), 2000));
  const page = await newPage(ctx, errors, 'first visit');
  const requestsBefore = mapRequests;
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.route-view') !== null, null, { timeout: 15000 });
  await page.evaluate(watch);
  await page.waitForSelector(BOX, { state: 'visible', timeout: 10000 }).catch(() => {});
  await wait(1000);
  const boxWhileHeld = await page.locator(BOX).isVisible();
  const mapWhileHeld = await page.locator(MAP).count();
  check(hold.requested && boxWhileHeld && mapWhileHeld === 0, `${name}: while the map code is held, the loading box shows and the map does not (box ${boxWhileHeld}, maps ${mapWhileHeld})`);
  const shown = await page.waitForSelector(MAP, { state: 'visible', timeout: 15000 }).then(() => true, () => false);
  check(shown, `${name}: the map replaces the loading box when its code lands`);
  await page.waitForFunction((s) => document.querySelector(s)?.textContent === 'Course map loaded.', STATUS, { timeout: 5000 }).catch(() => {});
  check(await statusText(page) === 'Course map loaded.', `${name}: the status says "Course map loaded." after the slow load (${JSON.stringify(await statusText(page))})`);
  check(await page.locator(BOX).count() === 0, `${name}: no loading box stays after the map shows`);
  check(mapRequests - requestsBefore === 1, `${name}: the tab loads the map code once (${mapRequests - requestsBefore})`);
  hold = null;

  // 2. Later visit: pointer away, keyboard back.
  await leaveForPlan(page, pointer);
  check(true, `${name}: pointer (${pointer}) on Plan opens the planner`);
  await page.evaluate(watch);
  const requestsBeforeReturn = mapRequests;
  await backWithKeyboard(page);
  const back = await page.waitForSelector(MAP, { state: 'visible', timeout: 10000 }).then(() => true, () => false);
  check(back && /\/explore$/.test(page.url()), `${name}: Enter on Explore opens the map again (${page.url().replace(/^https?:\/\/[^/]+/, '')})`);
  await wait(1000);
  const later = await watched(page);
  check(later.boxes === 0, `${name}: the later visit adds no loading box, so the map shows in its first render (boxes ${later.boxes})`);
  check(later.statuses.length === 0 && !(await statusText(page)), `${name}: the status stays empty on the fast later visit (${JSON.stringify(later.statuses)})`);
  check(mapRequests === requestsBeforeReturn, `${name}: the later visit does not load the map code again (${mapRequests - requestsBeforeReturn} new loads)`);
  await page.close();

  // 3. Map code that lands near the return. Each run is a new tab, so the tab has no map code yet.
  const runs = [
    { label: 'before the return', release: 'before' },
    { label: 'at the return', release: 0 },
    { label: '25 ms after the return', release: 25 },
    { label: '100 ms after the return', release: 100 },
    { label: 'after the view shows the loading box again', release: 'after-box' },
  ];
  for (const run of runs) {
    hold = makeHold();
    const tab = await newPage(ctx, errors, `lands ${run.label}`);
    await tab.goto(URL, { waitUntil: 'domcontentloaded' });
    await tab.waitForSelector(BOX, { state: 'visible', timeout: 10000 }).catch(() => {});
    const deadline = Date.now() + 10000;
    while (!hold.requested && Date.now() < deadline) await wait(50);
    const heldBox = hold.requested && (await tab.locator(BOX).isVisible());
    await leaveForPlan(tab, pointer);
    await tab.evaluate(watch);
    let boxAgain = null;
    if (run.release === 'before') {
      hold.release();
      // Give the map code time to land in the tab while the view is away.
      await wait(500);
      await backWithKeyboard(tab);
    } else if (run.release === 'after-box') {
      await backWithKeyboard(tab);
      await tab.waitForURL(/\/explore$/, { timeout: 10000 });
      boxAgain = await tab.waitForSelector(BOX, { state: 'visible', timeout: 10000 }).then(() => true, () => false);
      hold.release();
    } else {
      await backWithKeyboard(tab);
      if (run.release > 0) await wait(run.release);
      hold.release();
    }
    const map = await tab.waitForSelector(MAP, { state: 'visible', timeout: 10000 }).then(() => true, () => false);
    await wait(500);
    const box = await tab.locator(BOX).count();
    const { boxes } = await watched(tab);
    check(heldBox && map && box === 0, `${name}: map code that lands ${run.label}: the map shows and no loading box stays (box held first ${heldBox}, map ${map}, boxes left ${box}, boxes added on the return ${boxes})`);
    if (boxAgain !== null) check(boxAgain && boxes >= 1, `${name}: the box watch sees the loading box of a return with no map code (box ${boxAgain}, boxes added ${boxes})`);
    hold = null;
    await tab.close();
  }

  check(errors.length === 0, `${name}: no page error and no console error${errors.length ? ` (${errors.join(' | ')})` : ''}`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  info(`browser ${browser.version()}, URL ${URL}`);
  try {
    await walk(browser, 'narrow 390x844 touch', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, 'touch');
    await walk(browser, 'wide 1280x800', { viewport: { width: 1280, height: 800 } }, 'mouse');
  } finally {
    await browser.close();
  }
  console.log(fails === 0 ? 'RESULT PASS' : `RESULT FAIL (${fails} failed)`);
  process.exit(fails === 0 ? 0 : 1);
})().catch((error) => { console.error('The walk could not run:', error); process.exit(2); });
