// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");
const base = process.argv[2];
const shots = process.argv[3];
const CATALOG = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const term = (id, name, type = "academic", courses = []) => ({ id, name, type, courses: courses.map((code) => ({ code })) });
// The default plan of lib/plan.ts emptyPlan(), with two courses in Fall 2026.
const PLAN = {
  version: 1, completedCourses: [], waivedCourses: [], completedCredits: {},
  semesters: [term("fall-2026", "Fall 2026", "academic", ["CS 5100", "CS 5010"]), term("spring-2027", "Spring 2027"), term("summer-2027-coop", "Summer 2027 Co-op", "coop"), term("fall-2027", "Fall 2027"), term("spring-2028", "Spring 2028")],
};
// A plan that the app refuses a drop into: Spring 2027 holds `spring`.
const refusing = (spring) => ({ ...PLAN, semesters: [term("fall-2026", "Fall 2026", "academic", ["CS 5100"]), term("spring-2027", "Spring 2027", "academic", spring), ...PLAN.semesters.slice(2)] });
const INSTRUCTIONS = "To pick up a course, press Space. Press the Left or Right arrow key to move it to the previous or next term. Press Space again to drop it, or press Escape to cancel.";
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
const note = (text) => results.push(`NOTE ${text}`);
const heard = [];

