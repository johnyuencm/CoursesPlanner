// #388 user_advocate live check: what a student sees on a plan card.
// Glance read (code, name, credits, pill), Move select label, touch sizes, focus, names, 200% zoom, large text.
// Usage: node live-388-ua.cjs <base url> [shot dir]. Prints JSON rows. It reports numbers; the record judges them.
const { chromium } = require("playwright");
const [base, shots] = process.argv.slice(2);
const DS = "northeastern/data-science-ms-ptl-0da0db71be";
const fall = [{ code: "GE 1111" }, { code: "ZZ 9999" }, { code: "ENGR 155M" }, { code: "EECE 2150" }, { code: "ARTG 5100" }, { code: "DS 7995", credits: 3 }, { code: "DS 5220" }];
const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [
  { id: "fall", name: "Fall 2026", type: "academic", courses: fall },
  { id: "spring", name: "Spring 2027", type: "academic", courses: [] },
  { id: "summer", name: "Summer 2027", type: "academic", courses: [] }] };
// [label, width, height, deviceScaleFactor, root font size]. "zoom200" = a 1280 laptop at 200% browser zoom (CSS width 640).
const runs = [["320", 320, 700, 1, null], ["390", 390, 844, 1, null], ["621", 621, 900, 1, null], ["860", 860, 900, 1, null], ["1280", 1280, 800, 1, null],
  ["zoom200", 640, 400, 1, null], ["text200-390", 390, 844, 1, "200%"], ["text200-1280", 1280, 800, 1, "200%"]];
(async () => {
  const browser = await chromium.launch();
  for (const [label, width, height, dsf, rootFont] of runs) {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dsf });
    const page = await ctx.newPage();
    await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
    await page.goto(`${base}/robots.txt`);
    await page.evaluate(({ key, plan }) => { localStorage.clear(); localStorage.setItem(`coursesplanner:v2:${key}:plan`, JSON.stringify(plan)); }, { key: DS, plan });
    await page.goto(`${base}/${DS}/planner`);
    await page.waitForFunction((n) => document.querySelectorAll("article.plan-course").length === n, fall.length, { timeout: 20000 });
    if (rootFont) await page.addStyleTag({ content: `html { font-size: ${rootFont} !important; }` });
    await page.waitForTimeout(200);
    const rows = await page.evaluate((codes) => codes.map((code) => {
      const card = document.getElementById(`plan-course-${code.replaceAll(" ", "-")}`);
      const r = (el) => el.getBoundingClientRect();
      const q = (s) => card.querySelector(s);
      const title = q(".plan-course-title"), name = title.querySelector("span"), pill = q(".status-pill"), move = q(".plan-course-actions select");
      const handle = q(".drag-handle"), credits = q(":scope > .plan-course-credits"), csel = q(":scope > .credit-select select");
      // Visible part of the Move select text: text width vs content box width.
      const ms = getComputedStyle(move); const cv = document.createElement("canvas").getContext("2d"); cv.font = `${ms.fontWeight} ${ms.fontSize} ${ms.fontFamily}`;
      const moveText = move.options[move.selectedIndex].text;
      const moveBox = move.clientWidth - parseFloat(ms.paddingLeft) - parseFloat(ms.paddingRight) - 16; // about 16 px for the arrow
      let shown = ""; for (const ch of moveText) { if (cv.measureText(shown + ch).width > moveBox) break; shown += ch; }
      const size = (el) => el ? `${Math.round(r(el).width)}x${Math.round(r(el).height)}` : null;
      const k = card.closest(".semester-column"), kr = r(k);
      const controls = [...card.querySelectorAll("button, select")];
      return {
        code, card: size(card), nameShown: `${name.clientWidth}/${name.scrollWidth}`, nameCut: name.scrollWidth > name.clientWidth + 1,
        pill: pill.textContent, pillBelow: r(pill).top >= r(title).bottom - 0.5, credits: credits.textContent,
        moveText, moveShown: shown, moveSize: size(move), moveFont: ms.fontSize,
        handle: size(handle), titleBtn: size(title), creditSel: size(csel),
        icons: [...card.querySelectorAll(".plan-course-actions .icon-button")].map(size).join(" "),
        controlsPastColumn: Math.round(Math.max(0, ...controls.map((el) => Math.max(kr.left - r(el).left, r(el).right - kr.right)))),
        cardOverflowX: card.scrollWidth - card.clientWidth,
      };
    }), fall.map((x) => x.code));
    const pageOverflow = await page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);
    console.log(`== ${label} ${width}x${height} dsf ${dsf} root ${rootFont ?? "default"}: page overflow ${pageOverflow} px`);
    for (const row of rows) console.log(JSON.stringify(row));
    if (label === "390" || label === "1280") {
      // Screen-reader view of one card, and the focus ring on the title and the Move select.
      console.log("aria GE 1111:\n" + await page.locator("#plan-course-GE-1111").ariaSnapshot());
      await page.locator("#plan-course-GE-1111 .drag-handle").focus();
      await page.keyboard.press("Tab");
      const f1 = await page.evaluate(() => { const a = document.activeElement, s = getComputedStyle(a); return `${a.className} focus-visible=${a.matches(":focus-visible")} outline=${s.outlineStyle} ${s.outlineWidth}`; });
      await page.locator("#plan-course-GE-1111 .plan-course-actions select").focus();
      const f2 = await page.evaluate(() => { const a = document.activeElement, s = getComputedStyle(a); return `select focus-visible=${a.matches(":focus-visible")} outline=${s.outlineStyle} ${s.outlineWidth}`; });
      console.log(`focus title: ${f1}\nfocus move: ${f2}`);
      // Keyboard move with the select: ArrowDown changes the term for a native select in Chromium.
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(300);
      const where = await page.evaluate(() => document.getElementById("plan-course-GE-1111")?.closest(".semester-column")?.querySelector("input, h2, h3")?.value ?? document.getElementById("plan-course-GE-1111")?.closest(".semester-column")?.textContent.slice(0, 30));
      console.log(`after ArrowDown on Move select, GE 1111 is in: ${where}`);
    }
    if (shots && ["320", "390", "621", "1280", "zoom200", "text200-390"].includes(label)) {
      await page.addStyleTag({ content: `.topbar, .sidebar, header, nav, [class*="sticky"] { position: static !important; } .announcement { display: none !important; }` });
      await page.locator("#plan-course-GE-1111").scrollIntoViewIfNeeded();
      const col = page.locator(".semester-column").first();
      await col.screenshot({ path: `${shots}/ua-${label}.png` });
    }
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
