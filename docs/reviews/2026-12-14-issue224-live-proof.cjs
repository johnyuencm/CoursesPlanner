// Live proof for #224 on the production runtime, at desktop and phone width. Adapted from 2026-12-13-issue220-live-proof.cjs.
// U1: the unreadable-answer text agrees with the Retry button next to it. U2: a 200 answer with body null gives that text, not the
// network text, and a real network drop still gives the network text. U3: the Retry text button is at least 24 px high at desktop
// width (WCAG 2.5.8) and 44 px on a phone, and no visible text button on the program pages is smaller than 24 x 24 px.
// The sweep also checks that no text button is narrower than its text: a min-width once made "Set as target" 30 px wide.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3224 --ip 127.0.0.1   (leave it running)
//   3. node docs/reviews/2026-12-14-issue224-live-proof.cjs http://127.0.0.1:3224 [screenshot dir]
//   4. Stop wrangler dev by its process id. Then rm -rf dist .vinext .wrangler: the next build fails with ENOTEMPTY otherwise.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");

const [base, shots] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-14-issue224-live-proof.cjs <base URL, such as http://127.0.0.1:3224> [screenshot dir]");
  process.exit(2);
}
const PROGRAM = "computer-science-mscs-sea-8b0d00dbda";
const HOME = `/northeastern/${PROGRAM}`;
const EXPLORE = `${HOME}/explore`;
const OFFLINE = "Could not reach the server. Check your connection and retry.";
const UNREADABLE = "The server sent an answer that could not be read. Wait a minute, then retry.";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };
const statusText = (page) => page.locator(".roadmap-selector-status").evaluate((element) => element.textContent.trim().replace(/\s+/g, " "));

const list = (url) => url.pathname === "/api/roadmaps" && url.search === "";
const programs = (url) => url.pathname === "/api/roadmaps" && url.searchParams.get("university") === "northeastern" && !url.searchParams.has("program");
const roadmap = (url) => url.pathname === "/api/roadmaps" && url.searchParams.get("program") === PROGRAM;
// The browser gets a network error, so fetch itself rejects with a TypeError ("Failed to fetch" in Chrome).
const networkDrop = (route) => route.abort("failed");
// A Cloudflare error page is HTML, so response.json() throws a SyntaxError (#220 N1).
const errorPage = (route) => route.fulfill({ status: 502, contentType: "text/html", body: "<!DOCTYPE html><html><head><title>502 Bad Gateway</title></head><body>Bad gateway</body></html>" });
// The server is reached, but the answer is null (#224 U2). The current API cannot send this, so the proof makes it.
const nullAnswer = (route) => route.fulfill({ status: 200, contentType: "application/json", body: "null" });

const chooseNortheastern = async (page) => {
  await page.locator("summary.roadmap-selector-heading").click();
  await page.selectOption("#roadmap-university", "northeastern");
};
const chooseProgram = async (page) => {
  await chooseNortheastern(page);
  await page.locator(`#roadmap-program option[value="${PROGRAM}"]`).waitFor({ state: "attached" });
  await page.selectOption("#roadmap-program", PROGRAM);
};
const cases = [
  { name: "U1: HTML 502 for the university list", match: list, answer: errorPage, prepare: async () => {},
    text: `Unable to load universities: ${UNREADABLE} Retry loading universities`, landed: "Select a university" },
  { name: "U2: 200 with body null for the university list", match: list, answer: nullAnswer, prepare: async () => {},
    text: `Unable to load universities: ${UNREADABLE} Retry loading universities`, landed: "Select a university" },
  { name: "U2: 200 with body null for the program list", match: programs, answer: nullAnswer, prepare: chooseNortheastern,
    text: `Unable to load programs: ${UNREADABLE} Retry loading programs`, landed: "ready programs" },
  { name: "U2: 200 with body null for the roadmap", match: roadmap, answer: nullAnswer, prepare: chooseProgram,
    text: `Unable to load roadmap: ${UNREADABLE} Retry loading roadmap`, landed: "Showing the selected roadmap." },
  { name: "U2 control: network drop for the university list", match: list, answer: networkDrop, prepare: async () => {},
    text: `Unable to load universities: ${OFFLINE} Retry loading universities`, landed: "Select a university" },
];

