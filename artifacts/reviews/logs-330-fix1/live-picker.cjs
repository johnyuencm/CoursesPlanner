// Live check for #330 fix round 1 (TLPM330-3) on the production runtime (vite preview with workerd), Playwright chromium.
// The Add course dialog gives a corequisite that is not one course in its own Info line, in the selection box.
// No committed catalog has such a course, so the script changes the catalog response in the browser:
// CY 5065 of the Cybersecurity MS gets the corequisite "CY 5001 or CY 6740". The server and its data do not change.
// It also checks that a single-course corequisite (CS 5001 with CS 5003), a placeholder (CIS 200M) and a course
// with no corequisite (CY 5200) get no such line, and that the status region lines of round 0 do not change.
// Playwright is not in package.json. The cloud image has it preinstalled.
// Run from the repository root:
//   1. npm run build
//   2. npx vite preview --port 8894 --strictPort   (leave it running)
//   3. node artifacts/reviews/logs-330-fix1/live-picker.cjs http://127.0.0.1:8894
//   4. Stop the preview. Then delete the build output: dist .vinext .next .cloudflare next-env.d.ts.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
// INFO lines are measures, not checks. They do not count as a pass or a fail.
const { chromium } = require("playwright");
const base = process.argv[2];
const CYBER = "northeastern/cybersecurity-ms-429a5fa183";
const EMPTY = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [] }, { id: "spring", name: "Spring 2027", type: "academic", courses: [] }] };
const ANY_OF_TWO = { type: "any", items: [{ type: "course", code: "CY 5001" }, { type: "course", code: "CY 6740" }] };
const PICKER_TAIL = "You can still add this course and resolve the plan check issues.";
const EXTERNAL = "triangle-alert: External prerequisite. Not automatically eligible for degree credit.";
const results = [];
const info = (line) => results.push(`INFO ${line}`);
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
const same = (name, actual, expected) => check(name, actual === expected, actual === expected ? "" : `got "${actual}", want "${expected}"`);

// The height of the list of matching courses, in px.
const resultsHeight = (page) => page.evaluate(() => Math.round(document.querySelector(".picker-results")?.getBoundingClientRect().height ?? -1));

// Types `code` in the search field. A Playwright fill just after the dialog opens can lose its value (key presses keep it), so fill again until the value stays.
async function search(page, code) {
  for (let attempt = 0; attempt < 10; attempt++) {
    await page.locator("#picker-search").fill(code);
    await page.waitForTimeout(150);
    if ((await page.locator("#picker-search").inputValue()) === code) return;
  }
  throw new Error(`The search field did not keep "${code}"`);
}

// The icon and the text of each line: the lines in the selection box (not in the status region), and the status region line.
const lines = (page) => page.evaluate(() => {
  const read = (element) => `${element.querySelector("svg")?.getAttribute("class")?.match(/lucide-(info|triangle-alert)\b/)?.[1] ?? ""}: ${element.innerText.replace(/\s+/g, " ").trim()}`;
  const box = document.querySelector(".picker-selection");
  return {
    selection: box ? [...box.querySelectorAll("p.inline-warning")].map(read) : ["(no selection box)"],
    callout: box?.querySelector(".callout strong")?.innerText.trim() ?? "",
    status: [...document.querySelectorAll(".picker-status [role=status] p.inline-warning")].map(read),
  };
});

async function run(browser, size) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height } });
  const page = await context.newPage();
  const errors = [];
  let changed = 0;
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.route((url) => url.pathname === "/api/catalog" && url.searchParams.get("key") === CYBER, async (route) => {
    const response = await route.fetch();
    const catalog = await response.json();
    catalog.courses = catalog.courses.map((course) => (course.code === "CY 5065" ? (changed++, { ...course, corequisites: ANY_OF_TWO }) : course));
    await route.fulfill({ response, json: catalog });
  });
  await page.goto(`${base}/${CYBER}/planner`);
  await page.evaluate(({ key, plan }) => { localStorage.clear(); localStorage.setItem(`coursesplanner:v2:${key}:plan`, JSON.stringify(plan)); }, { key: CYBER, plan: EMPTY });
  await page.reload();
  await page.waitForSelector("#plan-issue-rail h2");
  check(`${size.name} the browser changed the CY 5065 corequisite in the catalog response`, changed >= 1, `${changed} change(s)`);
  await page.getByRole("button", { name: "Add course" }).first().click();
  await page.locator("#picker-search").waitFor();
  for (const [code, want] of [
    ["CY 5065", {
      selection: ["info: Corequisite checked separately: (CY 5001 OR CY 6740)."],
      callout: "",
      status: [`triangle-alert: Prerequisite not met: CY 5010 (minimum grade C-). ${PICKER_TAIL}`],
    }],
    ["CY 5200", {
      selection: [],
      callout: "",
      status: [`info: Prerequisite could not be verified: (CS 2550 (minimum grade D-) OR CY 2550 (minimum grade D-) OR IA 5010 (minimum grade C-) OR CY 5010 (minimum grade C-) OR unverified requirement: graduate program admission). ${PICKER_TAIL}`],
    }],
    ["CIS 200M", {
      selection: [EXTERNAL],
      callout: "",
      status: [`info: Prerequisite could not be verified: Course details for CIS 200M are unavailable in the cached department sources. ${PICKER_TAIL}`],
    }],
    ["CS 5001", { selection: [EXTERNAL], callout: "CS 5001 must be taken with CS 5003.", status: [] }],
  ]) {
    await search(page, code);
    // The search finds the course first. "CS 5001" also finds CS 5003, "Recitation for CS 5001".
    same(`${size.name} picker ${code}: the search finds the course first`, (await page.locator(".picker-result strong").first().innerText()).trim(), code);
    await page.locator(".picker-result", { hasText: code }).first().click();
    await page.locator(".picker-selection h3", { hasText: `${code} selected` }).waitFor();
    await page.waitForTimeout(200);
    const got = await lines(page);
    same(`${size.name} picker ${code}: lines in the selection box`, JSON.stringify(got.selection), JSON.stringify(want.selection));
    same(`${size.name} picker ${code}: corequisite callout`, got.callout, want.callout);
    same(`${size.name} picker ${code}: status region line`, JSON.stringify(got.status), JSON.stringify(want.status));
    if (code === "CY 5065") {
      // The new line must fit in the dialog: no sideways scroll in the selection box or the dialog body.
      const overflow = await page.evaluate(() => [".picker-selection", ".modal-body"].map((selector) => { const e = document.querySelector(selector); return e ? e.scrollWidth - e.clientWidth : -1; }));
      check(`${size.name} picker CY 5065: no sideways overflow in the selection box and the dialog body`, overflow.every((value) => value === 0), overflow.join(", "));
      await page.screenshot({ path: `artifacts/reviews/logs-330-fix1/live-picker-${size.name}.png` });
    }
    info(`${size.name} picker ${code}: the list of matching courses is ${await resultsHeight(page)} px high`);
  }
  check(`${size.name} picker: no page errors`, errors.length === 0, errors.join(" | ").slice(0, 300));
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const size of [{ name: "1280x800", width: 1280, height: 800 }, { name: "390x844", width: 390, height: 844 }]) await run(browser, size);
  await browser.close();
  for (const line of results) console.log(line);
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
