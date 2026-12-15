// Live proof for #235 on the production runtime. Adapted from 2026-12-14-issue224-live-proof.cjs (branch claude/224-roadmap-selector-text).
// On /courses, the course card footer must stay inside its card. The issue names 390 and 1280 px. The other widths are the edges of
// each course grid layout (3 columns above 1180 px, 2 columns from 621 to 1180 px, 1 column at 620 px and below) and common screens,
// so a fix cannot move the overflow to a width next to them. /courses redirects (308) to the program page below.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3235 --ip 127.0.0.1   (leave it running)
//   3. node docs/reviews/2026-12-15-issue235-live-proof.cjs http://127.0.0.1:3235 [screenshot dir]
//   4. Stop wrangler dev by its process id. Then rm -rf dist .vinext .wrangler: the next build fails with ENOTEMPTY otherwise.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");

const [base, shots] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-15-issue235-live-proof.cjs <base URL, such as http://127.0.0.1:3235> [screenshot dir]");
  process.exit(2);
}
const COURSES = "/northeastern/computer-science-mscs-sea-8b0d00dbda/courses";
const WIDTHS = [1920, 1440, 1366, 1280, 1181, 1180, 1024, 861, 860, 768, 621, 620, 390, 360, 320];
const results = [];
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };
const px = (value) => `${Math.round(value * 10) / 10} px`;

// Each control in the footer of each visible course card, against the content box of its card.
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
      const controls = [...card.querySelector(".course-card-footer").children].map((control) => {
        const rect = control.getBoundingClientRect();
        // past: how far the control reaches out of the content box of its card. clipped: the text is wider than the control.
        return { text: control.textContent.trim(), past: Math.max(left - rect.left, rect.right - right), clipped: control.scrollWidth > control.clientWidth, lines: lines(control) };
      });
      return { code: card.querySelector(".course-code")?.textContent.trim() ?? "?", controls };
    });
});

async function coursesPage(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 800 } });
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  // Keep the check on this machine: no request leaves the host of the base URL.
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}${COURSES}`);
  await page.waitForLoadState("networkidle");
  await page.locator(".course-card-footer").first().waitFor({ timeout: 10000 });
  const cards = await measure(page);
  const label = `/courses at ${width} px`;
  const controls = cards.flatMap((card) => card.controls.map((control) => ({ ...control, code: card.code })));
  const named = (list) => list.slice(0, 3).map((entry) => `${entry.code} "${entry.text}" ${px(Math.max(0, entry.past))} out, ${entry.lines} lines`).join("; ");
  const reach = (list) => list.length ? px(Math.max(0, ...list.map((entry) => entry.past))) : "none";

  const targets = controls.filter((control) => control.text === "Set as target");
  const badTargets = targets.filter((control) => control.past > 0.5 || control.clipped);
  check(`${label}: each "Set as target" button lies inside its card and shows its whole text`, targets.length > 0 && badTargets.length === 0,
    `${badTargets.length} of ${targets.length} out or clipped, most reach ${reach(targets)} past the content edge${badTargets.length ? `: ${named(badTargets)}` : ""}`);
  const outside = controls.filter((control) => control.past > 0.5 || control.clipped);
  check(`${label}: each control of each card footer lies inside its card`, cards.length > 0 && outside.length === 0,
    `${cards.length} cards, ${outside.length} of ${controls.length} controls out or clipped${outside.length ? `: ${named(outside)}` : ""}`);
  // A label that wraps word by word ("Set / as / target") shows its text, but the row is too narrow for it.
  const wrapped = controls.filter((control) => control.lines > 1);
  check(`${label}: each footer control keeps its label on one line`, controls.length > 0 && wrapped.length === 0,
    `${wrapped.length} of ${controls.length} labels on more than one line${wrapped.length ? `: ${named(wrapped)}` : ""}`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${label}: no horizontal scroll`, overflow <= 0, `${overflow} px`);
  check(`${label}: no page errors`, pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
  if (shots) await page.locator(".course-card").first().screenshot({ path: `${shots}/card-${width}.png` });
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const width of WIDTHS) {
    // One width that cannot run is a FAIL line, not the end of the run.
    await coursesPage(browser, width).catch((error) => check(`/courses at ${width} px: the check runs`, false, error.message.split("\n")[0]));
  }
  await browser.close();
  console.log(results.join("\n"));
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
