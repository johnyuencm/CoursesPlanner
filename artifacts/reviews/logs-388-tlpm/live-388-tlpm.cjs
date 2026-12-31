// #388 TLPM review live check. It runs the implementer layout check (logs-388/live-388.cjs) with more widths and more cards,
// then checks the accessible names, the focus order, the Move select focus outline and drag and drop.
// Usage: node live-388-tlpm.cjs <base url> [label] [--layout-only]. Exit 0 when every check passes, 1 when one fails.
const { chromium } = require("playwright");
const [base, label = "run", mode] = process.argv.slice(2);
const DS = "northeastern/data-science-ms-ptl-0da0db71be";
// The 7 cards of the implementer check, plus the widest legal code (#388 item 4 limit) and a card in a co-op term.
const fall = [{ code: "GE 1111" }, { code: "ZZ 9999" }, { code: "ENGR 155M" }, { code: "EECE 2150" }, { code: "ARTG 5100" }, { code: "DS 7995", credits: 3 }, { code: "DS 5220" }, { code: "ZZZZZZ 9999ZZ" }];
const coop = [{ code: "DS 5110" }];
const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [
  { id: "fall", name: "Fall 2026", type: "academic", courses: fall },
  { id: "spring", name: "Spring 2027", type: "academic", courses: [] },
  { id: "coop", name: "Co-op 2027", type: "coop", courses: coop }] };
