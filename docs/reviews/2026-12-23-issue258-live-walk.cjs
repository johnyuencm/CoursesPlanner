// Live walk for #258: after "Retry loading programs", only a university that failed before the retry says "Still unable".
// The next step ("If this continues, try again later.") shows only then. Run against `npx vite preview --port <PORT> --strictPort`
// of a fresh `npm run build`. A running build cannot lose a program list, so the walk edits the real list answer: it gives a university
// the status that listRoadmapUniversities (lib/roadmap-reader.ts) sends for a lost programs.json.
// tests/roadmap-retry-focus.test.ts makes the same text through the real handler, with a real lost file.
// Usage: node docs/reviews/2026-12-23-issue258-live-walk.cjs <PORT>. PLAYWRIGHT points at the playwright package (default: /opt/node-tools/node_modules/playwright).
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const PORT = process.argv[2];
if (!PORT) { console.error('Usage: node docs/reviews/2026-12-23-issue258-live-walk.cjs <PORT>'); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const EXPLORE = '/northeastern/computer-science-mscs-sea-8b0d00dbda/explore';
const OFFLINE = 'Could not reach the server. Check your connection and retry.';
const LATER = 'If this continues, try again later.';
const RETRY = 'Retry loading programs';
const BUTTON = '.roadmap-selector-error button';
const lost = (name) => `to load programs for ${name}: The program list (programs.json) is missing.`;
let fails = 0;
const check = (ok, text) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${text}`); };

// The reader's status for a lost program list: initialStatus of a crawlable university, then status and discoveryStatus "error".
// Only a crawlable university can lose its list, so the entry is also "supported" and enabled.
const lose = (entry) => Object.assign(entry, { support: 'supported', enabled: true, status: {
  version: 1, universityId: entry.id, status: 'error', discoveryStatus: 'error', queue: [],
  counts: { queued: 0, ready: 0, unsupported: 0, error: 0 }, updatedAt: new Date().toISOString(),
  reason: 'The program list (programs.json) is missing.' } });

// One answer for each list request, in order: the universities that lost their program list, or "drop" for a network error.
// After the last answer, the real server answers.
const ANSWERS = [['northeastern'], ['georgia-tech', 'northeastern'], ['mit'], 'drop'];
// The status line after each step. The list order is region, then priority: MIT 1, Georgia Tech 6, Northeastern 20.
const STEPS = [
  ['first load, Northeastern fails for the first time', `Unable ${lost('Northeastern')} ${RETRY}`],
  ['retry 1, Georgia Tech fails for the first time and Northeastern fails again', `Unable ${lost('Georgia Tech')} Still unable ${lost('Northeastern')} ${LATER} ${RETRY}`],
  ['retry 2, only MIT fails, for the first time', `Unable ${lost('MIT')} ${RETRY}`],
  ['retry 3, the list request does not reach the server', `Still unable to load programs: ${OFFLINE} ${LATER} ${RETRY}`],
  ['retry 4, the real list loads', 'Select a university to browse its ready programs.'],
];

// A keyboard user: the first time, focus goes to the Retry button. After a retry, focus is on the status line, and Tab reaches the button.
async function keyboard(page, step, name) {
  if (step === 1) await page.locator(BUTTON).focus();
  else {
    await page.keyboard.press('Tab');
    const on = await page.evaluate(() => (document.activeElement?.textContent ?? '').trim());
    check(on === RETRY, `${name}: before retry ${step}, Tab from the status line goes to "${on}"`);
  }
  await page.keyboard.press('Enter');
}

const RUNS = [
  { name: '390x844 keyboard', context: { viewport: { width: 390, height: 844 } }, press: keyboard },
  { name: '390x844 touch tap', context: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, press: (page) => page.locator(BUTTON).tap() },
  { name: '1280x800 keyboard', context: { viewport: { width: 1280, height: 800 } }, press: keyboard },
  { name: '1280x800 mouse click', context: { viewport: { width: 1280, height: 800 } }, press: (page) => page.locator(BUTTON).click() },
];

async function walk(browser, { name, context, press }) {
  const ctx = await browser.newContext(context);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Keep the walk on this machine.
  await page.route((url) => !['localhost', '127.0.0.1'].includes(url.hostname), (route) => route.abort());
  let requests = 0;
  await page.route((url) => url.pathname === '/api/roadmaps' && url.search === '', async (route) => {
    const answer = ANSWERS[requests++];
    if (answer === undefined) return route.continue();
    if (answer === 'drop') return route.abort('failed');
    const response = await route.fetch();
    const json = await response.json();
    for (const id of answer) {
      const entry = json.universities.find((item) => item.id === id);
      if (entry) lose(entry); else check(false, `${name}: the real list has no university "${id}"`);
    }
    return route.fulfill({ response, json });
  });
  const text = () => page.evaluate(() => document.querySelector('.roadmap-selector-status')?.textContent.trim().replace(/\s+/g, ' ') ?? '(no status line)');
  await page.goto(BASE + EXPLORE);
  for (const [index, [step, expected]] of STEPS.entries()) {
    const y0 = await page.evaluate(() => scrollY);
    if (index > 0) await press(page, index, name);
    const ok = await page.waitForFunction((want) => document.querySelector('.roadmap-selector-status')?.textContent.trim().replace(/\s+/g, ' ') === want,
      expected, { timeout: 10000 }).then(() => true, () => false);
    check(ok, `${name}: ${step}: the status says "${ok ? expected : await text()}"${ok ? '' : `, not "${expected}"`}`);
    const view = await page.evaluate(() => {
      const active = document.activeElement;
      const box = active.getBoundingClientRect();
      const line = document.querySelector('.roadmap-selector-status');
      return {
        focus: active.id ? `#${active.id}` : active.getAttribute('role') === 'status' && active.closest('.roadmap-selector-status') ? 'status line' : active.tagName,
        inView: box.top >= 0 && box.bottom <= innerHeight,
        pageFits: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        lineFits: !line || line.scrollWidth <= line.clientWidth,
        y: scrollY,
      };
    });
    // A retry that fails again keeps focus on the status line (#220). When the list loads, focus moves to the University select.
    const want = index === 0 ? null : index === STEPS.length - 1 ? '#roadmap-university' : 'status line';
    if (want) check(view.focus === want && view.inView, `${name}: ${step}: focus is on ${view.focus}, in view ${view.inView}, scrollY ${y0} -> ${view.y}`);
    check(view.pageFits && view.lineFits, `${name}: ${step}: no sideways scroll (page ${view.pageFits}, status line ${view.lineFits})`);
  }
  check(requests === ANSWERS.length + 1, `${name}: the page sent ${requests} list requests: the first load and 4 retries`);
  check(errors.length === 0, `${name}: page errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  console.log(`# #258 live walk, ${new Date().toISOString()}, ${BASE}${EXPLORE}, chromium ${browser.version()}`);
  for (const run of RUNS) await walk(browser, run);
  await browser.close();
  console.log(fails ? `${fails} FAIL` : 'all PASS');
  process.exit(fails ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
