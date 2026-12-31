// Manual checklist probes, branch build, 390x844: A2 double tap on "Add CY 5200 to plan"; L2/L3 Add course dialog Escape, close button, back, focus return.
// Usage: node ua-manual.cjs <base>
const { chromium } = require("playwright");
const base = process.argv[2];
const CYBER = "northeastern/cybersecurity-ms-429a5fa183";
const plan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [] }] };
async function open(b, extra = {}) {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })).newPage();
  await p.goto(`${base}/${CYBER}/planner`);
  await p.evaluate(({ c, v }) => { localStorage.clear(); for (const [k, x] of Object.entries(v)) localStorage.setItem(`coursesplanner:v2:${c}:${k}`, typeof x === "string" ? x : JSON.stringify(x)); }, { c: CYBER, v: { plan, ...extra } });
  await p.reload(); await p.waitForSelector("#plan-issue-heading"); return p;
}
const focus = (p) => p.evaluate(() => { const e = document.activeElement; return e === document.body ? "BODY" : `${e.tagName} "${(e.getAttribute("aria-label") || e.innerText || "").trim().slice(0, 30)}"`; });
(async () => {
  const b = await chromium.launch();
  let p = await open(b, { "course-target": "CY 5200" });
  const btn = p.getByRole("button", { name: "Add CY 5200 to plan" });
  await btn.dblclick();
  await p.waitForTimeout(500);
  const stored = await p.evaluate((c) => JSON.parse(localStorage.getItem(`coursesplanner:v2:${c}:plan`)).semesters.flatMap((s) => s.courses.map((x) => x.code)), CYBER);
  console.log(`OBS A2 double tap "Add CY 5200 to plan": plan courses ${JSON.stringify(stored)} | cards ${await p.locator("#plan-course-CY-5200").count()} | toasts ${await p.locator(".announcement .toast").count()} | focus ${await focus(p)}`);
  for (const how of ["Escape", "close button", "browser back"]) {
    p = await open(b);
    const trigger = p.locator("main button", { hasText: "Add course" }).first();
    await trigger.focus(); await p.keyboard.press("Enter");
    await p.locator("#picker-search").waitFor();
    const inside = await focus(p);
    if (how === "Escape") await p.keyboard.press("Escape");
    else if (how === "close button") await p.locator(".modal[open] .modal-header button").first().click();
    else await p.goBack({ timeout: 3000 }).catch(() => {});
    await p.waitForTimeout(500);
    console.log(`OBS L2/L3 Add course dialog via ${how}: focus on open ${inside} | dialog open after ${await p.locator(".modal[open]").count()} | url ${new URL(p.url()).pathname} | focus after ${await focus(p)}`);
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(2); });
