// #388 UA probe: at 200% root text on a 1280 laptop, which card part makes the card scroll sideways, and is it cut?
const { chromium } = require("playwright");
const base = process.argv[2], DS = "northeastern/data-science-ms-ptl-0da0db71be";
const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "GE 1111" }, { code: "ZZ 9999" }, { code: "DS 5220" }] }, { id: "spring", name: "Spring 2027", type: "academic", courses: [] }] };
(async () => {
  const b = await chromium.launch();
  for (const w of [390, 1280]) {
    const p = await (await b.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1 })).newPage();
    await p.route((u) => u.hostname !== new URL(base).hostname, (r) => r.abort());
    await p.goto(`${base}/robots.txt`);
    await p.evaluate(({ k, plan }) => { localStorage.clear(); localStorage.setItem(`coursesplanner:v2:${k}:plan`, JSON.stringify(plan)); }, { k: DS, plan });
    await p.goto(`${base}/${DS}/planner`);
    await p.waitForSelector("article.plan-course");
    await p.addStyleTag({ content: "html { font-size: 200% !important; } .topbar, .sidebar, header, nav, [class*=sticky] { position: static !important; }" });
    await p.waitForTimeout(200);
    const out = await p.evaluate(() => [...document.querySelectorAll("article.plan-course")].map((c) => {
      const cr = c.getBoundingClientRect(), cs = getComputedStyle(c), inner = cr.right - parseFloat(cs.paddingRight) - 1;
      const past = [...c.querySelectorAll("*")].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && r.right > inner + 0.5)
        .map(([e, r]) => `${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]} +${Math.round(r.right - inner)}`);
      const rr = (el) => { const g = document.createRange(); g.selectNodeContents(el); return g.getBoundingClientRect(); };
      const left = cr.left + parseFloat(cs.paddingLeft) + 1;
      const code = rr(c.querySelector(".plan-course-title strong")), pill = c.querySelector(".status-pill").getBoundingClientRect(), cred = rr(c.querySelector(".plan-course-credits")), mv = c.querySelector(".plan-course-actions select").getBoundingClientRect();
      const ov = code.left < pill.right && pill.left < code.right && code.top < pill.bottom && pill.top < code.bottom;
      const extra = ` codeOverlapsPill=${ov} codeW=${Math.round(code.width)} titleW=${Math.round(c.querySelector(".plan-course-title").getBoundingClientRect().width)} creditsTextPastRight=${Math.round(Math.max(0, cred.right - inner))} moveLeftPast=${Math.round(Math.max(0, left - mv.left))} moveW=${Math.round(mv.width)}`;
      return `${c.id}${extra} overflow-x=${cs.overflowX} scroll=${c.scrollWidth - c.clientWidth} past=[${[...new Set(past)].slice(0, 6).join(", ")}]`;
    }));
    console.log(`== ${w} text 200%`); out.forEach((l) => console.log(l));
    if (w === 1280) await p.locator("#plan-course-GE-1111").screenshot({ path: "ua-text200-1280-GE1111.png" });
    await p.context().close();
  }
  await b.close();
})();
