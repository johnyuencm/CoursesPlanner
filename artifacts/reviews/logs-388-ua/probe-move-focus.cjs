// #388 UA probe: after a keyboard move with the Move select (ArrowDown), where is the focus, and is a live message given?
const { chromium } = require("playwright");
const base = process.argv[2], DS = "northeastern/data-science-ms-ptl-0da0db71be";
const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "DS 5220" }, { code: "ARTG 5100" }] }, { id: "spring", name: "Spring 2027", type: "academic", courses: [] }] };
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await p.route((u) => u.hostname !== new URL(base).hostname, (r) => r.abort());
  await p.goto(`${base}/robots.txt`);
  await p.evaluate(({ k, plan }) => { localStorage.clear(); localStorage.setItem(`coursesplanner:v2:${k}:plan`, JSON.stringify(plan)); }, { k: DS, plan });
  await p.goto(`${base}/${DS}/planner`);
  await p.waitForSelector("article.plan-course");
  await p.locator("#plan-course-DS-5220 .plan-course-actions select").focus();
  await p.keyboard.press("ArrowDown");
  await p.waitForTimeout(500);
  console.log(await p.evaluate(() => {
    const a = document.activeElement;
    const live = [...document.querySelectorAll("[role=status], [aria-live]")].map((e) => e.textContent.trim()).filter(Boolean).slice(0, 3);
    return JSON.stringify({ focus: `${a.tagName} ${a.getAttribute("aria-label") ?? ""} in ${a.closest("article")?.id ?? "no card"}`, card: document.getElementById("plan-course-DS-5220")?.closest(".semester-column")?.querySelector("input")?.value, live });
  }));
  await b.close();
})();
