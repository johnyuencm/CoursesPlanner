// Live walk for #303: how the toast closes, on the production runtime. Run against `npx vite preview --port <PORT> --strictPort`
// of a fresh `npm run build`.
// Keyboard: the reset toast puts focus on Undo, and focus has no place to go back to. On a page scrolled to the end, Escape
// (or Tab to Dismiss, then Enter) puts focus on the page heading. The heading must scroll into view below the sticky top bar,
// with its focus ring. The issue asks for this: "A live keyboard walk shows visible focus after Escape on a scrolled page."
// Pointer: a click or a tap on Dismiss never puts focus on the heading, and the page does not scroll. When focus came from the
// search box, it goes back there, and the typed text stays (#291 review, probe P3).
// Usage: node docs/reviews/2026-12-23-issue303-live-walk.cjs <PORT>. PLAYWRIGHT points at the playwright package (default: /opt/node-tools/node_modules/playwright).
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const PORT = process.argv[2];
if (!PORT) { console.error('Usage: node docs/reviews/2026-12-23-issue303-live-walk.cjs <PORT>'); process.exit(2); }
const KEY = 'northeastern/computer-science-mscs-sea-8b0d00dbda';
const URL = `http://localhost:${PORT}/${KEY}/planner`;
// The plan of the #304 walk: two terms. The page is long, and it has "Mark CS 5200 completed".
const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [
  { id: 'fall', name: 'Fall 2026', type: 'academic', courses: [{ code: 'CS 5010' }, { code: 'CS 5800' }] },
  { id: 'spring', name: 'Spring 2027', type: 'academic', courses: [{ code: 'CS 5200' }, { code: 'CS 5500' }, { code: 'CS 5600' }] } ] };
const DISMISS = '[aria-label="Dismiss notification"]';
const MARK = '[aria-label="Mark CS 5200 completed"]';
const SEARCH = 'input[aria-label="Search courses, topics, or keywords"]';
const SEARCH_NAME = 'INPUT "Search courses, topics, or keywords"';
let fails = 0;
const check = (ok, text) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${text}`); };
const info = (text) => console.log(`INFO ${text}`);

// In the page: a short name of the focused element.
const focusName = () => {
  const active = document.activeElement;
  if (!active || active === document.body) return 'BODY';
  return `${active.tagName} "${(active.getAttribute('aria-label') || active.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
};
// In the page: where the page heading is. "shown": its box and its focus ring (2 px outline, 2 px offset) are below the sticky
// top bar and above the end of the viewport, and no other element covers the middle of the heading.
const headingView = () => {
  const heading = document.querySelector('main h1');
  const box = heading.getBoundingClientRect();
  const bar = document.querySelector('.topbar').getBoundingClientRect().bottom;
  const middle = document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2);
  const style = getComputedStyle(heading);
  return {
    text: heading.textContent.trim(),
    focused: document.activeElement === heading,
    ring: heading.matches(':focus-visible') && style.outlineStyle === 'solid' && style.outlineWidth === '2px',
    shown: box.top - 4 >= bar && box.bottom + 4 <= innerHeight && heading.contains(middle),
    top: Math.round(box.top), bar: Math.round(bar), tabindex: heading.getAttribute('tabindex'), y: Math.round(scrollY),
  };
};
// The page scrolls smoothly (html { scroll-behavior: smooth }), also when focus scrolls. Wait until scrollY stops for 300 ms.
async function settle(page) {
  let last = -1;
  for (let i = 0; i < 40; i++) {
    const y = await page.evaluate(() => scrollY);
    if (y === last) return;
    last = y;
    await page.waitForTimeout(300);
  }
}

async function open(browser, context) {
  const ctx = await browser.newContext(context);
  await ctx.addInitScript(([key, value]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(`coursesplanner:v2:${key}:plan`, JSON.stringify(value)); sessionStorage.setItem('seeded', '1'); } }, [KEY, plan]);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Keep the walk on this machine.
  await page.route((url) => !['localhost', '127.0.0.1'].includes(url.hostname), (route) => route.abort());
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector(MARK, { timeout: 15000 });
  return { ctx, page, errors };
}

