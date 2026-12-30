// User advocate live walk for #330 on vite preview (workerd), Playwright Chromium, deviceScaleFactor 1.
// Usage: node ua-walk.cjs <base url> <label: branch|base> <out dir>
// "base" runs only the picker list height check (CS 5001 at 390x844 and 1280x800) for the compare.
// Lines: OBS = observation, not a pass or fail. The reviewer reads them.
const { chromium } = require("playwright");
const [base, label, out] = process.argv.slice(2);
const CYBER = "northeastern/cybersecurity-ms-429a5fa183";
const DS = "northeastern/data-science-ms-ptl-0da0db71be";
const term = (id, name, codes) => ({ id, name, type: "academic", courses: codes.map((code) => ({ code })) });
const plan = (fall) => ({ version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [term("fall", "Fall 2026", fall), term("spring", "Spring 2027", [])] });
const SIZES = [{ name: "1280x800", width: 1280, height: 800 }, { name: "390x844", width: 390, height: 844 }];
const log = (line) => console.log(line);
const text = (v) => (v ?? "").replace(/\s+/g, " ").trim();

async function open(browser, size, catalog, values, path = "planner") {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  await page.goto(`${base}/${catalog}/${path}`);
  await page.evaluate(({ catalog, values }) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(values)) localStorage.setItem(`coursesplanner:v2:${catalog}:${k}`, typeof v === "string" ? v : JSON.stringify(v));
  }, { catalog, values });
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  return { context, page, errors };
}
const shot = (page, name) => page.screenshot({ path: `${out}/${label}-${name}.png` });
async function settle(page) {
  let last = "";
  for (let i = 0; i < 40; i++) {
    const now = await page.evaluate(() => `${scrollY}/${document.getElementById("plan-issue-rail")?.scrollTop}`);
    if (now === last) return; last = now; await page.waitForTimeout(150);
  }
}

async function picker(browser, size, code) {
  const { context, page, errors } = await open(browser, size, CYBER, { plan: plan([]) });
  await page.waitForSelector("#plan-issue-rail h2");
  await page.getByRole("button", { name: "Add course" }).first().click();
  const search = page.locator("#picker-search");
  await search.waitFor();
  for (let i = 0; i < 5; i++) { await search.fill(code); await page.waitForTimeout(150); if (await search.inputValue() === code) break; }
  await page.locator(".picker-result", { hasText: code }).first().click();
  await page.waitForTimeout(300);
  const m = await page.evaluate(() => {
    const h = (s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().height) : null; };
    const body = document.querySelector(".modal-body");
    return { list: h(".picker-results"), listScroll: document.querySelector(".picker-results")?.scrollHeight, selection: h(".picker-selection"), status: h(".picker-status"), body: h(".modal-body"), bodyScroll: body?.scrollHeight, modal: h(".modal[open]"),
      statusText: document.querySelector(".picker-status [role=status]")?.textContent?.trim() ?? "(no region)", selectionText: document.querySelector(".picker-selection")?.innerText.replace(/\s+/g, " ").trim() };
  });
  log(`OBS ${label} ${size.name} picker ${code}: list ${m.list}px (content ${m.listScroll}px), selection ${m.selection}px, status ${m.status}px, modal body ${m.body}px (content ${m.bodyScroll}px), dialog ${m.modal}px`);
  if (label === "branch") log(`OBS ${label} ${size.name} picker ${code}: selection "${m.selectionText}" | spoken status "${m.statusText}"`);
  await shot(page, `picker-${code.replace(/\s/g, "")}-${size.name}`);
  if (errors.length) log(`OBS page errors: ${errors.join(" | ").slice(0, 300)}`);
  await context.close();
}

async function rail(browser, size, name, codes) {
  const { context, page, errors } = await open(browser, size, CYBER, { plan: plan(codes) });
  await page.waitForSelector("#plan-issue-rail h2");
  const kicker = text(await page.locator("#plan-issue-rail .audit-heading .section-kicker").innerText());
  const aria = await page.locator("#plan-issue-heading").ariaSnapshot();
  log(`OBS ${size.name} rail ${name} (${codes.join(", ")}): kicker "${kicker}" | heading a11y ${aria.replace(/\n/g, " ")}`);
  const cards = await page.evaluate(() => [...document.querySelectorAll(".plan-course-warning p")].map((p) => `${p.querySelector("svg")?.getAttribute("class")?.match(/lucide-(info|triangle-alert)/)?.[1]}: ${p.innerText.replace(/\s+/g, " ").trim()}`));
  log(`OBS ${size.name} rail ${name}: plan card lines ${JSON.stringify(cards)}`);
  const issues = await page.evaluate(() => [...document.querySelectorAll("#plan-issue-rail .audit-issue")].map((e) => e.innerText.replace(/\s+/g, " ").trim().slice(0, 220)));
  log(`OBS ${size.name} rail ${name}: rail items ${JSON.stringify(issues)}`);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await shot(page, `rail-${name}-${size.name}-top`);
  const btn = page.getByRole("button", { name: "Review plan checks" });
  if (await btn.count()) {
    await btn.first().click(); await settle(page);
    const m = await page.evaluate(() => {
      const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return `${Math.round(b.top)}..${Math.round(b.bottom)}`; };
      return { scrollY: Math.round(scrollY), focus: document.activeElement?.id, bar: Math.round(document.querySelector(".topbar").getBoundingClientRect().bottom), count: r("#plan-issue-rail .audit-heading"), heading: r("#plan-issue-heading"), first: document.querySelector(".audit-issue") ? r(".audit-issue") : "-" };
    });
    log(`OBS ${size.name} rail ${name}: press "Review plan checks": scrollY ${m.scrollY}, focus #${m.focus}, top bar bottom ${m.bar}, count ${m.count}, heading ${m.heading}, first issue ${m.first}`);
    await shot(page, `rail-${name}-${size.name}-after-press`);
  } else log(`OBS ${size.name} rail ${name}: no "Review plan checks" button`);
  if (errors.length) log(`OBS page errors: ${errors.join(" | ").slice(0, 300)}`);
  await context.close();
}

