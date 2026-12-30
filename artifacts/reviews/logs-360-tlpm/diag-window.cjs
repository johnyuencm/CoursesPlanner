const { chromium } = require("playwright");
const base = process.argv[2]; const CATALOG = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const t = (id, name, courses = []) => ({ id, name, type: "academic", courses: courses.map((code) => ({ code })) });
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }); const page = await ctx.newPage();
  await page.route((u) => u.hostname !== new URL(base).hostname, (r) => r.abort());
  await page.goto(`${base}/${CATALOG}/planner`);
  const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: Array.from({length:12},(_,i)=>t(`t${i}`,`Term ${i+1}`, i===0?["CS 5100"]:[])) };
  await page.evaluate(({ key, plan }) => { localStorage.clear(); localStorage.setItem(key, JSON.stringify(plan)); }, { key: `coursesplanner:v2:${CATALOG}:plan`, plan });
  await page.reload(); await page.waitForSelector("#plan-course-CS-5100 .drag-handle");
  const s = () => page.evaluate(() => `board=${document.querySelector(".semester-board").scrollLeft} winY=${window.scrollY}`);
  console.log("load", await s());
  await page.focus("#plan-course-CS-5100 .drag-handle"); console.log("focus", await s());
  await page.keyboard.press("Space"); for (const ms of [50,300,800,1500]) { await page.waitForTimeout(ms); console.log("space+", ms, await s()); }
  for (let i=0;i<12;i++){ await page.keyboard.press("ArrowRight"); await page.waitForTimeout(300); console.log("right", await s()); }
  for(let i=0;i<5;i++){await page.keyboard.press("ArrowLeft");await page.waitForTimeout(300);console.log("left",await s());}
  await page.keyboard.press("ArrowDown"); await page.waitForTimeout(300); console.log("down", await s());
  await page.keyboard.press("Escape"); await page.waitForTimeout(300);
  // pointer drag with handle in view
  await page.locator("#plan-course-CS-5100 .drag-handle").scrollIntoViewIfNeeded();
  await page.evaluate(() => { document.querySelector(".semester-board").scrollLeft = 0; });
  const h = await page.locator("#plan-course-CS-5100 .drag-handle").boundingBox();
  const tg = await page.locator('.semester-column[aria-label="Term 2"]').boundingBox();
  console.log("handle", JSON.stringify(h), "target", JSON.stringify(tg));
  await page.mouse.move(h.x + h.width/2, h.y + h.height/2); await page.mouse.down();
  await page.mouse.move(h.x + h.width/2 + 20, h.y + h.height/2, { steps: 5 });
  await page.mouse.move(tg.x + 40, h.y + h.height/2, { steps: 20 }); await page.waitForTimeout(200);
  console.log("region during", await page.evaluate(() => document.querySelector('[id^="DndLiveRegion"]').textContent));
  await page.mouse.up(); await page.waitForTimeout(400);
  console.log("after pointer", await page.evaluate(() => document.getElementById("plan-course-CS-5100")?.closest(".semester-column")?.getAttribute("aria-label")), await page.evaluate(() => document.querySelector('[id^="DndLiveRegion"]').textContent));
  await b.close();
})();
