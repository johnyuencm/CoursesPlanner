// User advocate walk for #224 on the production runtime (vinext build + wrangler dev). Independent of the implementer proof.
// It reads what a student sees and hears after a failed load, then presses Retry by mouse, Enter and Space.
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3324 --ip 127.0.0.1   (leave it running)
//   3. node docs/reviews/2026-12-14-issue224-user_advocate-walk.cjs http://127.0.0.1:3324 [screenshot dir]
//   4. Stop wrangler dev by its process id. Then rm -rf dist .vinext .wrangler.
// Output: one JSON line per case. Exit 0 always when the run completes; the reviewer reads the values.
const { chromium } = require("playwright");

const [base, shots] = process.argv.slice(2);
if (!base) { console.error("Usage: node <script> <base URL> [screenshot dir]"); process.exit(2); }
const PROGRAM = "computer-science-mscs-sea-8b0d00dbda";
const EXPLORE = `/northeastern/${PROGRAM}/explore`;
const list = (url) => url.pathname === "/api/roadmaps" && url.search === "";
const roadmap = (url) => url.pathname === "/api/roadmaps" && url.searchParams.get("program") === PROGRAM;
const answers = {
  network: (route) => route.abort("failed"),
  html502: (route) => route.fulfill({ status: 502, contentType: "text/html", body: "<!DOCTYPE html><title>502</title>Bad gateway" }),
  null200: (route) => route.fulfill({ status: 200, contentType: "application/json", body: "null" }),
};
const chooseProgram = async (page) => {
  await page.locator("summary.roadmap-selector-heading").click();
  await page.selectOption("#roadmap-university", "northeastern");
  await page.locator(`#roadmap-program option[value="${PROGRAM}"]`).waitFor({ state: "attached" });
  await page.selectOption("#roadmap-program", PROGRAM);
};
const status = (page) => page.locator(".roadmap-selector-status").evaluate((e) => e.textContent.trim().replace(/\s+/g, " "));
const settled = (page) => page.waitForFunction(() => !/Loading/.test(document.querySelector(".roadmap-selector-status")?.textContent ?? "Loading"), null, { timeout: 10000 });
const focusInfo = (page) => page.evaluate(() => {
  const a = document.activeElement;
  return a ? `${a.tagName.toLowerCase()}${a.id ? "#" + a.id : ""}${a.className ? "." + String(a.className).split(" ")[0] : ""}` : "none";
});

// fails: how many requests of this kind get the bad answer before the real server answers.
async function walk(browser, { name, match, kind, prepare, fails, press, width }) {
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route((url) => url.hostname !== "127.0.0.1", (route) => route.abort());
  let count = 0;
  await page.route(match, (route) => (++count <= fails ? answers[kind](route) : route.continue()));
  await page.goto(`${base}${EXPLORE}`);
  if (prepare) await prepare(page);
  await page.waitForFunction(() => document.querySelector(".roadmap-selector-error"), null, { timeout: 10000 });
  const out = { name, kind, width, press, fails };
  out.text = await status(page);
  const retry = page.locator(".roadmap-selector-error button");
  out.retryName = await retry.evaluate((b) => b.textContent);
  const box = await retry.boundingBox();
  out.retryBox = `${Math.round(box.width)}x${Math.round(box.height * 10) / 10}`;
  out.retryInViewport = box.x >= 0 && box.x + box.width <= width;
  out.errorColor = await page.locator(".roadmap-selector-error").evaluate((e) => getComputedStyle(e).color);
  out.statusClip = await page.locator(".roadmap-selector-status").evaluate((e) => e.scrollWidth > e.clientWidth);
  out.hScroll = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (shots) await page.screenshot({ path: `${shots}/${name}-${kind}-${width}-${press}.png`, fullPage: false });
  if (press === "mouse") await retry.click();
  else { await retry.focus(); out.focusRing = await retry.evaluate((b) => { const s = getComputedStyle(b); return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`; }); await page.keyboard.press(press); }
  out.focusDuringLoad = await focusInfo(page);
  await settled(page);
  out.afterText = await status(page);
  out.afterFocus = await focusInfo(page);
  if (fails > 1) {
    // The retry failed again. Tab once: the student should land on Retry.
    await page.keyboard.press("Tab");
    out.afterTab = await focusInfo(page);
    out.afterTabName = await page.evaluate(() => document.activeElement?.textContent?.slice(0, 40));
  }
  out.pageErrors = errors.length;
  console.log(JSON.stringify(out));
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const width of [390, 1280]) {
    for (const kind of ["network", "html502", "null200"]) {
      await walk(browser, { name: "universities", match: list, kind, fails: 1, press: "mouse", width }).catch((e) => console.log(JSON.stringify({ name: "universities", kind, width, error: e.message.split("\n")[0] })));
      await walk(browser, { name: "roadmap", match: roadmap, kind, prepare: chooseProgram, fails: 1, press: "Enter", width }).catch((e) => console.log(JSON.stringify({ name: "roadmap", kind, width, error: e.message.split("\n")[0] })));
    }
    // Space key, and a retry that fails a second time.
    await walk(browser, { name: "roadmap-twice", match: roadmap, kind: "network", prepare: chooseProgram, fails: 2, press: "Space", width }).catch((e) => console.log(JSON.stringify({ name: "roadmap-twice", width, error: e.message.split("\n")[0] })));
    await walk(browser, { name: "universities-twice", match: list, kind: "html502", fails: 2, press: "Enter", width }).catch((e) => console.log(JSON.stringify({ name: "universities-twice", width, error: e.message.split("\n")[0] })));
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(2); });
