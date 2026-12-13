// Live proof for #156 on the production runtime: where focus goes after each retry in the roadmap selector,
// and after "Back to the current program", at desktop and phone width. Playwright is not in package.json. The cloud image has it preinstalled,
// and Node finds it through NODE_PATH. Elsewhere: npm install -g playwright.
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3156 --ip 127.0.0.1   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-13-issue156-live-focus.cjs http://127.0.0.1:3156 [screenshot dir]
//   4. Stop wrangler dev by its process id. It keeps files in dist/server, and the next build fails with ENOTEMPTY.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");

const [base, shots] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-13-issue156-live-focus.cjs <base URL, such as http://127.0.0.1:3156> [screenshot dir]");
  process.exit(2);
}
const PROGRAM = "computer-science-mscs-sea-8b0d00dbda";
const EXPLORE = `/northeastern/${PROGRAM}/explore`;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };

/** What has focus: tag, id, tabindex, :focus-visible, and the first 120 characters of text. */
const focused = (page) => page.evaluate(() => {
  const element = document.activeElement;
  const id = element.id ? `#${element.id}` : "";
  const visible = element.matches(":focus-visible") ? " focus-visible" : "";
  return `${element.tagName}${id}[tabindex=${element.getAttribute("tabindex")}]${visible} "${element.textContent.trim().replace(/\s+/g, " ").slice(0, 120)}"`;
});

// The requests of each kind. Only this kind is changed: the first answer fails, the second fails after 1.5 s, and later ones pass after 0.8 s.
const list = (url) => url.pathname === "/api/roadmaps" && url.search === "";
const programs = (url) => url.pathname === "/api/roadmaps" && url.searchParams.get("university") === "northeastern" && !url.searchParams.has("program");
const roadmap = (url) => url.pathname === "/api/roadmaps" && url.searchParams.get("program") === PROGRAM;
const networkDrop = (route) => route.abort("failed");
// The server gives this entry when the published programs.json of Northeastern is lost (#186). Only updatedAt differs.
const lostProgramList = async (route) => {
  const response = await route.fetch();
  const body = await response.json();
  for (const entry of body.universities) {
    if (entry.id !== "northeastern") continue;
    const counts = { queued: 0, ready: 0, unsupported: 0, error: 0 };
    entry.status = { ...entry.status, status: "error", discoveryStatus: "error", queue: [], counts, reason: "The program list (programs.json) is missing." };
  }
  return route.fulfill({ response, json: body });
};

const openSelector = (page) => page.locator("summary.roadmap-selector-heading").click();
const flows = [
  { name: "Retry loading universities (list did not load)", match: list, fail: networkDrop, button: "Retry loading universities",
    loading: "Loading universities…", failed: "Unable to load universities: Failed to fetch", landed: "Select a university", select: "roadmap-university",
    prepare: async () => {} },
  { name: "Retry loading universities (program list lost)", match: list, fail: lostProgramList, button: "Retry loading universities",
    loading: "Loading universities…", failed: "Unable to load programs for Northeastern: The program list (programs.json) is missing.", landed: "Select a university", select: "roadmap-university",
    prepare: async () => {} },
  { name: "Retry loading programs", match: programs, fail: networkDrop, button: "Retry loading programs",
    loading: "Loading programs…", failed: "Unable to load programs: Failed to fetch", landed: "ready programs", select: "roadmap-program",
    prepare: async (page) => {
      await openSelector(page);
      await page.selectOption("#roadmap-university", "northeastern");
    } },
  { name: "Retry loading roadmap", match: roadmap, fail: networkDrop, button: "Retry loading roadmap",
    loading: "Loading roadmap…", failed: "Unable to load roadmap: Failed to fetch", landed: "Showing the selected roadmap.", select: "roadmap-program",
    prepare: async (page) => {
      await openSelector(page);
      await page.selectOption("#roadmap-university", "northeastern");
      await page.locator(`#roadmap-program option[value="${PROGRAM}"]`).waitFor({ state: "attached" });
      await page.selectOption("#roadmap-program", PROGRAM);
    } },
];

