// Live walk for #291 on the production runtime (vite preview with workerd).
// #291: Escape did not dismiss the shared toast, and "Dismiss notification" sent focus to <body>.
// The fix: Escape with focus in the toast dismisses it. Escape and Dismiss put focus back on the element that focus came from.
// If that element is gone or there is none, focus goes to the heading of the dialog or the page.
// Keys only after the first focus of each step, at 1280 and 390 px:
//   A. Mark CS 5010 completed on the board. Tab to Undo. Escape: the toast closes, focus goes back to the control before the toast.
//   B. Mark CS 5800 completed. Tab to Undo, Tab to Dismiss, Enter: the toast closes, focus goes back to the control before the toast.
//   C. Local plan menu, Reset local plan, Reset the plan: Undo takes focus. Enter on Undo, then Enter on Dismiss: focus on the page heading.
//   D. Search CS 5200, Enter: the course dialog opens. Mark completed: the toast is in the dialog. Tab to Undo. Escape: the toast closes,
//      the dialog stays open, and focus goes back to the control before the toast.
//   E. In the dialog, Clear completion. Script focus moves from no element to Dismiss (as a screen reader can). Enter: focus on the
//      dialog heading, not on the inert page heading. Escape then closes the dialog.
//   F. Mark CS 5500 completed. Tab to Undo, Enter: focus goes to Dismiss on the toast that confirms the Undo. Enter: the toast
//      closes, and focus goes back to the control before the first toast, not to the page heading.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// Run from the repository root:
//   1. npm run build
//   2. npx vite preview --port 8891 --host 127.0.0.1 --strictPort   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node artifacts/issue-291/walk.cjs http://127.0.0.1:8891
//   4. Stop the preview. Then rm -rf dist .vinext .wrangler .next .cloudflare (the build writes .cloudflare/output).
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");
const base = process.argv[2];
const CATALOG = "northeastern/computer-science-mscs-sea-8b0d00dbda";
// CS 5010, CS 5800 and CS 5500 planned in Fall 2026, as after an earlier visit.
const PLAN = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "CS 5010" }, { code: "CS 5800" }, { code: "CS 5500" }] }] };
const DISMISS = "Dismiss notification";
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);

