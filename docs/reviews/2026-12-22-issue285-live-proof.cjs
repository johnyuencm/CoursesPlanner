// Live proof for #285 on the production runtime (vite preview with workerd).
// #285: on /planner, a keyboard user marks CS 5010 completed, then presses Shift+Tab back to Clear target (the M1 job of #247).
// The path goes through the name field of Fall 2026. Its blur committed the same name, so the plan version went up and the
// toast lost its Undo before focus got to Clear target. The #247 proof step F2 used .focus() and did not go through the field.
// This proof uses only keys after the first focus, at 1280 and 390 px:
//   A. Mark CS 5010 completed: the toast offers Undo.
//   B. Shift+Tab to Clear target: the path goes through the name field, and the toast still offers Undo.
//   C. Enter on Clear target: the target is cleared, and the toast keeps its Undo (keepUndo, #247).
//   D. Tab to Undo: the path goes through the name field again. Enter: CS 5010 is back in Fall 2026.
//   E. A new name is a plan change: Mark completed, Shift+Tab to the name field, type a new name, Shift+Tab.
//      The board and the saved plan have the new name. Undo would roll back the new name, so the Undo is withdrawn.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// Run from the repository root:
//   1. npm run build
//   2. setsid npx vite preview --port 8885 --host 127.0.0.1   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-22-issue285-live-proof.cjs http://127.0.0.1:8885
//   4. Stop the preview with kill -- -<its process group id>. Then rm -rf dist .vinext .wrangler .next.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");
const base = process.argv[2];
const CATALOG = "northeastern/computer-science-mscs-sea-8b0d00dbda";
// CS 5010 planned in Fall 2026, and CS 5010 as the target, as after an earlier visit. The target card with Clear target is above the board.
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
    localStorage.setItem(`coursesplanner:v2:${catalog}:course-target`, "CS 5010");
  }, { catalog: CATALOG, plan: PLAN });
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  return { context, page, errors };
}
// The focused control: its aria-label, else its text.
const focused = (page) => page.evaluate(() => { const e = document.activeElement; return (e.getAttribute("aria-label") || e.innerText || "").trim().slice(0, 40); });
// The toast message, and if the toast offers Undo.
const toastParts = (page) => page.evaluate(() => {
  const shown = document.querySelector(".announcement .toast");
  return { message: shown?.querySelector("span")?.textContent.trim() ?? "", undo: [...(shown?.querySelectorAll("button") ?? [])].some((button) => button.textContent.trim() === "Undo") };
});
// The saved target and the saved term names.
const stored = (page) => page.evaluate((catalog) => ({
  target: localStorage.getItem(`coursesplanner:v2:${catalog}:course-target`),
  names: JSON.parse(localStorage.getItem(`coursesplanner:v2:${catalog}:plan`)).semesters.map((term) => term.name),
}), CATALOG);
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
// A. The first focus goes to Mark completed. After it, only keys.
async function markCompleted(page, step) {
  const complete = page.getByRole("button", { name: "Mark CS 5010 completed", exact: true });
  await complete.waitFor({ timeout: 15000 });
  await complete.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const shown = await toastParts(page);
  check(`${step}: Mark completed offers Undo`, shown.message === MARKED && shown.undo, JSON.stringify(shown));
}

(async () => {
  const browser = await chromium.launch();
  for (const width of [1280, 390]) {
    const { context, page, errors } = await open(browser, width);
    await markCompleted(page, `${width} A`);
    // B. The card of CS 5010 left the board, so Shift+Tab starts where it was: Remove Fall 2026, the term type, the name field, ...
    const back = await pressTo(page, "Shift+Tab", "Clear target", 30);
    check(`${width} B: Shift+Tab reaches Clear target through the semester name field`, back !== null && back.includes(NAME_FIELD), JSON.stringify(back));
    let shown = await toastParts(page);
    check(`${width} B: on Clear target, the toast still offers Undo`, shown.message === MARKED && shown.undo, JSON.stringify(shown));
    // C. Clear target keeps a live Undo (keepUndo, #247).
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    shown = await toastParts(page);
    const target = (await stored(page)).target;
    check(`${width} C: Clear target clears the target and keeps Undo`, target === null && shown.message === `CS 5010 is no longer your target. ${MARKED}` && shown.undo, `target ${target} | ${JSON.stringify(shown)}`);
    // D. The toast comes after the board in the Tab order, so Tab goes through the name field again.
    const forward = await pressTo(page, "Tab", "Undo", 200);
    check(`${width} D: Tab reaches Undo through the semester name field`, forward !== null && forward.includes(NAME_FIELD), forward ? `${forward.length} presses` : "Undo has no focus after 200 presses");
    // Press Enter only on Undo: on another control, Enter could start a different action.
    if (forward) {
      await page.keyboard.press("Enter");
      await page.waitForTimeout(300);
      shown = await toastParts(page);
      const inFall = await page.getByRole("button", { name: "Remove CS 5010 from Fall 2026", exact: true }).count();
      check(`${width} D: Undo puts CS 5010 back in Fall 2026`, inFall === 1 && shown.message === "CS 5010 is back to its earlier status.", `remove buttons ${inFall} | ${JSON.stringify(shown)}`);
      // E. A new name is a plan change. The fix keeps the Undo only for a name that did not change.
      await markCompleted(page, `${width} E`);
      const toField = await pressTo(page, "Shift+Tab", NAME_FIELD, 5);
      check(`${width} E: Shift+Tab reaches the semester name field`, toField !== null, JSON.stringify(toField));
      if (toField) {
        await page.keyboard.press("ControlOrMeta+A");
        await page.keyboard.type("Spring 2027");
        await page.keyboard.press("Shift+Tab");
        await page.waitForTimeout(300);
        shown = await toastParts(page);
        const term = await page.getByRole("region", { name: "Spring 2027", exact: true }).count();
        const saved = await stored(page);
        check(`${width} E: a new name renames the term on the board and in the saved plan`, term === 1 && saved.names.length === 1 && saved.names[0] === "Spring 2027", `regions ${term} | saved ${JSON.stringify(saved.names)}`);
        check(`${width} E: the new name withdraws the Undo, and the message stays`, shown.message === MARKED && !shown.undo, JSON.stringify(shown));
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
