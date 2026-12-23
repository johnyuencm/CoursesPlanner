// Live walk for #290 on the production runtime (vite preview with workerd).
// #290: announce kept any toast that had an action when a keepUndo message came, not only an Undo of a plan change.
// On Paths, Set as target joined the Undo of Restore all defaults. Leaving Paths then cleared the target message.
// The fix: announce keeps the live toast only when its action undoes a plan change (undoesPlanChange).
// Each width (1280 and 390 px) runs each input mode (keyboard: focus, then Enter; pointer: click):
//   P. Paths: Edit suggestions, Restore all defaults: the toast offers Undo. Open a course, Set as target: the toast says only
//      the target, with no Undo. Close the dialog, Show on map: on Explore, the toast still says the target.
//   U. Explore: search CS 5200, open it, Mark completed: Undo. Set as target: the target text goes in front, and Undo stays.
//      Undo reverses the change.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// Run from the repository root:
//   1. npm run build
//   2. npx vite preview --port 8892 --host 127.0.0.1 --strictPort   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node artifacts/issue-290/walk.cjs http://127.0.0.1:8892
//   4. Stop the preview. Then rm -rf dist .vinext .wrangler .next .cloudflare (the build writes .cloudflare/output).
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");
const base = process.argv[2];
const CATALOG = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const PLAN = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "CS 5010" }] }] };
const RESET = "Default suggestions restored. Your degree plan did not change.";
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);

async function open(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}/${CATALOG}/pathways`);
  await page.evaluate(({ catalog, plan }) => {
    localStorage.clear();
    localStorage.setItem(`coursesplanner:v2:${catalog}:plan`, JSON.stringify(plan));
  }, { catalog: CATALOG, plan: PLAN });
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  return { context, page, errors };
}
// The toast as shown: its message and if it offers Undo. null when no toast shows.
const toast = (page) => page.evaluate(() => {
  const shown = document.querySelector(".announcement .toast");
  return shown ? { message: shown.querySelector("span").textContent.trim(), undo: [...shown.querySelectorAll("button")].some((button) => button.textContent.trim() === "Undo") } : null;
});
// Keyboard: focus the control, then Enter. Pointer: a mouse click.
async function activate(page, locator, mode) {
  await locator.waitFor({ timeout: 15000 });
  if (mode === "keyboard") { await locator.focus(); await page.keyboard.press("Enter"); } else await locator.click();
  await page.waitForTimeout(250);
}

(async () => {
  const browser = await chromium.launch();
  for (const width of [1280, 390]) {
    for (const mode of ["keyboard", "pointer"]) {
      const { context, page, errors } = await open(browser, width);
      const tag = `${width} ${mode}`;
      await activate(page, page.getByRole("button", { name: "Edit suggestions" }), mode);
      await activate(page, page.getByRole("button", { name: "Restore all defaults" }), mode);
      const reset = await toast(page);
      check(`${tag} P: Restore all defaults shows the reset toast with Undo`, reset?.message === RESET && reset.undo, JSON.stringify(reset));
      const course = page.locator(".pathway-course:not(.missing) .pathway-course-main").first();
      const code = (await course.locator("strong").innerText()).replace("★", "").trim();
      await activate(page, course, mode);
      await page.waitForSelector("dialog.modal[open]", { timeout: 5000 }).catch(() => {});
      await activate(page, page.locator("dialog.modal[open] .target-button"), mode);
      const target = await toast(page);
      check(`${tag} P: Set as target in the ${code} dialog shows only the target text, with no Undo`, target?.message === `${code} is your target.` && !target.undo, JSON.stringify(target));
      await activate(page, page.locator('dialog.modal[open] [aria-label="Close dialog"]'), mode);
      await activate(page, page.getByRole("link", { name: "Show on map" }), mode);
      await page.waitForURL(/\/explore/, { timeout: 5000 }).catch(() => {});
      const left = await toast(page);
      check(`${tag} P: after Show on map, Explore shows and the toast still says the target`, page.url().includes("/explore") && left?.message === `${code} is your target.`, `${page.url().replace(base, "")} | ${JSON.stringify(left)}`);

      const search = page.locator('input[aria-label="Search courses, topics, or keywords"]');
      if (mode === "keyboard") await search.focus(); else await search.click();
      await page.keyboard.type("CS 5200");
      await page.keyboard.press("Enter");
      await page.waitForSelector("dialog.modal[open]", { timeout: 5000 }).catch(() => {});
      await activate(page, page.locator("dialog.modal[open]").getByRole("button", { name: "Mark completed", exact: true }), mode);
      const marked = await toast(page);
      check(`${tag} U: Mark completed in the CS 5200 dialog shows a toast with Undo`, Boolean(marked?.undo), JSON.stringify(marked));
      await activate(page, page.locator("dialog.modal[open] .target-button"), mode);
      const merged = await toast(page);
      check(`${tag} U: Set as target puts the target text in front, and Undo stays`, merged?.message === `CS 5200 is your target. ${marked?.message}` && merged.undo, JSON.stringify(merged));
      await activate(page, page.locator("dialog.modal[open] .announcement").getByRole("button", { name: "Undo", exact: true }), mode);
      const undone = await toast(page);
      check(`${tag} U: Undo reverses the change`, undone?.message === "CS 5200 is back to its earlier status.", JSON.stringify(undone));
      check(`${tag}: no page or console errors`, errors.length === 0, errors.join(" | ").slice(0, 300));
      await context.close();
    }
  }
  await browser.close();
  console.log(results.join("\n"));
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} pass, ${failed} fail`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
