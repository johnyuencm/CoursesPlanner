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

  // 1. A backup of a known program: the refusal links to the planner of that program.
  await restore(JSON.stringify({ ...PLAN, catalogKey: OTHER, edition: "2026-2027" }));
  await status.filter({ hasText: "another program" }).waitFor();
  const known = await status.innerText();
  check(known === `Backup could not be restored: This backup is for another program (${OTHER}). Open that program, then restore the backup there. Your current plan is unchanged.`, "known program: refusal text", known);
  const links = await status.locator("a").evaluateAll((anchors) => anchors.map((a) => [a.textContent, a.getAttribute("href")]));
  check(JSON.stringify(links) === JSON.stringify([["Open that program", `/${OTHER}/planner`]]), "known program: one link to its planner", JSON.stringify(links));

  // 2. A backup of a program that this app does not have: no link, and no step to open it.
  await restore(JSON.stringify({ ...PLAN, catalogKey: "nowhere/none", edition: "2026-2027" }));
  await status.filter({ hasText: "does not have" }).waitFor();
  const unknown = await status.innerText();
  check(unknown === "Backup could not be restored: This backup is for a program that this app does not have (nowhere/none). Your current plan is unchanged.", "unknown program: refusal text", unknown);
  check(!/open/i.test(unknown) && (await status.locator("a").count()) === 0, "unknown program: no step to open it and no link");

  // 3. Backup files with a format error: plain words, one recovery step, no field path, a period at the end of each sentence.
  const unreadable = "Backup could not be restored: This file is not a plan backup that this app can read. Download a new backup from the program it belongs to. Your current plan is unchanged.";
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
