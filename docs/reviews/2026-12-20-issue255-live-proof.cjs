// Live proof for #255 on the production runtime, at desktop and phone width.
// U1: the find status speaks the result once the typing stops, not a count for each key. A search with no match says so.
// Review L1: Enter changes only the position, so the new position speaks at once, also right after a key.
// U2: the status region of the roadmap selector is empty when Explore lands. It speaks a change that the person causes.
// User advocate review M1: a university list that fails at page load speaks the error with no user event.
// A log in the page records each text change of each live region, with its time, as a screen reader can get it.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright.
// Run from the repository root:
//   1. npm run build
//   2. npx wrangler dev --config dist/server/wrangler.json --port 3255 --ip 127.0.0.1 --inspector-port 9355   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-20-issue255-live-proof.cjs http://127.0.0.1:3255
//   4. Stop wrangler dev by its process id. Then rm -rf dist .vinext .wrangler: the next build fails with ENOTEMPTY otherwise.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");

const [base] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-20-issue255-live-proof.cjs <base URL, such as http://127.0.0.1:3255>");
  process.exit(2);
}
const EXPLORE = "/northeastern/computer-science-mscs-sea-8b0d00dbda/explore";
const SETTLE_MS = 500;
const results = [];
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };

// Runs in the page before its scripts. Each live region gets a name. A region that mounts with text is logged, as it can speak.
const recordSpeech = () => {
  const said = [];
  const last = new Map();
  Object.assign(window, { said, lastKey: 0, keys: [] });
  document.addEventListener("keydown", () => { window.lastKey = performance.now(); window.keys.push(window.lastKey); }, true);
  const name = (element) => element.closest(".roadmap-selector") ? "roadmap selector"
    : element.closest("#graph-find-status") ? "find status"
    : element.className || element.parentElement?.className || element.tagName.toLowerCase();
  const scan = () => {
    for (const element of document.querySelectorAll('[role="status"], [role="alert"], [aria-live]:not([aria-live="off"])')) {
      const text = element.textContent.trim().replace(/\s+/g, " ");
      if ((last.get(element) ?? "") === text) continue;
      last.set(element, text);
      said.push({ at: performance.now(), region: name(element), text });
    }
  };
  new MutationObserver(scan).observe(document, { subtree: true, childList: true, characterData: true });
};

