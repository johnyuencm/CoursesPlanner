// Live walk for #77: a plan backup names its program and catalog edition, on the production runtime.
// Run against `npx vite preview --port <PORT> --strictPort` of a fresh `npm run build`.
// At a narrow size (390 x 844, touch) and a wide size (1280 x 800), on the planner of the default program:
// 1. Keyboard: Enter on Download backup saves a file with catalogKey, edition 2026-2027 and the plan.
// 2. Keyboard: Tab to Restore backup, Enter, choose a backup of the 2025-2026 edition. The plan changes, and a warning toast
//    (alert region, warning style, inside the viewport) says that some rules may have changed. The toast keeps Undo.
// 3. Pointer: Undo puts the earlier plan back.
// 4. Pointer: Restore a backup of another program. The panel refuses it and names that program. The plan stays.
// 5. Pointer: Restore the downloaded file. The toast is the plain polite one, with no warning.
// Usage: node docs/reviews/2026-12-24-issue77-live-walk.cjs <PORT> [screenshot folder].
// PLAYWRIGHT points at the playwright package (default: /opt/node-tools/node_modules/playwright).
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const PORT = process.argv[2];
const SHOTS = process.argv[3];
if (!PORT) { console.error('Usage: node docs/reviews/2026-12-24-issue77-live-walk.cjs <PORT> [screenshot folder]'); process.exit(2); }
const KEY = 'northeastern/computer-science-mscs-sea-8b0d00dbda';
const OTHER = 'northeastern/cybersecurity-ms-429a5fa183';
const URL = `http://localhost:${PORT}/${KEY}/planner`;
const STORE = `coursesplanner:v2:${KEY}:plan`;
const seeded = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [
  { id: 'fall', name: 'Fall 2026', type: 'academic', courses: [{ code: 'CS 5010' }] }] };
const older = { version: 1, completedCourses: ['CS 5800'], waivedCourses: [], completedCredits: { 'CS 5800': 4 }, semesters: [
  { id: 'spring', name: 'Spring 2027', type: 'academic', courses: [{ code: 'CS 5200' }] }] };
const RESTORED = 'Backup restored and saved on this device.';
const WARNING = `${RESTORED} This backup was made for the 2025-2026 catalog. This program uses the 2026-2027 catalog, so some rules may have changed.`;
const REFUSAL = `Backup could not be restored: This backup is for another program (${OTHER}). Open that program, then restore the backup there. Your current plan is unchanged.`;
const ALERT_TOAST = '.announcement [role="alert"] .toast';
const STATUS_TOAST = '.announcement [role="status"] .toast';
const PANEL_STATUS = '.planner-backup p[role="status"]';
let fails = 0;
const check = (ok, text) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${text}`); };
const info = (text) => console.log(`INFO ${text}`);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// In the page: a short name of the focused element.
const focusName = () => {
  const active = document.activeElement;
  if (!active || active === document.body) return 'BODY';
  return `${active.tagName} "${(active.getAttribute('aria-label') || active.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
};
const stored = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), STORE);
const text = (page, selector) => page.evaluate((s) => document.querySelector(s)?.textContent.trim() ?? null, selector);
const restoreButton = (page) => page.locator('.planner-backup button', { hasText: 'Restore backup' });
const choose = (chooser, name, body) => chooser.setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(body) });

