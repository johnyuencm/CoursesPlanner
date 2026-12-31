// Probe: explorer search input and a placeholder card ("Unknown credits"), branch build. Usage: node ua-explorer.cjs <base> <out>
const { chromium } = require("playwright");
const [base, out] = process.argv.slice(2);
const DS = "northeastern/data-science-ms-ptl-0da0db71be";
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage();
    await p.route((u) => u.hostname !== new URL(base).hostname, (r) => r.abort());
    await p.goto(`${base}/${DS}/courses`); await p.waitForLoadState("networkidle").catch(() => {});
    const inputs = await p.evaluate(() => [...document.querySelectorAll("input")].map((i) => `${i.type}|${i.id}|${i.getAttribute("aria-label")}|${i.placeholder}`));
    console.log(`OBS ${w}x${h} inputs ${JSON.stringify(inputs)}`);
    const box = p.locator("main input[type=search], main input[type=text]").first();
    await box.fill("GE 1111"); await p.waitForTimeout(600);
    const cards = await p.evaluate(() => [...document.querySelectorAll(".course-card")].slice(0, 2).map((c) => c.innerText.replace(/\s+/g, " ").trim().slice(0, 260)));
    console.log(`OBS ${w}x${h} explorer GE 1111 cards ${JSON.stringify(cards)}`);
    const card = p.locator(".course-card", { hasText: "GE 1111" }).first();
    if (await card.count()) { await card.scrollIntoViewIfNeeded(); await card.screenshot({ path: `${out}/branch-explorer-GE1111-card-${w}x${h}.png` }); }
    await p.goto(`${base}/${DS}/courses/GE%201111`).catch(() => {}); await p.waitForLoadState("networkidle").catch(() => {});
    console.log(`OBS ${w}x${h} course page GE 1111 status ${await p.evaluate(() => document.title)} | has "Unknown credits": ${await p.evaluate(() => document.body.innerText.includes("Unknown credits"))}`);
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(2); });
