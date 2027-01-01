// User advocate round-2 live walk of the restore panel (#352) on `npm start` (vite preview, workerd).
// Usage: node ua-walk-r2.cjs [base URL]. Prints one line per observation. Needs playwright (chromium).
const { chromium } = require("playwright");
const fs = require("fs");
const os = require("os");
const path = require("path");

const BASE = process.argv[2] ?? "http://localhost:3000";
const HOME = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const OTHER = "northeastern/cybersecurity-ms-429a5fa183";
const PLAN = { version: 1, completedCourses: ["CS 5010"], waivedCourses: [], completedCredits: { "CS 5010": 4 }, semesters: [] };
const log = (name, value) => console.log(`${name} | ${typeof value === "string" ? value.replace(/\s+/g, " ").trim() : JSON.stringify(value)}`);
const lum = (rgb) => { const [r, g, b] = rgb.match(/\d+/g).map(Number).map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return ((x + 0.05) / (y + 0.05)).toFixed(2); };

async function panelOf(page) {
  const panel = page.locator(".planner-backup").first();
  const status = panel.locator('p[role="status"]');
  const ready = async () => {
    await panel.getByRole("button", { name: /Restore backup/ }).waitFor();
    await page.waitForFunction(() => !document.querySelector(".planner-backup button:nth-of-type(2)")?.disabled);
  };
  const restore = async (body) => { await ready(); await panel.locator('input[type="file"]').setInputFiles({ name: "course-plan-backup.json", mimeType: "application/json", buffer: Buffer.isBuffer(body) ? body : Buffer.from(body) }); };
  return { panel, status, ready, restore };
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const { panel, status, ready, restore } = await panelOf(page);

  // A. Save a plan in HOME, Download it (export path).
  await page.goto(`${BASE}/${HOME}/planner`);
  await restore(JSON.stringify({ ...PLAN, catalogKey: HOME }));
  await page.locator(".announcement .toast").filter({ hasText: "Backup restored" }).waitFor();
  await ready();
  const [download] = await Promise.all([page.waitForEvent("download"), panel.getByRole("button", { name: /Download backup/ }).click()]);
  const file = path.join(os.tmpdir(), `ua352r2-${download.suggestedFilename()}`);
  await download.saveAs(file);
  log("A export: panel message", await status.innerText());

  // B. In OTHER, pick the HOME file by mistake.
  await page.goto(`${BASE}/${OTHER}/planner`);
  await restore(fs.readFileSync(file));
  await status.filter({ hasText: "another program" }).waitFor();
  log("B wrong program: text", await status.innerText());
  log("B a11y: aria snapshot", await status.ariaSnapshot());
  const link = status.locator("a");
  const look = await link.evaluate((a) => { const s = getComputedStyle(a), p = getComputedStyle(a.parentElement); let bg = "rgba(0, 0, 0, 0)"; for (let e = a; e && /rgba\(0, 0, 0, 0\)|transparent/.test(bg); e = e.parentElement) bg = getComputedStyle(e).backgroundColor; if (/rgba\(0, 0, 0, 0\)/.test(bg)) bg = "rgb(255, 255, 255)"; return { class: a.className, display: s.display, underline: s.textDecorationLine, color: s.color, textColor: p.color, fontSize: s.fontSize, parentFontSize: p.fontSize, fontWeight: s.fontWeight, background: bg, cursor: s.cursor }; });
  log("B link look", look);
  log("B link contrast on background", ratio(look.color, look.background));
  log("B link vs text contrast", ratio(look.color, look.textColor));
  // Keyboard: Tab from Restore backup, focus ring.
  await panel.getByRole("button", { name: /Restore backup/ }).focus();
  await page.keyboard.press("Tab");
  const focus = await page.evaluate(() => { const a = document.activeElement; const s = getComputedStyle(a); return { tag: a.tagName, text: a.textContent, outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`, focusVisible: a.matches(":focus-visible") }; });
  log("B keyboard: Tab lands on, focus ring", focus);
  // Hover, then mouse click.
  await link.hover();
  log("B hover: underline", await link.evaluate((a) => getComputedStyle(a).textDecorationLine));
  await link.click();
  await page.waitForURL(`${BASE}/${HOME}/planner`, { timeout: 10000 }).catch(() => {});
  log("B mouse click on link: URL", page.url().replace(BASE, ""));
  await restore(fs.readFileSync(file));
  await page.locator(".announcement .toast").filter({ hasText: "Backup restored" }).waitFor({ timeout: 10000 });
  log("B restore in the right program: toast", await page.locator(".announcement .toast").first().innerText());
  await page.goBack();
  await page.waitForURL(`${BASE}/${OTHER}/planner`, { timeout: 10000 }).catch(() => {});
  log("B Back button: URL", page.url().replace(BASE, ""));
  // Keyboard Enter path.
  await page.goto(`${BASE}/${OTHER}/planner`);
  await restore(fs.readFileSync(file));
  await status.filter({ hasText: "another program" }).waitFor();
  await panel.getByRole("button", { name: /Restore backup/ }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.waitForURL(`${BASE}/${HOME}/planner`, { timeout: 10000 }).catch(() => {});
  log("B Enter on link: URL", page.url().replace(BASE, ""));

  // D. Unknown key and bad files.
  await page.goto(`${BASE}/${HOME}/planner`);
  const cases = {
    "unknown program": JSON.stringify({ ...PLAN, catalogKey: "nowhere/none" }),
    "newer app (version 2)": JSON.stringify({ ...PLAN, catalogKey: HOME, version: 2 }),
    "empty file": "",
    "JSON null": "null",
    "picture bytes": Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]),
    "bad course code": JSON.stringify({ ...PLAN, catalogKey: HOME, completedCourses: ["!!!"], completedCredits: {} }),
    "bad catalog key": JSON.stringify({ ...PLAN, catalogKey: "nowhere" }),
    "too large": "x".repeat(1024 * 1024 + 10),
  };
  for (const [name, body] of Object.entries(cases)) {
    // A new page load per case: the same text twice does not re-render (UA352-7), so it would hide the result.
    await page.goto(`${BASE}/${HOME}/planner`);
    await restore(body);
    await page.waitForFunction(() => document.querySelector('.planner-backup p[role="status"]')?.textContent, null, { timeout: 10000 }).catch(() => {});
    const text = await status.innerText();
    const sentences = text.replace(/\(.*?\)/g, "").split(/(?<=[.!?])\s+/).filter(Boolean);
    log(`D ${name}`, `${text} || field path: ${/\bplan\.\w/.test(text)} | every sentence ends with a period: ${sentences.every((s) => /[.]$/.test(s))} | links: ${await status.locator("a").count()}`);
  }

  // E. Phone width 390 px and large text (root font 200%).
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const p = await panelOf(phone);
  await phone.goto(`${BASE}/${HOME}/planner`);
  await phone.addStyleTag({ content: "html{font-size:200% !important}" });
  await p.restore(JSON.stringify({ ...PLAN, catalogKey: OTHER }));
  await p.status.filter({ hasText: "another program" }).waitFor();
  await p.status.scrollIntoViewIfNeeded();
  const geo = await phone.evaluate(() => { const s = document.querySelector('.planner-backup p[role="status"]'); const r = s.getBoundingClientRect(); const a = s.querySelector("a"); const rects = [...a.getClientRects()].map((x) => [Math.round(x.left), Math.round(x.right), Math.round(x.height)]); return { docScrollWidth: document.documentElement.scrollWidth, viewport: innerWidth, statusLeft: Math.round(r.left), statusRight: Math.round(r.right), linkLineBoxes: rects, linkUnderline: getComputedStyle(a).textDecorationLine, fontSize: getComputedStyle(s).fontSize }; });
  log("E 390px + 200% text: geometry", geo);
  await p.status.screenshot({ path: path.join(os.tmpdir(), "ua352r2-phone.png") });
  // Tap the link at phone size.
  await p.status.locator("a").tap().catch(async () => p.status.locator("a").click());
  await phone.waitForURL(`${BASE}/${OTHER}/planner`, { timeout: 10000 }).catch(() => {});
  log("E tap on link at 390px: URL", phone.url().replace(BASE, ""));

  await browser.close();
  fs.unlinkSync(file);
})().catch((error) => { console.error(error); process.exit(1); });
