// Live check for #330 fix round 2 (UA330-1 and UA330-2) on the production runtime (vite preview with workerd), Playwright chromium.
// UA330-1: the plan card of a placeholder (GE 1111) and of a code not in the catalog (ZZ 9999) says "Unknown credits".
// A variable course (DS 7995, 1 to 4 credits) shows its planned credits. The credit text stays inside its card.
// The script measures the text itself (a DOM range), not only the box of its grid cell: above 620 px the text can be wider than the cell.
// The longer text does not make the title column narrower: the title has the same width as with the old text "Unknown",
// and a long code ("EECE 2150", put in the card by the script) stays on one line. Before the CSS change it broke at 390 px.
// The other cards give the line count of the long code as an INFO line only.
// UA330-2: the issue rail of a plan with unmet and unverified issues says "attention" one time only.
// Plans with only one kind of issue keep "Plan checks that need attention.".
// Playwright is not in package.json. The cloud image has it preinstalled.
// Run from the repository root:
//   1. npm run build
//   2. npx vite preview --port 8894 --strictPort   (leave it running)
//   3. node artifacts/reviews/logs-330-fix2/live-ua330.cjs http://127.0.0.1:8894
//   4. Stop the preview. Then delete the build output: dist .vinext .next .cloudflare next-env.d.ts.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
// INFO lines are measures, not checks. They do not count as a pass or a fail.
const path = require("node:path");
const { chromium } = require("playwright");
const base = process.argv[2];
const DS = "northeastern/data-science-ms-ptl-0da0db71be";
const CYBER = "northeastern/cybersecurity-ms-429a5fa183";
const OUT = path.join(__dirname);
const results = [];
const info = (line) => results.push(`INFO ${line}`);
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
const same = (name, actual, expected) => check(name, actual === expected, actual === expected ? "" : `got "${actual}", want "${expected}"`);

/** A plan with `courses` in its first term. */
const plan = (courses) => ({ version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses }, { id: "spring", name: "Spring 2027", type: "academic", courses: [] }] });
const cardId = (code) => `plan-course-${code.replaceAll(" ", "-")}`;

/**
 * Opens the planner of `key` with `stored` in the browser storage. Waits until the board shows exactly the planned courses.
 * The storage is set on robots.txt of the same origin. An open planner saves its own plan, and that save can replace a plan set under it.
 */
async function openPlan(page, key, stored) {
  await page.goto(`${base}/robots.txt`);
  await page.evaluate(({ key, stored }) => { localStorage.clear(); localStorage.setItem(`coursesplanner:v2:${key}:plan`, JSON.stringify(stored)); }, { key, stored });
  await page.goto(`${base}/${key}/planner`);
  const ids = stored.semesters.flatMap((semester) => semester.courses.map(({ code }) => cardId(code)));
  await page.waitForFunction((ids) => {
    const shown = [...document.querySelectorAll("article.plan-course")].map((card) => card.id);
    return shown.length === ids.length && ids.every((id) => shown.includes(id)) && document.getElementById("plan-issue-heading");
  }, ids, { timeout: 15000 });
}

/**
 * The credit text of the card of `code`, its badge, and the parts of the card that the credit text overlaps or leaves.
 * Also the title width with the old text "Unknown" in place of "Unknown credits", and the line count of a long code in the title.
 * The script changes the page for these two measures and then puts the text back.
 */
