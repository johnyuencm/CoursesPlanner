// Live walk for #386 on the production runtime (vite preview with workerd).
// #386: in the Add course dialog, the selection lines took the height, and the result list was 2 px high on a phone.
// Each viewport selects CS 5001 (external line and companion callout), then checks the result list and the dialog.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright.
// Run from the repository root:
//   1. npm run build
//   2. npx vite preview --port 8893 --host 127.0.0.1 --strictPort   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node artifacts/issue-386/walk.cjs http://127.0.0.1:8893
//   4. Stop the preview. Then rm -rf dist .vinext .wrangler .next .cloudflare.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");
const base = process.argv[2];
const CATALOG = "northeastern/cybersecurity-ms-429a5fa183";
const PLAN = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [] }] };
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);

// The list height, and the rows that show in full without a scroll: inside the list, inside the dialog body.
const measure = (page) => page.evaluate(() => {
  const list = document.querySelector(".picker-results");
  const box = list.getBoundingClientRect();
  const body = document.querySelector(".picker-body").getBoundingClientRect();
  const top = Math.max(box.top, body.top);
  const bottom = Math.min(box.bottom, body.bottom);
  const rows = [...list.querySelectorAll(".picker-result")];
  const shown = rows.filter((row) => { const rect = row.getBoundingClientRect(); return rect.top >= top - 0.5 && rect.bottom <= bottom + 0.5; });
  return { height: Math.round(list.clientHeight), rows: rows.length, shown: shown.length, sideways: document.querySelector(".picker-body").scrollWidth > document.querySelector(".picker-body").clientWidth };
});
// A control is reachable when a scroll brings it in full into the viewport and the point at its center hits it.
async function reachable(locator) {
  await locator.scrollIntoViewIfNeeded();
  return locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return rect.top >= 0 && rect.bottom <= innerHeight && (hit === element || element.contains(hit));
  });
}

async function walk(browser, width, height) {
  const size = `${width}x${height}`;
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500 });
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
  await page.waitForLoadState("networkidle");
  await page.locator(".heading-actions button", { hasText: "Add course" }).click();
  const search = page.locator("#picker-search");
  await search.fill("CS 500");
  await page.locator(".picker-result", { has: page.locator("strong", { hasText: /^CS 5001$/ }) }).click();
  await page.locator(".picker-selection .callout").waitFor();
  // At 390x667 the dialog body is short: scroll the list to the top of it, then count.
  if (height < 700) await page.locator(".picker-results").evaluate((list) => list.scrollIntoView({ block: "start" }));
  const picked = await measure(page);
  await page.screenshot({ path: `${process.env.SHOTS || "/tmp"}/386-${size}.png` });
  check(`${size} search "CS 500", CS 5001 selected: 3 results show`, picked.shown >= 3, JSON.stringify(picked));
  check(`${size} no sideways scroll in the dialog`, !picked.sideways);
  for (const [name, locator] of [
    ["term select", page.locator("#picker-semester")],
    ["search field", search],
    ["credit line", page.locator(".picker-selection h3")],
    ["companion checkbox", page.locator(".picker-selection input[type=checkbox]")],
    ["last warning", page.locator(".picker-selection > :last-child")],
    ["Add button", page.locator(".modal-footer .button")],
    ["Close button", page.locator(".modal-header button")],
  ]) check(`${size} ${name} is reachable`, await reachable(locator));
  // The issue's own search. It gives CS 5001 and its recitation, and both must show.
  await search.fill("CS 5001");
  await search.scrollIntoViewIfNeeded();
  if (height < 700) await page.locator(".picker-results").evaluate((list) => list.scrollIntoView({ block: "start" }));
  const one = await measure(page);
  check(`${size} search "CS 5001", CS 5001 selected: both results show`, one.rows === 2 && one.shown === 2, JSON.stringify(one));
  check(`${size} no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

(async () => {
  if (!base) throw new Error("usage: node walk.cjs <base url>");
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, height] of [[390, 844], [390, 667], [1280, 800]]) await walk(browser, width, height);
  } finally {
    await browser.close();
  }
  console.log(results.join("\n"));
  process.exitCode = results.some((line) => line.startsWith("FAIL")) ? 1 : 0;
})().catch((error) => { console.log(results.join("\n")); console.error(error); process.exitCode = 2; });
