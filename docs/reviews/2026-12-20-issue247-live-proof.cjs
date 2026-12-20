// Scratch live check for #247 (not a review file). Usage: NODE_PATH="$(npm root -g)" node check247.cjs http://127.0.0.1:8817
const { chromium } = require("playwright");
const base = process.argv[2];
const CATALOG = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const P = `/${CATALOG}`;
const HINT = "Change it in My Target at the top.";
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);

async function open(browser, width, path) {
  const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}${P}${path}`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  return { context, page, errors };
}
// What Chrome gives a screen reader for the focused node: role, name, description, disabled.
async function heard(page) {
  const cdp = await page.context().newCDPSession(page);
  const { result } = await cdp.send("Runtime.evaluate", { expression: "document.activeElement" });
  const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { objectId: result.objectId, fetchRelatives: false });
  const node = nodes.find((n) => !n.ignored) ?? nodes[0];
  const disabled = (node.properties ?? []).find((p) => p.name === "disabled")?.value.value ?? false;
  return { role: node.role?.value, name: node.name?.value, description: node.description?.value ?? "", disabled };
}
const toast = (page) => page.evaluate(() => [...document.querySelectorAll(".announcement")].map((e) => e.textContent.trim()).join(" | "));
const stored = (page) => page.evaluate((catalog) => localStorage.getItem(`coursesplanner:v2:${catalog}:course-target`), CATALOG);
const activeText = (page) => page.evaluate(() => (document.activeElement.innerText || "").trim().slice(0, 40));

async function tabTo(page, label, max) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    if ((await activeText(page)) === label) return true;
  }
  return false;
}

(async () => {
  const browser = await chromium.launch();
  for (const width of [1280, 390]) {
    // A. Card on /courses.
    {
      const { context, page, errors } = await open(browser, width, "/courses");
      await page.locator(".course-card-footer").first().waitFor({ timeout: 15000 });
      const hint = await page.evaluate(() => { const e = document.getElementById("course-target-hint"); return e && { display: getComputedStyle(e).display, w: e.getBoundingClientRect().width, n: document.querySelectorAll("#course-target-hint").length }; });
      check(`${width} hint element: one, display none, no box`, hint && hint.n === 1 && hint.display === "none" && hint.w === 0, JSON.stringify(hint));
      const found = await tabTo(page, "Set as target", 200);
      check(`${width} card: Tab reaches Set as target`, found);
      const before = await heard(page);
      check(`${width} card: Set as target has no description`, before.name === "Set as target" && before.description === "", JSON.stringify(before));
      const code = await page.evaluate(() => document.activeElement.closest(".course-card").querySelector(".course-code").textContent.trim());
      await page.keyboard.press("Enter");
      await page.waitForTimeout(300);
      const after = await heard(page);
      check(`${width} card: Current target heard with hint`, after.name === "Current target" && after.description === HINT && after.disabled === true, JSON.stringify(after));
      check(`${width} card: toast says the target`, (await toast(page)) === `${code} is your target.`, await toast(page));
      check(`${width} card: no page errors`, errors.length === 0, errors.join(" | "));
      await context.close();
    }
    // B. Course dialog: the top bar is inert behind the modal.
    {
      const { context, page } = await open(browser, width, "/courses");
      await page.locator(".course-title-button").first().focus();
      await page.keyboard.press("Enter");
      await page.getByRole("dialog").waitFor();
      const found = await tabTo(page, "Set as target", 80);
      check(`${width} dialog: Tab reaches Set as target`, found);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(300);
      const after = await heard(page);
      const inDialog = await page.evaluate(() => !!document.activeElement.closest("dialog"));
      check(`${width} dialog: Current target heard with hint, focus in dialog`, inDialog && after.name === "Current target" && after.description === HINT, JSON.stringify(after));
      const inside = await page.evaluate(() => [...document.querySelectorAll("dialog[open] .announcement")].map((e) => e.textContent.trim()).join(" | "));
      check(`${width} dialog: toast inside the dialog says the target`, / is your target\.$/.test(inside), inside);
      await context.close();
    }
    // C. Explore inspector, then D. Clear target on /planner and /explore, then E. the top-bar field.
    {
      const { context, page, errors } = await open(browser, width, "/explore?focus=CS%205010");
      const button = page.locator(".inspector-actions .target-button");
      await button.waitFor({ timeout: 15000 });
      await button.focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(400);
      const after = await heard(page);
      check(`${width} inspector: Current target heard with hint`, after.name === "Current target" && after.description === HINT, JSON.stringify(after));
      check(`${width} inspector: toast says the target`, (await toast(page)) === "CS 5010 is your target.", await toast(page));
      for (const path of ["/planner", "/explore"]) {
        await page.evaluate((catalog) => localStorage.setItem(`coursesplanner:v2:${catalog}:course-target`, "CS 5010"), CATALOG);
        await page.goto(`${base}${P}${path}`);
        await page.waitForLoadState("networkidle").catch(() => {});
        const clear = page.getByRole("button", { name: "Clear target", exact: true });
        await clear.waitFor({ timeout: 15000 });
        await clear.focus();
        await page.keyboard.press("Enter");
        await page.waitForTimeout(300);
        check(`${width} ${path}: Clear target clears and the toast says so`, (await stored(page)) === null && (await toast(page)) === "CS 5010 is no longer your target.", `stored ${await stored(page)}, toast "${await toast(page)}", focus ${await page.evaluate(() => document.activeElement.tagName)}`);
      }
      // E. The top-bar field changes the target with no toast: the student typed it, and the field shows it.
      await page.goto(`${base}${P}/courses`);
      await page.locator(".course-card-footer").first().waitFor({ timeout: 15000 });
      const field = page.locator('input[aria-label="Target course"]');
      await field.click();
      await field.pressSequentially("CS 5800", { delay: 30 });
      await field.press("Enter");
      await page.waitForTimeout(300);
      await field.press("Tab");
      await page.waitForTimeout(300);
      check(`${width} top-bar field: sets the target with no toast`, (await stored(page)) === "CS 5800" && (await toast(page)) === "", `stored ${await stored(page)}, toast "${await toast(page)}"`);
      check(`${width} explore/planner/field: no page errors`, errors.length === 0, errors.join(" | "));
      await context.close();
    }
  }
  await browser.close();
  console.log(results.join("\n"));
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