async function open(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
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
// The focused element: its aria-label, else its text. "BODY" when no element has focus.
const focused = (page) => page.evaluate(() => { const e = document.activeElement; return e === document.body ? "BODY" : (e.getAttribute("aria-label") || e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 50); });
// The toast as shown: its message, if it offers Undo, and if it is in a dialog. null when no toast shows.
const toast = (page) => page.evaluate(() => {
  const shown = document.querySelector(".announcement .toast");
  return shown ? { message: shown.querySelector("span").textContent.trim(), undo: [...shown.querySelectorAll("button")].some((button) => button.textContent.trim() === "Undo"), inDialog: Boolean(shown.closest("dialog")) } : null;
});
const dialogOpen = (page) => page.evaluate(() => Boolean(document.querySelector("dialog.modal[open]")));
// True when focus is on the element that had focus before the last key press of pressTo.
const backOnBefore = (page) => page.evaluate(() => document.activeElement !== document.body && document.activeElement === window.__before);
// Press `key` until `label` has focus. Before each press, the page keeps the focused element in window.__before.
// The result is the number of presses, or null if `label` has no focus after `max` presses.
async function pressTo(page, key, label, max) {
  for (let i = 1; i <= max; i++) {
    await page.evaluate(() => { window.__before = document.activeElement; });
    await page.keyboard.press(key);
    if (await focused(page) === label) return i;
  }
  return null;
}
async function press(page, key) {
  await page.keyboard.press(key);
  await page.waitForTimeout(200);
}

(async () => {
  const browser = await chromium.launch();
  for (const width of [1280, 390]) {
    const { context, page, errors } = await open(browser, width);
    const before = () => page.evaluate(() => { const e = window.__before; return e === document.body ? "BODY" : (e?.getAttribute("aria-label") || e?.innerText || "").trim().replace(/\s+/g, " ").slice(0, 50); });

    // A. Escape in the toast.
    const complete = page.getByRole("button", { name: "Mark CS 5010 completed", exact: true });
    await complete.waitFor({ timeout: 15000 });
    await complete.focus();
    await press(page, "Enter");
    const a = await toast(page);
    check(`${width} A: Mark completed shows a toast with Undo`, Boolean(a?.undo), JSON.stringify(a));
    const aTabs = await pressTo(page, "Tab", "Undo", 200);
    const aFrom = await before();
    check(`${width} A: Tab reaches Undo`, aTabs !== null, `${aTabs} presses, from "${aFrom}"`);
    await press(page, "Escape");
    check(`${width} A: Escape dismisses the toast`, (await toast(page)) === null, JSON.stringify(await toast(page)));
    check(`${width} A: after Escape, focus is back on the control before the toast`, await backOnBefore(page), `focus "${await focused(page)}" | before "${aFrom}"`);

    // B. Tab to Dismiss, then Enter.
    const next = page.getByRole("button", { name: "Mark CS 5800 completed", exact: true });
    await next.focus();
    await press(page, "Enter");
    const b = await toast(page);
    check(`${width} B: Mark completed shows a toast with Undo`, Boolean(b?.undo), JSON.stringify(b));
    const bTabs = await pressTo(page, "Tab", "Undo", 200);
    const bFrom = await before();
    await page.keyboard.press("Tab"); // Undo to Dismiss. window.__before stays on the control before the toast.
    check(`${width} B: Tab reaches Undo, then Dismiss`, bTabs !== null && (await focused(page)) === DISMISS, `${bTabs} presses to Undo, from "${bFrom}", then "${await focused(page)}"`);
    await press(page, "Enter");
    check(`${width} B: Enter on Dismiss dismisses the toast`, (await toast(page)) === null, JSON.stringify(await toast(page)));
    check(`${width} B: after Dismiss, focus is back on the control before the toast`, await backOnBefore(page), `focus "${await focused(page)}" | before "${bFrom}"`);

    // C. No element to go back to: the reset toast takes focus itself.
    const menu = page.locator('summary[aria-label="Local plan menu"]');
    await menu.focus();
    await press(page, "Enter");
    const cTabs = await pressTo(page, "Tab", "Reset local plan", 10);
    await press(page, "Enter");
    const armed = await focused(page);
    await press(page, "Enter");
    const cUndo = await focused(page);
    check(`${width} C: Reset the plan puts focus on Undo`, cTabs !== null && armed === "Reset the plan" && cUndo === "Undo", `${cTabs} presses to Reset local plan, then "${armed}", then "${cUndo}"`);
    await press(page, "Enter");
    check(`${width} C: after Undo, focus is on Dismiss`, (await focused(page)) === DISMISS, await focused(page));
    await press(page, "Enter");
    check(`${width} C: Enter on Dismiss dismisses the toast`, (await toast(page)) === null, JSON.stringify(await toast(page)));
    check(`${width} C: after Dismiss, focus is on the page heading`, await page.evaluate(() => document.activeElement === document.querySelector("main h1")), `focus "${await focused(page)}"`);

    // D. Escape in a toast in a dialog closes only the toast.
    const search = page.locator('input[aria-label="Search courses, topics, or keywords"]');
    await search.focus();
    await page.keyboard.type("CS 5200");
    await press(page, "Enter");
    await page.waitForSelector("dialog.modal[open]", { timeout: 5000 }).catch(() => {});
    const dTabs = await pressTo(page, "Tab", "Mark completed", 40);
    await press(page, "Enter");
    const d = await toast(page);
    check(`${width} D: Mark completed in the dialog shows a toast with Undo in the dialog`, dTabs !== null && Boolean(d?.undo && d.inDialog), `${dTabs} presses | ${JSON.stringify(d)}`);
    const dUndo = await pressTo(page, "Tab", "Undo", 60);
    const dFrom = await before();
    check(`${width} D: Tab reaches Undo in the dialog`, dUndo !== null, `${dUndo} presses, from "${dFrom}"`);
    await press(page, "Escape");
    check(`${width} D: Escape dismisses the toast`, (await toast(page)) === null, JSON.stringify(await toast(page)));
    check(`${width} D: after Escape, the dialog stays open`, await dialogOpen(page));
    check(`${width} D: after Escape, focus is back on the control before the toast`, await backOnBefore(page), `focus "${await focused(page)}" | before "${dFrom}"`);

    // E. No element to go back to, in a dialog: the dialog heading, because the page behind the dialog is inert.
    const eTabs = await pressTo(page, "Shift+Tab", "Clear completion", 40);
    await press(page, "Enter");
    const e = await toast(page);
    check(`${width} E: Clear completion shows a toast in the dialog`, eTabs !== null && Boolean(e?.inDialog), `${eTabs} presses | ${JSON.stringify(e)}`);
    await page.evaluate((label) => {
      document.activeElement?.blur();
      document.querySelector(`dialog.modal[open] .announcement [aria-label="${label}"]`)?.focus();
    }, DISMISS);
    const eFocus = await focused(page);
    await press(page, "Enter");
    const heading = await page.evaluate(() => document.activeElement === document.querySelector("dialog.modal[open] h2"));
    check(`${width} E: after Dismiss, focus is on the dialog heading`, eFocus === DISMISS && heading && (await toast(page)) === null, `from "${eFocus}" to "${await focused(page)}"`);
    await press(page, "Escape");
    check(`${width} E: Escape on the dialog heading closes the dialog`, !(await dialogOpen(page)), `focus "${await focused(page)}"`);

    // F. Undo, then Dismiss: the focusin on Dismiss names no element, because Undo left the page. The place before the toast stays.
    const last = page.getByRole("button", { name: "Mark CS 5500 completed", exact: true });
    await last.focus();
    await press(page, "Enter");
    const f = await toast(page);
    check(`${width} F: Mark completed shows a toast with Undo`, Boolean(f?.undo), JSON.stringify(f));
    const fTabs = await pressTo(page, "Tab", "Undo", 200);
    const fFrom = await before();
    check(`${width} F: Tab reaches Undo`, fTabs !== null, `${fTabs} presses, from "${fFrom}"`);
    await press(page, "Enter");
    const fUndone = await toast(page);
    check(`${width} F: after Undo, focus is on Dismiss of the toast that confirms it`, (await focused(page)) === DISMISS && fUndone !== null && !fUndone.undo, `focus "${await focused(page)}" | ${JSON.stringify(fUndone)}`);
    await press(page, "Enter");
    check(`${width} F: Enter on Dismiss dismisses the toast`, (await toast(page)) === null, JSON.stringify(await toast(page)));
    check(`${width} F: after Dismiss, focus is back on the control before the toast`, await backOnBefore(page), `focus "${await focused(page)}" | before "${fFrom}"`);

    check(`${width} no page errors`, errors.length === 0, errors.join(" | ").slice(0, 300));
    await context.close();
  }
  await browser.close();
  for (const line of results) console.log(line);
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
