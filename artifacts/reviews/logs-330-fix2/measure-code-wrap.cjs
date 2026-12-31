// What-if measure for #330 fix round 2, on vite preview (workerd), Playwright chromium. Measures only, no checks.
// Up to 620 px, "Unknown credits" makes grid column 3 of a card with a short pill ("Planned") wider, so the title column gets narrower.
// The script puts a long code ("EECE 2150", 4 letters and 4 digits) in the ZZ 9999 card and counts the lines of the code,
// with the new credit text and with the old text "Unknown".
// Run from the repository root, with the preview running: node artifacts/reviews/logs-330-fix2/measure-code-wrap.cjs http://127.0.0.1:8894
const { chromium } = require("playwright");
const base = process.argv[2];
const DS = "northeastern/data-science-ms-ptl-0da0db71be";
const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "ZZ 9999" }] }, { id: "spring", name: "Spring 2027", type: "academic", courses: [] }] };
(async () => {
  const browser = await chromium.launch();
  for (const size of [{ name: "390x844", width: 390, height: 844 }, { name: "620x900", width: 620, height: 900 }]) {
    const page = await (await browser.newContext({ viewport: size })).newPage();
    await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
    await page.goto(`${base}/robots.txt`);
    await page.evaluate(({ key, plan }) => { localStorage.clear(); localStorage.setItem(`coursesplanner:v2:${key}:plan`, JSON.stringify(plan)); }, { key: DS, plan });
    await page.goto(`${base}/${DS}/planner`);
    await page.locator("#plan-course-ZZ-9999").waitFor();
    const result = await page.evaluate(() => {
      const card = document.getElementById("plan-course-ZZ-9999");
      const strong = card.querySelector(".plan-course-title strong");
      const credits = card.querySelector(":scope > .plan-course-credits");
      const lines = () => Math.round(strong.getBoundingClientRect().height / parseFloat(getComputedStyle(strong).lineHeight));
      const title = () => Math.round(card.querySelector(".plan-course-title").getBoundingClientRect().width);
      const out = { pill: card.querySelector(".status-pill").textContent };
      for (const code of ["ZZ 9999", "EECE 2150"]) {
        strong.textContent = code;
        out[`${code} with "${credits.textContent}"`] = `title ${title()} px, code ${lines()} line(s)`;
        const text = credits.textContent;
        credits.textContent = "Unknown";
        out[`${code} with "Unknown"`] = `title ${title()} px, code ${lines()} line(s)`;
        credits.textContent = text;
      }
      return out;
    });
    console.log(size.name, JSON.stringify(result));
    await page.context().close();
  }
  await browser.close();
})().catch((error) => { console.log(`The script could not run: ${error.stack}`); process.exit(2); });
