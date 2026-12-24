// Live walk for #214 on the production runtime (vite preview with workerd), at 1280 and 390 px.
// #214: the plan check words on the planner board.
//   N-a. The Audit validity card said degree requirements are "still open". It now says "not met yet".
//   N-b. The issue rail showed the kind id ("ZZ 9999: unknown"). It now names the plan check ("ZZ 9999: course not in the catalog").
//   N-c. The Map heading listed the five plan checks (4 lines at 390 px). It is now short. The status card and the rail keep the list.
//   The Audit page description names the plan checks and the degree audit, and fits in 160 characters.
// Checks:
//   Map tier, empty plan: heading text and lines, on the board the list on the status card and the rail only,
//     "How the planner works" below the board keeps its list (#141), meta description, no sideways scroll.
//   Map tier, plan with issues: rail labels; keyboard (Tab to "Review plan checks", Enter) and pointer (click) put focus on the rail.
//   Audit tier, empty plan: heading text, validity card text, meta description and its length, no sideways scroll.
//   Audit tier, plan with issues: rail labels; keyboard (Tab to "Review audit", Enter) and pointer (click) put focus on the rail.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// Run from the repository root:
//   1. npm run build
//   2. npx vite preview --port 8892 --host 127.0.0.1 --strictPort   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node artifacts/issue-214/live-walk.cjs http://127.0.0.1:8892
//   4. Stop the preview. Then delete the build output: dist .vinext .next .cloudflare next-env.d.ts.
// The rail checks wait for the smooth scroll to stop. A tall rail is centered, so "in view" means that a part of it shows.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");
const base = process.argv[2];
const MAP = "northeastern/computer-science-mscs-976b977119";
const AUDIT = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const CHECKS = "prerequisites, corequisites, duplicate courses, courses not in the catalog, and credit values";
const EMPTY = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [] }, { id: "spring", name: "Spring 2027", type: "academic", courses: [] }] };
// The PLAN_WITH_ISSUES fixture of tests/planner-page.test.ts: one issue of each plan check.
const WITH_ISSUES = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: { "CS 5001": 4 }, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "CS 2100" }, { code: "CS 2100" }, { code: "ZZ 9999" }] }] };
const LABELS = ["CS 5001: credit value", "CS 2100: prerequisite", "CS 2100: corequisite", "CS 2100: duplicate course", "ZZ 9999: course not in the catalog"];
const OLD_MAP_HEADING = `Arrange semesters. The planner checks ${CHECKS} as you go.`;
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);