async function run(browser, width) {
  const label = `${width} px`;
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 800 } });
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  // Keep the check on this machine: no request leaves 127.0.0.1.
  await page.route((url) => url.hostname !== "127.0.0.1", (route) => route.abort());
  await page.addInitScript(recordSpeech);
  await page.goto(`${base}${EXPLORE}`);
  await page.locator("#graph-find").waitFor({ timeout: 20000 });
  // The selector is a closed disclosure, so its status line is not visible. Wait for its text.
  await page.waitForFunction(() => document.querySelector(".roadmap-selector-status")?.textContent.trim() === "Select a university to browse its ready programs.", null, { timeout: 10000 });
  await page.waitForTimeout(1500);
  const said = () => page.evaluate(() => window.said.slice());
  const from = async () => (await said()).length;
  const since = async (start, region) => (await said()).slice(start).filter((entry) => entry.region === region);

  // U2 at landing.
  const landing = await said();
  check(`${label}: landing, regions that got text`, true, landing.map((entry) => `${entry.region}: "${entry.text}"`).join(" | ") || "none");
  const selector = await page.evaluate(() => {
    const line = document.querySelector(".roadmap-selector-status");
    const regions = [...line.querySelectorAll('[role="status"], [aria-live]:not([aria-live="off"])')];
    return { line: line.textContent.trim(), lineRole: line.getAttribute("role"), regions: regions.map((region) => region.textContent) };
  });
  check(`${label}: landing, the status line shows the list`, selector.line === "Select a university to browse its ready programs.", selector.line);
  check(`${label}: landing, the status line is not a live region itself`, selector.lineRole === null, String(selector.lineRole));
  check(`${label}: landing, the status line has one status region, and it is empty`, selector.regions.length === 1 && selector.regions[0] === "", JSON.stringify(selector.regions));
  check(`${label}: landing, no selector region got text`, !landing.some((entry) => entry.region === "roadmap selector"));

  // U1: the find field. Before a search, the empty find status takes no room: the margin cancels its gap.
  const widths = await page.evaluate(() => {
    const input = document.querySelector("#graph-find");
    const count = document.querySelector("#graph-find-status");
    const withStatus = input.getBoundingClientRect().width;
    const margin = getComputedStyle(count).marginLeft;
    count.style.display = "none";
    const withoutStatus = input.getBoundingClientRect().width;
    count.style.display = "";
    return { withStatus, withoutStatus, margin };
  });
  check(`${label}: before a search, the find input is as wide as with no find status`, Math.abs(widths.withStatus - widths.withoutStatus) < 0.5 && widths.margin === "-8px",
    `${widths.withStatus} px, ${widths.withoutStatus} px, margin ${widths.margin}`);
  const client = await page.context().newCDPSession(page);
  const description = async () => {
    const { root } = await client.send("DOM.getDocument", { depth: 0 });
    const { nodeId } = await client.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#graph-find" });
    const { nodes } = await client.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
    return nodes[0]?.description?.value ?? "";
  };
  const shown = () => page.evaluate(() => document.querySelector('#graph-find-status > [aria-hidden="true"]').textContent);
  const spoken = () => page.evaluate(() => document.querySelector('#graph-find-status [role="status"]').textContent);

  await page.locator("#graph-find").focus();
  let start = await from();
  // A fast burst: three keys, 100 ms apart.
  await page.keyboard.type("cs5", { delay: 100 });
  const burstShown = await shown();
  const burstSpoken = await spoken();
  check(`${label}: just after the burst, the screen shows the count`, /^0 of \d+$/.test(burstShown), burstShown);
  check(`${label}: just after the burst, the find region is silent`, burstSpoken === "", burstSpoken);
  await page.waitForTimeout(SETTLE_MS + 500);
  const burst = await since(start, "find status");
  const lastKey = await page.evaluate(() => window.lastKey);
  const matches = burstShown.replace(/^0 of /, "");
  check(`${label}: the burst speaks once, the number of matches`, burst.length === 1 && burst[0].text === `${matches} matches`, burst.map((entry) => `"${entry.text}"`).join(", "));
  const delay = burst[0] ? Math.round(burst[0].at - lastKey) : NaN;
  check(`${label}: it speaks when the typing stops for ${SETTLE_MS} ms`, delay >= SETTLE_MS - 10 && delay < SETTLE_MS + 400, `${delay} ms after the last key`);
  check(`${label}: the find field description is the spoken text`, (await description()) === `${matches} matches`, await description());

  // Review L1: Enter changes only the position, so it speaks at once, with no settle. Three presses 300 ms apart speak three positions.
  start = await from();
  let firstKey = await page.evaluate(() => window.keys.length);
  for (let press = 0; press < 3; press += 1) {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
  }
  const positions = await since(start, "find status");
  const pressedAt = await page.evaluate((first) => window.keys.slice(first), firstKey);
  check(`${label}: three Enter presses speak three positions`, positions.map((entry) => entry.text).join(", ") === `1 of ${matches}, 2 of ${matches}, 3 of ${matches}`,
    positions.map((entry) => `"${entry.text}"`).join(", "));
  const lags = positions.map((entry, index) => Math.round(entry.at - pressedAt[index]));
  check(`${label}: each position speaks at once after its Enter`, lags.length === 3 && lags.every((lag) => lag >= 0 && lag < 200), lags.map((lag) => `${lag} ms`).join(", "));

  // Enter right after a key ends the typing: the position speaks at once, and the timer of the last key does not speak again.
  start = await from();
  await page.keyboard.press("Control+A");
  await page.keyboard.type("cs", { delay: 100 });
  firstKey = await page.evaluate(() => window.keys.length);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(SETTLE_MS + 500);
  const quick = await since(start, "find status");
  const enterAt = await page.evaluate((first) => window.keys[first], firstKey);
  const quickShown = await shown();
  check(`${label}: Enter right after a key speaks the new position once`, quick.length === 1 && quick[0].text === quickShown && /^1 of \d+$/.test(quickShown),
    quick.map((entry) => `"${entry.text}"`).join(", "));
  const quickLag = quick[0] ? Math.round(quick[0].at - enterAt) : NaN;
  check(`${label}: it speaks at once after that Enter`, quickLag >= 0 && quickLag < 200, `${quickLag} ms`);

  start = await from();
  await page.keyboard.press("Control+A");
  await page.keyboard.type("zzz", { delay: 100 });
  const noneShown = await shown();
  await page.waitForTimeout(SETTLE_MS + 500);
  const none = await since(start, "find status");
  check(`${label}: no match, the screen shows "No matches" at once`, noneShown === "No matches", noneShown);
  check(`${label}: no match, the region speaks once and says no match`, none.length === 1 && /^No match in \d+ courses$/.test(none[0].text), none.map((entry) => `"${entry.text}"`).join(", "));
  const noneDescription = await description();
  check(`${label}: no match, the find field description has no count from the screen`, noneDescription === none[0]?.text, noneDescription);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${label}: no match, no horizontal scroll`, overflow <= 0, `${overflow} px`);
  const margin = await page.evaluate(() => getComputedStyle(document.querySelector("#graph-find-status")).marginLeft);
  check(`${label}: during a search, the find status has no negative margin`, margin === "0px", margin);

  start = await from();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(100);
  const cleared = await since(start, "find status");
  check(`${label}: Escape clears the find status at once`, (await shown()) === "" && (await spoken()) === "" && cleared.length === 1 && cleared[0].text === "", cleared.map((entry) => `"${entry.text}"`).join(", "));

  // U2: a change that the person causes speaks.
  start = await from();
  await page.locator("summary.roadmap-selector-heading").click();
  await page.selectOption("#roadmap-university", "northeastern");
  await page.locator(".roadmap-selector-status").getByText(/ready programs?\. Other programs are still being crawled\./).waitFor({ timeout: 10000 });
  await page.waitForTimeout(300);
  const chosen = await since(start, "roadmap selector");
  const last = chosen.at(-1)?.text ?? "";
  check(`${label}: after the person chooses a university, the selector region says the result`, /^\d+ ready programs?\. Other programs are still being crawled\.$/.test(last), chosen.map((entry) => `"${entry.text}"`).join(", "));
  const lineText = await page.evaluate(() => document.querySelector(".roadmap-selector-status").textContent.trim());
  check(`${label}: the status line shows the text once`, lineText === last, lineText);
  check(`${label}: no page errors`, pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
  await page.close();
}

// User advocate review M1: an error is news, not a quiet status. "Loading universities…" at mount stays silent.
async function loadError(browser, width) {
  const label = `${width} px, list error at page load`;
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 800 } });
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.route((url) => url.hostname !== "127.0.0.1", (route) => route.abort());
  // The first university list request does not reach the server, as on a lost connection.
  await page.route((url) => url.pathname === "/api/roadmaps" && !url.search, (route) => route.abort(), { times: 1 });
  await page.addInitScript(recordSpeech);
  await page.goto(`${base}${EXPLORE}`);
  await page.locator(".roadmap-selector-error").waitFor({ state: "attached", timeout: 20000 });
  await page.waitForTimeout(500);
  const selector = (await page.evaluate(() => window.said.slice())).filter((entry) => entry.region === "roadmap selector");
  const line = await page.evaluate(() => document.querySelector(".roadmap-selector-status").textContent.trim().replace(/\s+/g, " "));
  check(`${label}: the selector region says the error once`, selector.length === 1 && /^Unable to load universities: .+ Retry loading universities$/.test(selector[0].text),
    selector.map((entry) => `"${entry.text}"`).join(", ") || "nothing");
  check(`${label}: "Loading universities…" at mount does not speak`, !selector.some((entry) => entry.text.startsWith("Loading")));
  check(`${label}: the status line shows the text once`, line === selector[0]?.text, line);
  check(`${label}: no page errors`, pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const width of [1280, 390]) {
    // A run that cannot finish is a FAIL line, not the end of the proof.
    await run(browser, width).catch((error) => check(`${width} px: the run finishes`, false, error.message.split("\n")[0]));
    await loadError(browser, width).catch((error) => check(`${width} px: the list error run finishes`, false, error.message.split("\n")[0]));
  }
  await browser.close();
  console.log(results.join("\n"));
  process.exit(results.some((line) => line.startsWith("FAIL")) ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
