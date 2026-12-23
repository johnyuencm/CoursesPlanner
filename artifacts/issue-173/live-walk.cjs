// Live walk for #173 on the production runtime: `npm run build`, then `npm start` (vite preview, port 3000).
// Run: NODE_PATH=<global node_modules> node artifacts/issue-173/live-walk.cjs > artifacts/issue-173/live-walk.log
// Each viewport gets a new browser context, so each walk starts with no saved plan.
const { chromium } = require("playwright");

const BASE = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR || "";
const DS = "/northeastern/data-science-ms-ptl-0da0db71be";
const CY = "/northeastern/cybersecurity-ms-429a5fa183";
const VIEWPORTS = [
  { name: "narrow", width: 390, height: 844 },
  { name: "wide", width: 1280, height: 900 },
];

let failures = 0;
const squash = (text) => (text || "").replace(/\s+/g, " ").trim();
const text = async (locator) => squash(await locator.first().textContent({ timeout: 10000 }));
const focusedText = (page) => page.evaluate(() => (document.activeElement?.textContent || "").replace(/\s+/g, " ").trim());
function check(label, ok, detail) {
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${detail === undefined ? "" : ` :: ${JSON.stringify(detail)}`}`);
}
async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

async function mapFlow(page, vp) {
  console.log(`-- [${vp}] map, data science: GE 1111 from ?focus=, the drawer by pointer, Escape, then EECE 2150 by keyboard`);
  await page.goto(`${BASE}${DS}/explore?focus=GE%201111`, { waitUntil: "networkidle" });
  const inspector = page.locator("#graph-inspector");
  await inspector.locator("h2", { hasText: "GE 1111" }).waitFor({ timeout: 30000 });
  const meta = inspector.locator(".inspector-heading-meta");
  const badge = await text(meta.locator("span"));
  check(`[${vp}] GE 1111 inspector badge is "Not in this catalog"`, badge === "Not in this catalog", badge);
  const pill = await text(meta.locator(".status-pill"));
  check(`[${vp}] GE 1111 status pill is "Needs review"`, pill === "Needs review", pill);
  const credits = await text(inspector.locator(".inspector-course-title + p"));
  check(`[${vp}] GE 1111 inspector credits are "Unknown credits"`, credits === "Unknown credits", credits);
  const card = inspector.locator('[aria-label="Why GE 1111 needs review"]');
  check(`[${vp}] GE 1111 path card has the label "Why GE 1111 needs review"`, (await card.count()) === 1);
  const cardText = await text(card);
  console.log(`INFO [${vp}] GE 1111 path card text :: ${JSON.stringify(cardText)}`);
  check(`[${vp}] GE 1111 path card kicker says "needs review"`, cardText.startsWith("GE 1111 needs review"));
  check(`[${vp}] GE 1111 path card title is "Why does this need review?"`, cardText.includes("Why does this need review?"));
  check(`[${vp}] GE 1111 path card names the next step`, cardText.includes("Suggested: confirm it with your advisor."));
  check(`[${vp}] GE 1111 path card has no count, no earliest term and no "blocked"`, !/remaining|earliest|blocked|Why can/.test(cardText));
  const nodeButton = page.locator('.graph-node-main[aria-label^="Select GE 1111,"]');
  const nodeLabel = (await nodeButton.count()) ? await nodeButton.first().getAttribute("aria-label") : "";
  check(`[${vp}] GE 1111 map node says "Not in this catalog"`, nodeLabel.includes(". Not in this catalog. "), nodeLabel);
  const nodeCredits = (await nodeButton.count()) ? await text(page.locator(".graph-course-node", { has: nodeButton }).locator(".credits")) : "";
  check(`[${vp}] GE 1111 map node credits are "Unknown cr"`, nodeCredits === "Unknown cr", nodeCredits);
  await shot(page, `${vp}-map-ge1111`);

  // Pointer: open the drawer. Keyboard: Escape closes it and gives focus back to the button.
  const details = inspector.getByRole("button", { name: "Full course details" });
  await details.click();
  const drawer = page.locator("dialog.drawer[open]");
  await drawer.waitFor({ timeout: 10000 });
  const drawerBadge = await text(drawer.locator(".detail-meta .badge"));
  check(`[${vp}] GE 1111 drawer badge is "Not in this catalog"`, drawerBadge === "Not in this catalog", drawerBadge);
  const drawerCredits = await text(drawer.locator(".detail-meta strong"));
  check(`[${vp}] GE 1111 drawer credits are "Unknown credits"`, drawerCredits === "Unknown credits", drawerCredits);
  await shot(page, `${vp}-drawer-ge1111`);
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "detached", timeout: 10000 });
  const back = await focusedText(page);
  check(`[${vp}] Escape closes the drawer and focus goes back to "Full course details"`, back === "Full course details", back);

  // Keyboard: Ctrl+F, type, Enter selects the match on the map.
  await page.keyboard.press("Control+f");
  const findFocused = await page.evaluate(() => document.activeElement?.id || "");
  check(`[${vp}] Ctrl+F puts focus in the map find box`, findFocused === "graph-find", findFocused);
  await page.keyboard.type("EECE 2150");
  await page.keyboard.press("Enter");
  await inspector.locator("h2", { hasText: "EECE 2150" }).waitFor({ timeout: 10000 });
  const eBadge = await text(meta.locator("span"));
  check(`[${vp}] EECE 2150 inspector badge is "External"`, eBadge === "External", eBadge);
  const eCredits = await text(inspector.locator(".inspector-course-title + p"));
  check(`[${vp}] EECE 2150 inspector credits are "5 credits"`, eCredits === "5 credits", eCredits);
  const eCard = inspector.locator('[aria-label="Why EECE 2150 is blocked"]');
  const eCardText = (await eCard.count()) ? await text(eCard) : "";
  console.log(`INFO [${vp}] EECE 2150 path card text :: ${JSON.stringify(eCardText)}`);
  check(`[${vp}] EECE 2150 path card stays "is blocked" with its count and earliest term`, eCardText.startsWith("EECE 2150 is blocked") && eCardText.includes("4 prerequisites remaining · earliest Spring 2027"));
  const takeTerm = await text(inspector.locator("dt", { hasText: "Earliest take term" }).locator("xpath=following-sibling::dd[1]"));
  check(`[${vp}] EECE 2150 earliest take term follows the route of the path card`, takeTerm.startsWith("After ENGR 155M, MATH 2341, PHYS 1155, EECE 2140"), takeTerm);
  await shot(page, `${vp}-map-eece2150`);
}

async function addFromPicker(page, vp, code, useKeyboardSelect) {
  const addFall = page.locator(".add-term-course").first();
  await addFall.waitFor({ timeout: 30000 });
  await addFall.click();
  const picker = page.locator("dialog.modal[open]");
  await picker.waitFor({ timeout: 10000 });
  const semester = await picker.locator("#picker-semester").inputValue();
  check(`[${vp}] "Add course" of the first term opens the picker on Fall 2026`, semester === "fall-2026", semester);
  await picker.locator("#picker-search").click();
  await page.keyboard.type(code);
  const result = picker.locator(".picker-result", { has: page.locator("strong", { hasText: new RegExp(`^${code}$`) }) });
  await result.waitFor({ timeout: 10000 });
  if (useKeyboardSelect) {
    await page.keyboard.press("Tab");
    const focused = await focusedText(page);
    check(`[${vp}] Tab from the search box goes to the ${code} result`, focused.startsWith(code), focused);
    await page.keyboard.press("Enter");
  } else {
    await result.click();
  }
  await picker.locator(".picker-selection h3", { hasText: `${code} selected` }).waitFor({ timeout: 10000 });
  return { picker, result };
}

async function plannerReviewFlow(page, vp) {
  console.log(`-- [${vp}] planner, cybersecurity: add CY 5200 (pointer to open, keyboard to search and select)`);
  await page.goto(`${BASE}${CY}/planner`, { waitUntil: "networkidle" });
  const { picker } = await addFromPicker(page, vp, "CY 5200", true);
  await picker.getByRole("button", { name: "Add to semester" }).click();
  await picker.waitFor({ state: "detached", timeout: 10000 });
  const card = page.locator("article#plan-course-CY-5200");
  await card.waitFor({ timeout: 10000 });
  const pill = await text(card.locator(".status-pill"));
  check(`[${vp}] CY 5200 plan card pill is "Needs review"`, pill === "Needs review", pill);
  const line = await text(card.locator(".plan-course-warning p"));
  check(`[${vp}] CY 5200 plan card names the next step`, line === "Prerequisite could not be verified. Suggested: confirm it with your advisor.", line);
  const rail = page.locator("#plan-issue-rail");
  const heading = await text(rail.locator(".audit-heading .section-kicker"));
  check(`[${vp}] issue rail heading is "What needs review?"`, heading === "What needs review?", heading);
  const item = rail.locator("strong", { hasText: "CY 5200: prerequisite" }).locator("xpath=..");
  const itemText = await text(item);
  console.log(`INFO [${vp}] CY 5200 rail item text :: ${JSON.stringify(itemText)}`);
  check(`[${vp}] issue rail item names the next step`, itemText.includes("Suggested: confirm it with your advisor."));
  await shot(page, `${vp}-planner-cy5200`);
}

async function plannerCreditsFlow(page, vp) {
  console.log(`-- [${vp}] planner, data science: add GE 1111 (pointer to select)`);
  await page.goto(`${BASE}${DS}/planner`, { waitUntil: "networkidle" });
  const { picker, result } = await addFromPicker(page, vp, "GE 1111", false);
  const listCredits = squash(await result.locator(":scope > span").nth(1).textContent());
  check(`[${vp}] GE 1111 picker row credits are "Unknown cr"`, listCredits === "Unknown cr", listCredits);
  const selectionCredits = await text(picker.locator(".picker-selection .credit-value"));
  check(`[${vp}] GE 1111 picker selection credits are "Unknown credits"`, selectionCredits === "Unknown credits", selectionCredits);
  await shot(page, `${vp}-picker-ge1111`);
  await picker.getByRole("button", { name: "Add to semester" }).click();
  await picker.waitFor({ state: "detached", timeout: 10000 });
  const card = page.locator("article#plan-course-GE-1111");
  await card.waitFor({ timeout: 10000 });
  const cardCredits = await text(card.locator(".plan-course-credits"));
  check(`[${vp}] GE 1111 plan card credits are "Unknown"`, cardCredits === "Unknown", cardCredits);
  const line = await text(card.locator(".plan-course-warning p"));
  check(`[${vp}] GE 1111 plan card names the next step`, line === "Prerequisite could not be verified. Suggested: confirm it with your advisor.", line);
}

(async () => {
  console.log(`live walk #173 :: ${BASE} :: ${new Date().toISOString()}`);
  const browser = await chromium.launch();
  try {
    for (const viewport of VIEWPORTS) {
      console.log(`== viewport ${viewport.name} ${viewport.width}x${viewport.height}`);
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
      const page = await context.newPage();
      const problems = [];
      page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
      page.on("console", (message) => { if (message.type() === "error") problems.push(`console error: ${message.text()}`); });
      page.on("response", (response) => { if (response.url().startsWith(BASE) && response.status() >= 400) problems.push(`HTTP ${response.status()} ${response.url()}`); });
      for (const flow of [mapFlow, plannerReviewFlow, plannerCreditsFlow]) {
        try {
          await flow(page, viewport.name);
        } catch (error) {
          check(`[${viewport.name}] ${flow.name} ran to the end`, false, String(error.message).split("\n")[0]);
          await shot(page, `${viewport.name}-${flow.name}-error`);
        }
      }
      check(`[${viewport.name}] no page error, console error or HTTP error`, problems.length === 0, problems);
      await context.close();
    }
  } finally {
    await browser.close();
  }
  console.log(`RESULT ${failures === 0 ? "PASS" : "FAIL"} :: ${failures} failed check(s)`);
  process.exit(failures === 0 ? 0 : 1);
})();
