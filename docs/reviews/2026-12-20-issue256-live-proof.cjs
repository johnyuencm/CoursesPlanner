// Live proof for #256 on the production runtime: on /courses, the explorer toolbar and the course grid fit inside .page-main.
// .page-main is a grid with one auto column. The column grows to the min-content width of the toolbar, and the course grid gets the same width.
// #256: the filter row (.filter-bottom-row) did not wrap. At 1181 px with DejaVu Sans and a 17 px scrollbar, the row needed 523.4 px:
//   the Area filter (318.4 px), the 16 px gap and the sort control (189 px). .page-main is 516.3 px, so the toolbar and the grid were 7.1 px wider.
// With a filter on, "Clear filters (1)" makes the row wider: on the base, 38.2 px past .page-main at 1181 px with the page font.
// At 320 px, the Area filter (its label and its select on one line) was 6 px wider than .page-main, and 22.4 px wider with DejaVu Sans.
// It uses 3 setups, each with no filter and with one filter on ("No prereqs", so "Clear filters (1)" shows):
//   - "page font": the font of the page, with no scrollbar. Headless Chromium hides scrollbars.
//   - "page font, 17 px scrollbar": a classic scrollbar takes layout width, but the media query width includes it.
//   - "DejaVu Sans, 17 px scrollbar": the widest local font measured in #246. This setup has the #256 case.
//     If the font is not installed, the setup is a SKIP line, the proof prints a WARNING line and it exits 3.
// Part 1: 1181, 1380, 1600 and 390 px, with a mouse and with touch (pointer: coarse). At each width it checks:
//   - the toolbar, each element in the toolbar and the course grid end inside .page-main. The detail gives the widths, the toolbar height
//     and the lines of the filter row;
//   - the page does not scroll sideways;
//   - at 1380 and 1600 px with no filter, the filter row has 1 line. This guards ".filter-bottom-row > .switch-row { flex: 1 1 0; }".
// Part 2: each width from 320 to 1920 px, with a mouse. It checks the same fit, and that the scrollbar has the width of the setup.
// Part 3: 320 px, with a mouse and no filter. It adds an Area option that is longer than any real area name, then checks the same fit.
//   This guards the 620 px rules ".explorer-toolbar { container-type: inline-size; }" and ".sort-select select { max-width: 100cqi; }": a select is never wider than the toolbar.
// /courses redirects (308) to the program page below.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// If npm root -g does not hold playwright (some cloud images), set NODE_PATH to the folder that does, for example /opt/node22/lib/node_modules.
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3256 --ip 127.0.0.1 --inspector-port 9256   (leave it running)
//   3. node docs/reviews/2026-12-20-issue256-live-proof.cjs http://127.0.0.1:3256
//   4. Stop wrangler dev by its process id. Then rm -rf dist .vinext .wrangler .next: the next build fails with ENOTEMPTY otherwise.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
// Exit 3: no check failed, but DejaVu Sans is not installed, so the run did not check the #256 case.
const { chromium } = require("playwright");

const [base] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-20-issue256-live-proof.cjs <base URL, such as http://127.0.0.1:3256>");
  process.exit(2);
}
const COURSES = "/northeastern/computer-science-mscs-sea-8b0d00dbda/courses";
const WIDTHS = [1181, 1380, 1600, 390];
// With no filter, the filter row has 1 line at these widths (the filters, then the sort control).
const ONE_LINE_WIDTHS = [1380, 1600];
const SWEEP = { from: 320, to: 1920 };
const SETUPS = [
  { name: "page font", scrollbar: 0, font: "" },
  { name: "page font, 17 px scrollbar", scrollbar: 17, font: "" },
  { name: "DejaVu Sans, 17 px scrollbar", scrollbar: 17, font: "DejaVu Sans" },
];
const ISSUE_SETUP = SETUPS[2];
// Wider than .page-main at 320 px in each setup (296 px). The widest real area name gives a 279 px select with DejaVu Sans.
const LONG_OPTION = "Long area name ".repeat(8).trim();
// "No prereqs" keeps 67 of the 96 courses, so the page stays taller than the window and the scrollbar stays.
const FILTER = "No prereqs";
const results = [];
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };
const px = (value) => `${Math.round(value * 10) / 10} px`;

