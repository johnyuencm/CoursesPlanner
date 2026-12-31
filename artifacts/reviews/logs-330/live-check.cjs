// Live check for #330 on the production runtime (vite preview with workerd), Playwright chromium.
// Part A, the "Review plan checks" / "Review audit" press (TP337-2, UA337-1, UA337-2, UA337-3, UA335-3):
//   focus goes to the rail heading, and a keyboard press shows the focus ring;
//   the count line ("N issues") and the heading show in full below the sticky top bar, above the phone nav bar, inside the rail box;
//   the first issue (else the "Checked" message) shows in full when the count line, the heading and it fit in the free space,
//   else its top part shows; the heading text has the issue count for a screen reader;
//   after a keyboard press, the next Tab goes to the first control after the heading (an action of the first issue when it has one); no page errors.
//   It adapts artifacts/issue-336/live-walk.cjs: the press now scrolls the count line to the top, 8 px below the top bar.
// Part B, the changed texts on the live pages (1280x800 and 390x844): rail heading of a mixed plan, plan card cause and icons,
//   course picker line, icon and status region, course drawer title, review path card and its add button and toast,
//   term total with an unknown credit value, external path card, explorer Credits filter.
// Playwright is not in package.json. The cloud image has it preinstalled.
// Run from the repository root:
//   1. npm run build
//   2. npx vite preview --port 8894 --strictPort   (leave it running)
//   3. node artifacts/reviews/logs-330/live-check.cjs http://127.0.0.1:8894
//   4. Stop the preview. Then delete the build output: dist .vinext .next .cloudflare next-env.d.ts.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");
const base = process.argv[2];
const MAP = "northeastern/computer-science-mscs-976b977119";
const AUDIT = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const CYBER = "northeastern/cybersecurity-ms-429a5fa183";
const DS = "northeastern/data-science-ms-ptl-0da0db71be";
const term = (id, name, codes) => ({ id, name, type: "academic", courses: codes.map((code) => ({ code })) });
const plan = (fall, extra = {}) => ({ version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [term("fall", "Fall 2026", fall), term("spring", "Spring 2027", [])], ...extra });
const EMPTY = plan([]);
// The PLAN_WITH_ISSUES fixture of tests/planner-page.test.ts: one issue of each plan check, five issues.
const WITH_ISSUES = plan(["CS 2100", "CS 2100", "ZZ 9999"], { completedCredits: { "CS 5001": 4 } });
const SIZES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "390x844 reduced motion", width: 390, height: 844, reducedMotion: "reduce" },
  { name: "844x390", width: 844, height: 390 },
  { name: "375x667", width: 375, height: 667 },
  { name: "360x800", width: 360, height: 800 },
  { name: "1000x800", width: 1000, height: 800 },
  { name: "1280x800", width: 1280, height: 800 },
  { name: "1280x700", width: 1280, height: 700 },
];
// Plans for part A. EECE 2150 and EECE 5644 have a long first issue: UA337-1 saw them cut at the phone nav bar.
const SHAPES = [
  ["Map", MAP, "Review plan checks", "with issues", WITH_ISSUES],
  ["Map", MAP, "Review plan checks", "empty plan", EMPTY],
  ["Audit", AUDIT, "Review audit", "with issues", WITH_ISSUES],
  ["Audit", AUDIT, "Review audit", "empty plan", EMPTY],
  ["Audit", AUDIT, "Review audit", "long first issue EECE 5644", plan(["EECE 5644"])],
  ["Map", DS, "Review plan checks", "long first issue EECE 2150", plan(["EECE 2150"])],
];
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
const same = (name, actual, expected) => check(name, actual === expected, actual === expected ? "" : `got "${actual}", want "${expected}"`);
const text = (value) => (value ?? "").replace(/\s+/g, " ").trim();

