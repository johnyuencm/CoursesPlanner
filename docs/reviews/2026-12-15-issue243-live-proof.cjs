// Live proof for #243 on the production runtime. Adapted from 2026-12-15-issue235-live-proof.cjs, with the plan seed of 2026-12-15-issue235-ux-walk.cjs.
// On /courses, it seeds the plan in LocalStorage, so that the first cards show Completed, Waived, In your plan, Add to Plan and Current target.
// It runs at 15 widths (the widths of the #235 proof), each with a mouse and with touch (pointer: coarse). At each width it checks:
//   - the #235 checks, now in all 5 footer states: each footer control lies inside its card and keeps its label on one line (L4);
//   - each footer row starts at the left edge and packs its controls one gap apart, so a wrapped footer reads left to right (L1);
//   - after "Set as target" with the keyboard, focus stays on the pressed control in its card, and the next Tab goes to the next card (M1);
//   - the pressed control is a button named "Current target" and marked unavailable (aria-disabled) for a screen reader (M1);
//   - the press keeps the width of each target control and the height of each card, so the footer does not reflow (L3).
// It presses "Set as target" on 4 cards: Add to Plan, Completed, Waived and In your plan. Each press also gives the old target card "Set as target" back.
// The Tab check also passes on the base: there, focus goes to BODY, but Chromium starts the next Tab at the place of the removed control.
// So the Tab check only guards the head: the "Current target" button stays in the Tab order and sends Tab on to the next card.
// /courses redirects (308) to the program page below.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3243 --ip 127.0.0.1 --inspector-port 9243   (leave it running)
//   3. node docs/reviews/2026-12-15-issue243-live-proof.cjs http://127.0.0.1:3243 [screenshot dir]
//   4. Stop wrangler dev by its process id. Then rm -rf dist .vinext .wrangler .next: the next build fails with ENOTEMPTY otherwise.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");

const [base, shots] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-15-issue243-live-proof.cjs <base URL, such as http://127.0.0.1:3243> [screenshot dir]");
  process.exit(2);
}
const CATALOG = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const COURSES = `/${CATALOG}/courses`;
const WIDTHS = [1920, 1440, 1366, 1280, 1181, 1180, 1024, 861, 860, 768, 621, 620, 390, 360, 320];
const STATES = ["Completed", "Waived", "In your plan", "Add to Plan", "Current target"];
// The cards that get "Set as target", by their index in the seed: Add to Plan, Completed, Waived, In your plan.
const PRESSES = [3, 0, 1, 2];
const results = [];
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };
const px = (value) => `${Math.round(value * 10) / 10} px`;

// Each card with a visible footer: its code and height, and each footer control against the content box of its card.
const measure = (page) => page.evaluate(() => {
  // The number of line boxes that the text of an element uses. The icon is not text, so it does not count.
  const lines = (element) => {
    const tops = new Set();
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) if (rect.width > 0) tops.add(Math.round(rect.top));
    }
    return tops.size;
  };
  return [...document.querySelectorAll(".course-card")]
    .filter((card) => card.querySelector(".course-card-footer")?.getClientRects().length)
    .map((card) => {
      const box = card.getBoundingClientRect();
      const style = getComputedStyle(card);
      const left = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
      const right = box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
      const footer = card.querySelector(".course-card-footer");
      const controls = [...footer.children].map((control) => {
        const rect = control.getBoundingClientRect();
        // past: how far the control reaches out of the content box of its card. clipped: the text is wider than the control.
        return {
          text: control.textContent.trim(), left: rect.left - left, right: rect.right - left, width: rect.width, middle: rect.top + rect.height / 2,
          past: Math.max(left - rect.left, rect.right - right), clipped: control.scrollWidth > control.clientWidth, lines: lines(control),
        };
      });
      return { code: card.querySelector(".course-code")?.textContent.trim() ?? "?", height: box.height, gap: parseFloat(getComputedStyle(footer).columnGap) || 0, controls };
    });
});

// The rows of a footer, top to bottom, each one left to right. Items are centered in their row, so group them by vertical center, not by top.
const rowsOf = (card) => {
  const rows = [];
  for (const control of card.controls) {
    const row = rows.find((items) => Math.abs(items[0].middle - control.middle) < 8);
    if (row) row.push(control);
    else rows.push([control]);
  }
  return rows.sort((a, b) => a[0].middle - b[0].middle).map((row) => row.sort((a, b) => a.left - b.left));
};