async function failedLoad(browser, item, width) {
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 800 } });
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  // Keep the check on this machine: no request leaves 127.0.0.1.
  await page.route((url) => url.hostname !== "127.0.0.1", (route) => route.abort());
  // Only the first request of this kind gets the bad answer. The retry reaches the real server.
  let answered;
  const firstAnswer = new Promise((resolve) => { answered = resolve; });
  let count = 0;
  await page.route(item.match, async (route) => {
    count += 1;
    if (count > 1) return route.continue();
    await item.answer(route);
    answered();
  });
  await page.goto(`${base}${EXPLORE}`);
  await item.prepare(page);
  const label = `${item.name} at ${width} px`;
  await firstAnswer;
  // Wait until the load ends, whatever it shows, so a wrong text is a FAIL line with the text, not a timeout.
  await page.waitForFunction(() => !/Loading/.test(document.querySelector(".roadmap-selector-status")?.textContent ?? "Loading"), null, { timeout: 10000 });
  const text = await statusText(page);
  check(`${label}: the status says "${item.text}"`, text === item.text, text);
  check(`${label}: no "Retry later", no engine text`, !/Retry later|Failed to fetch|not valid JSON|Cannot read properties/.test(text), text);
  if (shots) await page.screenshot({ path: `${shots}/${cases.indexOf(item) + 1}-failed-${width}.png` });

  const retry = page.locator(".roadmap-selector-error button");
  const box = await retry.boundingBox({ timeout: 2000 }).catch(() => null);
  const least = width < 500 ? 44 : 24;
  check(`${label}: the Retry button is at least ${least} px high`, Boolean(box) && box.height >= least,
    box ? `${Math.round(box.width)} x ${Math.round(box.height * 10) / 10} px` : "no Retry button");
  if (box) {
    // A keyboard user presses the Retry button. The retry reaches the real server and lands.
    await retry.focus();
    await page.keyboard.press("Enter");
    const landed = await page.locator(".roadmap-selector-status").getByText(item.landed).waitFor({ timeout: 10000 }).then(() => true, () => false);
    check(`${label}: after Retry, the load lands ("${item.landed}")`, landed, await statusText(page));
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${label}: no horizontal scroll`, overflow <= 0, `${overflow} px`);
  check(`${label}: no page errors`, pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
  await page.close();
}

// U3 changes .text-button everywhere, so measure every visible text button on the program pages. WCAG 2.5.8 asks for 24 x 24 px.
async function textButtons(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 800 } });
  await page.route((url) => url.hostname !== "127.0.0.1", (route) => route.abort());
  for (const path of [HOME, EXPLORE, `${HOME}/planner`, `${HOME}/courses`, `${HOME}/pathways`]) {
    await page.goto(`${base}${path}`);
    await page.waitForLoadState("networkidle");
    const boxes = await page.locator(".text-button").evaluateAll((buttons) => buttons
      .filter((button) => button.getClientRects().length > 0 && getComputedStyle(button).visibility !== "hidden")
      .map((button) => {
        const rect = button.getBoundingClientRect();
        // clipped: the text is wider than the button. A min-width on a flex item can cause this, because it replaces min-width: auto.
        return { text: button.textContent.trim().slice(0, 40), width: Math.round(rect.width * 10) / 10, height: Math.round(rect.height * 10) / 10, clipped: button.scrollWidth > button.clientWidth };
      }));
    const small = boxes.filter((entry) => entry.width < 24 || entry.height < 24);
    const lowest = boxes.length ? `${Math.min(...boxes.map((entry) => entry.height))} px` : "none";
    const narrowest = boxes.length ? `${Math.min(...boxes.map((entry) => entry.width))} px` : "none";
    check(`Text buttons on ${path} at ${width} px: each visible one is at least 24 x 24 px`, small.length === 0,
      `${boxes.length} visible, lowest ${lowest}, narrowest ${narrowest}${small.length ? `; small: ${small.map((entry) => `"${entry.text}" ${entry.width} x ${entry.height} px`).join(", ").slice(0, 220)}` : ""}`);
    const clipped = boxes.filter((entry) => entry.clipped);
    check(`Text buttons on ${path} at ${width} px: no text is wider than its button`, clipped.length === 0,
      `${clipped.length} of ${boxes.length} clipped${clipped.length ? `: ${clipped.map((entry) => `"${entry.text}" ${entry.width} px`).join(", ").slice(0, 220)}` : ""}`);
  }
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const width of [1280, 390]) {
    for (const item of cases) {
      // One case that cannot run is a FAIL line, not the end of the run.
      await failedLoad(browser, item, width).catch((error) => check(`${item.name} at ${width} px: the case runs`, false, error.message.split("\n")[0]));
    }
    await textButtons(browser, width).catch((error) => check(`Text buttons at ${width} px: the sweep runs`, false, error.message.split("\n")[0]));
  }
  await browser.close();
  console.log(results.join("\n"));
  process.exit(results.some((line) => line.startsWith("FAIL")) ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
