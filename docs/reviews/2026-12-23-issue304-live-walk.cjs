// Live walk for #304 fix round 2 (review UA307-1). Run against `npx vite preview --port <PORT> --strictPort` of a fresh `npm run build`.
// Usage: node docs/reviews/2026-12-23-issue304-live-walk.cjs <PORT>. PLAYWRIGHT points at the playwright package (default: /opt/node-tools/node_modules/playwright).
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const PORT = process.argv[2] || '4318';
const KEY = 'northeastern/computer-science-mscs-sea-8b0d00dbda';
const URL = `http://localhost:${PORT}/${KEY}/planner`;
const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [
  { id: 'fall', name: 'Fall 2026', type: 'academic', courses: [{ code: 'CS 5010' }, { code: 'CS 5800' }] },
  { id: 'spring', name: 'Spring 2027', type: 'academic', courses: [{ code: 'CS 5200' }, { code: 'CS 5500' }, { code: 'CS 5600' }] } ] };
const desc = () => { const a = document.activeElement; const col = a.closest && a.closest('.semester-column'); return `${a.tagName} "${(a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 40)}" term=${col ? col.getAttribute('aria-label') : '-'}`; };
let fails = 0;
const check = (ok, text) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${text}`); };

async function open(browser, opts) {
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(([k, p]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(`coursesplanner:v2:${k}:plan`, JSON.stringify(p)); sessionStorage.setItem('seeded', '1'); } }, [KEY, plan]);
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('[aria-label="Mark CS 5500 completed"]', { timeout: 15000 });
  return { ctx, page };
}

(async () => {
  const browser = await chromium.launch();
  const desk = { viewport: { width: 1280, height: 500 } };
  // Keyboard: focus the control, then Enter or Space. A browser sends a click with click count 0.
  for (const [label, key, term] of [['Mark CS 5500 completed', 'Enter', 'Spring 2027'], ['Mark CS 5200 waived', 'Space', 'Spring 2027'], ['Remove CS 5800 from Fall 2026', 'Enter', 'Fall 2026']]) {
    const { ctx, page } = await open(browser, desk);
    const btn = page.locator(`[aria-label="${label}"]`);
    await btn.scrollIntoViewIfNeeded();
    await btn.focus();
    const y0 = await page.evaluate(() => scrollY);
    await page.keyboard.press(key); await page.waitForTimeout(500);
    const now = await page.evaluate(desc);
    const visible = await page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
    const y1 = await page.evaluate(() => scrollY);
    check(now === `BUTTON "Add course" term=${term}` && visible, `1280x500 keyboard ${key} on "${label}": focus ${now}, in view ${visible}, scrollY ${y0} -> ${y1}`);
    await ctx.close();
  }
  // Pointer: a mouse click (desktop) and a tap (touch). scrollY must not change.
  for (const [name, opts, how] of [
    ['1280x500 mouse click', desk, 'click'],
    ['1440x900 mouse click', { viewport: { width: 1440, height: 900 } }, 'click'],
    ['1920x1080 mouse click', { viewport: { width: 1920, height: 1080 } }, 'click'],
    ['390x600 touch tap', { viewport: { width: 390, height: 600 }, hasTouch: true, isMobile: true }, 'tap'],
    ['390x844 touch tap', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, 'tap'],
  ]) {
    const { ctx, page } = await open(browser, opts);
    const btn = page.locator('[aria-label="Mark CS 5200 completed"]');
    await btn.scrollIntoViewIfNeeded();
    const y0 = await page.evaluate(() => scrollY);
    if (how === 'tap') await btn.tap(); else await btn.click();
    await page.waitForTimeout(500);
    const y1 = await page.evaluate(() => scrollY);
    const gone = await page.locator('[aria-label="Mark CS 5200 completed"]').count() === 0;
    check(gone && y1 === y0, `${name} on "Mark CS 5200 completed": card gone ${gone}, scrollY ${y0} -> ${y1} (change ${y1 - y0}), focus ${await page.evaluate(desc)}`);
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? `${fails} FAIL` : 'all PASS');
  process.exit(fails ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
