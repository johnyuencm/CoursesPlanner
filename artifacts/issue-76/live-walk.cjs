// Live walk for #76 on the production runtime (vite preview with workerd), Playwright chromium.
// #76: a catalog snapshot names its term calendar (semester or quarter) and its credit unit.
//   A quarter catalog plans in quarters and says "units". MSCS Seattle (semesters, credits) does not change.
// The registry has no quarter catalog yet. So the walk changes the client catalog answer (GET /api/catalog?key=...) of MSCS Seattle:
//   it adds termCalendar "quarter" and creditUnit "quarter-units". The server-rendered parts keep the semester words. The walk does not check them.
// Sizes: 390x844 (phone) and 1280x800 (desktop). Each size:
//   1. Quarter, new visitor: the plan has the quarter default terms (with Winter terms), the browser saves it,
//      and the board says quarters and units. A click on "Add quarter" and a keyboard press (Tab to the button, Enter) each add "Quarter <n>".
//   2. Quarter, saved plan with two courses: the cards and the term say units. A keyboard press marks CS 5010 completed,
//      and a click marks CS 5800 waived. The toasts say quarters and units. Reset gives the quarter default plan. Undo (keyboard) gives the plan back.
//   3. Quarter, course list: the unit filter, the sort and the cards say units. A click on "Add to Plan" opens the picker, and the picker says quarter.
//      The keyboard picks Winter 2027 and adds the course there.
//   4. Semester, MSCS Seattle without the change: the default terms, "Add semester", "Total credits in plan", and a click adds "Semester 6".
//   5. Quarter, Reset before the catalog loads (review item TL342-1): the walk holds the catalog answer. Clicks in the Local plan menu reset the saved plan.
//      After the walk releases the answer, the plan is the quarter default, the Undo stays, and a click on Undo gives the saved plan back.
//   No page errors in any part.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// Run from the repository root:
//   1. npm run build
//   2. npx vite preview --port 8893 --host 127.0.0.1 --strictPort   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node artifacts/issue-76/live-walk.cjs http://127.0.0.1:8893
//   4. Stop the preview. Then delete the build output: dist .vinext .next .cloudflare next-env.d.ts.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");
const base = process.argv[2];
const AUDIT = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const PLAN_KEY = `coursesplanner:v2:${AUDIT}:plan`;
// The default terms of each calendar (issue #76: a quarter plan has Winter terms; the semester plan is the one MSCS Seattle has today).
const QUARTER_TERMS = ["Fall 2026", "Winter 2027", "Spring 2027", "Summer 2027 Co-op", "Fall 2027", "Winter 2028", "Spring 2028"];
const SEMESTER_TERMS = ["Fall 2026", "Spring 2027", "Summer 2027 Co-op", "Fall 2027", "Spring 2028"];
const QUARTER_DEFAULT = {
  version: 1, completedCourses: [], waivedCourses: [], completedCredits: {},
  semesters: [
    { id: "fall-2026", name: "Fall 2026", type: "academic", courses: [] },
    { id: "winter-2027", name: "Winter 2027", type: "academic", courses: [] },
    { id: "spring-2027", name: "Spring 2027", type: "academic", courses: [] },
    { id: "summer-2027-coop", name: "Summer 2027 Co-op", type: "coop", courses: [] },
    { id: "fall-2027", name: "Fall 2027", type: "academic", courses: [] },
    { id: "winter-2028", name: "Winter 2028", type: "academic", courses: [] },
    { id: "spring-2028", name: "Spring 2028", type: "academic", courses: [] },
  ],
};
const WITH_COURSES = {
  ...QUARTER_DEFAULT,
  semesters: QUARTER_DEFAULT.semesters.map((term) =>
    term.id === "fall-2026" ? { ...term, courses: [{ code: "CS 5010" }] } : term.id === "winter-2027" ? { ...term, courses: [{ code: "CS 5800" }] } : term),
};
const SIZES = [{ name: "390x844", width: 390, height: 844 }, { name: "1280x800", width: 1280, height: 800 }];
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function open(browser, size, { quarter, plan = null, path = "planner", hold = false }) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  // With `hold`, the catalog answer waits for release(): the page reads the saved plan, and its catalog is still loading.
  let release = () => {};
  const released = new Promise((resolve) => { release = resolve; });
  if (!hold) release();
  if (quarter) {
    await page.route((url) => url.pathname === "/api/catalog" && url.searchParams.has("key"), async (route) => {
      const response = await route.fetch();
      const catalog = await response.json();
      await released;
      // The reload cancels the held answer of the first page load, so that fulfill can fail. The walk does not use that answer.
      await route.fulfill({ response, json: { ...catalog, termCalendar: "quarter", creditUnit: "quarter-units" } }).catch(() => {});
    });
  }
  await page.goto(`${base}/${AUDIT}/${path}`);
  await page.evaluate(({ key, plan }) => { localStorage.clear(); if (plan) localStorage.setItem(key, JSON.stringify(plan)); }, { key: PLAN_KEY, plan });
  await page.reload();
  if (!hold) await page.waitForLoadState("networkidle").catch(() => {});
  return { context, page, errors, release };
}
const terms = (page) => page.$$eval(".semester-column", (columns) => columns.map((column) => column.getAttribute("aria-label")));
const stored = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), PLAN_KEY);
const texts = (page, selector) => page.$$eval(selector, (nodes) => nodes.map((node) => node.textContent.trim().replace(/\s+/g, " ")));
const toast = (page) => page.$eval(".toast span", (node) => node.textContent.trim()).catch(() => "no toast");
// The focused element: its aria-label, else its text, else its id. "BODY" when no element has focus.
const focused = (page) => page.evaluate(() => {
  const e = document.activeElement;
  return e === document.body ? "BODY" : (e.getAttribute("aria-label") || e.innerText || e.id || "").trim().replace(/\s+/g, " ").slice(0, 60);
});
async function waitFor(page, fn, arg) {
  try { await page.waitForFunction(fn, arg, { timeout: 15000 }); return true; } catch { return false; }
}
// Press Tab until the focused element is the one named, at most `limit` presses.
async function tabTo(page, name, limit = 400) {
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press("Tab");
    if ((await focused(page)) === name) return true;
  }
  return false;
}
// Press Tab until the element with this id has focus (a select has no single text to match).
async function tabToId(page, id, limit = 60) {
  for (let i = 0; i < limit; i++) {
    if ((await page.evaluate(() => document.activeElement?.id)) === id) return true;
    await page.keyboard.press("Tab");
  }
  return (await page.evaluate(() => document.activeElement?.id)) === id;
}
const columnCount = (count) => document.querySelectorAll(".semester-column").length === count;
// The words of the board parts that the client renders. The quarter catalog must not say "semester" or "credit(s)" there.
const boardText = (page) => page.evaluate(() =>
  [".status-card-row", ".planner-actions", ".semester-board"].map((selector) => document.querySelector(selector)?.innerText ?? "").join("\n"));