async function retryFlow(browser, flow, width) {
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 800 } });
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  // Keep the check on this machine: no request leaves 127.0.0.1.
  await page.route((url) => url.hostname !== "127.0.0.1", (route) => route.abort());
  let count = 0;
  await page.route(flow.match, async (route) => {
    count += 1;
    if (count === 2) await wait(1500);
    if (count <= 2) return flow.fail(route);
    await wait(800);
    return route.continue();
  });
  await page.goto(`${base}${EXPLORE}`);
  await flow.prepare(page);
  const label = `${flow.name} at ${width} px`;
  const shot = async (step) => { if (shots) await page.screenshot({ path: `${shots}/${flows.indexOf(flow) + 1}-${flow.button.split(" ").pop()}-${count}-${step}-${width}.png` }); };
  const retry = page.getByRole("button", { name: flow.button });
  await retry.waitFor();
  // A keyboard user moves to the Retry button and presses Enter.
  await retry.focus();
  await page.keyboard.press("Enter");
  await wait(300); // the retry request is still open
  const whileLoading = await focused(page);
  await shot("loading");
  check(`${label}: while it loads, focus is on the status line`, whileLoading.startsWith("DIV[tabindex=-1] focus-visible") && whileLoading.includes(flow.loading), whileLoading);
  await retry.waitFor(); // the retry fails
  const afterFail = await focused(page);
  await shot("failed");
  check(`${label}: after the retry fails, focus is on the error text`, afterFail.startsWith("SPAN[tabindex=-1] focus-visible") && afterFail.includes(flow.failed), afterFail);
  await page.keyboard.press("Tab");
  const tabbed = await focused(page);
  check(`${label}: Tab from the error text reaches the Retry button`, tabbed.startsWith("BUTTON") && tabbed.includes(flow.button), tabbed);
  await retry.focus(); // so the next check does not depend on the last one
  await page.keyboard.press("Enter");
  await page.locator(".roadmap-selector-status").getByText(flow.landed).waitFor({ timeout: 10000 });
  const afterLoad = await focused(page);
  await shot("landed");
  check(`${label}: after the load lands, focus is on #${flow.select}`, afterLoad.startsWith(`SELECT#${flow.select}[tabindex=null] focus-visible`), afterLoad);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${label}: no horizontal scroll`, overflow <= 0, `${overflow} px`);
  check(`${label}: no page errors`, pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
  await page.close();
}

// "Back to the current program" goes away when it resets the selector. Check where focus goes after a roadmap shows,
// and while the programs load (the reset cancels that load).
async function backFlow(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 800 } });
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.route((url) => url.hostname !== "127.0.0.1", (route) => route.abort());
  let slow = false;
  // The reset cancels a slow request before the wait ends, so continue() can fail. That is expected.
  await page.route(programs, async (route) => {
    if (slow) await wait(1500);
    return route.continue().catch(() => {});
  });
  await page.goto(`${base}${EXPLORE}`);
  await openSelector(page);
  await page.selectOption("#roadmap-university", "northeastern");
  await page.locator(`#roadmap-program option[value="${PROGRAM}"]`).waitFor({ state: "attached" });
  await page.selectOption("#roadmap-program", PROGRAM);
  const status = page.locator(".roadmap-selector-status");
  await status.getByText("Showing the selected roadmap.").waitFor({ timeout: 10000 });
  const label = `Back to the current program at ${width} px`;
  const shot = async (step) => { if (shots) await page.screenshot({ path: `${shots}/${flows.length + 1}-back-${step}-${width}.png` }); };
  const back = page.getByRole("button", { name: "Back to the current program" });
  // A keyboard user moves to the Back button and presses Enter.
  await back.focus();
  await page.keyboard.press("Enter");
  await status.getByText("Select a university").waitFor({ timeout: 10000 });
  const afterBack = await focused(page);
  await shot("roadmap");
  check(`${label}: after Back, focus is on #roadmap-university`, afterBack.startsWith("SELECT#roadmap-university[tabindex=null] focus-visible"), afterBack);
  check(`${label}: the Back button is gone`, (await back.count()) === 0);
  slow = true;
  await page.selectOption("#roadmap-university", "northeastern");
  await status.getByText("Loading programs…").waitFor({ timeout: 10000 });
  await back.focus();
  await page.keyboard.press("Enter");
  await status.getByText("Select a university").waitFor({ timeout: 10000 });
  await wait(1700); // the cancelled load would have ended by now
  const afterCancel = await focused(page);
  await shot("loading");
  check(`${label}: after Back while the programs load, focus is on #roadmap-university`, afterCancel.startsWith("SELECT#roadmap-university[tabindex=null] focus-visible"), afterCancel);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${label}: no horizontal scroll`, overflow <= 0, `${overflow} px`);
  check(`${label}: no page errors`, pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const width of [1280, 390]) {
    for (const flow of flows) await retryFlow(browser, flow, width);
    await backFlow(browser, width);
  }
  await browser.close();
  console.log(results.join("\n"));
  process.exit(results.some((line) => line.startsWith("FAIL")) ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
