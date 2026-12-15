// User-advocate walk for #235. It walks /courses as a student, in every footer state, at 7 widths, mouse and touch.
// Usage (from the repository root, with a build served by wrangler dev):
//   node docs/reviews/2026-12-15-issue235-ux-walk.cjs http://127.0.0.1:3435 [screenshot dir]
// It seeds the plan in LocalStorage, so that the first cards show Completed, Waived, In your plan and Add to Plan.
// Then it sets one course as the target with the keyboard, as a student does. It prints one JSON line per width and mode.
// It prints facts, not a verdict. The review reads the numbers.
const { chromium } = require("playwright");
const [base, shots] = process.argv.slice(2);
if (!base) { console.error("Usage: node docs/reviews/2026-12-15-issue235-ux-walk.cjs <base URL> [screenshot dir]"); process.exit(2); }
const COURSES = "/northeastern/computer-science-mscs-sea-8b0d00dbda/courses";
const WIDTHS = [390, 768, 1024, 1181, 1280, 1366, 1440];

const measure = (page) => page.evaluate(() => [...document.querySelectorAll(".course-card")]
  .filter((card) => card.querySelector(".course-card-footer")?.getClientRects().length)
  .slice(0, 12)
  .map((card) => {
    const box = card.getBoundingClientRect();
    const cs = getComputedStyle(card);
    const left = box.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
    const right = box.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);
    const footer = card.querySelector(".course-card-footer");
    const controls = [...footer.children].map((el) => {
      const r = el.getBoundingClientRect();
      return { text: el.textContent.trim(), tag: el.tagName, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), left: Math.round(r.left - left), past: Math.round(Math.max(left - r.left, r.right - right) * 10) / 10 };
    });
    // Items are centered in their row, so group them by vertical center, not by top.
    const rows = controls.reduce((centers, c) => { const y = c.top + c.h / 2; return centers.some((x) => Math.abs(x - y) < 8) ? centers : [...centers, y]; }, []).length;
    return { code: card.querySelector(".course-code")?.textContent.trim(), contentWidth: Math.round(right - left), cardHeight: Math.round(box.height), footerHeight: Math.round(footer.getBoundingClientRect().height), rows, controls };
  }));

async function walk(browser, width, touch) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: touch, isMobile: false });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}${COURSES}`);
  await page.locator(".course-card-footer").first().waitFor({ timeout: 15000 });
  const codes = await page.$$eval(".course-card .course-code", (els) => els.slice(0, 12).map((e) => e.textContent.trim()));
  // Rotate the first 8 cards through the states. Card 3 becomes the target below.
  const plan = { version: 1, completedCourses: [codes[0], codes[4]], waivedCourses: [codes[1], codes[5]], completedCredits: {},
    semesters: [{ id: "s1", name: "Fall", type: "academic", courses: [{ code: codes[2] }, { code: codes[6] }] }] };
  await page.evaluate((p) => { localStorage.clear(); localStorage.setItem("neu-mscs-planner-plan-v1", JSON.stringify(p)); }, plan);
  await page.reload();
  await page.locator(".course-card-footer").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(500);
  const coarse = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);

  // Keyboard: focus the "Details" button of card 3, then Tab through its footer, as a keyboard student does.
  const card3 = page.locator(".course-card").nth(3);
  await card3.locator(".course-card-footer button").first().focus();
  const order = [];
  for (let i = 0; i < 3; i++) {
    order.push(await page.evaluate(() => {
      const a = document.activeElement; const s = getComputedStyle(a);
      return { text: a.textContent.trim(), inFooter: !!a.closest(".course-card-footer"), outline: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 || s.boxShadow !== "none" };
    }));
    await page.keyboard.press("Tab");
  }
  // Set card 3 as the target with the keyboard. Measure the footer height before and after: a jump moves the next card.
  const beforeH = Math.round((await card3.boundingBox()).height);
  const target = card3.getByRole("button", { name: "Set as target" });
  await target.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const afterH = Math.round((await card3.boundingBox()).height);
  const focusAfter = await page.evaluate(() => ({ tag: document.activeElement.tagName, text: document.activeElement.textContent.trim().slice(0, 40) }));
  const cards = await measure(page);
  const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (shots) await page.locator(".course-grid, .course-card >> xpath=..").first().screenshot({ path: `${shots}/${new URL(base).port}-${width}-${touch ? "touch" : "mouse"}.png` }).catch(() => {});
  await context.close();
  return { width, touch, coarse, overflowX, errors, keyboard: { order, beforeH, afterH, focusAfter }, cards };
}

(async () => {
  const browser = await chromium.launch();
  for (const width of WIDTHS) for (const touch of [false, true]) {
    try { console.log(JSON.stringify(await walk(browser, width, touch))); }
    catch (e) { console.log(JSON.stringify({ width, touch, error: e.message.split("\n")[0] })); }
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(2); });
