// Live proof for #220 on the production runtime, at desktop and phone width. Adapted from 2026-12-13-issue156-live-focus.cjs.
// It checks the noun of each retry text (U1), the focus target and the Chrome accessibility tree when a retry fails (U2),
// and the message for a network failure (U3) and for an answer that is not JSON (N1). Playwright is not in package.json. The cloud image has it preinstalled,
// and Node finds it through NODE_PATH. Elsewhere: npm install -g playwright.
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3220 --ip 127.0.0.1   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-13-issue220-live-proof.cjs http://127.0.0.1:3220 [screenshot dir]
//   4. Stop wrangler dev by its process id. It keeps files in dist/server, and the next build fails with ENOTEMPTY.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");

const [base, shots] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-13-issue220-live-proof.cjs <base URL, such as http://127.0.0.1:3220> [screenshot dir]");
  process.exit(2);
}
const PROGRAM = "computer-science-mscs-sea-8b0d00dbda";
const EXPLORE = `/northeastern/${PROGRAM}/explore`;
const OFFLINE = "Could not reach the server. Check your connection and retry.";
// #224 U1 changed "Retry later." to this text, because a Retry button is next to it.
const UNREADABLE = "The server sent an answer that could not be read. Wait a minute, then retry.";
// #236 U1: a retry that fails again says "Still unable", so the press shows. This next step ends the text (#236 U2).
const LATER = "If this continues, try again later.";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };

/** What has focus: tag, id, tabindex, role, :focus-visible, and the first 240 characters of text. A failed retry text has up to 175 (#236). */
const focused = (page) => page.evaluate(() => {
  const element = document.activeElement;
  const id = element.id ? `#${element.id}` : "";
  const role = element.getAttribute("role") ? `[role=${element.getAttribute("role")}]` : "";
  const visible = element.matches(":focus-visible") ? " focus-visible" : "";
  return `${element.tagName}${id}[tabindex=${element.getAttribute("tabindex")}]${role}${visible} "${element.textContent.trim().replace(/\s+/g, " ").slice(0, 240)}"`;
});
const statusText = (page) => page.locator(".roadmap-selector-status").evaluate((element) => element.textContent.trim().replace(/\s+/g, " "));

/**
 * The Chrome accessibility tree (CDP), as a screen reader gets it: the focused node, and each generic node with a name
 * in the selector. ARIA does not allow a name on a generic. The error text must also have no tabindex.
 */
async function accessibility(page) {
  const client = await page.context().newCDPSession(page);
  try {
    const { nodes } = await client.send("Accessibility.getFullAXTree");
    const byId = new Map(nodes.map((node) => [node.nodeId, node]));
    const selector = nodes.find((node) => !node.ignored && node.name?.value === "University and program prerequisite roadmaps");
    const inside = [];
    const walk = (node) => { for (const id of node.childIds ?? []) { const child = byId.get(id); if (child) { inside.push(child); walk(child); } } };
    if (selector) walk(selector);
    const namedGenerics = inside.filter((node) => !node.ignored && node.role?.value === "generic" && node.name?.value).map((node) => node.name.value);
    // The walk must reach the status line. If it does not, an empty list of named generics proves nothing.
    const statusInside = inside.some((node) => !node.ignored && node.role?.value === "status");
    const focus = nodes.filter((node) => node.properties?.some((property) => property.name === "focused" && property.value.value)).at(-1);
    const errorTabindex = await page.locator(".roadmap-selector-error").evaluate((element) => element.getAttribute("tabindex")).catch(() => "no error text");
    return { selector: Boolean(selector) && statusInside, namedGenerics, focus: focus ? `${focus.role?.value} "${focus.name?.value ?? ""}"` : "none", focusRole: focus?.role?.value, errorTabindex };
  } finally {
    await client.detach();
  }
}

