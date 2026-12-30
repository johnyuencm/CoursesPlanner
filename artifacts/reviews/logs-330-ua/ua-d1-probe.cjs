// Probe of the stress-walk D1 FAIL on the Courses explorer: what is the ".empty-state" while /api/catalog is delayed 2.5 s. Usage: node ua-d1-probe.cjs <base>
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })).newPage();
  await p.route((u) => u.toString().includes("/api/catalog"), async (r) => { await new Promise((s) => setTimeout(s, 2500)); await r.continue(); });
  await p.goto(process.argv[2] + "/northeastern/cybersecurity-ms-429a5fa183/courses");
  for (const t of [300, 1000, 2000]) {
    await p.waitForTimeout(t === 300 ? 300 : t - 300);
    console.log(`OBS t~${t}ms`, JSON.stringify(await p.evaluate(() => [...document.querySelectorAll(".empty-state, [aria-busy], .skeleton, [class*=skeleton], [class*=loading]")].map((e) => { const r = e.getBoundingClientRect(); return `${e.className}|${Math.round(r.top)}..${Math.round(r.bottom)}|${e.innerText.replace(/\s+/g, " ").trim().slice(0, 80)}`; }))));
  }
  await b.close();
})();