async function pathCard(browser, size, catalog, target, cause) {
  const { context, page, errors } = await open(browser, size, catalog, { plan: plan([]), "course-target": target });
  const card = page.locator("#target-path");
  await card.locator(".why-blocked-title").waitFor();
  await card.scrollIntoViewIfNeeded();
  const t = text(await card.innerText());
  log(`OBS ${size.name} path card ${target}: cause count ${t.split(cause).length - 1} | text "${t.slice(0, 700)}"`);
  await card.screenshot({ path: `${out}/${label}-path-${target.replace(/\s/g, "")}-${size.name}.png` });
  const add = card.getByRole("button", { name: `Add ${target} to plan` });
  if (await add.count()) {
    await add.click(); await page.waitForTimeout(500);
    const toast = text(await page.locator(".announcement").first().innerText().catch(() => ""));
    const live = await page.evaluate(() => [...document.querySelectorAll("[role=status],[aria-live]")].map((e) => e.getAttribute("role") || e.getAttribute("aria-live")).join(","));
    const after = await page.evaluate(() => ({ focus: document.activeElement?.tagName + (document.activeElement?.id ? "#" + document.activeElement.id : "") + " " + (document.activeElement?.innerText || "").trim().slice(0, 40), inPlan: !!document.querySelector("#plan-course-CY-5200") }));
    log(`OBS ${size.name} add ${target}: toast "${toast}" | live regions ${live} | focus after ${after.focus} | card in plan ${after.inPlan}`);
    await shot(page, `toast-${target.replace(/\s/g, "")}-${size.name}`);
    const undo = page.getByRole("button", { name: /undo/i });
    log(`OBS ${size.name} add ${target}: undo buttons visible ${await undo.count()}`);
  }
  if (errors.length) log(`OBS page errors: ${errors.join(" | ").slice(0, 300)}`);
  await context.close();
}

async function explorer(browser, size) {
  const { context, page } = await open(browser, size, DS, { plan: plan([]) }, "courses");
  const select = page.locator("label.sort-select select", { has: page.locator("option", { hasText: /^Any credits$/ }) });
  await select.waitFor();
  const options = await select.locator("option").allInnerTexts();
  log(`OBS ${size.name} explorer Credits options ${JSON.stringify(options)} | label ${await select.evaluate((s) => s.closest("label").innerText.replace(/\s+/g, " ").trim().slice(0, 60))}`);
  const searchBox = page.getByRole("searchbox").first();
  await searchBox.fill("GE 1111"); await page.waitForTimeout(400);
  const cards = await page.evaluate(() => [...document.querySelectorAll(".course-grid .course-card")].slice(0, 3).map((c) => c.innerText.replace(/\s+/g, " ").trim().slice(0, 200)));
  log(`OBS ${size.name} explorer search GE 1111: ${JSON.stringify(cards)}`);
  await shot(page, `explorer-GE1111-${size.name}`);
  await context.close();
}

async function termTotal(browser, size) {
  const { context, page } = await open(browser, size, DS, { plan: plan(["GE 1111", "CS 6954"]) });
  await page.waitForSelector("#plan-issue-rail h2");
  const total = text(await page.locator(".semester-meta > span").first().innerText());
  const credits = await page.evaluate(() => [...document.querySelectorAll(".plan-course-credits")].map((e) => e.innerText.trim()));
  log(`OBS ${size.name} term total "${total}" | card credits ${JSON.stringify(credits)}`);
  await page.locator(".semester-column").first().scrollIntoViewIfNeeded();
  await page.locator(".semester-column").first().screenshot({ path: `${out}/${label}-term-total-${size.name}.png` });
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const size of SIZES) {
    await picker(browser, size, "CS 5001");
    if (label !== "branch") continue;
    for (const code of ["CY 5200", "CY 5065", "CIS 200M"]) await picker(browser, size, code);
    await rail(browser, size, "mixed", ["CY 5200", "CY 5065"]);
    await rail(browser, size, "review-only", ["CY 5200"]);
    await rail(browser, size, "blocked", ["CY 5065"]);
    await pathCard(browser, size, DS, "GE 1111", "Course details for GE 1111 are unavailable in the cached department sources.");
    await pathCard(browser, size, CYBER, "CY 5200", "graduate program admission");
    await explorer(browser, size);
    await termTotal(browser, size);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(2); });