const all = [...fall, ...coop].map((x) => x.code);
// 1000, 1180 and 1181 are in the 861-1279 range that the implementer did not check. 1181 and 1180 are a breakpoint pair.
const sizes = [[320, 700], [375, 812], [390, 844], [620, 900], [621, 900], [860, 900], [1000, 800], [1180, 800], [1181, 800], [1280, 800]];
let pass = 0, fail = 0;
const check = (ok, what) => { if (ok) pass++; else { fail++; console.log(`FAIL ${what}`); } };
const open = async (browser, width, height) => {
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage();
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}/robots.txt`);
  await page.evaluate(({ key, plan }) => { localStorage.clear(); localStorage.setItem(`coursesplanner:v2:${key}:plan`, JSON.stringify(plan)); }, { key: DS, plan });
  await page.goto(`${base}/${DS}/planner`);
  await page.waitForFunction((n) => document.querySelectorAll("article.plan-course").length === n, all.length, { timeout: 20000 });
  return page;
};
(async () => {
  const browser = await chromium.launch();
  for (const [width, height] of sizes) {
    const page = await open(browser, width, height);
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
      const pill = card.querySelector(".status-pill"), title = card.querySelector(".plan-course-title"), name = title.querySelector("span");
      const tg = document.createRange(); tg.selectNodeContents(strong); const codeBox = tg.getBoundingClientRect();
      const csel = card.querySelector(":scope > .credit-select select");
      const move = card.querySelector(".plan-course-actions select");
      const overlap = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      const round = (n) => Math.round(n * 10) / 10;
      const controls = [...card.querySelectorAll("button, select")].map((el) => r(el));
      return {
        code, coop: !!card.closest(".coop-term"), card: Math.round(c.width), codeLines: lines(strong), title: Math.round(r(title).width), name: Math.round(r(name).width),
        pill: pill.textContent, pillLines: lines(pill), pillBelowTitle: r(pill).top >= r(title).bottom - 0.5, codeOverlapsPill: overlap(codeBox, r(pill)),
        codePastTitle: round(Math.max(0, codeBox.right - r(title).right)), pillPastCard: round(Math.max(0, r(pill).right - innerRight)),
        creditsPastBox: round(Math.max(0, tr.right - r(credits).right, r(credits).left - tr.left)),
        creditsPastCard: round(Math.max(0, tr.right - innerRight, innerLeft - tr.left)),
        creditsOverlap: [pill, title, csel].filter(Boolean).some((el) => overlap(tr, r(el))),
        creditSelectPastCard: csel ? round(Math.max(0, r(csel).right - innerRight, innerLeft - r(csel).left)) : 0,
        move: `${Math.round(r(move).width)}x${Math.round(r(move).height)}`,
        moveLeftPastCard: round(Math.max(0, innerLeft - r(move).left)), moveRightPastCard: round(Math.max(0, r(move).right - innerRight)),
        controlsPastColumn: round(Math.max(0, ...controls.map((x) => Math.max(k.left - x.left, x.right - k.right)))),
        cardOverflowX: card.scrollWidth - card.clientWidth,
      };
    }), all);
    const pageOverflow = await page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);
    console.log(`== ${label} ${width}x${height}: page horizontal overflow ${pageOverflow} px`);
    check(pageOverflow === 0, `${width} page overflow ${pageOverflow}`);
    for (const row of rows) {
      console.log(JSON.stringify(row));
      const at = `${width} ${row.code}`;
      check(row.creditsPastBox === 0 && row.creditsPastCard === 0 && !row.creditsOverlap, `${at} item 1 credit text past box ${row.creditsPastBox}, past card ${row.creditsPastCard}, overlap ${row.creditsOverlap}`);
      check(row.moveLeftPastCard === 0 && row.moveRightPastCard === 0 && row.controlsPastColumn === 0 && row.cardOverflowX === 0, `${at} item 2 move left ${row.moveLeftPastCard}, right ${row.moveRightPastCard}, controls past column ${row.controlsPastColumn}, card overflow ${row.cardOverflowX}`);
      check(row.creditSelectPastCard === 0, `${at} item 3 credit select past card ${row.creditSelectPastCard}`);
      check(row.codeLines === 1 && row.codePastTitle === 0 && row.pillLines === 1 && row.pillPastCard === 0 && !row.codeOverlapsPill, `${at} item 4 code lines ${row.codeLines}, code past title ${row.codePastTitle}, pill lines ${row.pillLines}, pill past card ${row.pillPastCard}, overlaps pill ${row.codeOverlapsPill}`);
      // The course name keeps some width: contain: inline-size must not make it 0 px wide.
      check(row.name >= 40, `${at} course name width ${row.name}`);
    }
    const ds = (code) => rows.find((x) => x.code === code);
    check(ds("DS 7995").title >= ds("DS 5220").title, `${width} item 3 title DS 7995 ${ds("DS 7995").title} < DS 5220 ${ds("DS 5220").title}`);
    await page.context().close();
  }
  if (mode !== "--layout-only") for (const [width, height] of [[390, 844], [1280, 800]]) {
    const page = await open(browser, width, height);
    console.log(`== ${label} ${width}: names, focus, drag`);
    for (const code of all) {
      const card = page.locator(`#plan-course-${code.replaceAll(" ", "-")}`);
      // The title button name starts with the code and holds the course name; the Move select has its name.
      const titleName = (await card.locator(".plan-course-title").ariaSnapshot()).trim();
      const courseName = await card.locator(".plan-course-title span").textContent();
      if (width === 390) console.log(`${code} title: ${titleName}`);
      check(titleName.includes(`button "${code} ${courseName}"`), `${width} ${code} title button name ${titleName}`);
      check((await card.getByRole("combobox", { name: `Move ${code}`, exact: true }).count()) === 1, `${width} ${code} Move select name`);
    }
    // Focus order in a card is the DOM order: handle, title, credit select, Move select, then the other actions.
    for (const code of ["DS 7995", "GE 1111"]) {
      const id = `plan-course-${code.replaceAll(" ", "-")}`;
      const expected = await page.evaluate((id) => [...document.getElementById(id).querySelectorAll("button, select, a[href], input")].filter((el) => !el.disabled && el.tabIndex >= 0).map((el) => el.getAttribute("aria-label") || el.className || el.tagName), id);
      await page.locator(`#${id} .drag-handle`).focus();
      const got = [];
      for (let i = 0; i < expected.length; i++) {
        got.push(await page.evaluate((id) => { const el = document.activeElement; return el.closest(`#${id}`) ? el.getAttribute("aria-label") || el.className || el.tagName : "OUTSIDE"; }, id));
        await page.keyboard.press("Tab");
      }
      console.log(`${code} focus order: ${got.join(" | ")}`);
      check(JSON.stringify(got) === JSON.stringify(expected), `${width} ${code} focus order ${got.join(" | ")} != ${expected.join(" | ")}`);
    }
    // The Move select focus outline is drawn and is not cut by the column (overflow: hidden).
    const move = page.locator("#plan-course-GE-1111 .plan-course-actions select");
    await page.locator("#plan-course-GE-1111 .plan-course-title").focus();
    while (!(await move.evaluate((el) => el === document.activeElement))) await page.keyboard.press("Tab");
    const ring = await move.evaluate((el) => { const s = getComputedStyle(el), r = el.getBoundingClientRect(), k = el.closest(".semester-column").getBoundingClientRect(); const o = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset); return { style: s.outlineStyle, width: s.outlineWidth, offset: s.outlineOffset, cutLeft: Math.max(0, k.left - (r.left - o)), cutRight: Math.max(0, r.right + o - k.right), focusVisible: el.matches(":focus-visible") }; });
    console.log(`Move select focus ring: ${JSON.stringify(ring)}`);
    check(ring.focusVisible && ring.style !== "none" && parseFloat(ring.width) > 0 && ring.cutLeft === 0 && ring.cutRight === 0, `${width} Move select focus ring ${JSON.stringify(ring)}`);
    const inTerm = (code, term) => page.evaluate(([code, term]) => !!document.querySelector(`section[aria-label="${term}"] #plan-course-${code.replaceAll(" ", "-")}`), [code, term]);
    // Pointer drag on the handle: ZZ 9999 from Fall 2026 to Spring 2027. The drop point is the visible part of the Spring column.
    await page.locator("#plan-course-ZZ-9999 .drag-handle").scrollIntoViewIfNeeded();
    const h = await page.locator("#plan-course-ZZ-9999 .drag-handle").boundingBox();
    const t = await page.locator('section[aria-label="Spring 2027"]').evaluate((el) => { const r = el.getBoundingClientRect(); const left = Math.max(r.left, 0), right = Math.min(r.right, innerWidth), top = Math.max(r.top, 0), bottom = Math.min(r.bottom, innerHeight); return { x: (left + right) / 2, y: (top + bottom) / 2 }; });
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down();
    await page.mouse.move(h.x + h.width / 2 + 10, h.y + h.height / 2 + 5, { steps: 5 });
    await page.mouse.move(t.x, t.y, { steps: 20 }); await page.waitForTimeout(200);
    await page.mouse.up(); await page.waitForTimeout(400);
    check(await inTerm("ZZ 9999", "Spring 2027"), `${width} pointer drag ZZ 9999 to Spring 2027 (handle ${Math.round(h.x)},${Math.round(h.y)}, drop ${Math.round(t.x)},${Math.round(t.y)})`);
    // Keyboard drag: GE 1111 from Fall 2026 to Spring 2027.
    await page.locator("#plan-course-GE-1111 .drag-handle").focus();
    await page.keyboard.press("Space"); await page.waitForTimeout(150);
    await page.keyboard.press("ArrowRight"); await page.waitForTimeout(150);
    await page.keyboard.press("Space"); await page.waitForTimeout(300);
    check(await inTerm("GE 1111", "Spring 2027"), `${width} keyboard drag GE 1111 to Spring 2027`);
    // A click on the title still opens the course (the new head wrapper does not catch the click).
    await page.locator("#plan-course-ARTG-5100 .plan-course-title").click();
    const opened = await page.waitForFunction(() => /ARTG 5100/.test(document.querySelector('[role="dialog"]')?.textContent ?? ""), null, { timeout: 5000 }).then(() => true, () => false);
    check(opened, `${width} title click opens ARTG 5100`);
    await page.context().close();
  }
  await browser.close();
  console.log(`RESULT ${label}: ${pass} pass, ${fail} fail`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log(`script error: ${e.stack}`); process.exit(2); });
