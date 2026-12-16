// Live proof for #246 on the production runtime. It uses the plan seed of 2026-12-15-issue243-live-proof.cjs, so the first cards
// show all 5 footer states: Completed, Waived, In your plan, Add to Plan and Current target.
// #246: above 1180 px the sidebar (255 px) and the rail (320 px) stay. With 3 card columns, footers wrapped to 3 rows (1280 px: 12 of 18).
// The course grid now has 2 columns up to 1379 px.
// Part 1: 13 widths, each with a mouse and with touch (pointer: coarse). At each width it checks:
//   - the course grid has 3 columns from 1380 px, 2 columns from 621 to 1379 px, and 1 column at 620 px or less;
//   - no card footer has more than 2 rows (the #246 check). The detail gives the rows, the footer heights and the card heights;
//   - with touch, each footer button is at least 44 px high;
//   - each footer control lies inside its card and keeps its label on one line;
//   - no horizontal scroll and no page errors.
// Part 2: each width from 1181 to 1440 px, with a mouse and with touch, in 3 setups. It checks that no card footer has more than 2 rows.
//   - "page font": the font of the page, with no scrollbar. Headless Chromium hides scrollbars.
//   - "page font, 17 px scrollbar": a classic scrollbar takes layout width, but the media query width includes it.
//   - "DejaVu Sans, 17 px scrollbar": the widest local font measured. If the font is not installed, the setup is a SKIP line.
// /courses redirects (308) to the program page below.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// If npm root -g does not hold playwright (some cloud images), set NODE_PATH to the folder that does, for example /opt/node22/lib/node_modules.
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 8795 --ip 127.0.0.1 --inspector-port 9235   (leave it running)
//   3. node docs/reviews/2026-12-16-issue246-live-proof.cjs http://127.0.0.1:8795
//   4. Stop wrangler dev by its process id. Then rm -rf dist .vinext .wrangler .next: the next build fails with ENOTEMPTY otherwise.
// Exit 0: every check passes (SKIP lines included). Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");

const [base] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-16-issue246-live-proof.cjs <base URL, such as http://127.0.0.1:8795>");
  process.exit(2);
}
const CATALOG = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const COURSES = `/${CATALOG}/courses`;
const WIDTHS = [1920, 1440, 1380, 1379, 1366, 1358, 1280, 1181, 1180, 1024, 768, 621, 390];
const SWEEP = { from: 1181, to: 1440 };
const SETUPS = [
  { name: "page font", scrollbar: 0, font: "" },
  { name: "page font, 17 px scrollbar", scrollbar: 17, font: "" },
  { name: "DejaVu Sans, 17 px scrollbar", scrollbar: 17, font: "DejaVu Sans" },
];
const STATES = ["Completed", "Waived", "In your plan", "Add to Plan", "Current target"];
const results = [];
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };
const px = (value) => `${Math.round(value * 10) / 10} px`;
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const expectedColumns = (width) => (width >= 1380 ? 3 : width > 620 ? 2 : 1);

// The course grid, and each card with a visible footer: its footer rows and heights, and each footer control against the content box of its card.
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
  const grid = document.querySelector(".course-grid");
  const cards = [...document.querySelectorAll(".course-card")]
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
          text: control.textContent.trim(), button: control.tagName === "BUTTON", height: rect.height, middle: rect.top + rect.height / 2,
          past: Math.max(left - rect.left, rect.right - right), clipped: control.scrollWidth > control.clientWidth, lines: lines(control),
        };
      });
      // Items are centered in their row, so a row is a group of controls with the same vertical center, not the same top.
      const rows = [];
      for (const control of controls) if (!rows.some((middle) => Math.abs(middle - control.middle) < 8)) rows.push(control.middle);
      return { code: card.querySelector(".course-code")?.textContent.trim() ?? "?", width: box.width, height: box.height, footer: footer.getBoundingClientRect().height, rows: rows.length, controls };
    });
  return {
    columns: getComputedStyle(grid).gridTemplateColumns.split(" ").length, gridHeight: grid.getBoundingClientRect().height, cards,
    overflow: document.documentElement.scrollWidth - window.innerWidth, scrollbar: window.innerWidth - document.documentElement.clientWidth,
  };
});

