// Live walk for #360 on the production runtime (vite preview with workerd), Playwright chromium.
// #360: one arrow press moved a keyboard drag 25 px, so the next term took four presses.
//   The live region said "Draggable item course:fall-2026:CS 5100 was moved over droppable area semester:spring-2027."
// The walk drags with the keyboard only: focus a drag handle, Space, arrow keys, Space or Escape.
// It reads every text of the dnd-kit live region (a MutationObserver) and the term that holds the course after each drop.
// Fix round 1 (TLPM360-1): the app refuses a drop in a term that already has the course, and a drop in a full term.
//   The drop message said "Dropped CS 5100 in Spring 2027." for both, and nothing moved.
// Sizes: 1280x800 (desktop) and 390x844 (phone). The board shows its terms in one row and scrolls sideways at both sizes.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// Run from the repository root:
//   1. npm run build
//   2. npx vite preview --port 8893 --host 127.0.0.1 --strictPort   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node artifacts/reviews/logs-360/live-walk.cjs http://127.0.0.1:8893 [screenshot-prefix]
//   4. Stop the preview. Then delete the build output: dist .vinext .cloudflare next-env.d.ts.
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
const last = (texts) => texts[texts.length - 1] ?? "(no text)";

async function desktop(browser) {
  const { context, page, errors } = await open(browser, 1280, 800);
  const where = "1280x800";
  const help = await page.evaluate(() => { const id = document.querySelector("#plan-course-CS-5100 .drag-handle").getAttribute("aria-describedby"); return document.getElementById(id)?.textContent ?? ""; });
  check(`${where}: the drag handle help text names the Left and Right arrow keys`, help === INSTRUCTIONS, help);
  const dragNote = await page.locator(".drag-note").textContent();
  check(`${where}: the drag note names the Left and Right arrow keys`, dragNote.includes("press the Left or Right arrow key to move one term"), dragNote.trim());
  const board = await page.evaluate(() => { const b = document.querySelector(".semester-board"); return `${b.clientWidth} px shown of ${b.scrollWidth} px`; });
  note(`${where}: board ${board}`);
  // Show the board for the screenshot. The top bar is sticky, so leave room above the drag note.
  await page.evaluate(() => window.scrollTo({ top: document.querySelector(".drag-note").getBoundingClientRect().top + window.scrollY - 140, behavior: "instant" }));

  await pickUp(page, "CS 5100");
  const startTasks = await batches(page);
  const start = startTasks.flat();
  check(`${where}: Space picks up the course, and the over message follows the start message in the same task`, startTasks.length === 1 && start.join(" | ") === "Picked up CS 5100 in Fall 2026. | CS 5100 is over Fall 2026, its current term.", startTasks.map((texts) => texts.join(" | ")).join(" || "));
  note(`${where}: the accessibility tree updates after the task, so at pickup a screen reader gets only "${last(start)}"`);
  await key(page, "ArrowRight");
  const one = await said(page);
  check(`${where}: one Right press puts the course over the next term`, last(one) === "CS 5100 is over Spring 2027.", one.join(" | "));
  if (shots) await page.screenshot({ path: `${shots}-1280.png` });
  await key(page, "Space");
  const drop = await said(page);
  check(`${where}: Space drops the course in the next term`, await termOf(page, "CS 5100") === "Spring 2027", await termOf(page, "CS 5100"));
  check(`${where}: the drop message names the course and the term`, last(drop) === "Dropped CS 5100 in Spring 2027.", drop.join(" | "));
  note(`${where}: focus after the drop: ${await focused(page)}`);

  await pickUp(page, "CS 5100");
  await said(page);
  await key(page, "ArrowLeft");
  const left = await said(page);
  check(`${where}: one Left press puts the course over the previous term`, last(left) === "CS 5100 is over Fall 2026.", left.join(" | "));
  await key(page, "Space");
  const back = await said(page);
  check(`${where}: Space drops the course in the previous term`, await termOf(page, "CS 5100") === "Fall 2026" && last(back) === "Dropped CS 5100 in Fall 2026.", back.join(" | "));

  await pickUp(page, "CS 5100");
  await said(page);
  await key(page, "Space");
  const stay = await said(page);
  check(`${where}: Space with no arrow press says that the course stays`, await termOf(page, "CS 5100") === "Fall 2026" && last(stay) === "Dropped. CS 5100 stays in Fall 2026.", stay.join(" | "));

  await pickUp(page, "CS 5100");
  await key(page, "ArrowRight");
  await said(page);
  await key(page, "Escape");
  const cancel = await said(page);
  check(`${where}: Escape cancels, and the course stays`, await termOf(page, "CS 5100") === "Fall 2026" && last(cancel) === "Cancelled. CS 5100 stays in Fall 2026.", cancel.join(" | "));

  await pickUp(page, "CS 5100");
  await key(page, "ArrowRight");
  await said(page);
  await key(page, "ArrowLeft");
  const home = await said(page);
  check(`${where}: Right then Left says that the course is over its current term again`, last(home) === "CS 5100 is over Fall 2026, its current term.", home.join(" | "));
  await key(page, "Escape");
  await said(page);

  await pickUp(page, "CS 5100");
  await said(page);
  const path = [];
  for (let i = 0; i < 4; i++) { await key(page, "ArrowRight"); path.push(last(await said(page))); }
  check(`${where}: four Right presses go through each term to the last term`, path.join(" | ") === "CS 5100 is over Spring 2027. | CS 5100 is over Summer 2027 Co-op. | CS 5100 is over Fall 2027. | CS 5100 is over Spring 2028.", path.join(" | "));
  const page0 = await page.evaluate(() => `${window.scrollX}/${window.scrollY}`);
  await key(page, "ArrowRight");
  const end = await said(page);
  await key(page, "ArrowUp");
  await key(page, "ArrowDown");
  const upDown = await said(page);
  const page1 = await page.evaluate(() => `${window.scrollX}/${window.scrollY}`);
  check(`${where}: Right in the last term, Up and Down do not move the course`, end.length === 0 && upDown.length === 0, `${end.concat(upDown).join(" | ") || "no text"}`);
  check(`${where}: those arrow keys do not scroll the page`, page0 === page1, `${page0} then ${page1}`);
  await key(page, "Space");
  const far = await said(page);
  check(`${where}: Space drops the course in the last term`, await termOf(page, "CS 5100") === "Spring 2028" && last(far) === "Dropped CS 5100 in Spring 2028.", far.join(" | "));

  // Two fast presses (30 ms apart), then two presses with no wait. Each press scrolls the board.
  await pickUp(page, "CS 5100");
  await said(page);
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(30);
  await key(page, "ArrowLeft");
  const fast = await said(page);
  await key(page, "Space");
  await said(page);
  check(`${where}: two fast Left presses (30 ms apart) move the course two terms`, await termOf(page, "CS 5100") === "Summer 2027 Co-op", `${fast.join(" | ")}; now in ${await termOf(page, "CS 5100")}`);
  await pickUp(page, "CS 5100");
  await said(page);
  await page.keyboard.press("ArrowRight");
  await key(page, "ArrowRight");
  const faster = await said(page);
  await key(page, "Space");
  await said(page);
  check(`${where}: two Right presses with no wait move the course two terms`, await termOf(page, "CS 5100") === "Spring 2028", `${faster.join(" | ")}; now in ${await termOf(page, "CS 5100")}`);
  check(`${where}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

// The app refuses these drops and keeps the plan. The drop message must not say that the course moved.
async function refusals(browser) {
  const where = "1280x800";
  const cards = (page) => page.evaluate(() => [...document.querySelectorAll(".semester-column")].slice(0, 2).map((column) => `${column.getAttribute("aria-label")}: ${column.querySelectorAll('[id="plan-course-CS-5100"]').length}`).join(", "));
  const alerts = (page) => page.evaluate(() => [...document.querySelectorAll('.announcement [role="alert"]')].map((alert) => alert.textContent.trim()).filter(Boolean).join(" | "));

  // The plan has CS 5100 in Fall 2026 and in Spring 2027. The validation reports the duplicate, but the plan loads.
  let { context, page, errors } = await open(browser, 1280, 800, refusing(["CS 5100"]));
  await pickUp(page, "CS 5100");
  await key(page, "ArrowRight");
  await said(page);
  await key(page, "Space");
  const duplicate = await said(page);
  check(`${where}: a drop in a term that already has the course does not move it`, await cards(page) === "Fall 2026: 1, Spring 2027: 1", await cards(page));
  check(`${where}: the drop message says that the course did not move and why`, last(duplicate) === "Not moved. CS 5100 is already in Spring 2027.", duplicate.join(" | "));
  note(`${where}: app alert after the duplicate drop: ${await alerts(page) || "none"}`);
  check(`${where}: no page errors (duplicate)`, errors.length === 0, errors.join(" | "));
  await context.close();

  // Spring 2027 has 32 courses, the most that a term can have.
  ({ context, page, errors } = await open(browser, 1280, 800, refusing(Array.from({ length: 32 }, (_, index) => `CS ${7000 + index}`))));
  await pickUp(page, "CS 5100");
  await key(page, "ArrowRight");
  await said(page);
  await key(page, "Space");
  const full = await said(page);
  check(`${where}: a drop in a full term does not move the course`, await termOf(page, "CS 5100") === "Fall 2026", await termOf(page, "CS 5100"));
  check(`${where}: the drop message says that the course did not move`, last(full) === "Not moved. CS 5100 stays in Fall 2026.", full.join(" | "));
  check(`${where}: the app alert gives the reason`, await alerts(page) === "Spring 2027 supports up to 32 planned courses.", await alerts(page));
  check(`${where}: no page errors (full term)`, errors.length === 0, errors.join(" | "));
  await context.close();
}

async function phone(browser) {
  const { context, page, errors } = await open(browser, 390, 844);
  const where = "390x844";
  const board = await page.evaluate(() => { const b = document.querySelector(".semester-board"); return `${b.clientWidth} px shown of ${b.scrollWidth} px`; });
  note(`${where}: board ${board}`);
  // Put the course below the sticky top bar, so that the screenshot shows the dragged card.
  await page.evaluate(() => window.scrollTo({ top: document.getElementById("plan-course-CS-5010").getBoundingClientRect().top + window.scrollY - 260, behavior: "instant" }));
  await pickUp(page, "CS 5010");
  await said(page);
  const path = [];
  for (let i = 0; i < 3; i++) { await key(page, "ArrowRight"); path.push(last(await said(page))); }
  const scroll = await page.evaluate(() => document.querySelector(".semester-board").scrollLeft);
  check(`${where}: three Right presses go through each term, and the board scrolls`, path.join(" | ") === "CS 5010 is over Spring 2027. | CS 5010 is over Summer 2027 Co-op. | CS 5010 is over Fall 2027." && scroll > 0, `${path.join(" | ")}; board scrollLeft ${scroll}`);
  if (shots) await page.screenshot({ path: `${shots}-390.png` });
  await key(page, "Space");
  const drop = await said(page);
  check(`${where}: Space drops the course in that term`, await termOf(page, "CS 5010") === "Fall 2027" && last(drop) === "Dropped CS 5010 in Fall 2027.", `${drop.join(" | ")}; now in ${await termOf(page, "CS 5010")}`);
  await pickUp(page, "CS 5010");
  await said(page);
  await key(page, "ArrowLeft");
  const left = await said(page);
  await key(page, "Space");
  await said(page);
  check(`${where}: one Left press and Space move the course to the previous term`, await termOf(page, "CS 5010") === "Summer 2027 Co-op", `${left.join(" | ")}; now in ${await termOf(page, "CS 5010")}`);
  check(`${where}: no page errors`, errors.length === 0, errors.join(" | "));
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await desktop(browser);
    await refusals(browser);
    await phone(browser);
  } finally {
    await browser.close();
  }
  check("no live region text names an internal id", !heard.some((text) => /course:|semester:|Draggable item|droppable/.test(text)), heard.filter((text) => /course:|semester:|Draggable|droppable/.test(text)).slice(0, 3).join(" | "));
  console.log(results.join("\n"));
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`\n${results.filter((line) => line.startsWith("PASS")).length} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
