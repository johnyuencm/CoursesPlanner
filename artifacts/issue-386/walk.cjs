// Live walk for #386 on the production runtime (vite preview with workerd).
// #386: in the Add course dialog, the selection lines took the height, and the result list was 2 px high on a phone.
// Each viewport selects CS 5001 (external line and companion callout), then checks what shows with no scroll by the script.
// Required: 3 results (or all matches) and the callout with "Also add CS 5003". The full selection block also shows,
// except at 390x667, where it does not fit with 3 results.
// #394: the prerequisite warning is in .picker-status, below the selection block. After a click it also shows in full.
// CS 5004 has all the warnings (external line, companion callout, prerequisite). CY 5065 has the prerequisite warning only.
// At 390x667, CS 5004 does not fit with its results, so only the reach of its warning is required there.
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

// What shows now, with no scroll: the px of each box inside the dialog body and the viewport, and the rows that show in full.
const measure = (page) => page.evaluate(() => {
  const body = document.querySelector(".picker-body");
  const edge = body.getBoundingClientRect();
  const clip = (top, bottom) => Math.max(0, Math.round(Math.min(bottom, edge.bottom, innerHeight) - Math.max(top, edge.top, 0)));
  const part = (selector) => { const rect = document.querySelector(selector).getBoundingClientRect(); return { shown: clip(rect.top, rect.bottom), height: Math.round(rect.height) }; };
  const list = document.querySelector(".picker-results");
  const box = list.getBoundingClientRect();
  const rows = [...list.querySelectorAll(".picker-result")];
  const full = rows.filter((row) => { const rect = row.getBoundingClientRect(); return clip(Math.max(rect.top, box.top), Math.min(rect.bottom, box.bottom)) >= Math.round(rect.height) - 1; });
  return { rows: rows.length, fullRows: full.length, list: part(".picker-results"), callout: part(".picker-selection .callout"), selection: part(".picker-selection"), sideways: body.scrollWidth > body.clientWidth };
});
const whole = (part) => part.shown >= part.height - 1;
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
  const search = page.locator("#picker-search");
  const picked = {};
  // "CS 5001" is the issue's own search: CS 5001 and its recitation. "CS 500" gives more than 3 results.
  // The first fill has no pointer or key event before it. It must not be lost (#394).
  for (const query of ["CS 5001", "CS 500"]) {
    if (picked["CS 5001"]) await page.locator(".modal-header button").click();
    await page.locator(".heading-actions button", { hasText: "Add course" }).click();
    await search.fill(query);
    await page.locator(".picker-result", { has: page.locator("strong", { hasText: /^CS 5001$/ }) }).click();
    await page.locator(".picker-selection .callout", { hasText: "Also add CS 5003" }).waitFor();
    await page.waitForTimeout(300);
    const now = await measure(page);
    picked[query] = now;
    await page.screenshot({ path: `${process.env.SHOTS || "/tmp"}/386-${size}-${query.slice(3)}.png` });
    const label = `${size} "${query}"`;
    check(`${label} results show (3 or all)`, now.fullRows >= Math.min(3, now.rows), `${now.fullRows} of ${now.rows} rows, list ${now.list.shown}/${now.list.height} px`);
    check(`${label} callout shows in full`, whole(now.callout), `${now.callout.shown}/${now.callout.height} px`);
    if (height >= 700) check(`${label} selection block shows in full`, whole(now.selection), `${now.selection.shown}/${now.selection.height} px`);
    else results.push(`INFO ${label} selection block ${now.selection.shown}/${now.selection.height} px`);
  }
  check(`${size} no sideways scroll in the dialog`, !picked["CS 500"].sideways);
  for (const [name, locator] of [
    ["term select", page.locator("#picker-semester")],
    ["search field", search],
    ["credit line", page.locator(".picker-selection h3")],
    ["companion checkbox", page.locator(".picker-selection input[type=checkbox]")],
    ["last warning", page.locator(".picker-selection > :last-child")],
    ["Add button", page.locator(".modal-footer .button")],
    ["Close button", page.locator(".modal-header button")],
  ]) check(`${size} ${name} is reachable`, await reachable(locator));
  // #394: the prerequisite warning, now in .picker-status.
  for (const code of ["CS 5004", "CY 5065"]) {
    await page.locator(".modal-header button").click();
    await page.locator(".heading-actions button", { hasText: "Add course" }).click();
    await search.fill(code);
    await page.locator(".picker-result", { has: page.locator("strong", { hasText: new RegExp(`^${code}$`) }) }).click();
    const warning = page.locator(".picker-status .inline-warning");
    await warning.waitFor();
    await page.waitForTimeout(300);
    const now = await page.evaluate(() => {
      const edge = document.querySelector(".picker-body").getBoundingClientRect();
      const part = (element) => { const rect = element.getBoundingClientRect(); return { shown: Math.max(0, Math.round(Math.min(rect.bottom, edge.bottom, innerHeight) - Math.max(rect.top, edge.top, 0))), height: Math.round(rect.height) }; };
      const list = document.querySelector(".picker-results");
      const rows = [...list.querySelectorAll(".picker-result")];
      return { rows: rows.length, list: part(list), warning: part(document.querySelector(".picker-status .inline-warning")) };
    });
    await page.screenshot({ path: `${process.env.SHOTS || "/tmp"}/386-${size}-${code.replace(" ", "")}.png` });
    check(`${size} "${code}" result list does not collapse or scroll away`, whole(now.list), `list ${now.list.shown}/${now.list.height} px, ${now.rows} rows`);
    const line = `${now.warning.shown}/${now.warning.height} px`;
    if (code === "CS 5004" && height < 700) results.push(`INFO ${size} "${code}" prerequisite warning ${line}`);
    else check(`${size} "${code}" prerequisite warning shows in full`, whole(now.warning), line);
    check(`${size} "${code}" prerequisite warning is reachable`, await reachable(warning));
    check(`${size} "${code}" prerequisite warning is in the status region`, await page.locator(".picker-status [role=status] .inline-warning").count() === 1);
  }
  // UA386-1: Courses, CS 5001, "Add to my plan". The dialog opens with CS 5001 preselected and must open at the top.
  await page.goto(`${base}/${CATALOG}/courses`);
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("Search by course code").fill("CS 5001");
  await page.locator(".course-title-button", { has: page.locator(".course-code", { hasText: /^CS 5001$/ }) }).click();
  await page.locator(".modal-footer button", { hasText: "Add to my plan" }).click();
  await page.locator(".picker-selection").waitFor();
  await page.waitForTimeout(300);
  const opened = await measure(page);
  const fields = await page.evaluate(() => {
    const edge = document.querySelector(".picker-body").getBoundingClientRect();
    const shown = (selector) => { const rect = document.querySelector(selector).getBoundingClientRect(); return `${Math.max(0, Math.round(Math.min(rect.bottom, edge.bottom) - Math.max(rect.top, edge.top)))}/${Math.round(rect.height)}`; };
    return { scrollTop: document.querySelector(".picker-body").scrollTop, term: shown("#picker-semester"), search: shown("#picker-search") };
  });
  const full = (value) => { const [shown, height] = value.split("/").map(Number); return shown >= height - 1; };
  await page.screenshot({ path: `${process.env.SHOTS || "/tmp"}/386-${size}-preselected.png` });
  check(`${size} preselected: the dialog opens at the top`, fields.scrollTop === 0, `scrollTop ${fields.scrollTop}`);
  check(`${size} preselected: term select and search field show`, full(fields.term) && full(fields.search), `term ${fields.term} px, search ${fields.search} px`);
  results.push(`INFO ${size} preselected: list ${opened.list.shown}/${opened.list.height} px, callout ${opened.callout.shown}/${opened.callout.height} px`);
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