const rowText = (cards) => {
  const counts = {};
  for (const card of cards) counts[card.rows] = (counts[card.rows] ?? 0) + 1;
  return Object.entries(counts).map(([rows, count]) => `${count} with ${plural(Number(rows), "row")}`).join(", ");
};
// Runs of the same value over consecutive widths: "2 columns at 1181 to 1379 px, 3 columns at 1380 to 1440 px".
const spans = (pairs, name) => {
  const runs = [];
  for (const [width, value] of pairs) {
    const last = runs.at(-1);
    if (last && last.value === value && last.to === width - 1) last.to = width;
    else runs.push({ value, from: width, to: width });
  }
  return runs.map((run) => `${name(run.value)} at ${run.from === run.to ? run.from : `${run.from} to ${run.to}`} px`).join(", ");
};

// The /courses page with the seed. Courses sort by code, so the seed does not move the cards.
async function openSeeded(context) {
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  // Keep the check on this machine: no request leaves the host of the base URL.
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}${COURSES}`);
  await page.locator(".course-card-footer").first().waitFor({ timeout: 15000 });
  const codes = await page.$$eval(".course-card .course-code", (elements) => elements.slice(0, 12).map((element) => element.textContent.trim()));
  // The seed of 2026-12-15-issue243-live-proof.cjs: card 8 is the current target.
  const plan = { version: 1, completedCourses: [codes[0], codes[4]], waivedCourses: [codes[1], codes[5]], completedCredits: {},
    semesters: [{ id: "s1", name: "Fall", type: "academic", courses: [{ code: codes[2] }, { code: codes[6] }] }] };
  await page.evaluate(([catalog, seed, target]) => {
    localStorage.clear();
    localStorage.setItem(`coursesplanner:v2:${catalog}:plan`, JSON.stringify(seed));
    localStorage.setItem(`coursesplanner:v2:${catalog}:course-target`, target);
  }, [CATALOG, plan, codes[7]]);
  await page.reload();
  await page.locator(".course-card-footer").first().waitFor({ timeout: 15000 });
  // The provider reads the seed in an effect. A failed seed is a FAIL line in part 1, not a stop.
  await page.locator(".course-card-footer", { hasText: "Current target" }).first().waitFor({ timeout: 15000 }).catch(() => {});
  return { page, pageErrors };
}

async function fixedWidth(browser, width, touch) {
  const label = `/courses at ${width} px, ${touch ? "touch" : "mouse"}`;
  const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 800 }, hasTouch: touch });
  try {
    const { page, pageErrors } = await openSeeded(context);
    if (touch) check(`${label}: touch emulation gives pointer: coarse`, await page.evaluate(() => matchMedia("(pointer: coarse)").matches));
    const { columns, gridHeight, cards, overflow } = await measure(page);
    const controls = cards.flatMap((card) => card.controls.map((control) => ({ ...control, code: card.code })));
    const shown = STATES.filter((state) => controls.some((control) => control.text === state));
    check(`${label}: the seed shows all 5 footer states`, shown.length === STATES.length, `shows ${shown.join(", ") || "none"}`);
    const wanted = expectedColumns(width);
    check(`${label}: the course grid has ${plural(wanted, "column")}`, columns === wanted,
      `${plural(columns, "column")}, cards ${px(cards[0]?.width ?? 0)} wide, ${cards.length} cards in a grid ${px(gridHeight)} high`);
    const tall = cards.filter((card) => card.rows > 2);
    const heights = cards.map((card) => card.height);
    check(`${label}: no card footer has more than 2 rows`, cards.length > 0 && tall.length === 0,
      `${cards.length} footers: ${rowText(cards)}; footers up to ${px(Math.max(...cards.map((card) => card.footer)))} high; cards ${px(Math.min(...heights))} to ${px(Math.max(...heights))} high`
      + (tall.length ? `; more than 2 rows: ${tall.slice(0, 4).map((card) => card.code).join(", ")}` : ""));
    if (touch) {
      const buttons = controls.filter((control) => control.button);
      const small = buttons.filter((control) => control.height < 43.5);
      check(`${label}: each footer button is at least 44 px high`, buttons.length > 0 && small.length === 0,
        `${small.length} of ${buttons.length} under 44 px${small.length ? `: ${small.slice(0, 3).map((control) => `${control.code} "${control.text}" ${px(control.height)}`).join("; ")}` : ""}`);
    }
    const bad = controls.filter((control) => control.past > 0.5 || control.clipped || control.lines > 1);
    check(`${label}: each footer control lies inside its card and keeps its label on one line`, controls.length > 0 && bad.length === 0,
      `${bad.length} of ${controls.length} out, clipped or wrapped${bad.length ? `: ${bad.slice(0, 3).map((control) => `${control.code} "${control.text}" ${px(Math.max(0, control.past))} out, ${plural(control.lines, "line")}`).join("; ")}` : ""}`);
    check(`${label}: no horizontal scroll`, overflow <= 0, `${overflow} px`);
    check(`${label}: no page errors`, pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
  } finally {
    await context.close();
  }
}

async function sweep(setup, touch) {
  const label = `/courses from ${SWEEP.from} to ${SWEEP.to} px, ${touch ? "touch" : "mouse"}, ${setup.name}`;
  // Headless Chromium hides scrollbars with a default flag. Without it, ::-webkit-scrollbar sets a classic scrollbar of a known width.
  const browser = await chromium.launch(setup.scrollbar ? { ignoreDefaultArgs: ["--hide-scrollbars"] } : {});
  try {
    const context = await browser.newContext({ viewport: { width: SWEEP.from, height: 800 }, hasTouch: touch });
    const { page } = await openSeeded(context);
    if (setup.font) {
      // A missing font falls back to a generic family, so its text has the width of the fallback.
      const installed = await page.evaluate((font) => {
        const context2d = document.createElement("canvas").getContext("2d");
        const width = (family) => { context2d.font = `16px ${family}`; return context2d.measureText("Set as target Add to Plan Completed").width; };
        return ["monospace", "serif"].some((fallback) => width(`"${font}", ${fallback}`) !== width(fallback));
      }, setup.font);
      if (!installed) { results.push(`SKIP ${label}: ${setup.font} is not installed`); return; }
      await page.addStyleTag({ content: `* { font-family: "${setup.font}" !important; }` });
    }
    if (setup.scrollbar) await page.addStyleTag({ content: `::-webkit-scrollbar { width: ${setup.scrollbar}px; }` });
    const columns = [];
    const tall = [];
    const bars = new Set();
    let most = 0;
    for (let width = SWEEP.from; width <= SWEEP.to; width++) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const state = await measure(page);
      const rows = Math.max(...state.cards.map((card) => card.rows));
      bars.add(state.scrollbar);
      columns.push([width, state.columns]);
      most = Math.max(most, rows);
      if (rows > 2) tall.push([width, rows]);
    }
    check(`${label}: the scrollbar is ${setup.scrollbar} px wide`, bars.size === 1 && bars.has(setup.scrollbar), `${[...bars].join(", ")} px`);
    check(`${label}: no card footer has more than 2 rows`, tall.length === 0,
      `${SWEEP.to - SWEEP.from + 1} widths: ${spans(columns, (count) => plural(count, "column"))}; at most ${plural(most, "row")}`
      + (tall.length ? `; ${spans(tall, (rows) => `${rows} rows`)}` : ""));
  } finally {
    await browser.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  for (const width of WIDTHS) {
    for (const touch of [false, true]) {
      // One width that cannot run is a FAIL line, not the end of the run.
      await fixedWidth(browser, width, touch).catch((error) => check(`/courses at ${width} px, ${touch ? "touch" : "mouse"}: the check runs`, false, error.message.split("\n")[0]));
    }
  }
  await browser.close();
  for (const setup of SETUPS) {
    for (const touch of [false, true]) {
      await sweep(setup, touch).catch((error) => check(`/courses sweep, ${touch ? "touch" : "mouse"}, ${setup.name}: the check runs`, false, error.message.split("\n")[0]));
    }
  }
  console.log(results.join("\n"));
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  const skipped = results.filter((line) => line.startsWith("SKIP")).length;
  console.log(`${results.length - failed - skipped} PASS, ${failed} FAIL, ${skipped} SKIP`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