async function open(browser, width, height, plan = PLAN) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}/${CATALOG}/planner`);
  await page.evaluate(({ key, plan }) => { localStorage.clear(); localStorage.setItem(key, JSON.stringify(plan)); }, { key: `coursesplanner:v2:${CATALOG}:plan`, plan });
  await page.reload();
  await page.waitForSelector("#plan-course-CS-5100 .drag-handle");
  await page.waitForSelector('[id^="DndLiveRegion"]', { state: "attached" });
  // A drag that starts during the route-in animation (220 ms after the route view mounts) gets the wrong term.
  // The animation gives .route-view a transform, so the fixed drag overlay is placed and measured inside it (route-anim-repro.cjs).
  // That is a separate defect. Wait for the animation to end, so that the walk checks only the keyboard drag.
  await page.waitForFunction(() => !document.querySelector(".route-view")?.getAnimations().length);
  // Keep each text that the live region gets, also the ones that a later text replaces at once.
  // One observer call holds the changes of one task. A later change to the same node holds, as its old value, the text that this change wrote.
  await page.evaluate(() => {
    window.__said = [];
    const region = document.querySelector('[id^="DndLiveRegion"]');
    new MutationObserver((records) => {
      const written = (node, from) => records.slice(from + 1).find((later) => later.type === "characterData" && later.target === node)?.oldValue ?? node.textContent;
      const batch = [];
      records.forEach((record, i) => {
        if (record.type === "characterData") batch.push(written(record.target, i));
        else for (const node of record.addedNodes) batch.push(written(node, i));
      });
      window.__said.push(batch);
    }).observe(region, { childList: true, characterData: true, characterDataOldValue: true, subtree: true });
  });
  return { context, page, errors };
}
// The texts that the live region got since the last call, one list for each task.
const batches = async (page) => { const list = await page.evaluate(() => window.__said.splice(0)); heard.push(...list.flat()); return list; };
const said = async (page) => (await batches(page)).flat();
const termOf = (page, code) => page.evaluate((id) => document.getElementById(id)?.closest(".semester-column")?.getAttribute("aria-label") ?? "not on the board", `plan-course-${code.replaceAll(" ", "-")}`);
const focused = (page) => page.evaluate(() => { const e = document.activeElement; return e === document.body ? "BODY" : (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 50); });
// Press a key, then wait for the smooth scroll of the board and the page to stop.
async function key(page, name, wait = 120) {
  await page.keyboard.press(name);
  let last = "";
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(wait);
    const now = await page.evaluate(() => `${document.querySelector(".semester-board").scrollLeft}/${window.scrollX}/${window.scrollY}`);
    if (now === last) return;
    last = now;
  }
}
const pickUp = async (page, code) => { await page.focus(`#plan-course-${code.replaceAll(" ", "-")} .drag-handle`); await key(page, "Space"); };
// ---- user_advocate probes (#360). Helpers above are copied from artifacts/reviews/logs-360/live-walk.cjs.
// Run: NODE_PATH="$(npm root -g)" node artifacts/reviews/logs-360-ua/ua-walk.cjs http://127.0.0.1:3362 artifacts/reviews/logs-360-ua
const out = shots;
const focusStyle = (page) => page.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} offset ${s.outlineOffset}`; });
const alerts = (page) => page.evaluate(() => [...document.querySelectorAll('.announcement [role="alert"], .announcement [role="status"]')].map((a) => a.textContent.trim()).filter(Boolean).join(" | ") || "none");
async function probes(browser, width, height) {
  const where = `${width}x${height}`;
  let { context, page, errors } = await open(browser, width, height);
  await page.evaluate(() => window.scrollTo({ top: document.getElementById("plan-course-CS-5100").getBoundingClientRect().top + window.scrollY - 300, behavior: "instant" }));
  // Real Tab path to the first drag handle, so :focus-visible applies.
  await page.focus("#plan-course-CS-5100 .plan-course-title"); await page.keyboard.press("Shift+Tab");
  note(`${where}: Shift+Tab from the course title focuses: ${await focused(page)}; outline ${await focusStyle(page)}`);
  const name = await page.evaluate(() => { const h = document.querySelector("#plan-course-CS-5100 .drag-handle"); return `name="${h.getAttribute("aria-label")}" roledescription="${h.getAttribute("aria-roledescription")}"`; });
  note(`${where}: drag handle ${name}`);
  await page.screenshot({ path: `${out}/ua-focus-${width}.png` });
  // Pickup heard by the accessibility tree after the task.
  await key(page, "Space");
  await page.waitForTimeout(300);
  note(`${where}: live region text after pickup settles: "${await page.evaluate(() => document.querySelector('[id^="DndLiveRegion"]').textContent)}"`);
  await said(page);
  await key(page, "ArrowRight");
  await page.screenshot({ path: `${out}/ua-over-${width}.png` });
  note(`${where}: during the drag, focus is on: ${await focused(page)}`);
  // Tab during a drag: dnd-kit ends the drag on Tab by default.
  await key(page, "Tab");
  note(`${where}: Tab during a drag says: ${(await said(page)).join(" | ") || "(no text)"}; course now in ${await termOf(page, "CS 5100")}; focus ${await focused(page)}`);
  // Move it back with the Move menu (the alternative path).
  await page.selectOption("#plan-course-CS-5100 select", "fall-2026");
  await page.waitForTimeout(300);
  note(`${where}: Move menu to Fall 2026: course in ${await termOf(page, "CS 5100")}; app messages ${await alerts(page)}; focus ${await focused(page)}`);
  // Enter picks up too (not named in the help text).
  await page.focus("#plan-course-CS-5100 .drag-handle"); await key(page, "Enter");
  note(`${where}: Enter on the handle says: ${(await said(page)).join(" | ") || "(no text)"}`);
  await key(page, "Escape"); await said(page);
  // Left in the first term: edge feedback.
  await pickUp(page, "CS 5100"); await said(page);
  await key(page, "ArrowLeft");
  note(`${where}: Left in the first term says: ${(await said(page)).join(" | ") || "(no text)"}`);
  await key(page, "ArrowDown");
  note(`${where}: Down during a drag says: ${(await said(page)).join(" | ") || "(no text)"}`);
  await key(page, "Escape");
  note(`${where}: Escape says: ${(await said(page)).join(" | ")}; focus ${await focused(page)}`);
  // Escape cancel focus, then success drop focus.
  await pickUp(page, "CS 5100"); await key(page, "ArrowRight"); await key(page, "Space"); await said(page);
  note(`${where}: focus after a successful drop: ${await focused(page)}; app messages ${await alerts(page)}`);
  check(`${where}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();

  // Over a term that will refuse the drop: is there a warning before the drop?
  ({ context, page, errors } = await open(browser, width, height, refusing(["CS 5100"])));
  await pickUp(page, "CS 5100"); await said(page);
  await key(page, "ArrowRight");
  note(`${where}: over a term that already has the course: ${(await said(page)).join(" | ")}`);
  await key(page, "Space");
  note(`${where}: then drop: ${(await said(page)).join(" | ")}; app messages ${await alerts(page)}`);
  await context.close();
  ({ context, page, errors } = await open(browser, width, height, refusing(Array.from({ length: 32 }, (_, i) => `CS ${7000 + i}`))));
  await pickUp(page, "CS 5100"); await said(page);
  await key(page, "ArrowRight");
  note(`${where}: over a full term: ${(await said(page)).join(" | ")}`);
  await key(page, "Space");
  note(`${where}: then drop: ${(await said(page)).join(" | ")}; app messages ${await alerts(page)}`);
  await context.close();

  // Pointer drag still works.
  ({ context, page, errors } = await open(browser, width, height));
  const handle = page.locator("#plan-course-CS-5100 .drag-handle");
  await handle.scrollIntoViewIfNeeded();
  const target = page.locator('.semester-column[aria-label="Spring 2027"]');
  await target.scrollIntoViewIfNeeded().catch(() => {});
  await handle.scrollIntoViewIfNeeded();
  const h = await handle.boundingBox(); const t = await target.boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(h.x + (Math.min(t.x + 60, width - 10) - h.x) * i / 12, h.y + 20 * i / 12, { steps: 2 });
  await page.waitForTimeout(150);
  await page.mouse.up(); await page.waitForTimeout(300);
  const ptr = await said(page);
  check(`${where}: pointer drag moves the course to Spring 2027`, await termOf(page, "CS 5100") === "Spring 2027", `${ptr.join(" | ")}; now in ${await termOf(page, "CS 5100")}`);
  check(`${where}: no page errors (pointer)`, errors.length === 0, errors.join(" | "));
  await context.close();
}
(async () => {
  const browser = await chromium.launch();
  try { await probes(browser, 1280, 800); await probes(browser, 390, 844); } finally { await browser.close(); }
  console.log(results.join("\n"));
  console.log(`\n${results.filter((l) => l.startsWith("PASS")).length} passed, ${results.filter((l) => l.startsWith("FAIL")).length} failed`);
})().catch((e) => { console.error(e); process.exit(2); });
