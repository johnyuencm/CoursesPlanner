// UA re-check of #330 UA330-2: live issue rail kicker and h2 for three issue mixes, vite preview (workerd), Playwright Chromium.
// Usage: node ua2-rail.cjs <base url>
const { chromium } = require("playwright");
const path = require("path");
const base = process.argv[2];
const DS = "northeastern/data-science-ms-ptl-0da0db71be";
const mixes = { mixed: ["GE 1111", "EECE 2150"], reviewOnly: ["GE 1111"], unmetOnly: ["EECE 2150"] };
(async () => {
  const browser = await chromium.launch();
  for (const [width, height] of [[390, 844], [1280, 800]]) for (const [name, codes] of Object.entries(mixes)) {
    const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage();
    await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
    await page.goto(`${base}/robots.txt`);
    const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: codes.map((code) => ({ code })) }] };
    await page.evaluate(({ key, plan }) => { localStorage.clear(); localStorage.setItem(`coursesplanner:v2:${key}:plan`, JSON.stringify(plan)); }, { key: DS, plan });
    await page.goto(`${base}/${DS}/planner`);
    await page.locator("#plan-issue-heading").waitFor({ timeout: 20000 });
    await page.waitForFunction(() => document.querySelectorAll("article.plan-course").length > 0);
    const r = await page.evaluate(() => ({
      kicker: document.querySelector(".audit-heading .section-kicker").textContent.trim(),
      status: document.querySelector(".audit-heading .audit-status").textContent.trim(),
      h2: document.getElementById("plan-issue-heading").textContent.trim(),
      h2Visible: [...document.getElementById("plan-issue-heading").childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim(),
      pills: [...document.querySelectorAll(".plan-course .status-pill")].map((p) => p.textContent),
    }));
    console.log(`${width}x${height} ${name}: ${JSON.stringify(r)}`);
    await page.locator("#plan-issue-rail").screenshot({ path: path.join(__dirname, `branch-rail-${name}-${width}.png`) });
    await page.context().close();
  }
  await browser.close();
})().catch((e) => { console.log(`script error: ${e.stack}`); process.exit(2); });