async function quarterNewVisitor(browser, size) {
  const tag = `${size.name} quarter new visitor`;
  const { context, page, errors } = await open(browser, size, { quarter: true });
  const ready = await waitFor(page, () => [...document.querySelectorAll(".planner-actions button")].some((b) => b.innerText.trim() === "Add quarter"));
  check(`${tag}: the board shows "Add quarter"`, ready);
  await waitFor(page, columnCount, QUARTER_TERMS.length);
  const shown = await terms(page);
  check(`${tag}: the plan has the quarter default terms`, same(shown, QUARTER_TERMS), shown.join(", "));
  const saved = await stored(page);
  check(`${tag}: the browser saves the quarter default plan`, same(saved, QUARTER_DEFAULT), saved ? saved.semesters.map((t) => t.name).join(", ") : "nothing saved");
  check(`${tag}: the total says units`, (await texts(page, ".status-kicker")).includes("Total units in plan"));
  check(`${tag}: a term says planned units`, (await texts(page, ".semester-meta span")).includes("0 planned units"));
  check(`${tag}: the term name field is "Quarter name"`, (await page.getAttribute("input.semester-name", "aria-label")) === "Quarter name");
  check(`${tag}: the heading says "Arrange quarters"`, (await page.innerText("main")).includes("Arrange quarters"));
  const board = await boardText(page);
  const wrong = board.match(/semester|\bcredits?\b/gi) ?? [];
  check(`${tag}: the board does not say semester or credits`, wrong.length === 0, wrong.join(", "));
  await page.getByRole("button", { name: "Add quarter", exact: true }).click();
  await waitFor(page, columnCount, QUARTER_TERMS.length + 1);
  let now = await terms(page);
  check(`${tag}: a click on "Add quarter" adds "Quarter 8"`, now.length === 8 && now[7] === "Quarter 8", now.slice(7).join(", "));
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo({ top: 0, behavior: "instant" }); });
  const reached = await tabTo(page, "Add quarter");
  check(`${tag}: Tab reaches "Add quarter"`, reached);
  if (reached) await page.keyboard.press("Enter");
  await waitFor(page, columnCount, QUARTER_TERMS.length + 2);
  now = await terms(page);
  check(`${tag}: Enter on "Add quarter" adds "Quarter 9"`, now.length === 9 && now[8] === "Quarter 9", now.slice(8).join(", "));
  check(`${tag}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

async function quarterSavedPlan(browser, size) {
  const tag = `${size.name} quarter saved plan`;
  const { context, page, errors } = await open(browser, size, { quarter: true, plan: WITH_COURSES });
  await waitFor(page, () => [...document.querySelectorAll(".plan-course-credits")].some((n) => n.textContent.includes("units")));
  const shown = await terms(page);
  check(`${tag}: a changed plan keeps its terms`, same(shown, QUARTER_TERMS), shown.join(", "));
  const cards = await texts(page, ".plan-course-credits");
  check(`${tag}: the course cards say units`, same(cards, ["4 units", "4 units"]), cards.join(", "));
  const fall = await texts(page, 'section[aria-label="Fall 2026"] .semester-meta span');
  check(`${tag}: Fall 2026 says 4 planned units`, fall.includes("4 planned units"), fall.join(", "));
  check(`${tag}: the drag handle says "another quarter"`, (await page.$('[aria-label="Drag CS 5010 to another quarter"]')) !== null);
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo({ top: 0, behavior: "instant" }); });
  const reached = await tabTo(page, "Mark CS 5010 completed");
  check(`${tag}: Tab reaches "Mark CS 5010 completed"`, reached);
  if (reached) await page.keyboard.press("Enter");
  await waitFor(page, () => document.querySelector(".toast span")?.textContent.includes("CS 5010"));
  let message = await toast(page);
  check(`${tag}: the completed toast says quarters`, message === "CS 5010 marked completed. Removed from planned quarters to avoid double counting.", message);
  await page.click('[aria-label="Mark CS 5800 waived"]');
  await waitFor(page, () => document.querySelector(".toast span")?.textContent.includes("CS 5800"));
  message = await toast(page);
  check(`${tag}: the waived toast says units`, message === "CS 5800 marked waived. Waivers do not earn units.", message);
  const before = await stored(page);
  await page.getByRole("button", { name: "Reset local plan" }).click();
  await page.getByRole("button", { name: "Reset the plan" }).click();
  await waitFor(page, () => document.querySelector(".toast span")?.textContent.startsWith("Plan reset."));
  const reset = await stored(page);
  check(`${tag}: Reset gives the quarter default plan`, same(reset, QUARTER_DEFAULT), reset ? reset.semesters.map((t) => t.name).join(", ") : "nothing saved");
  const onUndo = (await focused(page)) === "Undo";
  check(`${tag}: focus is on Undo after Reset`, onUndo, await focused(page));
  if (onUndo) await page.keyboard.press("Enter"); else await page.click(".toast-action");
  await waitFor(page, () => document.querySelector(".toast span")?.textContent.startsWith("Reset undone."));
  const back = await stored(page);
  check(`${tag}: Undo gives the plan back`, same(back, before), back ? `completed ${back.completedCourses.join(" ")}, waived ${back.waivedCourses.join(" ")}` : "nothing saved");
  check(`${tag}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// The terms with their planned course codes. The check does not depend on the key order of the saved JSON.
const courseMap = (plan) => (plan ? plan.semesters.map((term) => `${term.name}: ${term.courses.map((course) => course.code).join(" ")}`) : []);

async function quarterResetBeforeLoad(browser, size) {
  const tag = `${size.name} quarter Reset before load`;
  const { context, page, errors, release } = await open(browser, size, { quarter: true, plan: WITH_COURSES, hold: true });
  const read = await waitFor(page, () => { const status = document.querySelector(".save-status"); return Boolean(status) && status.textContent.trim() !== "Local plan"; });
  check(`${tag}: the page reads the saved plan while the catalog loads`, read && (await page.innerText("main")).includes("while the catalog loads"));
  // The board and its Reset button come with the catalog. Before that, Reset is in the Local plan menu.
  await page.click('summary[aria-label="Local plan menu"]');
  await page.getByRole("button", { name: "Reset local plan" }).click();
  await page.getByRole("button", { name: "Reset the plan" }).click();
  const reset = await waitFor(page, () => document.querySelector(".toast span")?.textContent.startsWith("Plan reset."));
  check(`${tag}: Reset shows "Plan reset." before the catalog loads`, reset && (await page.$$(".semester-column")).length === 0, await toast(page));
  release();
  await waitFor(page, columnCount, QUARTER_TERMS.length);
  const shown = await terms(page);
  check(`${tag}: after the load, the plan has the quarter default terms`, same(shown, QUARTER_TERMS), shown.join(", "));
  const saved = await stored(page);
  check(`${tag}: the browser saves the quarter default plan`, same(saved, QUARTER_DEFAULT), saved ? saved.semesters.map((t) => t.name).join(", ") : "nothing saved");
  const action = await page.$eval(".toast-action", (node) => node.textContent.trim()).catch(() => "no action");
  check(`${tag}: the catalog load keeps the Undo of Reset`, action === "Undo", action);
  if (action === "Undo") await page.click(".toast-action");
  await waitFor(page, () => document.querySelector(".toast span")?.textContent.startsWith("Reset undone."));
  const back = await stored(page);
  check(`${tag}: Undo gives the saved plan back`, same(courseMap(back), courseMap(WITH_COURSES)), courseMap(back).filter((line) => !line.endsWith(": ")).join(", "));
  check(`${tag}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

async function quarterCourseList(browser, size) {
  const tag = `${size.name} quarter course list`;
  const { context, page, errors } = await open(browser, size, { quarter: true, path: "courses" });
  await waitFor(page, () => [...document.querySelectorAll("option")].some((o) => o.textContent === "Any units"));
  const options = await texts(page, "option");
  check(`${tag}: the unit filter says "Any units"`, options.includes("Any units"));
  check(`${tag}: the sort says "Units, low to high"`, options.includes("Units, low to high"));
  const wrongOptions = options.filter((text) => /credit/i.test(text));
  check(`${tag}: no option says credits`, wrongOptions.length === 0, wrongOptions.join(", "));
  const cardCredits = await texts(page, ".course-card-credits .credits");
  check(`${tag}: every course card says units`, cardCredits.length > 0 && cardCredits.every((text) => / units$/.test(text)), `${cardCredits.length} cards, first "${cardCredits[0]}"`);
  const add = page.locator(".course-card button.button-primary:not([disabled])", { hasText: "Add to Plan" }).first();
  await add.click();
  const opened = await waitFor(page, () => document.getElementById("picker-semester") !== null);
  check(`${tag}: a click on "Add to Plan" opens the picker`, opened);
  const code = (await page.$eval(".picker-selection h3", (node) => node.textContent).catch(() => "")).replace(/ selected$/, "");
  check(`${tag}: the picker field says "Add to quarter"`, (await page.textContent('label[for="picker-semester"]').catch(() => "")) === "Add to quarter");
  check(`${tag}: the picker asks "Choose a quarter"`, (await page.textContent("#picker-semester option").catch(() => "")) === "Choose a quarter");
  const reachedSelect = await tabToId(page, "picker-semester");
  check(`${tag}: Tab reaches the term field`, reachedSelect);
  for (let i = 0; reachedSelect && i < 4 && (await page.inputValue("#picker-semester")) !== "winter-2027"; i++) await page.keyboard.press("ArrowDown");
  const picked = await page.inputValue("#picker-semester");
  check(`${tag}: the keyboard picks Winter 2027`, picked === "winter-2027", picked);
  const reachedAdd = await tabTo(page, "Add to quarter", 60);
  check(`${tag}: Tab reaches the "Add to quarter" button`, reachedAdd);
  if (reachedAdd) await page.keyboard.press("Enter");
  await waitFor(page, () => document.getElementById("picker-semester") === null);
  const saved = await stored(page);
  const winter = saved?.semesters.find((term) => term.id === "winter-2027")?.courses.map((course) => course.code) ?? [];
  check(`${tag}: ${code || "the course"} is in Winter 2027`, Boolean(code) && winter.includes(code), winter.join(", "));
  check(`${tag}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

async function semesterUnchanged(browser, size) {
  const tag = `${size.name} MSCS Seattle semester`;
  const { context, page, errors } = await open(browser, size, { quarter: false });
  await waitFor(page, () => [...document.querySelectorAll(".planner-actions button")].some((b) => b.innerText.trim() === "Add semester"));
  await waitFor(page, () => document.querySelectorAll(".status-kicker").length > 0);
  const shown = await terms(page);
  check(`${tag}: the plan has the semester default terms`, same(shown, SEMESTER_TERMS), shown.join(", "));
  const saved = await stored(page);
  check(`${tag}: the browser saves the semester default plan`, same(saved?.semesters.map((t) => t.name), SEMESTER_TERMS));
  check(`${tag}: the total says credits`, (await texts(page, ".status-kicker")).includes("Total credits in plan"));
  check(`${tag}: the term name field is "Semester name"`, (await page.getAttribute("input.semester-name", "aria-label")) === "Semester name");
  await page.getByRole("button", { name: "Add semester", exact: true }).click();
  await waitFor(page, columnCount, SEMESTER_TERMS.length + 1);
  const now = await terms(page);
  check(`${tag}: a click on "Add semester" adds "Semester 6"`, now.length === 6 && now[5] === "Semester 6", now.slice(5).join(", "));
  check(`${tag}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

(async () => {
  if (!base) { console.error("Usage: node artifacts/issue-76/live-walk.cjs <base url>"); process.exit(2); }
  const browser = await chromium.launch();
  try {
    for (const size of SIZES) {
      await quarterNewVisitor(browser, size);
      await quarterSavedPlan(browser, size);
      await quarterCourseList(browser, size);
      await semesterUnchanged(browser, size);
      await quarterResetBeforeLoad(browser, size);
    }
  } finally {
    await browser.close();
  }
  console.log(results.join("\n"));
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`\n${results.length - failed} of ${results.length} checks pass.`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
