// TLPM review walk for #360. Run: npm run build; npx vite preview --port 3361 --host 127.0.0.1 --strictPort; node this.cjs http://127.0.0.1:3361
const { chromium } = require("playwright");
const base = process.argv[2];
const CATALOG = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const t = (id, name, courses = []) => ({ id, name, type: "academic", courses: courses.map((code) => ({ code })) });
const N = 12;
const names = Array.from({ length: N }, (_, i) => `Term ${String(i + 1).padStart(2, "0")}`);
const out = [];
const check = (n, ok, d = "") => { out.push(`${ok ? "PASS" : "FAIL"} ${n}${d ? ` (${d})` : ""}`); };
async function open(browser, w, h, plan) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route((u) => u.hostname !== new URL(base).hostname, (r) => r.abort());
  await page.goto(`${base}/${CATALOG}/planner`);
  await page.evaluate(({ key, plan }) => { localStorage.clear(); localStorage.setItem(key, JSON.stringify(plan)); }, { key: `coursesplanner:v2:${CATALOG}:plan`, plan });
  await page.reload();
  await page.waitForSelector('[id^="DndLiveRegion"]', { state: "attached" });
  await page.evaluate(() => { window.__said = []; const r = document.querySelector('[id^="DndLiveRegion"]'); new MutationObserver(() => window.__said.push(r.textContent)).observe(r, { childList: true, characterData: true, subtree: true }); });
  return { ctx, page, errors };
}
const said = (p) => p.evaluate(() => window.__said.splice(0));
const termOf = (p, code) => p.evaluate((id) => document.getElementById(id)?.closest(".semester-column")?.getAttribute("aria-label") ?? "none", `plan-course-${code.replaceAll(" ", "-")}`);
const region = (p) => p.evaluate(() => document.querySelector('[id^="DndLiveRegion"]').textContent);
const scrolls = (p) => p.evaluate(() => `board=${document.querySelector(".semester-board").scrollLeft} win=${window.scrollX},${window.scrollY}`);

async function walk(browser, w, h, gap) {
  const where = `${w}x${h} gap=${gap}ms`;
  const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: names.map((n, i) => t(`t${i}`, n, i === 0 ? ["CS 5100"] : [])) };
  const { ctx, page, errors } = await open(browser, w, h, plan);
  await page.focus("#plan-course-CS-5100 .drag-handle");
  await page.keyboard.press("Space"); await page.waitForTimeout(300); await said(page);
  const winBefore = await page.evaluate(() => window.scrollY);
  const path = [];
  for (let i = 1; i < N; i++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(gap); }
  await page.waitForTimeout(400);
  path.push(await region(page));
  check(`${where}: ${N - 1} Right presses reach the last term`, path[0] === `CS 5100 is over ${names[N - 1]}.`, `${path[0]} ; ${await scrolls(page)}`);
  await page.keyboard.press("ArrowRight"); await page.waitForTimeout(300);
  check(`${where}: Right in the last term stays`, (await region(page)) === `CS 5100 is over ${names[N - 1]}.`, await region(page));
  for (let i = 1; i < 6; i++) { await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(gap); }
  await page.waitForTimeout(400);
  check(`${where}: 5 Left presses go back 5 terms`, (await region(page)) === `CS 5100 is over ${names[N - 6]}.`, `${await region(page)} ; ${await scrolls(page)}`);
  check(`${where}: arrows do not scroll the window vertically`, (await page.evaluate(() => window.scrollY)) === winBefore);
  await page.keyboard.press("Space"); await page.waitForTimeout(400);
  check(`${where}: drop lands in the announced term`, (await termOf(page, "CS 5100")) === names[N - 6], await termOf(page, "CS 5100"));
  const all = (await said(page)).join(" | ");
  check(`${where}: no internal id in the live region`, !/course:|semester:|droppable|Draggable|\bt\d+\b/.test(all), all.slice(-200));
  check(`${where}: no page error`, errors.length === 0, errors.join(";"));
  await ctx.close();
}