// The requests of each kind. Only this kind is changed: answers[0] for the first request, answers[1] after 1.5 s for the
// second, and later requests pass after 0.8 s.
const list = (url) => url.pathname === "/api/roadmaps" && url.search === "";
const programs = (url) => url.pathname === "/api/roadmaps" && url.searchParams.get("university") === "northeastern" && !url.searchParams.has("program");
const roadmap = (url) => url.pathname === "/api/roadmaps" && url.searchParams.get("program") === PROGRAM;
// The browser gets a network error, so fetch rejects with a TypeError ("Failed to fetch" in Chrome).
const networkDrop = (route) => route.abort("failed");
// A Cloudflare error page (a 502, or a Worker over its CPU limit) is HTML, so response.json() throws a SyntaxError (#220 N1).
const errorPage = (route) => route.fulfill({ status: 502, contentType: "text/html", body: "<!DOCTYPE html><html><head><title>502 Bad Gateway</title></head><body>Bad gateway</body></html>" });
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

const LOST = "Unable to load programs for Northeastern: The program list (programs.json) is missing.";
const LOST_AGAIN = `Still unable to load programs for Northeastern: The program list (programs.json) is missing. ${LATER}`;
const openSelector = (page) => page.locator("summary.roadmap-selector-heading").click();
const chooseNortheastern = async (page) => {
  await openSelector(page);
  await page.selectOption("#roadmap-university", "northeastern");
};
const flows = [
  { name: "Retry loading universities (list did not load)", match: list, answers: [networkDrop, networkDrop], button: "Retry loading universities",
    first: `Unable to load universities: ${OFFLINE}`, loading: "Loading universities…", failed: `Still unable to load universities: ${OFFLINE} ${LATER}`,
    landed: "Select a university", select: "roadmap-university", prepare: async () => {} },
  { name: "Retry loading programs (program list lost)", match: list, answers: [lostProgramList, lostProgramList], button: "Retry loading programs",
    first: LOST, loading: "Loading programs…", failed: LOST_AGAIN, landed: "Select a university", select: "roadmap-university", prepare: async () => {} },
  { name: "Retry loading programs (program list lost, then no network)", match: list, answers: [lostProgramList, networkDrop], button: "Retry loading programs",
    first: LOST, loading: "Loading programs…", failed: `Still unable to load programs: ${OFFLINE} ${LATER}`, landed: "Select a university", select: "roadmap-university",
    prepare: async () => {} },
  { name: "Retry loading programs", match: programs, answers: [networkDrop, networkDrop], button: "Retry loading programs",
    first: `Unable to load programs: ${OFFLINE}`, loading: "Loading programs…", failed: `Still unable to load programs: ${OFFLINE} ${LATER}`,
    landed: "ready programs", select: "roadmap-program", prepare: chooseNortheastern },
  { name: "Retry loading roadmap", match: roadmap, answers: [networkDrop, networkDrop], button: "Retry loading roadmap",
    first: `Unable to load roadmap: ${OFFLINE}`, loading: "Loading roadmap…", failed: `Still unable to load roadmap: ${OFFLINE} ${LATER}`,
    landed: "Showing the selected roadmap.", select: "roadmap-program",
    prepare: async (page) => {
      await chooseNortheastern(page);
      await page.locator(`#roadmap-program option[value="${PROGRAM}"]`).waitFor({ state: "attached" });
      await page.selectOption("#roadmap-program", PROGRAM);
    } },
  { name: "Retry loading universities (HTML error page)", match: list, answers: [errorPage, errorPage], button: "Retry loading universities",
    first: `Unable to load universities: ${UNREADABLE}`, loading: "Loading universities…", failed: `Still unable to load universities: ${UNREADABLE} ${LATER}`,
    landed: "Select a university", select: "roadmap-university", prepare: async () => {} },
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
    const answer = flow.answers[count - 1];
    if (answer) return answer(route);
    await wait(800);
    return route.continue();
  });
  await page.goto(`${base}${EXPLORE}`);
  await flow.prepare(page);
  const label = `${flow.name} at ${width} px`;
  const shot = async (step) => { if (shots) await page.screenshot({ path: `${shots}/${flows.indexOf(flow) + 1}-${step}-${width}.png` }); };
  const errorText = page.locator(".roadmap-selector-error");
  await errorText.waitFor({ timeout: 10000 });
  const first = await statusText(page);
  // No raw engine text: not the fetch text, and not the JSON parser text.
  const raw = (text) => text.includes("Failed to fetch") || text.includes("not valid JSON");
  check(`${label}: the first failure says "${flow.first}"`, first.startsWith(flow.first) && !raw(first), first);
  const retry = page.getByRole("button", { name: flow.button });
  // A keyboard user moves to the Retry button and presses Enter.
  await retry.focus();
  await page.keyboard.press("Enter");
  await wait(300); // the retry request is still open
  const loadingText = await statusText(page);
  const whileLoading = await focused(page);
  await shot("loading");
  check(`${label}: after "${flow.button}", the status says "${flow.loading}"`, loadingText === flow.loading, loadingText);
  check(`${label}: while it loads, focus is on the status line`, whileLoading.startsWith("DIV[tabindex=-1][role=status] focus-visible"), whileLoading);
  await errorText.waitFor({ timeout: 10000 }); // the retry fails
  const failedText = await statusText(page);
  const afterFail = await focused(page);
  const tree = await accessibility(page);
  await shot("failed");
  check(`${label}: after the retry fails, the status says "${flow.failed}" and "${flow.button}"`,
    failedText.startsWith(flow.failed) && failedText.endsWith(flow.button) && !raw(failedText), failedText);
  check(`${label}: after the retry fails, focus stays on the status line`, afterFail.startsWith("DIV[tabindex=-1][role=status] focus-visible") && afterFail.includes(flow.failed), afterFail);
  check(`${label}: accessibility tree: focus on a status node, no generic node with a name, error text without tabindex`,
    tree.selector && tree.focusRole === "status" && tree.namedGenerics.length === 0 && tree.errorTabindex === null,
    `selector with status line ${tree.selector}; focus ${tree.focus}; named generics ${JSON.stringify(tree.namedGenerics)}; error tabindex ${tree.errorTabindex}`);
  await page.keyboard.press("Tab");
  const tabbed = await focused(page);
  check(`${label}: Tab from the status line reaches "${flow.button}"`, tabbed.startsWith("BUTTON") && tabbed.includes(flow.button), tabbed);
  // Press the Retry button that is on the screen, so the next check does not depend on the last one.
  await errorText.locator("button").focus();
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

