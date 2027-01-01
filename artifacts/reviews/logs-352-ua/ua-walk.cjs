// User advocate live walk of the restore panel (#352) on `npm start` (vite preview, workerd).
// Usage: node ua-walk.cjs [base URL]. Prints one line per observation. Needs playwright (chromium).
const { chromium } = require("playwright");
const fs = require("fs");
const os = require("os");
const path = require("path");

const BASE = process.argv[2] ?? "http://localhost:3000";
const HOME = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const OTHER = "northeastern/cybersecurity-ms-429a5fa183";
const PLAN = { version: 1, completedCourses: ["CS 5010"], waivedCourses: [], completedCredits: { "CS 5010": 4 }, semesters: [] };
const log = (name, value) => console.log(`${name} | ${typeof value === "string" ? value.replace(/\s+/g, " ").trim() : JSON.stringify(value)}`);

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const panel = page.locator(".planner-backup").first();
  const status = panel.locator('p[role="status"]');
  async function ready() {
    await panel.getByRole("button", { name: /Restore backup/ }).waitFor();
    await page.waitForFunction(() => !document.querySelector(".planner-backup button:nth-of-type(2)")?.disabled);
  }
  async function restore(buffer, name = "course-plan-backup.json") {
    await ready();
    await panel.locator('input[type="file"]').setInputFiles({ name, mimeType: "application/json", buffer: Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer) });
  }
  const statusText = async (needle) => { await status.filter({ hasText: needle }).waitFor({ timeout: 10000 }); return status.innerText(); };

  // A. Save a plan in HOME, then Download (export) it.
  await page.goto(`${BASE}/${HOME}/planner`);
  await restore(JSON.stringify({ ...PLAN, catalogKey: HOME }));
  await page.locator(".announcement .toast").filter({ hasText: "Backup restored" }).waitFor();
  await ready();
  const [download] = await Promise.all([page.waitForEvent("download"), panel.getByRole("button", { name: /Download backup/ }).click()]);
  const file = path.join(os.tmpdir(), download.suggestedFilename());
  await download.saveAs(file);
  log("A export: file name", download.suggestedFilename());
  log("A export: panel message", await status.innerText());
  const exported = JSON.parse(fs.readFileSync(file, "utf8"));
  log("A export: file names its program", exported.catalogKey);
  log("A export: file has edition", exported.edition ?? "(none)");

  // B. Go to OTHER, pick the HOME download by mistake. Keyboard: the Restore button then Tab.
  await page.goto(`${BASE}/${OTHER}/planner`);
  await restore(fs.readFileSync(file));
  const refusal = await statusText("another program");
  log("B wrong program: text", refusal);
  log("B wrong program: focus after refusal", await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80) ?? "none"));
  await panel.getByRole("button", { name: /Restore backup/ }).focus();
  await page.keyboard.press("Tab");
  log("B keyboard: Tab from Restore backup lands on", await page.evaluate(() => `${document.activeElement?.tagName} ${document.activeElement?.textContent?.slice(0, 40)}`));
  log("B a11y: aria snapshot of the status", await status.ariaSnapshot());
  const linkStyle = await status.locator("a").evaluate((a) => { const s = getComputedStyle(a), p = getComputedStyle(a.parentElement); return { underline: s.textDecorationLine, color: s.color, textColor: p.color, background: getComputedStyle(document.body).backgroundColor }; });
  log("B link style (not color alone)", linkStyle);
  // Enter on the focused link: keyboard activation.
  await page.keyboard.press("Enter");
  await page.waitForURL(`${BASE}/${HOME}/planner`, { timeout: 10000 }).catch(() => {});
  log("B Enter on link: URL", page.url().replace(BASE, ""));
  log("B after link: focus", await page.evaluate(() => `${document.activeElement?.tagName} ${document.activeElement?.textContent?.slice(0, 40)}`));
  log("B after link: h1", await page.locator("h1").first().innerText().catch(() => "(none)"));
  log("B after link: panel message (carried over?)", await page.locator('.planner-backup p[role="status"]').first().innerText());
  await restore(fs.readFileSync(file));
  await page.locator(".announcement .toast").filter({ hasText: "Backup restored" }).waitFor({ timeout: 10000 });
  log("B restore in the right program: toast", await page.locator(".announcement .toast").first().innerText());
  await page.goBack();
  await page.waitForURL(`${BASE}/${OTHER}/planner`, { timeout: 10000 }).catch(() => {});
  log("B Back button: URL", page.url().replace(BASE, ""));

  // C. Other program already has a plan: restore through the link replaces it. Is there Undo?
  await page.goto(`${BASE}/${OTHER}/planner`);
  await restore(JSON.stringify({ ...PLAN, completedCourses: ["CY 5010"], completedCredits: { "CY 5010": 4 }, catalogKey: OTHER }));
  await page.locator(".announcement .toast").filter({ hasText: "Backup restored" }).waitFor({ timeout: 10000 }).catch(() => {});
  log("C OTHER own plan restore toast", await page.locator(".announcement .toast").first().innerText().catch(() => "(no toast)"));

  // D. Unknown key and bad files.
  await page.goto(`${BASE}/${HOME}/planner`);
  const cases = {
    "unknown program": JSON.stringify({ ...PLAN, catalogKey: "nowhere/none" }),
    "newer app (version 2)": JSON.stringify({ ...PLAN, catalogKey: HOME, version: 2 }),
    "empty file": "",
    "JSON array": "[]",
    "JSON null": "null",
    "picture bytes": Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]),
    "course code of another school": JSON.stringify({ ...PLAN, catalogKey: HOME, completedCourses: ["!!!"], completedCredits: {} }),
    "too large": "x".repeat(1024 * 1024 + 10),
  };
  for (const [name, body] of Object.entries(cases)) {
    await page.evaluate(() => { const p = document.querySelector('.planner-backup p[role="status"]'); if (p) p.dataset.before = p.textContent; });
    await restore(body);
    await page.waitForFunction(() => { const p = document.querySelector('.planner-backup p[role="status"]'); return p && p.textContent && p.textContent !== "" ; }, null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(400);
    log(`D ${name}`, await status.innerText());
  }
  // Same message twice in a row: does a screen reader hear the second one? The text node does not change.
  log("D note", "same text twice: live region text does not change, see review");

  // E. Phone width 390 px and large text (root font 200%).
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await phone.goto(`${BASE}/${HOME}/planner`);
  await phone.addStyleTag({ content: "html{font-size:200% !important}" });
  const pp = phone.locator(".planner-backup").first();
  await pp.getByRole("button", { name: /Restore backup/ }).waitFor();
  await phone.waitForFunction(() => !document.querySelector(".planner-backup button:nth-of-type(2)")?.disabled);
  await pp.locator('input[type="file"]').setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ ...PLAN, catalogKey: OTHER })) });
  const ps = pp.locator('p[role="status"]');
  await ps.filter({ hasText: "another program" }).waitFor();
  await ps.scrollIntoViewIfNeeded();
  const geo = await phone.evaluate(() => { const p = document.querySelector('.planner-backup p[role="status"]'); const r = p.getBoundingClientRect(); const a = p.querySelector("a").getBoundingClientRect(); return { docScrollWidth: document.documentElement.scrollWidth, viewport: innerWidth, statusLeft: Math.round(r.left), statusRight: Math.round(r.right), statusScrollWidth: p.scrollWidth, statusClientWidth: p.clientWidth, linkHeight: Math.round(a.height), linkWidth: Math.round(a.width), fontSize: getComputedStyle(p).fontSize }; });
  log("E 390px + 200% text: geometry", geo);
  await ps.screenshot({ path: path.join(os.tmpdir(), "phone-390-large-text.png") });
  await browser.close();
  fs.unlinkSync(file);
})().catch((error) => { console.error(error); process.exit(1); });