async function walk(browser, name, context, pointer) {
  const ctx = await browser.newContext({ ...context, acceptDownloads: true });
  await ctx.addInitScript(([key, value]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(key, JSON.stringify(value)); sessionStorage.setItem('seeded', '1'); } }, [STORE, seeded]);
  const page = await ctx.newPage();
  // Keep file chooser interception on for the whole walk: a listener added with a fast key press can come too late (#353).
  page.on('filechooser', () => {});
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  // Keep the walk on this machine.
  await page.route((url) => !['localhost', '127.0.0.1'].includes(url.hostname), (route) => route.abort());
  await page.goto(URL, { waitUntil: 'networkidle' });
  // Restore backup is on after the plan and the catalog load.
  await page.waitForFunction(() => [...document.querySelectorAll('.planner-backup button')].some((b) => b.textContent.trim() === 'Restore backup' && !b.disabled), null, { timeout: 15000 });

  // 1. Keyboard: Download backup.
  await page.locator('.planner-backup button', { hasText: 'Download backup' }).focus();
  const [download] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  const file = fs.readFileSync(await download.path(), 'utf8');
  const backup = JSON.parse(file);
  check(backup.catalogKey === KEY && backup.edition === '2026-2027', `${name}: the downloaded file names the program and the edition (catalogKey ${backup.catalogKey}, edition ${backup.edition})`);
  const { catalogKey, edition, ...plan } = backup;
  check(same(plan, seeded), `${name}: the downloaded file has the plan on this device`);
  check(await text(page, PANEL_STATUS) === 'Backup downloaded. This is separate from the saved-on-this-device status.', `${name}: the panel says that the backup downloaded`);

  // 2. Keyboard: Tab to Restore backup, Enter, then a backup of the older edition.
  await page.keyboard.press('Tab');
  check(await page.evaluate(focusName) === 'BUTTON "Restore backup"', `${name}: Tab from Download backup goes to Restore backup (${await page.evaluate(focusName)})`);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Enter')]);
  await choose(chooser, 'older-edition.json', JSON.stringify({ ...older, catalogKey: KEY, edition: '2025-2026' }));
  await page.waitForSelector(ALERT_TOAST, { timeout: 5000 }).catch(() => {});
  check(await text(page, `${ALERT_TOAST} span`) === WARNING, `${name}: the warning toast says that some rules may have changed (${await text(page, `${ALERT_TOAST} span`)})`);
  const toast = await page.evaluate((s) => {
    const element = document.querySelector(s);
    if (!element) return null;
    const box = element.getBoundingClientRect();
    return { warning: element.classList.contains('toast-warning'), inside: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight,
      box: `${Math.round(box.left)},${Math.round(box.top)} ${Math.round(box.width)}x${Math.round(box.height)} in ${innerWidth}x${innerHeight}` };
  }, ALERT_TOAST);
  check(toast?.warning === true, `${name}: the toast has the warning style`);
  check(toast?.inside === true, `${name}: the whole toast is inside the viewport (${toast?.box})`);
  check(same(await stored(page), older), `${name}: the restored plan is saved on this device`);
  check(await text(page, PANEL_STATUS) === '', `${name}: the panel status is empty after the restore`);
  // The toast fades in (toast-in, 220 ms). The screenshot waits for the end of the fade.
  if (SHOTS) {
    await page.waitForFunction((s) => document.querySelector(s)?.getAnimations().every((a) => a.playState === 'finished'), ALERT_TOAST, { timeout: 5000 }).catch(() => {});
    await page.screenshot({ path: path.join(SHOTS, `issue77-${name}-warning.png`) });
  }

  // 3. Pointer: Undo.
  const undo = page.locator(`${ALERT_TOAST} .toast-action`, { hasText: 'Undo' });
  check(await undo.count() === 1, `${name}: the warning toast keeps Undo`);
  await (pointer === 'tap' ? undo.tap() : undo.click());
  await page.waitForFunction((s) => document.querySelector(s)?.textContent.includes('Restore undone'), STATUS_TOAST, { timeout: 5000 }).catch(() => {});
  check(same(await stored(page), seeded), `${name}: ${pointer} on Undo puts the earlier plan back (${await text(page, `${STATUS_TOAST} span`)})`);

  // 4. Pointer: a backup of another program.
  const [refused] = await Promise.all([page.waitForEvent('filechooser'), pointer === 'tap' ? restoreButton(page).tap() : restoreButton(page).click()]);
  await choose(refused, 'other-program.json', JSON.stringify({ ...older, catalogKey: OTHER, edition: '2026-2027' }));
  await page.waitForFunction((s) => document.querySelector(s)?.textContent.includes('another program'), PANEL_STATUS, { timeout: 5000 }).catch(() => {});
  check(await text(page, PANEL_STATUS) === REFUSAL, `${name}: the panel refuses the backup of another program and names it (${await text(page, PANEL_STATUS)})`);
  check(same(await stored(page), seeded), `${name}: the plan stays as it was`);
  check(await page.locator(ALERT_TOAST).count() === 0, `${name}: the refusal shows no warning toast`);

  // 5. Pointer: the downloaded file, same program and edition.
  const [plain] = await Promise.all([page.waitForEvent('filechooser'), pointer === 'tap' ? restoreButton(page).tap() : restoreButton(page).click()]);
  await choose(plain, download.suggestedFilename(), file);
  await page.waitForFunction((s) => document.querySelector(s)?.textContent.trim() === 'Backup restored and saved on this device.', `${STATUS_TOAST} span`, { timeout: 5000 }).catch(() => {});
  check(await text(page, `${STATUS_TOAST} span`) === RESTORED, `${name}: the same edition restores with the plain toast (${await text(page, `${STATUS_TOAST} span`)})`);
  check(await page.locator('.announcement .toast-warning').count() === 0, `${name}: the plain toast has no warning style`);
  check(same(await stored(page), seeded) && await text(page, PANEL_STATUS) === '', `${name}: the plan is the downloaded plan, and the panel status is empty`);

  check(errors.length === 0, `${name}: no page errors or console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await ctx.close();
}

(async () => {
  let browser;
  try {
    browser = await chromium.launch();
    info(`chromium ${browser.version()}, ${URL}`);
    await walk(browser, 'narrow', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, 'tap');
    await walk(browser, 'wide', { viewport: { width: 1280, height: 800 } }, 'click');
  } catch (error) {
    console.error(`ERROR ${error.stack || error}`);
    await browser?.close();
    process.exit(2);
  }
  await browser.close();
  console.log(fails ? `${fails} check(s) failed` : 'All checks passed');
  process.exit(fails ? 1 : 0);
})();