async function open(browser, width, catalog, plan) {
  const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}/${catalog}/planner`);
  await page.evaluate(({ catalog, plan }) => {
    localStorage.clear();
    localStorage.setItem(`coursesplanner:v2:${catalog}:plan`, JSON.stringify(plan));
  }, { catalog, plan });
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForSelector("#plan-issue-rail");
  return { context, page, errors };
}
const text = (page, selector) => page.evaluate((selector) => document.querySelector(selector)?.innerText.trim().replace(/\s+/g, " ") ?? null, selector);
const meta = (page) => page.evaluate(() => document.querySelector('meta[name="description"]')?.getAttribute("content") ?? null);
const noSideScroll = (page) => page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
// The number of lines of the heading description: one client rect top per line of its text.
const lines = (page) => page.evaluate(() => {
  const range = document.createRange();
  range.selectNodeContents(document.querySelector("p.page-description"));
  return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
});
// The line count of `old` in the same place: put the text in, count, put the new text back.
const linesOf = (page, old) => page.evaluate((old) => {
  const element = document.querySelector("p.page-description");
  const current = element.textContent;
  element.textContent = old;
  const range = document.createRange();
  range.selectNodeContents(element);
  const count = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
  element.textContent = current;
  return count;
}, old);
const railLabels = (page) => page.evaluate(() => [...document.querySelectorAll("#plan-issue-rail .audit-issue strong")].map((strong) => strong.textContent.trim()));
const validityText = (page) => page.evaluate(() => [...document.querySelectorAll(".status-card")].find((card) => card.querySelector(".status-kicker")?.textContent.trim() === "Plan validity")?.querySelector("p")?.textContent.trim() ?? null);
// The focused element: its aria-label, else its text. "BODY" when no element has focus.
const focused = (page) => page.evaluate(() => { const e = document.activeElement; return e === document.body ? "BODY" : (e.getAttribute("aria-label") || e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 50); });
// The page scrolls smoothly (scroll-behavior: smooth), so wait until scrollY stops changing.
async function settle(page) {
  let last = -1;
  for (let i = 0; i < 30; i++) {
    const now = await page.evaluate(() => window.scrollY);
    if (now === last) return;
    last = now;
    await page.waitForTimeout(150);
  }
}
const railFocused = async (page) => {
  await settle(page);
  return page.evaluate(() => {
    const rail = document.getElementById("plan-issue-rail");
    const rect = rail.getBoundingClientRect();
    return { focus: document.activeElement === rail, inView: rect.top < window.innerHeight && rect.bottom > 0 };
  });
};
// Press Tab from the top of the page until `label` has focus. The result is the number of presses, or null after `max` presses.
async function tabTo(page, label, max) {
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
  for (let i = 1; i <= max; i++) {
    await page.keyboard.press("Tab");
    if (await focused(page) === label) return i;
  }
  return null;
}
async function keyboardAndPointer(page, width, tier, button) {
  const tabs = await tabTo(page, button, 120);
  check(`${width} ${tier}: Tab reaches "${button}"`, tabs !== null, `${tabs} presses`);
  await page.keyboard.press("Enter");
  const byKey = await railFocused(page);
  check(`${width} ${tier}: Enter on "${button}" puts focus on the issue rail`, byKey.focus && byKey.inView, JSON.stringify(byKey));
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
  await page.getByRole("button", { name: button }).click();
  const byPointer = await railFocused(page);
  check(`${width} ${tier}: a click on "${button}" puts focus on the issue rail`, byPointer.focus && byPointer.inView, JSON.stringify(byPointer));
}

(async () => {
  const browser = await chromium.launch();
  for (const width of [1280, 390]) {
    // Map tier, empty plan.
    let { context, page, errors } = await open(browser, width, MAP, EMPTY);
    const mapHeading = await text(page, "p.page-description");
    check(`${width} Map: the heading is short`, mapHeading === "Arrange semesters. Plan checks run as you go.", mapHeading);
    const [now, before] = [await lines(page), await linesOf(page, OLD_MAP_HEADING)];
    check(`${width} Map: the heading takes fewer lines than the old heading`, now <= 2 && now < before, `${now} lines now, old text in the same place: ${before} lines`);
    const statusCard = await page.evaluate(() => [...document.querySelectorAll(".status-card")].map((card) => card.innerText.replace(/\s+/g, " ")).find((card) => card.includes("Requirements (map tier)")) ?? "");
    check(`${width} Map: the status card lists the plan checks`, statusCard.includes(`Plan checks: ${CHECKS}.`), statusCard);
    const rail = await text(page, "#plan-issue-rail .audit-clear");
    check(`${width} Map: the clear rail lists the plan checks`, rail === `Checked: ${CHECKS}. Offerings are still unverified.`, rail);
    // "How the planner works" (page.tsx, below the board) keeps its own list (#141). #214 N-c is about the board only.
    const listCount = await page.evaluate((list) => {
      const count = (element) => (element?.innerText ?? "").replace(/\s+/g, " ").split(list).length - 1;
      const about = count(document.querySelector('section[aria-labelledby="planner-about-title"]'));
      return { board: count(document.body) - about, about };
    }, CHECKS);
    check(`${width} Map: on the board, the plan check list shows two times (status card and rail)`, listCount.board === 2, `${listCount.board} times on the board`);
    check(`${width} Map: "How the planner works" below the board keeps its list (#141)`, listCount.about === 1, `${listCount.about} time`);
    const mapMeta = await meta(page);
    check(`${width} Map: the page description is not changed`, mapMeta?.endsWith(`The planner saves the plan only in your browser. The planner checks ${CHECKS}.`), mapMeta);
    let scroll = await noSideScroll(page);
    check(`${width} Map: no sideways scroll`, scroll.scrollWidth <= scroll.innerWidth, JSON.stringify(scroll));
    check(`${width} Map: no page errors (empty plan)`, errors.length === 0, errors.join(" | ").slice(0, 300));
    await context.close();

    // Map tier, plan with issues.
    ({ context, page, errors } = await open(browser, width, MAP, WITH_ISSUES));
    const mapLabels = await railLabels(page);
    check(`${width} Map: each rail label names its plan check`, JSON.stringify(mapLabels) === JSON.stringify(LABELS), mapLabels.join(" | "));
    await keyboardAndPointer(page, width, "Map", "Review plan checks");
    scroll = await noSideScroll(page);
    check(`${width} Map: no sideways scroll (plan with issues)`, scroll.scrollWidth <= scroll.innerWidth, JSON.stringify(scroll));
    check(`${width} Map: no page errors (plan with issues)`, errors.length === 0, errors.join(" | ").slice(0, 300));
    await context.close();

    // Audit tier, empty plan.
    ({ context, page, errors } = await open(browser, width, AUDIT, EMPTY));
    const auditHeading = await text(page, "p.page-description");
    check(`${width} Audit: the heading is not changed`, auditHeading === "Arrange semesters, test prerequisites, and see every degree requirement update as you go.", auditHeading);
    const validity = await validityText(page);
    check(`${width} Audit: the validity card says "not met yet"`, validity === "No plan check issues found. Some degree requirements are not met yet.", validity);
    const auditMeta = await meta(page);
    check(`${width} Audit: the page description names the plan checks and the degree audit`, auditMeta?.endsWith("The planner saves the plan only in your browser. It runs plan checks and a degree audit."), auditMeta);
    check(`${width} Audit: the page description fits in 160 characters`, (auditMeta?.length ?? 999) <= 160, `${auditMeta?.length} characters`);
    scroll = await noSideScroll(page);
    check(`${width} Audit: no sideways scroll`, scroll.scrollWidth <= scroll.innerWidth, JSON.stringify(scroll));
    check(`${width} Audit: no page errors (empty plan)`, errors.length === 0, errors.join(" | ").slice(0, 300));
    await context.close();

    // Audit tier, plan with issues.
    ({ context, page, errors } = await open(browser, width, AUDIT, WITH_ISSUES));
    const auditLabels = await railLabels(page);
    check(`${width} Audit: each rail label names its plan check`, JSON.stringify(auditLabels) === JSON.stringify(LABELS), auditLabels.join(" | "));
    await keyboardAndPointer(page, width, "Audit", "Review audit");
    scroll = await noSideScroll(page);
    check(`${width} Audit: no sideways scroll (plan with issues)`, scroll.scrollWidth <= scroll.innerWidth, JSON.stringify(scroll));
    check(`${width} Audit: no page errors (plan with issues)`, errors.length === 0, errors.join(" | ").slice(0, 300));
    await context.close();
  }
  await browser.close();
  for (const line of results) console.log(line);
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
