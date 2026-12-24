// Live walk for #336 on the production runtime (vite preview with workerd), Playwright chromium.
// #336: "Review plan checks" (Map) and "Review audit" (Audit) focused the whole issue rail. At 390 px the rail is about 1968 px tall,
//   so Chrome centered it, and the rail heading and the issues were above the screen (UA335-2: heading top -514 px, viewport 844 px).
//   The press now focuses the rail heading and centers it.
// Each size, both tiers, a plan with issues and an empty plan, a keyboard press (Tab to the button, Enter) and a click:
//   focus is on the rail heading, and a keyboard press shows the focus ring;
//   the heading shows in full below the sticky top bar, above the phone nav bar, inside the rail box, and nothing covers it (elementFromPoint);
//   with issues the first issue shows in full, with an empty plan the "Checked: ..." message shows in full; no page errors.
//   When the heading and that item together are taller than the free space, only the top part of the item must show.
//   That happens at 844x390: the top bar (179 px) and the phone nav bar (64 px) leave 147 px.
// Sizes: 390x844 (phone), 844x390 (phone on its side), 1000x800 (rail below the board, with its own scroll),
//   1280x800 and 1280x700 (sticky side rail with its own scroll). Where the rail has its own scroll, the walk also scrolls it to the end first.
//   390x844 also runs with reduced motion (no smooth scroll).
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// Run from the repository root:
//   1. npm run build
//   2. npx vite preview --port 8892 --host 127.0.0.1 --strictPort   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node artifacts/issue-336/live-walk.cjs http://127.0.0.1:8892
//   4. Stop the preview. Then delete the build output: dist .vinext .next .cloudflare next-env.d.ts.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");
const base = process.argv[2];
const MAP = "northeastern/computer-science-mscs-976b977119";
const AUDIT = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const EMPTY = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [] }, { id: "spring", name: "Spring 2027", type: "academic", courses: [] }] };
// The PLAN_WITH_ISSUES fixture of tests/planner-page.test.ts: one issue of each plan check, five issues.
const WITH_ISSUES = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: { "CS 5001": 4 }, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "CS 2100" }, { code: "CS 2100" }, { code: "ZZ 9999" }] }] };
const SIZES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "390x844 reduced motion", width: 390, height: 844, reducedMotion: "reduce" },
  { name: "844x390", width: 844, height: 390 },
  { name: "1000x800", width: 1000, height: 800 },
  { name: "1280x800", width: 1280, height: 800 },
  { name: "1280x700", width: 1280, height: 700 },
];
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);

async function open(browser, size, catalog, plan) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, reducedMotion: size.reducedMotion ?? "no-preference" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}/${catalog}/planner`);
  await page.evaluate(({ catalog, plan }) => {
    localStorage.clear();
    localStorage.setItem(`coursesplanner:v2:${catalog}:plan`, JSON.stringify(plan));
  }, { catalog, plan });
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForSelector("#plan-issue-rail h2");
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
// Where the rail heading and the first issue (else the clear message) are after the press.
// "Shows" means: in full in the free space, and on top at its edges. The free space is below the sticky top bar,
// above the fixed phone nav bar (.sidebar at the bottom of a narrow screen), and inside the rail box.
// `fits` says if the heading and the item can show together. It is a layout fact: it does not change with the scroll position.
const measure = (page) => page.evaluate(() => {
  const rail = document.getElementById("plan-issue-rail");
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
  return {
    focus: document.activeElement === heading, ring: heading.matches(":focus-visible"), scrollY: Math.round(window.scrollY), railScroll: Math.round(rail.scrollTop),
    bar: Math.round(bar), navTop: Math.round(navTop), viewport: window.innerHeight, room: Math.round(Math.min(window.innerHeight, navTop) - bar),
    fits: target.getBoundingClientRect().bottom - heading.getBoundingClientRect().top <= Math.min(window.innerHeight, navTop) - bar,
    heading: where(heading), target: { kind: target.className, ...where(target) },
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
    const what = shape === "with issues" ? "the first issue" : 'the "Checked" message';
    check(`${where}: ${input} on "${button}" puts focus on the rail heading`, m.focus);
    if (input === "keyboard") check(`${where}: keyboard: the rail heading shows the focus ring`, m.ring);
    const space = `top bar ${m.bar}, free space to ${m.navTop}, viewport ${m.viewport}`;
    check(`${where}: ${input}: the rail heading shows below the top bar`, m.heading.shows, `heading ${m.heading.top}..${m.heading.bottom}, ${space}`);
    const detail = `${m.target.kind} ${m.target.top}..${m.target.bottom}, scrollY ${m.scrollY}, rail scroll ${m.railScroll}`;
    if (m.fits) check(`${where}: ${input}: ${what} shows in full`, m.target.shows, detail);
    else check(`${where}: ${input}: the top part of ${what} shows (the heading and it need more than the ${m.room} px free space)`, m.target.topShows, `${detail}, ${space}`);
  }
}

(async () => {
  const browser = await chromium.launch();
  for (const size of SIZES) {
    for (const [tier, catalog, button] of [["Map", MAP, "Review plan checks"], ["Audit", AUDIT, "Review audit"]]) {
      for (const [shape, plan] of [["with issues", WITH_ISSUES], ["empty plan", EMPTY]]) {
        const { context, page, errors } = await open(browser, size, catalog, plan);
        await press(page, size, tier, shape, button, false);
        // At 1000 px and wider the rail keeps its own scroll (max-height). The press must also bring its heading back.
        const ownScroll = await page.evaluate(() => { const rail = document.getElementById("plan-issue-rail"); return rail.scrollHeight > rail.clientHeight + 1; });
        if (ownScroll) await press(page, size, tier, shape, button, true);
        check(`${size.name} ${tier} ${shape}: no page errors`, errors.length === 0, errors.join(" | ").slice(0, 300));
        await context.close();
      }
    }
  }
  await browser.close();
  for (const line of results) console.log(line);
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