// How far the toolbar, the element in it that reaches out most and the course grid go past .page-main (0 or less: inside).
const measure = (page) => page.evaluate(() => {
  const main = document.querySelector(".page-main").getBoundingClientRect();
  const toolbar = document.querySelector(".explorer-toolbar");
  const grid = document.querySelector(".course-grid");
  const past = (box) => Math.max(box.right - main.right, main.left - box.left);
  const name = (element) => {
    const text = element.getAttribute("aria-label") ?? (element.tagName === "SELECT" ? element.selectedOptions[0]?.textContent : element.textContent);
    return `${element.tagName.toLowerCase()} "${(text ?? "").trim().replace(/\s+/g, " ").slice(0, 30)}"`;
  };
  // An element with no box (an option of a select) has no place on the page, so it does not count.
  // .sr-only text is clipped to nothing, and its "left: 0" follows its containing block, not the toolbar. So it does not count either.
  const boxes = [...toolbar.querySelectorAll("*:not(.sr-only)")].map((element) => element.getBoundingClientRect()).filter((box) => box.width && box.height);
  // The FAIL detail names the control that reaches out most. Each row of the toolbar is as wide as the toolbar, so a row says nothing.
  let worst = { past: -Infinity, name: "" };
  for (const element of toolbar.querySelectorAll("input, select, button")) {
    const box = element.getBoundingClientRect();
    if (box.width && box.height && past(box) > worst.past) worst = { past: past(box), name: name(element) };
  }
  // The flex lines of the filter row: its items have align-items: center, so the items of one line share a vertical center.
  const middles = [];
  for (const item of document.querySelector(".filter-bottom-row").children) {
    const box = item.getBoundingClientRect();
    if (!middles.some((middle) => Math.abs(middle - (box.top + box.height / 2)) < 8)) middles.push(box.top + box.height / 2);
  }
  const box = toolbar.getBoundingClientRect();
  return {
    main: main.width, toolbar: box.width, height: box.height, grid: grid.getBoundingClientRect().width, lines: middles.length, worst,
    past: Math.max(past(box), ...boxes.map(past), past(grid.getBoundingClientRect())),
    overflow: document.documentElement.scrollWidth - window.innerWidth, scrollbar: window.innerWidth - document.documentElement.clientWidth,
  };
});

const fitText = (state) => `.page-main ${px(state.main)}, toolbar ${px(state.toolbar)} wide and ${px(state.height)} high, grid ${px(state.grid)}, `
  + `filter row ${state.lines} ${state.lines === 1 ? "line" : "lines"}${state.worst.past > 0.5 ? `; ${state.worst.name} ends ${px(state.worst.past)} past .page-main` : ""}`;

// Runs of consecutive widths: "320 to 331 px (up to 6 px), 1181 px (up to 7.1 px)".
const spans = (pairs) => {
  const runs = [];
  for (const [width, value] of pairs) {
    const last = runs.at(-1);
    if (last && last.to === width - 1) { last.to = width; last.most = Math.max(last.most, value); } else runs.push({ from: width, to: width, most: value });
  }
  return runs.map((run) => `${run.from === run.to ? run.from : `${run.from} to ${run.to}`} px (up to ${px(run.most)})`).join(", ");
};

