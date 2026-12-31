// UA re-check of #330 fix round 2: live plan cards on vite preview (workerd), Playwright Chromium, deviceScaleFactor 1.
// Usage: node ua2-cards.cjs <base url> <label> [emulate-eb12445]
// "emulate-eb12445" puts back the eb12445 card text "Unknown" and the eb12445 phone rule (credits in grid column 3), in the live page.
const { chromium } = require("playwright");
const path = require("path");
const [base, label, mode] = process.argv.slice(2);
const DS = "northeastern/data-science-ms-ptl-0da0db71be";
const courses = [{ code: "GE 1111" }, { code: "ZZ 9999" }, { code: "ENGR 155M" }, { code: "EECE 2150" }, { code: "ARTG 5100" }, { code: "DS 7995", credits: 3 }, { code: "DS 5220" }];
const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses }, { id: "spring", name: "Spring 2027", type: "academic", courses: [] }] };
const sizes = [[320, 700], [375, 812], [390, 844], [620, 900], [621, 900], [1280, 800]];
const out = path.join(__dirname);
(async () => {
  const browser = await chromium.launch();
  for (const [width, height] of sizes) {
    const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage();
    await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
    await page.goto(`${base}/robots.txt`);
    await page.evaluate(({ key, plan }) => { localStorage.clear(); localStorage.setItem(`coursesplanner:v2:${key}:plan`, JSON.stringify(plan)); }, { key: DS, plan });
    await page.goto(`${base}/${DS}/planner`);
    await page.waitForFunction((n) => document.querySelectorAll("article.plan-course").length === n, courses.length, { timeout: 20000 });
    if (mode === "emulate-eb12445") await page.evaluate(() => {
      document.querySelectorAll(".plan-course-credits").forEach((el) => { if (el.textContent.startsWith("Unknown")) el.textContent = "Unknown"; });
      const s = document.createElement("style");
      s.textContent = "@media (max-width: 620px) { .plan-course-credits { grid-column: 3 !important; justify-self: auto !important; } }";
      document.head.append(s);
    });
    const rows = await page.evaluate((codes) => codes.map((code) => {
      const card = document.getElementById(`plan-course-${code.replaceAll(" ", "-")}`);
      if (!card) return { code, missing: true };
      const r = (el) => el ? el.getBoundingClientRect() : null;
      const c = r(card), cs = getComputedStyle(card);
      const innerRight = c.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
      const innerLeft = c.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
      const strong = card.querySelector(".plan-course-title strong");
      const lh = parseFloat(getComputedStyle(strong).lineHeight) || parseFloat(getComputedStyle(strong).fontSize) * 1.5;
      const credits = card.querySelector(":scope > .plan-course-credits");
      // Text width: a range over the text node, because white-space: nowrap lets the text pass its box.
      const range = document.createRange(); range.selectNodeContents(credits); const tr = range.getBoundingClientRect();
      const pill = card.querySelector(".status-pill"), title = card.querySelector(".plan-course-title");
      const csel = card.querySelector(":scope > .credit-select"), cselSel = csel?.querySelector("select");
      const move = card.querySelector(".plan-course-actions select");
      const overlap = (a, b) => a && b && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      const ttr = (() => { const rg = document.createRange(); rg.selectNodeContents(strong); return rg.getClientRects().length; })();
      return {
        code, card: Math.round(c.width), codeLines: ttr, codeHeight: Math.round(r(strong).height), lineHeight: Math.round(lh),
        title: Math.round(r(title).width), pill: pill.textContent, pillW: Math.round(r(pill).width),
        credits: credits.textContent, creditsBox: Math.round(r(credits).width), creditsText: Math.round(tr.width),
        textPastBox: Math.round(Math.max(0, tr.right - r(credits).right, r(credits).left - tr.left) * 10) / 10,
        textPastCard: Math.round(Math.max(0, tr.right - innerRight) * 10) / 10,
        creditsOverlaps: ["pill", "title", "credit select"].filter((n, i) => overlap(tr, [r(pill), r(title), r(cselSel)][i])),
        creditSelect: csel ? `${Math.round(r(cselSel).width)} px, right past card ${Math.round(Math.max(0, r(cselSel).right - innerRight))} px` : "none",
        moveLeftCut: Math.round(Math.max(0, innerLeft - r(move).left)), moveLeftOutsideBorder: Math.round(Math.max(0, c.left - r(move).left)),
        cardOverflowX: card.scrollWidth - card.clientWidth,
      };
    }), courses.map((x) => x.code));
    const pageOverflow = await page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);
    console.log(`== ${label}${mode ? " (" + mode + ")" : ""} ${width}x${height}: page horizontal overflow ${pageOverflow} px`);
    for (const row of rows) console.log(JSON.stringify(row));
    const col = page.locator(".semester-column").first();
    await col.screenshot({ path: path.join(out, `${label}${mode ? "-eb12445" : ""}-column-${width}.png`) });
    await page.context().close();
  }
  await browser.close();
})().catch((e) => { console.log(`script error: ${e.stack}`); process.exit(2); });