// "Set as target" with the keyboard on the card of one code, as a keyboard student does. It returns what changed.
async function press(page, code) {
  const card = await page.evaluateHandle((wanted) => [...document.querySelectorAll(".course-card")].find((item) => item.querySelector(".course-code")?.textContent.trim() === wanted), code);
  // The target control is the last control of the footer, on the base and on the head.
  const control = await card.evaluateHandle((item) => item.querySelector(".course-card-footer").lastElementChild);
  const label = await control.evaluate((element) => element.textContent.trim());
  if (label !== "Set as target") throw new Error(`${code} shows "${label}", not "Set as target"`);
  const before = await measure(page);
  await control.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction((item) => item.querySelector(".course-card-footer").lastElementChild.textContent.trim() === "Current target", card, { timeout: 5000 });
  const after = await measure(page);
  const focus = await page.evaluate(([item, pressed]) => {
    const active = document.activeElement;
    return { same: active === pressed, inCard: item.contains(active), active: `${active.tagName} "${active.textContent.trim().slice(0, 30)}"` };
  }, [card, control]);
  // What a screen reader gets: one button named "Current target", marked unavailable, in the pressed card.
  // The other label is hidden CSS text, so each other card still names its button "Set as target" exactly.
  const current = page.locator(".course-card").getByRole("button", { name: "Current target", exact: true });
  const named = await current.count();
  const unavailable = named === 1 && (await current.getAttribute("aria-disabled")) === "true" && (await current.evaluate((element, item) => item.contains(element), card));
  const others = await page.locator(".course-card").getByRole("button", { name: "Set as target", exact: true }).count();
  // The next Tab: a keyboard student goes on to the next card, not back to the top of the page.
  await page.keyboard.press("Tab");
  const next = await page.evaluate((item) => {
    const cards = [...document.querySelectorAll(".course-card")];
    const active = document.activeElement;
    return { from: cards.indexOf(item), to: cards.indexOf(active.closest(".course-card")), active: `${active.tagName} "${active.textContent.trim().slice(0, 30)}"` };
  }, card);
  // Each card keeps its height, and each target control (the last footer control) keeps its width.
  const moved = before.flatMap((old) => {
    const now = after.find((item) => item.code === old.code);
    if (!now) return [`${old.code} is gone`];
    const [was, is] = [old.controls.at(-1), now.controls.at(-1)];
    return [
      ...(Math.abs(now.height - old.height) > 0.5 ? [`${old.code} card ${px(old.height)} to ${px(now.height)}`] : []),
      ...(Math.abs(is.width - was.width) > 0.5 ? [`${old.code} "${was.text}" ${px(was.width)} to "${is.text}" ${px(is.width)}`] : []),
    ];
  });
  return { code, focus, named, unavailable, others, cards: after.length, next, moved };
}

