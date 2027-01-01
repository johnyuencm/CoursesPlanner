// Live check of the restore panel (#352) on `npm start` (vite preview runs the built Worker in workerd).
// Usage: node artifacts/issue-352/live-walk.cjs [base URL]. It prints one line per check and exits 1 on a failed check.
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const HOME = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const OTHER = "northeastern/cybersecurity-ms-429a5fa183";
const PLAN = { version: 1, completedCourses: ["CS 5010"], waivedCourses: [], completedCredits: { "CS 5010": 4 }, semesters: [] };
let failed = 0;
const check = (ok, name, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` | ${detail}` : ""}`);
};
/** The contrast ratio of two computed colors such as "rgb(165, 13, 37)" (WCAG 2). */
const contrast = (one, two) => {
  const luminance = (color) => {
    const [r, g, b] = color.match(/[\d.]+/g).slice(0, 3).map((value) => Number(value) / 255).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(one), luminance(two)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logged = [];
  page.on("console", (message) => { if (message.type() === "error") logged.push(message.text()); });
  // Each failed restore writes one raw error to the console. The count shows that the panel read the file.
  const restoreErrors = () => logged.filter((line) => line.includes("The backup was not restored.")).length;
  async function waitUntil(condition, timeout = 10000) {
    for (const end = Date.now() + timeout; !condition();) {
      if (Date.now() > end) throw new Error("Timed out.");
      await page.waitForTimeout(50);
    }
  }
  const panel = page.locator(".planner-backup").first();
  const status = panel.locator('p[role="status"]');
  /** Wait until Restore backup is on: the saved plan and the catalog have loaded. */
  async function ready() {
    await panel.getByRole("button", { name: "Restore backup" }).waitFor();
    await page.waitForFunction(() => !document.querySelector(".planner-backup button:nth-of-type(2)")?.disabled);
  }
  /** Choose a file in the file dialog of Restore backup. */
  async function restore(text) {
    await ready();
    await panel.locator('input[type="file"]').setInputFiles({ name: "course-plan-backup.json", mimeType: "application/json", buffer: Buffer.from(text) });
  }
  const storage = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));

  await page.goto(`${BASE}/${HOME}/planner`);
  // 0. Save a plan in this program first, so that the refusals below have a plan to keep.
  await restore(JSON.stringify({ ...PLAN, catalogKey: HOME }));
  await page.locator(".announcement .toast").filter({ hasText: "Backup restored and saved on this device." }).waitFor();
  const saved = await storage();
  check(saved.includes("CS 5010"), "a plan of this program is saved on this device");

  // 1. A backup of a known program: the refusal links to the planner of that program, and the link text names it.
  await restore(JSON.stringify({ ...PLAN, catalogKey: OTHER, edition: "2026-2027" }));
  await status.filter({ hasText: "another program" }).waitFor();
  const known = await status.innerText();
  check(known === `Backup could not be restored: This backup is for another program. Open the planner of ${OTHER}, then restore the backup there. Your current plan is unchanged.`, "known program: refusal text", known);
  const links = await status.locator("a").evaluateAll((anchors) => anchors.map((a) => [a.textContent, a.getAttribute("href")]));
  check(JSON.stringify(links) === JSON.stringify([[`Open the planner of ${OTHER}`, `/${OTHER}/planner`]]), "known program: one link, named for that program, to its planner", JSON.stringify(links));
  // The link looks like a link: an underline, and a color that is not the text color, with 4.5:1 or more on the background.
  const look = await status.locator("a").evaluate((a) => {
    const style = getComputedStyle(a);
    let background = "rgba(0, 0, 0, 0)";
    for (let node = a; node && /^(rgba\(0, 0, 0, 0\)|transparent)$/.test(background); node = node.parentElement) background = getComputedStyle(node).backgroundColor;
    return { line: style.textDecorationLine, display: style.display, color: style.color, text: getComputedStyle(a.parentElement).color, background };
  });
  const ratio = contrast(look.color, look.background);
  check(look.line === "underline" && look.display === "inline" && look.color !== look.text && ratio >= 4.5, "known program: the link has an underline and the link color", `${look.line}, ${look.color} on ${look.background} = ${ratio.toFixed(2)}:1, text color ${look.text}`);
  // Keyboard: Tab from Restore backup goes to the link, and the link shows the focus ring.
  await panel.getByRole("button", { name: "Restore backup" }).focus();
  await page.keyboard.press("Tab");
  const ring = await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement);
    return { tag: document.activeElement.tagName, outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}` };
  });
  check(ring.tag === "A" && ring.outline.startsWith("solid 2px"), "known program: Tab goes to the link, and it shows the focus ring", ring.outline);
  // Phone width: the long link wraps in the text, so the page does not scroll to the side.
  await page.setViewportSize({ width: 390, height: 844 });
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  check(width <= 390, "known program: no side scroll at 390 px", `scrollWidth ${width}`);
  await page.setViewportSize({ width: 1280, height: 720 });

  // 2. A backup of a program that this app does not have: one step, no link, and no step to open it.
  await restore(JSON.stringify({ ...PLAN, catalogKey: "nowhere/none", edition: "2026-2027" }));
  await status.filter({ hasText: "does not have" }).waitFor();
  const unknown = await status.innerText();
  check(unknown === "Backup could not be restored: This backup is for a program that this app does not have (nowhere/none). Choose another backup file. Your current plan is unchanged.", "unknown program: refusal text with one step", unknown);
  check(!/open/i.test(unknown) && (await status.locator("a").count()) === 0, "unknown program: no step to open it and no link");

  // 3. Backup files with a format error: plain words, one recovery step, no field path, a period at the end of each sentence.
  const unreadable = "Backup could not be restored: This file is not a plan backup that this app can read. Choose another backup file, or download a new backup from the program it belongs to. Your current plan is unchanged.";
  const files = {
    "bad catalog key": JSON.stringify({ ...PLAN, catalogKey: "nowhere" }),
    "bad edition": JSON.stringify({ ...PLAN, catalogKey: HOME, edition: " 2026-2027" }),
    "bad version": JSON.stringify({ ...PLAN, catalogKey: HOME, version: 2 }),
    "not JSON": "not json",
  };
  for (const [name, text] of Object.entries(files)) {
    const before = restoreErrors();
    await restore(text);
    await waitUntil(() => restoreErrors() > before);
    await status.filter({ hasText: "not a plan backup" }).waitFor();
    const message = await status.innerText();
    check(message === unreadable && !/\bplan\.\w/.test(message), `format error (${name}): plain words, no field path`, message);
  }
  check(restoreErrors() === 6, "each failed restore writes its raw error to the console", `${restoreErrors()} of 6`);
  check((await storage()) === saved, "the saved data of this device is unchanged after the 6 refusals");

  // 4. The link opens the planner of that program, and the backup restores there.
  await restore(JSON.stringify({ ...PLAN, catalogKey: OTHER, edition: "2026-2027" }));
  await status.locator("a").click();
  await page.waitForURL(`${BASE}/${OTHER}/planner`);
  check(page.url() === `${BASE}/${OTHER}/planner`, "the link opens the planner of that program", page.url());
  await restore(JSON.stringify({ ...PLAN, catalogKey: OTHER }));
  // Each program saves its plan under its own key, so the plan of step 0 cannot make this check pass.
  const restored = await page.waitForFunction((key) => localStorage.getItem(key)?.includes("CS 5010"), `coursesplanner:v2:${OTHER}:plan`, { timeout: 10000 }).then(() => true, () => false);
  const toast = await page.locator(".announcement .toast").first().innerText().catch(() => "");
  check(restored && toast.startsWith("Backup restored and saved on this device."), "the backup restores in that program and is saved under its key", toast.replace(/\s+/g, " ").trim());

  await browser.close();
  console.log(failed ? `${failed} check(s) FAILED` : "all checks PASS");
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