const card = (page, code) => page.evaluate((id) => {
  const article = document.getElementById(id);
  const credits = article?.querySelector(":scope > .plan-course-credits");
  if (!article || !credits) return { text: "(no card)", badge: "", overlaps: [], outside: true };
  // The text, not the cell: a grid item with no wrap can be narrower than its text.
  const range = document.createRange();
  range.selectNodeContents(credits);
  const box = range.getBoundingClientRect();
  const cell = credits.getBoundingClientRect();
  const frame = article.getBoundingClientRect();
  const overlaps = [...article.children].filter((child) => child !== credits).filter((child) => {
    const other = child.getBoundingClientRect();
    const width = Math.min(box.right, other.right) - Math.max(box.left, other.left);
    const height = Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top);
    return other.width > 0 && other.height > 0 && width > 0.5 && height > 0.5;
  }).map((child) => child.className || child.nodeName);
  const strong = article.querySelector(".plan-course-title strong");
  const titleWidth = () => article.querySelector(".plan-course-title").getBoundingClientRect().width;
  const [text, code] = [credits.textContent, strong.textContent];
  const title = titleWidth();
  credits.textContent = text === "Unknown credits" ? "Unknown" : text;
  const oldTitle = titleWidth();
  credits.textContent = text;
  strong.textContent = "EECE 2150";
  const longCodeLines = Math.round(strong.getBoundingClientRect().height / parseFloat(getComputedStyle(strong).lineHeight));
  strong.textContent = code;
  return {
    title: Math.round(title * 10) / 10,
    oldTitle: Math.round(oldTitle * 10) / 10,
    longCodeLines,
    rightGap: Math.round((frame.right - box.right) * 10) / 10,
    textWidth: Math.round(box.width * 10) / 10,
    cellWidth: Math.round(cell.width * 10) / 10,
    text: credits.textContent.trim(),
    badge: [...(article.querySelector(".plan-course-chips")?.children ?? [])].map((chip) => chip.textContent.trim()).join(" + "),
    overlaps,
    outside: box.left < frame.left - 0.5 || box.right > frame.right + 0.5,
  };
}, cardId(code));

/** The kicker, the h2 text without its screen reader count, the count, and the count line of the issue rail. */
const rail = (page) => page.evaluate(() => {
  const h2 = document.getElementById("plan-issue-heading");
  const aside = document.getElementById("plan-issue-rail");
  const box = h2.getBoundingClientRect();
  const frame = aside.getBoundingClientRect();
  return {
    kicker: document.querySelector("#plan-issue-rail .audit-heading .section-kicker")?.textContent.trim() ?? "",
    title: [...h2.childNodes].filter((node) => !(node.nodeType === 1 && node.classList.contains("sr-only"))).map((node) => node.textContent).join("").trim(),
    sr: h2.querySelector(".sr-only")?.textContent ?? "",
    status: document.querySelector("#plan-issue-rail .audit-status")?.textContent.trim() ?? "",
    lines: Math.round(box.height / parseFloat(getComputedStyle(h2).lineHeight)),
    outside: box.left < frame.left - 0.5 || box.right > frame.right + 0.5,
  };
});

const noPageScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