async function coursesPage(browser, width, touch) {
  const label = `/courses at ${width} px, ${touch ? "touch" : "mouse"}`;
  const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 800 }, hasTouch: touch });
  try {
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    // Keep the check on this machine: no request leaves the host of the base URL.
    await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
    await page.goto(`${base}${COURSES}`);
    await page.locator(".course-card-footer").first().waitFor({ timeout: 15000 });
    const codes = await page.$$eval(".course-card .course-code", (elements) => elements.slice(0, 12).map((element) => element.textContent.trim()));
    // The seed of 2026-12-15-issue235-ux-walk.cjs, plus card 7 as the current target. Courses sort by code, so the seed does not move the cards.
    const plan = { version: 1, completedCourses: [codes[0], codes[4]], waivedCourses: [codes[1], codes[5]], completedCredits: {},
      semesters: [{ id: "s1", name: "Fall", type: "academic", courses: [{ code: codes[2] }, { code: codes[6] }] }] };
    await page.evaluate(([catalog, seed, target]) => {
      localStorage.clear();
      localStorage.setItem(`coursesplanner:v2:${catalog}:plan`, JSON.stringify(seed));
      localStorage.setItem(`coursesplanner:v2:${catalog}:course-target`, target);
    }, [CATALOG, plan, codes[7]]);
    await page.reload();
    await page.locator(".course-card-footer").first().waitFor({ timeout: 15000 });
    // The provider reads the seed in an effect. A failed seed is a FAIL line below, not a stop.
    await page.locator(".course-card-footer", { hasText: "Current target" }).first().waitFor({ timeout: 15000 }).catch(() => {});
    if (touch) check(`${label}: touch emulation gives pointer: coarse`, await page.evaluate(() => matchMedia("(pointer: coarse)").matches));

    const cards = await measure(page);
    const controls = cards.flatMap((card) => card.controls.map((control) => ({ ...control, code: card.code })));
    const named = (list) => list.slice(0, 3).map((entry) => `${entry.code} "${entry.text}" ${px(Math.max(0, entry.past))} out, ${entry.lines} lines`).join("; ");
    const reach = (list) => list.length ? px(Math.max(0, ...list.map((entry) => entry.past))) : "none";

    const shown = STATES.filter((state) => controls.some((control) => control.text === state));
    check(`${label}: the seed shows all 5 footer states`, shown.length === STATES.length, `shows ${shown.join(", ") || "none"}`);
    const targets = controls.filter((control) => control.text === "Set as target" || control.text === "Current target");
    const badTargets = targets.filter((control) => control.past > 0.5 || control.clipped);
    check(`${label}: each "Set as target" and "Current target" control lies inside its card and shows its whole text`, targets.length > 0 && badTargets.length === 0,
      `${badTargets.length} of ${targets.length} out or clipped, most reach ${reach(targets)} past the content edge${badTargets.length ? `: ${named(badTargets)}` : ""}`);
    const outside = controls.filter((control) => control.past > 0.5 || control.clipped);
    check(`${label}: each control of each card footer lies inside its card`, cards.length > 0 && outside.length === 0,
      `${cards.length} cards, ${outside.length} of ${controls.length} controls out or clipped${outside.length ? `: ${named(outside)}` : ""}`);
    // A label that wraps word by word ("Set / as / target") shows its text, but the row is too narrow for it.
    const wrapped = controls.filter((control) => control.lines > 1);
    check(`${label}: each footer control keeps its label on one line`, controls.length > 0 && wrapped.length === 0,
      `${wrapped.length} of ${controls.length} labels on more than one line${wrapped.length ? `: ${named(wrapped)}` : ""}`);

    // L1: a row that spreads its controls (space-between) sends the eye to the far right, then back to the left on the next row.
    const rowCounts = {};
    const spread = cards.flatMap((card) => {
      const rows = rowsOf(card);
      rowCounts[rows.length] = (rowCounts[rows.length] ?? 0) + 1;
      return rows.flatMap((row, index) => row.flatMap((control, at) => {
        const start = at === 0 ? 0 : row[at - 1].right + card.gap;
        return Math.abs(control.left - start) > 1 ? [`${card.code} row ${index + 1} "${control.text}" starts ${px(control.left - start)} from its place`] : [];
      }));
    });
    const rowText = Object.entries(rowCounts).map(([rows, count]) => `${count} with ${rows} ${rows === "1" ? "row" : "rows"}`).join(", ");
    check(`${label}: each footer row starts at the left edge and packs its controls one gap apart`, cards.length > 0 && spread.length === 0,
      `${cards.length} footers: ${rowText}; ${spread.length} controls out of place${spread.length ? `: ${spread.slice(0, 3).join("; ")}` : ""}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${label}: no horizontal scroll`, overflow <= 0, `${overflow} px`);
    // The page scrolls smoothly (html { scroll-behavior: smooth }), so scroll at once, or the screenshot shows the top of the page.
    const shoot = async (step) => {
      if (!shots) return;
      await page.locator(".course-card-footer").first().evaluate((footer) => footer.scrollIntoView({ block: "center", behavior: "instant" }));
      await page.screenshot({ path: `${shots}/courses-${width}-${touch ? "touch" : "mouse"}-${step}.png` });
    };
    await shoot("before");

    const presses = [];
    for (const index of PRESSES) presses.push(await press(page, codes[index]));
    await shoot("after");
    const lost = presses.filter((entry) => !entry.focus.same || !entry.focus.inCard);
    check(`${label}: after "Set as target" with the keyboard, focus stays on the pressed control in its card`, lost.length === 0,
      `${presses.length - lost.length} of ${presses.length} presses${lost.length ? `; focus on ${lost.map((entry) => `${entry.code}: ${entry.focus.active}`).join("; ")}` : ""}`);
    const jumped = presses.filter((entry) => entry.next.to !== entry.next.from + 1);
    check(`${label}: after the press, the next Tab goes to the next card`, jumped.length === 0,
      `${presses.length - jumped.length} of ${presses.length} presses${jumped.length ? `; Tab went to ${jumped.map((entry) => `${entry.code}: ${entry.next.active}`).join("; ")}` : ""}`);
    const unnamed = presses.filter((entry) => !entry.unavailable || entry.others !== entry.cards - 1);
    check(`${label}: a screen reader gets one "Current target" button, marked unavailable, and "Set as target" on each other card`, unnamed.length === 0,
      unnamed.length ? unnamed.map((entry) => `${entry.code}: ${entry.named} "Current target" buttons, ${entry.others} of ${entry.cards - 1} "Set as target" buttons`).join("; ") : `${presses.length} presses`);
    const moved = presses.flatMap((entry) => entry.moved);
    check(`${label}: the press keeps each target control width and each card height`, moved.length === 0,
      `${presses.length} presses${moved.length ? `, ${moved.length} changes: ${moved.slice(0, 3).join("; ")}` : ", no change"}`);
    check(`${label}: no page errors`, pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  for (const width of WIDTHS) {
    for (const touch of [false, true]) {
      // One width that cannot run is a FAIL line, not the end of the run.
      await coursesPage(browser, width, touch).catch((error) => check(`/courses at ${width} px, ${touch ? "touch" : "mouse"}: the check runs`, false, error.message.split("\n")[0]));
    }
  }
  await browser.close();
  console.log(results.join("\n"));
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
