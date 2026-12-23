// Live walk for CoursesPlanner #172: the Add course dialog shows the rail's prerequisite words.
// Usage: node walk172.cjs <base-url> <screenshot-dir>
const { chromium } = require("playwright");

const [base, shotDir] = process.argv.slice(2);
const URL = `${base}/northeastern/cybersecurity-ms-429a5fa183/planner`;
const EXPECT = {
  "CY 5065": /^Prerequisite not met\. Missing CY 5010 \(minimum grade C-\)\. You can still add this course and resolve the (plan check|audit) warnings\.$/,
  "CY 5200": /^Prerequisite could not be verified\. Requires one of the alternatives in .+ You can still add this course and resolve the (plan check|audit) warnings\.$/,
};
const OLD = /Prerequisites not yet met|needs advisor review/;
const log = (...parts) => console.log(new Date().toISOString(), ...parts);
let failures = 0;

async function tabTo(page, predicate, arg, label, max = 40) {
  for (let i = 0; i < max; i++) {
    if (await page.evaluate(predicate, arg)) return i;
    await page.keyboard.press("Tab");
  }
  throw new Error(`keyboard: could not reach ${label} in ${max} Tab presses`);
}

async function warningText(page) {
  const line = page.locator(".picker-selection p.inline-warning span").filter({ hasText: /Prerequisite/ });
  await line.first().waitFor({ timeout: 5000 });
  return (await line.first().innerText()).replace(/\s+/g, " ").trim();
}

async function selectCourse(page, mode, code) {
  const search = page.locator("#picker-search");
  const result = page.locator("button.picker-result", { hasText: code });
  if (mode === "pointer") {
    await search.click();
    await search.fill("");
    await search.pressSequentially(code);
    await result.first().click();
  } else {
    await tabTo(page, () => document.activeElement?.id === "picker-search", null, "the search field");
    await page.keyboard.press("Control+A");
    await page.keyboard.press("Backspace");
    await page.keyboard.type(code);
    await tabTo(page, (c) => !!document.activeElement?.classList.contains("picker-result") && document.activeElement.textContent.includes(c), code, `the ${code} result`);
    await page.keyboard.press("Enter");
  }
  await page.locator(".picker-selection h3", { hasText: `${code} selected` }).waitFor({ timeout: 5000 });
}

(async () => {
  const browser = await chromium.launch();
  for (const vp of [{ name: "narrow", width: 390, height: 844 }, { name: "wide", width: 1440, height: 900 }]) {
    for (const mode of ["pointer", "keyboard"]) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
      page.on("console", (message) => { if (message.type() === "error") errors.push(`console: ${message.text()}`); });
      await page.goto(URL, { waitUntil: "networkidle" });
      const open = page.getByRole("button", { name: "Add course" }).first();
      await open.waitFor({ timeout: 10000 });
      if (mode === "pointer") await open.click();
      else { await open.focus(); await page.keyboard.press("Enter"); }
      await page.locator("#picker-search").waitFor({ timeout: 5000 });
      for (const code of ["CY 5065", "CY 5200"]) {
        await selectCourse(page, mode, code);
        const text = await warningText(page);
        const ok = EXPECT[code].test(text) && !OLD.test(text);
        if (!ok) failures++;
        log(`${ok ? "PASS" : "FAIL"} ${vp.name} ${vp.width}x${vp.height} ${mode} ${code}: "${text}"`);
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) { failures++; log(`FAIL ${vp.name} ${mode}: horizontal scroll ${overflow}px`); }
      else log(`PASS ${vp.name} ${mode}: no horizontal scroll`);
      await page.screenshot({ path: `${shotDir}/walk172-${vp.name}-${mode}.png` });
      if (errors.length) { failures++; log(`FAIL ${vp.name} ${mode}: ${errors.length} page errors: ${errors.join(" | ").slice(0, 400)}`); }
      else log(`PASS ${vp.name} ${mode}: no page errors`);
      await context.close();
    }
  }
  await browser.close();
  log(failures ? `RESULT FAIL (${failures})` : "RESULT PASS");
  process.exit(failures ? 1 : 0);
})().catch((error) => { log(`ERROR ${error.stack || error}`); process.exit(2); });