async function run(browser, size) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());

  // UA330-1: the plan card credits.
  await openPlan(page, DS, plan([{ code: "GE 1111" }, { code: "ZZ 9999" }, { code: "EECE 2150" }, { code: "DS 7995", credits: 3 }]));
  for (const [code, want] of [["GE 1111", "Unknown credits"], ["ZZ 9999", "Unknown credits"], ["EECE 2150", "5 credits"], ["DS 7995", "3 credits"]]) {
    const shown = await card(page, code);
    same(`${size.name} UA330-1 the ${code} card says "${want}"`, shown.text, want);
    check(`${size.name} UA330-1 the ${code} credit text stays inside its card and overlaps no other part`, !shown.outside && shown.overlaps.length === 0, shown.outside ? "outside the card" : shown.overlaps.join(", "));
    check(`${size.name} UA330-1 the ${code} title is as wide as with the old text "Unknown"`, Math.abs(shown.title - shown.oldTitle) < 0.5, `${shown.title} px, with "Unknown" ${shown.oldTitle} px`);
    // Only the cards that UA330-1 changed. In a card of a variable course, the credit select sets the title width above 620 px (not in this ticket).
    if (want === "Unknown credits") same(`${size.name} UA330-1 a long code ("EECE 2150") in the ${code} title takes one line`, shown.longCodeLines, 1);
    else info(`${size.name} a long code ("EECE 2150") in the ${code} title takes ${shown.longCodeLines} line(s)`);
    info(`${size.name} the ${code} credit text is ${shown.textWidth} px wide in a grid cell of ${shown.cellWidth} px; it ends ${shown.rightGap} px left of the card's right edge; the title is ${shown.title} px wide`);
    if (shown.badge) info(`${size.name} the ${code} card badge: "${shown.badge}"`);
  }
  check(`${size.name} UA330-1 the planner page has no side scroll`, await noPageScroll(page));
  await page.locator(`#${cardId("GE 1111")}`).screenshot({ path: path.join(OUT, `live-ua330-1-card-${size.name}.png`) });

  // UA330-2: the rail heading of each kind of plan.
  for (const [label, courses, want] of [
    ["mixed (CY 5200 unverified, CY 5065 unmet)", [{ code: "CY 5200" }, { code: "CY 5065" }], { kicker: "What needs attention?", title: "Plan checks to resolve or review." }],
    ["review-only (CY 5200)", [{ code: "CY 5200" }], { kicker: "What needs review?", title: "Plan checks that need attention." }],
    ["unmet-only (CY 5065)", [{ code: "CY 5065" }], { kicker: "Why is this blocked?", title: "Plan checks that need attention." }],
  ]) {
    await openPlan(page, CYBER, plan(courses));
    const shown = await rail(page);
    same(`${size.name} UA330-2 ${label}: the kicker`, shown.kicker, want.kicker);
    same(`${size.name} UA330-2 ${label}: the h2`, shown.title, want.title);
    same(`${size.name} UA330-2 ${label}: the h2 gives the count of the count line to a screen reader`, shown.sr, ` ${shown.status}.`);
    check(`${size.name} UA330-2 ${label}: the h2 stays inside the rail`, !shown.outside);
    info(`${size.name} ${label}: the h2 takes ${shown.lines} line(s); the count line says "${shown.status}"`);
    if (label.startsWith("mixed")) {
      await page.getByRole("button", { name: "Review plan checks" }).click();
      await page.waitForTimeout(300);
      same(`${size.name} UA330-2 mixed: "Review plan checks" puts focus on the h2`, await page.evaluate(() => document.activeElement?.id ?? ""), "plan-issue-heading");
      same(`${size.name} UA330-2 mixed: the h2 in the accessibility tree`, (await page.locator("#plan-issue-heading").ariaSnapshot()).trim(), `- heading "Plan checks to resolve or review.${shown.sr}" [level=2]`);
      // Only the count line and the h2 of the rail, in page coordinates.
      const clip = await page.evaluate(() => {
        const top = document.querySelector("#plan-issue-rail .audit-heading").getBoundingClientRect();
        const h2 = document.getElementById("plan-issue-heading").getBoundingClientRect();
        const aside = document.getElementById("plan-issue-rail").getBoundingClientRect();
        return { x: aside.left + window.scrollX, y: top.top + window.scrollY - 8, width: aside.width, height: h2.bottom - top.top + 16 };
      });
      await page.screenshot({ path: path.join(OUT, `live-ua330-2-rail-${size.name}.png`), clip, fullPage: true });
    }
  }
  check(`${size.name} the browser shows no page error or console error`, errors.length === 0, errors.join(" | "));
  await context.close();
}

(async () => {
  if (!base) { console.log("Usage: node live-ua330.cjs <base URL>"); process.exit(2); }
  const browser = await chromium.launch();
  try {
    for (const size of [{ name: "390x844", width: 390, height: 844 }, { name: "1280x800", width: 1280, height: 800 }]) await run(browser, size);
  } finally {
    await browser.close();
  }
  for (const line of results) console.log(line);
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.filter((line) => line.startsWith("PASS")).length} PASS ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.log(`The script could not run: ${error.stack}`); process.exit(2); });