// "Back to the current program" goes away when it resets the selector (#156). It must still put focus on the University select.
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
  await chooseNortheastern(page);
  await page.locator(`#roadmap-program option[value="${PROGRAM}"]`).waitFor({ state: "attached" });
  await page.selectOption("#roadmap-program", PROGRAM);
  const status = page.locator(".roadmap-selector-status");
  await status.getByText("Showing the selected roadmap.").waitFor({ timeout: 10000 });
  const label = `Back to the current program at ${width} px`;
  const back = page.getByRole("button", { name: "Back to the current program" });
  await back.focus();
  await page.keyboard.press("Enter");
  await status.getByText("Select a university").waitFor({ timeout: 10000 });
  const afterBack = await focused(page);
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
  check(`${label}: after Back while the programs load, focus is on #roadmap-university`, afterCancel.startsWith("SELECT#roadmap-university[tabindex=null] focus-visible"), afterCancel);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${label}: no horizontal scroll`, overflow <= 0, `${overflow} px`);
  check(`${label}: no page errors`, pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const width of [1280, 390]) {
    for (const flow of flows) {
      // One flow that cannot run (for example a wait that times out on an old build) is a FAIL line, not the end of the run.
      await retryFlow(browser, flow, width).catch((error) => check(`${flow.name} at ${width} px: the flow runs`, false, error.message.split("\n")[0]));
    }
    await backFlow(browser, width).catch((error) => check(`Back to the current program at ${width} px: the flow runs`, false, error.message.split("\n")[0]));
  }
  await browser.close();
  console.log(results.join("\n"));
  process.exit(results.some((line) => line.startsWith("FAIL")) ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