async function scrolledStart(browser) {
  // Course in the last term, board scrolled to its end before pickup; Left then back Right.
  const where = "390x844 scrolled start";
  const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: names.map((n, i) => t(`t${i}`, n, i === N - 1 ? ["CS 5100"] : [])) };
  const { ctx, page } = await open(browser, 390, 844, plan);
  await page.evaluate(() => { const b = document.querySelector(".semester-board"); b.scrollLeft = b.scrollWidth; });
  await page.focus("#plan-course-CS-5100 .drag-handle");
  await page.keyboard.press("Space"); await page.waitForTimeout(300);
  const seq = [];
  for (const k of ["ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowRight"]) { await page.keyboard.press(k); await page.waitForTimeout(250); seq.push(await region(page)); }
  check(`${where}: Left x3 then Right x1 walks one term each`, seq.join(" | ") === [N - 2, N - 3, N - 4, N - 3].map((i) => `CS 5100 is over ${names[i]}.`).join(" | "), seq.join(" | "));
  await page.keyboard.press("Escape"); await page.waitForTimeout(200);
  check(`${where}: Escape keeps the course`, (await termOf(page, "CS 5100")) === names[N - 1]);
  await ctx.close();
}

async function refusals(browser) {
  // Duplicate: the same code in Term 01 and Term 02 (validation reports planned duplicates, so a plan can hold it).
  const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [t("a", "Fall 2026", ["CS 5100"]), t("b", "Spring 2027", ["CS 5100"]), t("c", "Summer 2027")] };
  const { ctx, page } = await open(browser, 1280, 800, plan);
  await page.focus("#plan-course-CS-5100 .drag-handle");
  await page.keyboard.press("Space"); await page.waitForTimeout(300);
  await page.keyboard.press("ArrowRight"); await page.waitForTimeout(300);
  await page.keyboard.press("Space"); await page.waitForTimeout(600);
  const counts = await page.evaluate(() => [...document.querySelectorAll(".semester-column")].map((c) => `${c.getAttribute("aria-label")}:${c.querySelectorAll(".drag-handle").length}`).join(","));
  const alerts = await page.evaluate(() => [...document.querySelectorAll('[role="status"],[role="alert"],[aria-live]')].filter((e) => !e.id.startsWith("DndLiveRegion")).map((e) => e.textContent.trim()).filter(Boolean).join(" / "));
  out.push(`INFO duplicate drop: live region="${await region(page)}" columns=${counts} app alerts="${alerts}"`);
  check("duplicate refused drop: live region does not claim a move that did not happen", !(await region(page)).startsWith("Dropped CS 5100 in Spring 2027"), await region(page));
  await ctx.close();
}

async function pointerAndMenu(browser) {
  const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [t("a", "Fall 2026", ["CS 5100", "CS 5010"]), t("b", "Spring 2027"), t("c", "Summer 2027")] };
  const { ctx, page } = await open(browser, 1280, 800, plan);
  const h = await page.locator("#plan-course-CS-5100 .drag-handle").boundingBox();
  const target = await page.locator('.semester-column[aria-label="Spring 2027"]').boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down();
  await page.mouse.move(h.x + 30, h.y + 10, { steps: 5 });
  await page.mouse.move(target.x + 60, target.y + 120, { steps: 15 }); await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(400);
  check("pointer drag moves the course", (await termOf(page, "CS 5100")) === "Spring 2027", await termOf(page, "CS 5100"));
  out.push(`INFO pointer drop live region: "${await region(page)}"`);
  await page.locator("#plan-course-CS-5010 select").selectOption({ label: "Move to Summer 2027" }); await page.waitForTimeout(300);
  check("Move menu moves the course", (await termOf(page, "CS 5010")) === "Summer 2027", await termOf(page, "CS 5010"));
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await walk(browser, 1280, 800, 250); await walk(browser, 1280, 800, 30);
    await walk(browser, 390, 844, 250); await walk(browser, 390, 844, 30);
    await scrolledStart(browser); await refusals(browser); await pointerAndMenu(browser);
  } catch (e) { out.push(`ERROR ${e.stack}`); }
  await browser.close();
  console.log(out.join("\n"));
})();
