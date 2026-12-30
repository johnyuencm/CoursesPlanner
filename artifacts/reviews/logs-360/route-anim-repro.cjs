// Repro of a defect that the #360 walk found (fix round 1). It is not part of #360 and is on master too.
// The drag overlay is in .route-view. The route-in animation (220 ms, app/globals.css) gives .route-view a transform.
// A fixed element in a transformed element is placed inside that element, not in the viewport.
// dnd-kit measures the overlay position once, when the overlay mounts. A drag that starts during the animation keeps that wrong position,
// so the keyboard drag starts over the wrong term, and each arrow press counts from that term.
// The script restarts the animation just before Space, five times, and picks up a course with no animation five times.
// Run from the repository root, with the preview of live-walk.cjs running:
//   NODE_PATH="$(npm root -g)" node artifacts/reviews/logs-360/route-anim-repro.cjs http://127.0.0.1:8893
const { chromium } = require("playwright");
const base = process.argv[2] ?? "http://127.0.0.1:8893";
const CATALOG = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const term = (id, name, type = "academic", courses = []) => ({ id, name, type, courses: courses.map((code) => ({ code })) });
const semesters = [term("fall-2026", "Fall 2026", "academic", ["CS 5100", "CS 5010"]), term("spring-2027", "Spring 2027"), term("summer-2027-coop", "Summer 2027 Co-op", "coop"), term("fall-2027", "Fall 2027"), term("spring-2028", "Spring 2028")];
(async () => {
  const browser = await chromium.launch();
  const counts = {};
  for (const restart of [false, true]) {
    for (let run = 0; run < 5; run++) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
      await page.goto(`${base}/${CATALOG}/planner`);
      await page.evaluate(({ key, plan }) => { localStorage.clear(); localStorage.setItem(key, JSON.stringify(plan)); }, { key: `coursesplanner:v2:${CATALOG}:plan`, plan: { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters } });
      await page.reload();
      await page.waitForSelector("#plan-course-CS-5100 .drag-handle");
      // Wait until the first route-in animation ends, so only the restart (if any) can run during the pickup.
      await page.waitForFunction(() => !document.querySelector(".route-view").getAnimations().length);
      await page.evaluate(() => window.scrollTo({ top: document.querySelector(".drag-note").getBoundingClientRect().top + window.scrollY - 140, behavior: "instant" }));
      await page.focus("#plan-course-CS-5100 .drag-handle");
      if (restart) await page.evaluate(() => { const view = document.querySelector(".route-view"); view.style.animation = "none"; void view.offsetHeight; view.style.animation = ""; });
      await page.keyboard.press("Space");
      await page.waitForTimeout(400);
      const region = () => page.evaluate(() => document.querySelector('[id^="DndLiveRegion"]').textContent);
      const pickup = await region();
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(400);
      const right = await region();
      await page.keyboard.press("Space");
      await page.waitForTimeout(400);
      const where = await page.evaluate(() => document.getElementById("plan-course-CS-5100")?.closest(".semester-column")?.getAttribute("aria-label"));
      const key = `${restart ? "animation running at pickup" : "no animation at pickup"}: pickup "${pickup}" / Right "${right}" / dropped in ${where}`;
      counts[key] = (counts[key] ?? 0) + 1;
      await context.close();
    }
  }
  for (const [key, count] of Object.entries(counts)) console.log(`${count}x ${key}`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(2); });
