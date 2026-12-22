// Live proof for #298 on the production runtime (vite preview with workerd).
// #298: Escape in the semester name field saved the typed name. Escape blurred the field, and the blur saved the draft.
// The fix: Escape puts back the old name and keeps focus on the field. Enter and blur still save a new name.
// This proof uses only keys after the first focus, at 1280 and 390 px:
//   A. Mark CS 5010 completed: the toast offers Undo (a live Undo shows if a step makes a plan change).
//   B. Shift+Tab to the semester name field.
//   C. Type a new name, then Escape: the field shows the old name, the plan keeps it, Undo stays, focus stays on the field.
//   D. Tab: focus goes on to the next control. The blur saves nothing, and Undo stays.
//   E. Shift+Tab back, type a new name, Tab: the blur saves the name, so the plan change withdraws Undo.
//   F. Shift+Tab back, type another name, Enter: Enter saves the name.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// Run from the repository root:
//   1. npm run build
//   2. setsid npx vite preview --port 8885 --host 127.0.0.1   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-22-issue298-live-proof.cjs http://127.0.0.1:8885
//   4. Stop the preview with kill -- -<its process group id>. Then rm -rf dist .vinext .wrangler .next.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");
const base = process.argv[2];
const CATALOG = "northeastern/computer-science-mscs-sea-8b0d00dbda";
// CS 5010 planned in Fall 2026, as after an earlier visit.
const PLAN = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "CS 5010" }] }] };
const MARKED = "CS 5010 marked completed. Removed from planned semesters to avoid double counting.";
const NAME_FIELD = "Semester name";
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);

