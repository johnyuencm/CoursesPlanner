// Layout measures of the plan card for #330 fix round 2, on vite preview (workerd), Playwright chromium. Measures only, no checks.
// 1. UA330-1 made the credit text of a placeholder longer ("Unknown" to "Unknown credits"). Up to 860 px the credit text
//    shares grid column 3 with the status pill, so a longer text can make the title column narrower.
//    The script measures the title width, then puts back the old text in the page and measures again.
// 2. The element screenshot at 390x844 showed the "Move to" select cut at the left edge of the card.
//    The script measures the actions row of each card against the card.
// Run from the repository root, with the preview running: node artifacts/reviews/logs-330-fix2/measure-card.cjs http://127.0.0.1:8894
const { chromium } = require("playwright");
const base = process.argv[2];
const DS = "northeastern/data-science-ms-ptl-0da0db71be";
const courses = [{ code: "GE 1111" }, { code: "ZZ 9999" }, { code: "EECE 2150" }, { code: "DS 7995", credits: 3 }];
const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses }, { id: "spring", name: "Spring 2027", type: "academic", courses: [] }] };
const OLD = { "GE 1111": "Unknown", "ZZ 9999": "Unknown" };

(async () => {
  const browser = await chromium.launch();
  for (const size of [{ name: "390x844", width: 390, height: 844 }, { name: "1280x800", width: 1280, height: 800 }]) {
    const page = await (await browser.newContext({ viewport: size })).newPage();
    await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
    await page.goto(`${base}/robots.txt`);
    await page.evaluate(({ key, plan }) => { localStorage.clear(); localStorage.setItem(`coursesplanner:v2:${key}:plan`, JSON.stringify(plan)); }, { key: DS, plan });
    await page.goto(`${base}/${DS}/planner`);
    await page.waitForFunction((n) => document.querySelectorAll("article.plan-course").length === n, courses.length, { timeout: 15000 });
    for (const { code } of courses) {
      const measure = await page.evaluate(({ id, old }) => {
        const card = document.getElementById(id);
        const width = (selector) => Math.round(card.querySelector(selector)?.getBoundingClientRect().width ?? -1);
        const credits = card.querySelector(":scope > .plan-course-credits");
        const now = { title: width(".plan-course-title"), pill: width(".status-pill"), credits: width(":scope > .plan-course-credits") };
        let before = null;
        if (old) {
          const text = credits.textContent;
          credits.textContent = old;
          before = { title: width(".plan-course-title"), credits: width(":scope > .plan-course-credits") };
          credits.textContent = text;
        }
        const frame = card.getBoundingClientRect();
        const actions = card.querySelector(".plan-course-actions");
        const select = actions.querySelector("select").getBoundingClientRect();
        const column = card.closest(".semester-column")?.getBoundingClientRect();
        const top = document.elementFromPoint(select.left + 3, select.top + select.height / 2);
        return {
          now, before,
          card: Math.round(frame.width),
          actionsOverflow: actions.scrollWidth - actions.clientWidth,
          selectLeftOfCard: Math.round(frame.left - select.left),
          selectLeftOfColumn: column ? Math.round(column.left - select.left) : null,
          selectEdgeShows: top === actions.querySelector("select") || actions.querySelector("label")?.contains(top) || false,
        };
      }, { id: `plan-course-${code.replaceAll(" ", "-")}`, old: OLD[code] ?? null });
      console.log(`${size.name} ${code}: card ${measure.card} px; title ${measure.now.title} px, pill ${measure.now.pill} px, credits ${measure.now.credits} px` +
        (measure.before ? `; with the old text "${OLD[code]}": title ${measure.before.title} px, credits ${measure.before.credits} px` : ""));
      console.log(`${size.name} ${code}: actions row overflow ${measure.actionsOverflow} px; the select starts ${measure.selectLeftOfCard} px left of the card and ${measure.selectLeftOfColumn} px left of the term column; its left edge shows: ${measure.selectEdgeShows}`);
    }
    await page.context().close();
  }
  await browser.close();
})().catch((error) => { console.log(`The script could not run: ${error.stack}`); process.exit(2); });