async function open(browser, size, catalog, values, path = "planner") {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, reducedMotion: size.reducedMotion ?? "no-preference" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}/${catalog}/${path}`);
  await page.evaluate(({ catalog, values }) => {
    localStorage.clear();
    for (const [name, value] of Object.entries(values)) localStorage.setItem(`coursesplanner:v2:${catalog}:${name}`, typeof value === "string" ? value : JSON.stringify(value));
  }, { catalog, values });
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  return { context, page, errors };
}
// The focused element: its aria-label, else its text. "BODY" when no element has focus.
const focused = (page) => page.evaluate(() => { const e = document.activeElement; return e === document.body ? "BODY" : (e.getAttribute("aria-label") || e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 50); });
// The page and the rail scroll smoothly (scroll-behavior: smooth), so wait until both stop.
async function settle(page) {
  let last = "";
  for (let i = 0; i < 40; i++) {
    const now = await page.evaluate(() => `${window.scrollY}/${document.getElementById("plan-issue-rail").scrollTop}`);
    if (now === last) return;
    last = now;
    await page.waitForTimeout(150);
  }
}
// Start state: no focus, the page at its top, and the rail scrolled to its start or to its end.
async function reset(page, railAtEnd) {
  await page.evaluate((railAtEnd) => {
    document.activeElement?.blur();
    const rail = document.getElementById("plan-issue-rail");
    rail.scrollTo({ top: railAtEnd ? rail.scrollHeight : 0, behavior: "instant" });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, railAtEnd);
  await settle(page);
}
// Where the count line, the rail heading and the first issue (else the clear message) are after the press.
// "Shows" means: in full in the free space, and on top at its edges. The free space is below the sticky top bar,
// above the fixed phone nav bar (.sidebar at the bottom of a narrow screen), and inside the rail box.
// `fits` says if the count line, the heading and the item can show together, 8 px below the top bar. It is a layout fact.
const measure = (page) => page.evaluate(() => {
  const rail = document.getElementById("plan-issue-rail");
  const count = rail.querySelector(".audit-heading");
  const heading = rail.querySelector("h2");
  const target = rail.querySelector(".audit-issue") ?? rail.querySelector(".audit-clear");
  const bar = document.querySelector(".topbar").getBoundingClientRect().bottom;
  const nav = document.querySelector(".sidebar");
  const navTop = nav && getComputedStyle(nav).position === "fixed" && nav.getBoundingClientRect().top > window.innerHeight / 2 ? nav.getBoundingClientRect().top : window.innerHeight;
  const railBox = rail.getBoundingClientRect();
  const band = { top: Math.max(bar, railBox.top), bottom: Math.min(navTop, railBox.bottom) };
  const where = (element) => {
    const r = element.getBoundingClientRect();
    const x = r.left + Math.min(24, r.width / 2);
    const on = (y) => element.contains(document.elementFromPoint(x, y));
    return {
      top: Math.round(r.top), bottom: Math.round(r.bottom),
      shows: r.top >= band.top - 0.5 && r.bottom <= band.bottom + 0.5 && on(r.top + 2) && on(r.bottom - 2),
      topShows: r.top >= band.top - 0.5 && r.top + 2 < band.bottom && on(r.top + 2),
    };
  };
  const room = Math.min(window.innerHeight, navTop) - bar;
  return {
    focus: document.activeElement === heading, ring: heading.matches(":focus-visible"), scrollY: Math.round(window.scrollY), railScroll: Math.round(rail.scrollTop),
    bar: Math.round(bar), navTop: Math.round(navTop), viewport: window.innerHeight, room: Math.round(room),
    fits: target.getBoundingClientRect().bottom - count.getBoundingClientRect().top <= room - 8,
    count: where(count), heading: where(heading), target: { kind: target.className, ...where(target) }, spoken: heading.textContent,
  };
});
// Press Tab from the top of the page until `label` has focus. The result is the number of presses, or null after `max` presses.
async function tabTo(page, label, max) {
  for (let i = 1; i <= max; i++) {
    await page.keyboard.press("Tab");
    if (await focused(page) === label) return i;
  }
  return null;
}
async function press(page, size, tier, shape, button, railAtEnd) {
  const where = `${size.name} ${tier} ${shape}${railAtEnd ? ", rail scrolled to its end" : ""}`;
  for (const input of ["keyboard", "click"]) {
    await reset(page, railAtEnd);
    if (input === "keyboard") {
      const tabs = await tabTo(page, button, 120);
      if (tabs === null) { check(`${where}: Tab reaches "${button}"`, false); continue; }
      await page.keyboard.press("Enter");
    } else {
      await page.getByRole("button", { name: button }).click();
    }
    await settle(page);
    const m = await measure(page);
    const issues = shape !== "empty plan";
    const what = issues ? "the first issue" : 'the "Checked" message';
    check(`${where}: ${input} on "${button}" puts focus on the rail heading`, m.focus);
    if (input === "keyboard") check(`${where}: keyboard: the rail heading shows the focus ring`, m.ring);
    const space = `top bar ${m.bar}, free space to ${m.navTop}, viewport ${m.viewport}`;
    check(`${where}: ${input}: the count line shows below the top bar`, m.count.shows, `count ${m.count.top}..${m.count.bottom}, ${space}`);
    check(`${where}: ${input}: the rail heading shows below the top bar`, m.heading.shows, `heading ${m.heading.top}..${m.heading.bottom}, ${space}`);
    const detail = `${m.target.kind} ${m.target.top}..${m.target.bottom}, scrollY ${m.scrollY}, rail scroll ${m.railScroll}`;
    if (m.fits) check(`${where}: ${input}: ${what} shows in full`, m.target.shows, detail);
    else check(`${where}: ${input}: the top part of ${what} shows (the count line, the heading and it need more than the ${m.room} px free space)`, m.target.topShows, `${detail}, ${space}`);
    if (issues) check(`${where}: ${input}: the heading text has the issue count`, /^Plan checks that need attention\. \d+ issues?\.$/.test(m.spoken), m.spoken);
    if (input === "keyboard" && issues) {
      await page.keyboard.press("Tab");
      // The first control after the heading: an action of the first issue, or the next control when that issue has none (a placeholder).
      const next = await page.evaluate(() => {
        const heading = document.getElementById("plan-issue-heading");
        const controls = [...document.querySelectorAll("a[href], button:not([disabled]), input, select, textarea, summary, [tabindex]:not([tabindex='-1'])")];
        const expected = controls.find((element) => heading.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
        const first = document.querySelector("#plan-issue-rail .audit-issue");
        return { ok: document.activeElement === expected, inFirst: !!first && first.contains(document.activeElement), label: (document.activeElement.innerText || "").trim().slice(0, 50) };
      });
      check(`${where}: keyboard: the next Tab goes to the first control after the heading`, next.ok, `${next.label}${next.inFirst ? ", an action of the first issue" : ""}`);
    }
  }
}

async function partA(browser) {
  for (const size of SIZES) {
    for (const [tier, catalog, button, shape, shapePlan] of SHAPES) {
      const { context, page, errors } = await open(browser, size, catalog, { plan: shapePlan });
      await page.waitForSelector("#plan-issue-rail h2");
      await press(page, size, tier, shape, button, false);
      // At 1000 px and wider the rail keeps its own scroll (max-height). The press must also bring its count line back.
      const ownScroll = await page.evaluate(() => { const rail = document.getElementById("plan-issue-rail"); return rail.scrollHeight > rail.clientHeight + 1; });
      if (ownScroll) await press(page, size, tier, shape, button, true);
      check(`${size.name} ${tier} ${shape}: no page errors`, errors.length === 0, errors.join(" | ").slice(0, 300));
      await context.close();
    }
  }
}

// The icon (lucide name) and the text of the first `selector`.
const iconAndText = (page, selector) => page.evaluate((selector) => {
  const element = document.querySelector(selector);
  const icon = element?.querySelector("svg")?.getAttribute("class")?.match(/lucide-(info|triangle-alert)\b/)?.[1] ?? "";
  return element ? `${icon}: ${element.innerText.replace(/\s+/g, " ").trim()}` : "(missing)";
}, selector);

async function partB(browser) {
  const PICKER_TAIL = "You can still add this course and resolve the plan check issues.";
  const RULE = "(CS 2550 (minimum grade D-) OR CY 2550 (minimum grade D-) OR IA 5010 (minimum grade C-) OR CY 5010 (minimum grade C-) OR unverified requirement: graduate program admission)";
  for (const size of [{ name: "1280x800", width: 1280, height: 800 }, { name: "390x844", width: 390, height: 844 }]) {
    // 1. Mixed plan: rail heading, plan card cause and icons (PM326-1, PM326-2, UA326-1), spoken count (UA337-3), drawer title (TP332-2).
    {
      const { context, page, errors } = await open(browser, size, CYBER, { plan: plan(["CY 5200", "CY 5065"]) });
      await page.waitForSelector("#plan-issue-rail h2");
      same(`${size.name} mixed plan: rail heading`, text(await page.locator("#plan-issue-rail .audit-heading .section-kicker").innerText()), "What needs attention?");
      same(`${size.name} mixed plan: CY 5200 card line`, await iconAndText(page, "#plan-course-CY-5200 .plan-course-warning p"), "info: Prerequisite could not be verified: graduate program admission. Suggested: confirm it with your advisor.");
      same(`${size.name} mixed plan: CY 5065 card line`, await iconAndText(page, "#plan-course-CY-5065 .plan-course-warning p"), "triangle-alert: Prerequisite not met.");
      same(`${size.name} mixed plan: rail heading text with the spoken count`, text(await page.locator("#plan-issue-heading").textContent()), "Plan checks that need attention. 2 issues.");
      await page.locator("#plan-course-CY-5200 .plan-course-title").click();
      const callout = page.locator(".modal .callout").first();
      await callout.waitFor();
      same(`${size.name} drawer CY 5200: callout title`, text(await callout.locator("strong").innerText()), "Prerequisite could not be verified");
      check(`${size.name} mixed plan: no page errors`, errors.length === 0, errors.join(" | ").slice(0, 300));
      await context.close();
    }
    // 2. Empty plan, target CY 5200: course picker (TP332-1, TP332-3, UA332-1..3), review path card (UA326-3), its button and toast (UA326-2).
    {
      const { context, page, errors } = await open(browser, size, CYBER, { plan: EMPTY, "course-target": "CY 5200" });
      await page.waitForSelector("#plan-issue-rail h2");
      await page.getByRole("button", { name: "Add course" }).first().click();
      await page.locator("#picker-search").waitFor();
      const status = page.locator(".picker-status [role=status]");
      same(`${size.name} picker: the status region is in the page, empty, before a selection`, `${await status.count()} "${text(await status.first().textContent())}"`, '1 ""');
      for (const [code, want] of [
        ["CY 5200", `info: Prerequisite could not be verified: ${RULE}. ${PICKER_TAIL}`],
        ["CY 5065", `triangle-alert: Prerequisite not met: CY 5010 (minimum grade C-). ${PICKER_TAIL}`],
        ["CIS 200M", `info: Prerequisite could not be verified: Course details for CIS 200M are unavailable in the cached department sources. ${PICKER_TAIL}`],
      ]) {
        await page.locator("#picker-search").fill(code);
        await page.locator(".picker-result", { hasText: code }).first().click();
        await page.waitForTimeout(200);
        same(`${size.name} picker ${code}: line and icon in the status region`, await iconAndText(page, ".picker-status [role=status] p.inline-warning"), want);
      }
      await page.keyboard.press("Escape");
      await page.locator("#picker-search").waitFor({ state: "detached" }).catch(() => {});
      const card = page.locator("#target-path");
      await card.waitFor();
      const why = await card.locator(".why-blocked-title").innerText().catch(() => "(missing)");
      same(`${size.name} path card CY 5200: why title`, text(why), "Why does this need review?");
      const cardText = text(await card.innerText());
      check(`${size.name} path card CY 5200: the short cause shows`, cardText.includes("Prerequisite could not be verified: graduate program admission."), cardText.slice(0, 300));
      same(`${size.name} path card CY 5200: the long rule shows one time`, cardText.split(RULE).length - 1, 1);
      const add = card.getByRole("button", { name: "Add CY 5200 to plan" });
      same(`${size.name} path card CY 5200: the button names the course`, await add.count(), 1);
      await add.click();
      await page.waitForTimeout(400);
      same(`${size.name} path card CY 5200: toast`, text(await page.locator(".announcement span").first().innerText()), "CY 5200 added to your plan. Review the plan checks for prerequisites and corequisites.");
      check(`${size.name} picker and path card: no page errors`, errors.length === 0, errors.join(" | ").slice(0, 300));
      await context.close();
    }
    // 3. Term total with an unknown credit value (TL326-5).
    {
      const { context, page, errors } = await open(browser, size, DS, { plan: plan(["GE 1111", "CS 6954"]) });
      await page.waitForSelector("#plan-issue-rail h2");
      same(`${size.name} term total: placeholder GE 1111 and CS 6954 (0 credits)`, text(await page.locator(".semester-meta > span").first().innerText()), "0 planned credits + unknown");
      check(`${size.name} term total: no page errors`, errors.length === 0, errors.join(" | ").slice(0, 300));
      await context.close();
    }
    // 4. Target GE 1111, a placeholder: the review path card gives the cause one time and says why the path adds no course (PM326-3).
    {
      const { context, page, errors } = await open(browser, size, DS, { plan: EMPTY, "course-target": "GE 1111" });
      const card = page.locator("#target-path");
      await card.locator(".why-blocked-title").waitFor();
      const cardText = text(await card.innerText());
      const cause = "Course details for GE 1111 are unavailable in the cached department sources.";
      same(`${size.name} path card GE 1111: the cause shows one time`, cardText.split(cause).length - 1, 1);
      check(`${size.name} path card GE 1111: the card says why the path adds no course`, cardText.includes("GE 1111 is not in this catalog, so the path adds no course."), cardText.slice(0, 400));
      check(`${size.name} path card GE 1111: no page errors`, errors.length === 0, errors.join(" | ").slice(0, 300));
      await context.close();
    }
    // 5. Explorer Credits filter "0": real 0-credit courses only, no placeholder (TL326-3).
    {
      const { context, page, errors } = await open(browser, size, DS, { plan: EMPTY }, "courses");
      const select = page.locator("label.sort-select select", { has: page.locator("option", { hasText: /^Any credits$/ }) });
      await select.waitFor();
      await select.selectOption("0");
      await page.waitForTimeout(300);
      const cards = await page.evaluate(() => [...document.querySelectorAll(".course-grid .course-card")].map((card) => `${card.querySelector(".course-code")?.textContent} ${card.querySelector(".course-card-credits")?.textContent}`));
      check(`${size.name} explorer Credits 0: CS 6954 shows`, cards.some((card) => card.startsWith("CS 6954 ")), cards.join(", "));
      check(`${size.name} explorer Credits 0: every card says 0 credits (no placeholder)`, cards.length > 0 && cards.every((card) => card.endsWith(" 0 credits")), cards.join(", "));
      check(`${size.name} explorer: no page errors`, errors.length === 0, errors.join(" | ").slice(0, 300));
      await context.close();
    }
  }
}

(async () => {
  const browser = await chromium.launch();
  await partB(browser);
  await partA(browser);
  await browser.close();
  for (const line of results) console.log(line);
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