// /courses in one setup, with or without the filter. Returns null when the font of the setup is not installed.
async function open(browser, setup, filter, touch) {
  const context = await browser.newContext({ viewport: { width: 1181, height: 800 }, hasTouch: touch });
  const page = await context.newPage();
  // Keep the check on this machine: no request leaves the host of the base URL.
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}${COURSES}`);
  await page.locator(".course-card").first().waitFor({ timeout: 15000 });
  if (setup.font) {
    // A missing font falls back to a generic family, so its text has the width of the fallback.
    const installed = await page.evaluate((font) => {
      const context2d = document.createElement("canvas").getContext("2d");
      const width = (family) => { context2d.font = `16px ${family}`; return context2d.measureText("Filter by category Unlocks, high to low").width; };
      return ["monospace", "serif"].some((fallback) => width(`"${font}", ${fallback}`) !== width(fallback));
    }, setup.font);
    if (!installed) { await context.close(); return null; }
    await page.addStyleTag({ content: `* { font-family: "${setup.font}" !important; }` });
  }
  if (setup.scrollbar) await page.addStyleTag({ content: `::-webkit-scrollbar { width: ${setup.scrollbar}px; }` });
  if (filter) {
    await page.getByRole("button", { name: FILTER, exact: true }).click();
    await page.getByRole("button", { name: "Clear filters (1)" }).waitFor({ timeout: 15000 });
  }
  return { context, page };
}

async function resize(page, width) {
  await page.setViewportSize({ width, height: width < 500 ? 844 : 800 });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
}

async function fixedWidths(browser, setup, filter, touch) {
  const label = (width) => `/courses at ${width} px, ${touch ? "touch" : "mouse"}, ${setup.name}, ${filter ? "1 filter on" : "no filter"}`;
  const opened = await open(browser, setup, filter, touch);
  if (!opened) { results.push(`SKIP ${label(WIDTHS.join(", "))}: ${setup.font} is not installed`); return; }
  try {
    if (touch) check(`${label(WIDTHS[0])}: touch emulation gives pointer: coarse`, await opened.page.evaluate(() => matchMedia("(pointer: coarse)").matches));
    for (const width of WIDTHS) {
      await resize(opened.page, width);
      const state = await measure(opened.page);
      check(`${label(width)}: the toolbar and the course grid fit inside .page-main`, state.past <= 0.5, fitText(state));
      check(`${label(width)}: no horizontal scroll`, state.overflow <= 0, `${state.overflow} px`);
      // The sort control fits next to the widest filter here. Without ".filter-bottom-row > .switch-row { flex: 1 1 0; }", it goes to a second line.
      if (!filter && ONE_LINE_WIDTHS.includes(width)) check(`${label(width)}: the filter row has 1 line`, state.lines === 1, fitText(state));
    }
  } finally {
    await opened.context.close();
  }
}

async function sweep(browser, setup, filter) {
  const label = `/courses from ${SWEEP.from} to ${SWEEP.to} px, mouse, ${setup.name}, ${filter ? "1 filter on" : "no filter"}`;
  const opened = await open(browser, setup, filter, false);
  if (!opened) { results.push(`SKIP ${label}: ${setup.font} is not installed`); return; }
  try {
    const past = [];
    const bars = new Set();
    for (let width = SWEEP.from; width <= SWEEP.to; width++) {
      await resize(opened.page, width);
      const state = await measure(opened.page);
      bars.add(state.scrollbar);
      if (state.past > 0.5) past.push([width, state.past]);
    }
    check(`${label}: the scrollbar is ${setup.scrollbar} px wide`, bars.size === 1 && bars.has(setup.scrollbar), `${[...bars].join(", ")} px`);
    check(`${label}: the toolbar and the course grid fit inside .page-main`, past.length === 0,
      `${SWEEP.to - SWEEP.from + 1} widths${past.length ? `; past .page-main at ${spans(past)}` : ""}`);
  } finally {
    await opened.context.close();
  }
}

// Part 3: an Area option that is longer than any real area name, at 320 px. The toolbar must still fit.
async function longOption(browser, setup) {
  const label = `/courses at 320 px, mouse, ${setup.name}, no filter, an Area option of ${LONG_OPTION.length} characters`;
  const opened = await open(browser, setup, false, false);
  if (!opened) { results.push(`SKIP ${label}: ${setup.font} is not installed`); return; }
  try {
    await opened.page.locator('select[aria-label="Breadth area"]').evaluate((select, text) => select.add(new Option(text)), LONG_OPTION);
    await resize(opened.page, 320);
    const state = await measure(opened.page);
    check(`${label}: the toolbar and the course grid fit inside .page-main`, state.past <= 0.5, fitText(state));
  } finally {
    await opened.context.close();
  }
}

(async () => {
  for (const setup of SETUPS) {
    // Headless Chromium hides scrollbars with a default flag. Without it, ::-webkit-scrollbar sets a classic scrollbar of a known width.
    const browser = await chromium.launch(setup.scrollbar ? { ignoreDefaultArgs: ["--hide-scrollbars"] } : {});
    try {
      for (const filter of [false, true]) {
        for (const touch of [false, true]) {
          // A run that cannot finish is a FAIL line, not the end of the proof.
          await fixedWidths(browser, setup, filter, touch).catch((error) => check(`/courses, ${touch ? "touch" : "mouse"}, ${setup.name}, ${filter ? "1 filter on" : "no filter"}: the check runs`, false, error.message.split("\n")[0]));
        }
        await sweep(browser, setup, filter).catch((error) => check(`/courses sweep, ${setup.name}, ${filter ? "1 filter on" : "no filter"}: the check runs`, false, error.message.split("\n")[0]));
      }
      await longOption(browser, setup).catch((error) => check(`/courses at 320 px with a long Area option, ${setup.name}: the check runs`, false, error.message.split("\n")[0]));
    } finally {
      await browser.close();
    }
  }
  console.log(results.join("\n"));
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  const skipped = results.filter((line) => line.startsWith("SKIP")).length;
  console.log(`${results.length - failed - skipped} PASS, ${failed} FAIL, ${skipped} SKIP`);
  // The #256 case is only in the DejaVu Sans setup. A run without it did not check the issue, so it must not look green.
  const issueSkipped = results.some((line) => line.startsWith("SKIP") && line.includes(ISSUE_SETUP.name));
  if (issueSkipped) console.log(`WARNING: the setup "${ISSUE_SETUP.name}" was skipped, so this run did not check the #256 case. Install DejaVu Sans (fonts-dejavu-core) and run the proof again.`);
  process.exit(failed ? 1 : issueSkipped ? 3 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