async function open(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}/${CATALOG}/planner`);
  await page.evaluate(({ catalog, plan }) => {
    localStorage.clear();
    localStorage.setItem(`coursesplanner:v2:${catalog}:plan`, JSON.stringify(plan));
  }, { catalog: CATALOG, plan: PLAN });
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  return { context, page, errors };
}
// The focused control: its aria-label, else its text. "BODY" when no control has focus.
const focused = (page) => page.evaluate(() => { const e = document.activeElement; return e === document.body ? "BODY" : (e.getAttribute("aria-label") || e.innerText || "").trim().slice(0, 40); });
// The toast message, and if the toast offers Undo.
const toastParts = (page) => page.evaluate(() => {
  const shown = document.querySelector(".announcement .toast");
  return { message: shown?.querySelector("span")?.textContent.trim() ?? "", undo: [...(shown?.querySelectorAll("button") ?? [])].some((button) => button.textContent.trim() === "Undo") };
});
// The name in the field, the term regions on the board, and the saved term names.
const names = (page) => page.evaluate((catalog) => ({
  field: document.querySelector(`input[aria-label="Semester name"]`)?.value ?? null,
  board: [...document.querySelectorAll("section.semester-column")].map((term) => term.getAttribute("aria-label")),
  saved: JSON.parse(localStorage.getItem(`coursesplanner:v2:${catalog}:plan`)).semesters.map((term) => term.name),
}), CATALOG);
const same = (list, name) => list.length === 1 && list[0] === name;
// Press `key` until `label` has focus. The result is the focused labels on the way, or null if `label` has no focus after `max` presses.
async function pressTo(page, key, label, max) {
  const path = [];
  for (let i = 0; i < max; i++) {
    await page.keyboard.press(key);
    path.push(await focused(page));
    if (path.at(-1) === label) return path;
  }
  return null;
}
// Select the name in the focused field and type `text`, as a student does.
async function typeName(page, text) {
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(text);
}
async function settle(page) { await page.waitForTimeout(300); }

(async () => {
  const browser = await chromium.launch();
  for (const width of [1280, 390]) {
    const { context, page, errors } = await open(browser, width);
    // A. The first focus goes to Mark completed. After it, only keys.
    const complete = page.getByRole("button", { name: "Mark CS 5010 completed", exact: true });
    await complete.waitFor({ timeout: 15000 });
    await complete.focus();
    await page.keyboard.press("Enter");
    await settle(page);
    let shown = await toastParts(page);
    check(`${width} A: Mark completed offers Undo`, shown.message === MARKED && shown.undo, JSON.stringify(shown));
    // B. The card of CS 5010 left the board, so Shift+Tab starts where it was: Remove Fall 2026, the term type, the name field.
    const toField = await pressTo(page, "Shift+Tab", NAME_FIELD, 5);
    check(`${width} B: Shift+Tab reaches the semester name field`, toField !== null, JSON.stringify(toField));
    if (toField) {
      // C. Escape cancels the edit.
      await typeName(page, "Spring 2027");
      const typed = (await names(page)).field;
      await page.keyboard.press("Escape");
      await settle(page);
      let now = await names(page);
      check(`${width} C: Escape puts back the old name in the field`, typed === "Spring 2027" && now.field === "Fall 2026", `typed ${JSON.stringify(typed)} | field ${JSON.stringify(now.field)}`);
      check(`${width} C: after Escape, the board and the saved plan keep the old name`, same(now.board, "Fall 2026") && same(now.saved, "Fall 2026"), `board ${JSON.stringify(now.board)} | saved ${JSON.stringify(now.saved)}`);
      shown = await toastParts(page);
      check(`${width} C: after Escape, the toast still offers Undo`, shown.message === MARKED && shown.undo, JSON.stringify(shown));
      const afterEscape = await focused(page);
      check(`${width} C: after Escape, focus stays on the semester name field`, afterEscape === NAME_FIELD, JSON.stringify(afterEscape));
      // D. Tab goes on. The field has the old name, so the blur saves nothing.
      await page.keyboard.press("Tab");
      await settle(page);
      const next = await focused(page);
      now = await names(page);
      shown = await toastParts(page);
      check(`${width} D: Tab moves focus on to the next control`, next !== NAME_FIELD && next !== "BODY", JSON.stringify(next));
      check(`${width} D: after Tab, the plan keeps the old name and the toast still offers Undo`, same(now.saved, "Fall 2026") && shown.undo, `saved ${JSON.stringify(now.saved)} | ${JSON.stringify(shown)}`);
      // E. A new name and Tab: the blur saves the name, as before #298.
      const back = await pressTo(page, "Shift+Tab", NAME_FIELD, 3);
      check(`${width} E: Shift+Tab goes back to the semester name field`, back !== null, JSON.stringify(back));
      if (back) {
        await typeName(page, "Spring 2027");
        await page.keyboard.press("Tab");
        await settle(page);
        now = await names(page);
        shown = await toastParts(page);
        check(`${width} E: Tab saves a new name on the board and in the saved plan`, same(now.board, "Spring 2027") && same(now.saved, "Spring 2027"), `board ${JSON.stringify(now.board)} | saved ${JSON.stringify(now.saved)}`);
        check(`${width} E: the new name withdraws the Undo, and the message stays`, shown.message === MARKED && !shown.undo, JSON.stringify(shown));
        // F. A new name and Enter: Enter saves the name, as before #298.
        const again = await pressTo(page, "Shift+Tab", NAME_FIELD, 3);
        check(`${width} F: Shift+Tab goes back to the semester name field`, again !== null, JSON.stringify(again));
        if (again) {
          await typeName(page, "Winter 2028");
          await page.keyboard.press("Enter");
          await settle(page);
          now = await names(page);
          check(`${width} F: Enter saves a new name on the board and in the saved plan`, same(now.board, "Winter 2028") && same(now.saved, "Winter 2028"), `board ${JSON.stringify(now.board)} | saved ${JSON.stringify(now.saved)} | focus ${JSON.stringify(await focused(page))}`);
        }
      }
    }
    check(`${width} no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
  await browser.close();
  console.log(results.join("\n"));
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
