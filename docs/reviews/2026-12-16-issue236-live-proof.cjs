// Live proof for #236 on the production runtime, at desktop and phone width. Adapted from 2026-12-14-issue224-live-proof.cjs.
// U1: a retry that fails again says "Still unable", so the press shows. U2: that text ends with "If this continues, try again later.",
// also for a 200 answer with body null, where a wait may not help. A new choice in a select is a new request, not a retry,
// so its first failure says "Unable" again. Each select clears the flag, so each select has one flow.
// 2026-12-13-issue220-live-proof.cjs checks the "Still unable" text and the focus for every Retry button.
// F1 is not here: the parent callback (setRoadmap) cannot throw. tests/roadmap-retry-focus.test.ts covers it.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright.
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3236 --ip 127.0.0.1 --inspector-port 9336   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-16-issue236-live-proof.cjs http://127.0.0.1:3236 [screenshot dir]
//   4. Stop wrangler dev by its process id. Then rm -rf dist .vinext .wrangler: the next build fails with ENOTEMPTY otherwise.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");

const [base, shots] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-16-issue236-live-proof.cjs <base URL, such as http://127.0.0.1:3236> [screenshot dir]");
  process.exit(2);
}
const PROGRAM = "computer-science-mscs-sea-8b0d00dbda";
const EXPLORE = `/northeastern/${PROGRAM}/explore`;
const OFFLINE = "Could not reach the server. Check your connection and retry.";
const UNREADABLE = "The server sent an answer that could not be read. Wait a minute, then retry.";
const LATER = "If this continues, try again later.";
const results = [];
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };
const statusText = (page) => page.locator(".roadmap-selector-status").evaluate((element) => element.textContent.trim().replace(/\s+/g, " "));

const programs = (url) => url.pathname === "/api/roadmaps" && url.searchParams.get("university") === "northeastern" && !url.searchParams.has("program");
const roadmap = (url) => url.pathname === "/api/roadmaps" && url.searchParams.get("program") === PROGRAM;
// The browser gets a network error, so fetch rejects with a TypeError ("Failed to fetch" in Chrome).
const networkDrop = (route) => route.abort("failed");
// The server is reached, but the answer is null (#224 U2). The current API cannot send this, so the proof makes it.
const nullAnswer = (route) => route.fulfill({ status: 200, contentType: "application/json", body: "null" });

const chooseNortheastern = async (page) => {
  await page.locator("summary.roadmap-selector-heading").click();
  await page.selectOption("#roadmap-university", "northeastern");
};
const chooseProgram = async (page) => {
  await page.locator(`#roadmap-program option[value="${PROGRAM}"]`).waitFor({ state: "attached" });
  await page.selectOption("#roadmap-program", PROGRAM);
};
const flows = [
  { name: "Programs, no network", match: programs, answer: networkDrop, noun: "programs", reason: OFFLINE, landed: "ready programs",
    prepare: chooseNortheastern,
    // A new choice in the University select: the default, then Northeastern again.
    choose: async (page) => { await page.selectOption("#roadmap-university", ""); await page.selectOption("#roadmap-university", "northeastern"); } },
  { name: "Roadmap, 200 with body null", match: roadmap, answer: nullAnswer, noun: "roadmap", reason: UNREADABLE, landed: "Showing the selected roadmap.",
    prepare: async (page) => { await chooseNortheastern(page); await chooseProgram(page); },
    // A new choice in the Program select: "Choose a ready program", then the program again.
    choose: async (page) => { await page.selectOption("#roadmap-program", ""); await chooseProgram(page); } },
];

async function flow(browser, item, width) {
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 800 } });
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  // Keep the check on this machine: no request leaves 127.0.0.1.
  await page.route((url) => url.hostname !== "127.0.0.1", (route) => route.abort());
  // The first load, the retry and the new choice get the bad answer. The last retry reaches the real server.
  let count = 0;
  await page.route(item.match, (route) => { count += 1; return count <= 3 ? item.answer(route) : route.continue(); });
  await page.goto(`${base}${EXPLORE}`);
  const label = `${item.name} at ${width} px`;
  const unable = `Unable to load ${item.noun}: ${item.reason} Retry loading ${item.noun}`;
  const still = `Still unable to load ${item.noun}: ${item.reason} ${LATER} Retry loading ${item.noun}`;
  // Wait for the expected text. On a timeout, the FAIL line shows the text on the screen.
  const says = async (step, expected) => {
    const ok = await page.waitForFunction((text) => document.querySelector(".roadmap-selector-status")?.textContent.trim().replace(/\s+/g, " ") === text,
      expected, { timeout: 10000 }).then(() => true, () => false);
    check(`${label}: ${step}, the status says "${expected}"`, ok, ok ? "" : await statusText(page));
  };
  // A keyboard user moves to the Retry button and presses Enter.
  const pressRetry = async () => {
    await page.locator(".roadmap-selector-error button").focus();
    await page.keyboard.press("Enter");
  };
  await item.prepare(page);
  await says("after the first failure", unable);
  await pressRetry();
  await says("after the retry fails", still);
  // #220: focus stays on the live region of the status line. Before #255, the line was that region. Since #255, the region is in the line.
  const focus = await page.evaluate(() => {
    const region = document.querySelector(".roadmap-selector-status[role=status], .roadmap-selector-status > [role=status]");
    const element = document.activeElement;
    return element === region ? "the status region of the status line" : `${element.tagName}.${element.className}`;
  });
  check(`${label}: after the retry fails, focus stays on the status line (#220)`, focus === "the status region of the status line", focus);
  // The "Still unable" text is longer. It must wrap, not scroll.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${label}: with the "Still unable" text, no horizontal scroll`, overflow <= 0, `${overflow} px`);
  if (shots) await page.screenshot({ path: `${shots}/${flows.indexOf(item) + 1}-still-${width}.png` });
  await item.choose(page);
  await says("after a new choice fails", unable);
  await pressRetry();
  const landed = await page.locator(".roadmap-selector-status").getByText(item.landed).waitFor({ timeout: 10000 }).then(() => true, () => false);
  check(`${label}: after Retry, the load lands ("${item.landed}")`, landed, await statusText(page));
  check(`${label}: four requests: the first load, the retry, the new choice and the last retry`, count === 4, `${count} requests`);
  check(`${label}: no page errors`, pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const width of [1280, 390]) {
    for (const item of flows) {
      // One flow that cannot run is a FAIL line, not the end of the run.
      await flow(browser, item, width).catch((error) => check(`${item.name} at ${width} px: the flow runs`, false, error.message.split("\n")[0]));
    }
  }
  await browser.close();
  console.log(results.join("\n"));
  process.exit(results.some((line) => line.startsWith("FAIL")) ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
