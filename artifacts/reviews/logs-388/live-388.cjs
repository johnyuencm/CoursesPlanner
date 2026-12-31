// #388 live check: plan card layout on vite preview (workerd), Playwright Chromium, deviceScaleFactor 1.
// Usage: node live-388.cjs <base url> [label]. Exit 0 when every check passes, 1 when one fails.
// Plan and courses come from the #330 UA re-check (artifacts/reviews/2026-12-30-330-user_advocate-r2.md).
const { chromium } = require("playwright");
const path = require("path");
const [base, label = "run"] = process.argv.slice(2);
const DS = "northeastern/data-science-ms-ptl-0da0db71be";
const courses = [{ code: "GE 1111" }, { code: "ZZ 9999" }, { code: "ENGR 155M" }, { code: "EECE 2150" }, { code: "ARTG 5100" }, { code: "DS 7995", credits: 3 }, { code: "DS 5220" }];
const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses }, { id: "spring", name: "Spring 2027", type: "academic", courses: [] }] };
// 320, 390, 621 and 1280 are the widths of the issue. 375, 620 and 860 are breakpoint neighbours.
const sizes = [[320, 700], [375, 812], [390, 844], [620, 900], [621, 900], [860, 900], [1280, 800]];
let pass = 0, fail = 0;
const check = (ok, what) => { if (ok) pass++; else { fail++; console.log(`FAIL ${what}`); } };
(async () => {
  const browser = await chromium.launch();
  for (const [width, height] of sizes) {
    const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage();
    await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
    await page.goto(`${base}/robots.txt`);
    await page.evaluate(({ key, plan }) => { localStorage.clear(); localStorage.setItem(`coursesplanner:v2:${key}:plan`, JSON.stringify(plan)); }, { key: DS, plan });
    await page.goto(`${base}/${DS}/planner`);
    await page.waitForFunction((n) => document.querySelectorAll("article.plan-course").length === n, courses.length, { timeout: 20000 });
    const rows = await page.evaluate((codes) => codes.map((code) => {
      const card = document.getElementById(`plan-course-${code.replaceAll(" ", "-")}`);
      const r = (el) => el.getBoundingClientRect();
      const c = r(card), cs = getComputedStyle(card);
      const innerLeft = c.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
      const innerRight = c.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
      const col = card.closest(".semester-column"), k = r(col);
      const strong = card.querySelector(".plan-course-title strong");
      const lines = (el) => { const g = document.createRange(); g.selectNodeContents(el); return new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size; };
      const credits = card.querySelector(":scope > .plan-course-credits");
      const g = document.createRange(); g.selectNodeContents(credits); const tr = g.getBoundingClientRect();
      const pill = card.querySelector(".status-pill"), title = card.querySelector(".plan-course-title");
      const tg = document.createRange(); tg.selectNodeContents(strong); const codeBox = tg.getBoundingClientRect();
      const csel = card.querySelector(":scope > .credit-select select");
      const move = card.querySelector(".plan-course-actions select");
      const overlap = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      const round = (n) => Math.round(n * 10) / 10;
      const controls = [...card.querySelectorAll("button, select")].map((el) => r(el));
      return {
        code, card: Math.round(c.width), codeLines: lines(strong), title: Math.round(r(title).width),
        pill: pill.textContent, pillW: Math.round(r(pill).width), pillLines: lines(pill),
        pillBelowTitle: r(pill).top >= r(title).bottom - 0.5, codeOverlapsPill: overlap(codeBox, r(pill)),
        codePastTitle: round(Math.max(0, codeBox.right - r(title).right)),
        pillPastCard: round(Math.max(0, r(pill).right - innerRight)),
        credits: credits.textContent, creditsLines: lines(credits),
        creditsPastBox: round(Math.max(0, tr.right - r(credits).right, r(credits).left - tr.left)),
        creditsPastCard: round(Math.max(0, tr.right - innerRight, innerLeft - tr.left)),
        creditsOverlap: [pill, title, csel].filter(Boolean).some((el) => overlap(tr, r(el))),
        creditSelect: csel ? Math.round(r(csel).width) : 0,
        creditSelectPastCard: csel ? round(Math.max(0, r(csel).right - innerRight, innerLeft - r(csel).left)) : 0,
        moveLeftPastCard: round(Math.max(0, innerLeft - r(move).left)), moveRightPastCard: round(Math.max(0, r(move).right - innerRight)),
        controlsPastColumn: round(Math.max(0, ...controls.map((x) => Math.max(k.left - x.left, x.right - k.right)))),
        cardOverflowX: card.scrollWidth - card.clientWidth,
      };
    }), courses.map((x) => x.code));
    const pageOverflow = await page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);
    console.log(`== ${label} ${width}x${height}: page horizontal overflow ${pageOverflow} px`);
    check(pageOverflow === 0, `${width} page overflow ${pageOverflow}`);
    for (const row of rows) {
      console.log(JSON.stringify(row));
      const at = `${width} ${row.code}`;
      // Item 1: the credit text stays in its grid cell and in the card.
      check(row.creditsPastBox === 0 && row.creditsPastCard === 0 && !row.creditsOverlap, `${at} item 1 credit text past box ${row.creditsPastBox}, past card ${row.creditsPastCard}, overlap ${row.creditsOverlap}`);
      // Item 2: the Move-to select stays inside the card content box; no control is cut by the column.
      check(row.moveLeftPastCard === 0 && row.moveRightPastCard === 0 && row.controlsPastColumn === 0 && row.cardOverflowX === 0, `${at} item 2 move select left ${row.moveLeftPastCard}, right ${row.moveRightPastCard}, controls past column ${row.controlsPastColumn}, card overflow ${row.cardOverflowX}`);
      // Item 3: the credit select does not squeeze the title. DS 7995 (credit select) and DS 5220 (no select) have the same "Planned" pill.
      check(row.creditSelectPastCard === 0, `${at} item 3 credit select past card ${row.creditSelectPastCard}`);
      // Item 4: the course code stays on one line inside the title; the pill stays on one line, in the card, off the code.
      check(row.codeLines === 1 && row.codePastTitle === 0 && row.pillLines === 1 && row.pillPastCard === 0 && !row.codeOverlapsPill, `${at} item 4 code lines ${row.codeLines}, code past title ${row.codePastTitle}, pill lines ${row.pillLines}, pill past card ${row.pillPastCard}, code overlaps pill ${row.codeOverlapsPill}`);
    }
    const ds = (code) => rows.find((x) => x.code === code);
    check(ds("DS 7995").title >= ds("DS 5220").title, `${width} item 3 title DS 7995 ${ds("DS 7995").title} px < DS 5220 ${ds("DS 5220").title} px`);
    console.log(`item 3 title: DS 7995 ${ds("DS 7995").title} px, DS 5220 ${ds("DS 5220").title} px`);
    await page.locator(".semester-column").first().screenshot({ path: path.join(__dirname, `${label}-column-${width}.png`) });
    await page.context().close();
  }
  await browser.close();
  console.log(`RESULT ${label}: ${pass} pass, ${fail} fail`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log(`script error: ${e.stack}`); process.exit(2); });