// A keyboard user scrolls to the end of the page, then resets the plan from the Local plan menu in the sticky top bar.
async function keyboard(browser, name, context, how) {
  const { ctx, page, errors } = await open(browser, context);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await settle(page);
  await page.locator('summary[aria-label="Local plan menu"]').focus();
  await page.keyboard.press('Enter');
  for (let i = 0; i < 6 && await page.evaluate(focusName) !== 'BUTTON "Reset local plan"'; i++) await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.textContent === 'Reset the plan', null, { timeout: 5000 });
  await page.keyboard.press('Enter');
  const undo = await page.waitForFunction(() => document.activeElement?.textContent === 'Undo', null, { timeout: 5000 }).then(() => true, () => false);
  await settle(page);
  const before = await page.evaluate(headingView);
  check(undo && !before.shown && before.y > 0, `${name}, ${how}: the reset toast puts focus on Undo (${undo}). The page is scrolled (scrollY ${before.y}), and the heading is off screen (top ${before.top}, top bar ends at ${before.bar})`);
  if (how === 'Enter on Dismiss') {
    await page.keyboard.press('Tab');
    const on = await page.evaluate(focusName);
    check(on === 'BUTTON "Dismiss notification"', `${name}, ${how}: Tab from Undo goes to ${on}`);
    await page.keyboard.press('Enter');
  } else await page.keyboard.press('Escape');
  const gone = await page.waitForSelector(DISMISS, { state: 'detached', timeout: 5000 }).then(() => true, () => false);
  await settle(page);
  const after = await page.evaluate(headingView);
  check(gone && after.focused, `${name}, ${how}: the toast closes (${gone}), and focus is on ${await page.evaluate(focusName)}`);
  check(after.shown && after.ring, `${name}, ${how}: the heading shows (${after.shown}) with its focus ring (${after.ring}). Heading top ${after.top}, top bar ends at ${after.bar}, scrollY ${before.y} -> ${after.y}`);
  await page.keyboard.press('Tab');
  await settle(page);
  const next = await page.evaluate(() => ({ inMain: Boolean(document.activeElement.closest('main')), y: Math.round(scrollY) }));
  check(next.inMain, `${name}, ${how}: the next Tab starts at the heading. It goes to ${await page.evaluate(focusName)} in main (${next.inMain}), scrollY ${after.y} -> ${next.y}`);
  check(errors.length === 0, `${name}, ${how}: page errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  await ctx.close();
}

// A mouse or touch user marks a course completed. The card leaves the board, so focus has no place to go back to.
// With "search box", the user then types in the search box before the click or tap on Dismiss (probe P3).
async function pointer(browser, name, context, press, from) {
  const { ctx, page, errors } = await open(browser, context);
  await page.locator(MARK).evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await settle(page);
  await press(page.locator(MARK));
  await page.waitForSelector(DISMISS, { timeout: 5000 });
  if (from === 'search box') {
    await press(page.locator(SEARCH));
    await page.keyboard.type('algo');
  }
  await settle(page);
  const y0 = await page.evaluate(() => Math.round(scrollY));
  const focus0 = await page.evaluate(focusName);
  await press(page.locator(DISMISS));
  const gone = await page.waitForSelector(DISMISS, { state: 'detached', timeout: 5000 }).then(() => true, () => false);
  await settle(page);
  const after = await page.evaluate(headingView);
  const focus = await page.evaluate(focusName);
  const want = from === 'search box' ? SEARCH_NAME : 'BODY';
  check(gone && focus === want, `${name}, from ${from}: before the press, focus is on ${focus0}. Dismiss closes the toast (${gone}), and focus is on ${focus}`);
  check(after.tabindex === null && !after.focused && after.y === y0, `${name}, from ${from}: the heading did not get focus (tabindex ${after.tabindex}), and the page did not scroll: scrollY ${y0} -> ${after.y}`);
  if (from === 'search box') {
    const value = await page.locator(SEARCH).inputValue();
    check(value === 'algo', `${name}, from ${from}: the search box keeps "${value}"`);
  } else {
    await page.keyboard.press('Tab');
    await settle(page);
    info(`${name}, from ${from}: the next Tab goes to ${await page.evaluate(focusName)}, scrollY ${after.y} -> ${await page.evaluate(() => Math.round(scrollY))}`);
  }
  check(errors.length === 0, `${name}, from ${from}: page errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  console.log(`# #303 live walk, ${new Date().toISOString()}, ${URL}, chromium ${browser.version()}`);
  const narrow = { viewport: { width: 390, height: 844 } };
  const wide = { viewport: { width: 1280, height: 800 } };
  for (const how of ['Escape', 'Enter on Dismiss']) {
    await keyboard(browser, '390x844 keyboard', narrow, how);
    await keyboard(browser, '1280x800 keyboard', wide, how);
  }
  for (const from of ['no place', 'search box']) {
    await pointer(browser, '390x844 touch tap', { ...narrow, hasTouch: true, isMobile: true }, (locator) => locator.tap(), from);
    await pointer(browser, '1280x800 mouse click', wide, (locator) => locator.click(), from);
  }
  await browser.close();
  console.log(fails ? `${fails} FAIL` : 'all PASS');
  process.exit(fails ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
