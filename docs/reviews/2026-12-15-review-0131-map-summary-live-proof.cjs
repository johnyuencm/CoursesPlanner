// Live proof (review 2026-12-15 0131): with a career target, the map summary region is empty when the map lands, and speaks after a user change.
// Run: npm run build, npm start (wrangler dev on port 3000), then: node docs/reviews/2026-12-15-review-0131-map-summary-live-proof.cjs "$(npm root -g)"
const { chromium } = require(process.argv[2] + "/playwright");
(async () => {
  const key = "northeastern/computer-science-mscs-sea-8b0d00dbda";
  const b = await chromium.launch(); const out = [];
  for (const width of [1200, 390]) {
    const p = await b.newPage({ viewport: { width, height: 800 } });
    const external = [];
    await p.route((u) => u.hostname !== "127.0.0.1", (r) => { external.push(r.request().url()); r.abort(); });
    await p.goto("http://127.0.0.1:3000/" + key + "/planner");
    await p.evaluate((k) => localStorage.setItem(`coursesplanner:v2:${k}:career-target`, "robotics-software-engineer"), key);
    await p.goto("http://127.0.0.1:3000/" + key + "/explore");
    await p.waitForSelector(".graph-summary", { timeout: 20000 });
    await p.waitForTimeout(1500);
    const atLanding = await p.evaluate(() => ({ summary: document.querySelector(".graph-summary").textContent, region: document.querySelector(".graph-summary [role=status]").textContent }));
    await p.selectOption("select:has(option:text('Entire program'))", { index: 0 });
    await p.waitForTimeout(300);
    const afterUser = await p.evaluate(() => document.querySelector(".graph-summary [role=status]").textContent);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    out.push({ width, atLanding, afterUser, scrollWidth: sw, external: external.length });
    await p.close();
  }
  console.log(JSON.stringify(out, null, 1)); await b.close();
})();
