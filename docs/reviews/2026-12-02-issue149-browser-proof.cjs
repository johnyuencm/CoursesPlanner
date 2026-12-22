// Browser proof for #149 on the production runtime: focus after Try again (Courses, Explore, planner) and the refresh failure.
// Playwright is not in package.json. The cloud image has it preinstalled (Playwright 1.63 with Chromium),
// and Node finds it through NODE_PATH (/usr/local/lib/node_modules_global). Elsewhere: npm install -g playwright.
// Run from the repository root:
//   1. npm run build
//   2. npx vite preview --port 3149 --host 127.0.0.1   (leave it running; it runs the built Worker in workerd)
//   3. node docs/reviews/2026-12-02-issue149-browser-proof.cjs http://127.0.0.1:3149 <screenshot dir> [program path]
// [program path] defaults to /northeastern/computer-science-mscs-sea-8b0d00dbda. Exit 0: every check passes. Exit 1: a check failed.
const { chromium } = require("playwright");

const [base, outDir, program = "/northeastern/computer-science-mscs-sea-8b0d00dbda"] = process.argv.slice(2);
if (!base || !outDir) {
  console.error("Usage: node docs/reviews/2026-12-02-issue149-browser-proof.cjs <base URL, such as http://127.0.0.1:3149> <screenshot dir> [program path]");
  process.exit(2);
}
const html503 = { status: 503, contentType: "text/html", body: "<html>Service Unavailable</html>" };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };

/** What has focus: tag, tabindex and the first 40 characters of text. */
const focused = (page) => page.evaluate(() => {
  const element = document.activeElement;
  return `${element.tagName}[tabindex=${element.getAttribute("tabindex")}] "${element.textContent.trim().slice(0, 40)}"`;
});

async function retryFlow(browser, path, title, loaded, width) {
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 800 } });
  let requests = 0;
  // Request 1 fails. Request 2 (first Try again) waits 1.5 s, then fails. Request 3 waits 1 s, then gets the real catalog.
  await page.route("**/api/catalog?key=**", async (route) => {
    requests += 1;
    if (requests === 1) return route.fulfill(html503);
    if (requests === 2) { await wait(1500); return route.fulfill(html503); }
    await wait(1000);
    return route.continue();
  });
  await page.goto(`${base}${program}${path}`);
  const retry = page.getByRole("button", { name: "Try again" });
  await retry.waitFor();
  await page.screenshot({ path: `${outDir}/failed${path.replace("/", "-")}-${width}.png` });
  const label = `${path} at ${width} px`;
  check(`${label}: no raw error in the page`, !(await page.content()).includes("Unexpected token"));
  await retry.focus();
  await page.keyboard.press("Enter");
  await wait(300); // the retry request is still open
  const whileLoading = await focused(page);
  check(`${label}: after Try again, focus is on the heading while the catalog loads`, whileLoading === `H1[tabindex=-1] "${title}"`, whileLoading);
  await retry.waitFor(); // the retry fails
  const afterFail = await focused(page);
  check(`${label}: after the retry fails, focus stays on the heading`, afterFail === `H1[tabindex=-1] "${title}"`, afterFail);
  await page.keyboard.press("Tab");
  const tabbed = await focused(page);
  check(`${label}: Tab from the heading reaches Try again`, tabbed.startsWith("BUTTON") && tabbed.includes("Try again"), tabbed);
  await page.keyboard.press("Enter");
  await page.locator(loaded).first().waitFor({ timeout: 10000 });
  const afterLoad = await focused(page);
  check(`${label}: after the retry loads the catalog, focus stays on the heading`, afterLoad === `H1[tabindex=-1] "${title}"`, afterLoad);
  await page.close();
}

// #162 removed the refresh banner. A failed refresh now shows the one toast, as a warning in the role="alert" region.
async function refreshFailure(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  // Production has no refresh token, so Refresh is off. Offer it, then fail the refresh with a 503 HTML body.
  await page.route("**/api/catalog?key=**", async (route) => {
    const response = await route.fetch();
    return route.fulfill({ response, json: { ...(await response.json()), refreshAvailable: true } });
  });
  await page.route("**/api/catalog", (route) => route.request().method() === "POST" ? route.fulfill(html503) : route.continue());
  await page.goto(`${base}${program}/courses`);
  await page.locator(".explorer-toolbar").waitFor();
  await page.getByLabel("Local plan menu").click();
  await page.getByRole("button", { name: "Refresh catalog" }).click();
  const toast = page.locator(".toast.toast-warning");
  await toast.waitFor();
  const text = (await toast.locator("span").textContent()).trim();
  check("refresh failure: the toast shows plain words", text === "The catalog did not refresh. The last loaded catalog is still in use.", text);
  const region = await toast.evaluate((node) => node.parentElement.getAttribute("role"));
  check("refresh failure: the toast is in the alert region", region === "alert", `region ${region}`);
  check("refresh failure: the last catalog stays", await page.locator(".explorer-toolbar").isVisible());
  check("refresh failure: the raw error goes to the console", errors.some((line) => line.includes("The catalog did not load.") && line.includes("Unexpected token")), errors.join(" | ").slice(0, 160));
  await page.screenshot({ path: `${outDir}/refresh-failure-1280.png` });
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const width of [1280, 390]) {
    await retryFlow(browser, "/courses", "Courses", ".explorer-toolbar", width);
    await retryFlow(browser, "/explore", "Explore the course map", ".graph-legend", width);
    await retryFlow(browser, "/planner", "Build your plan", ".planner-layout", width);
  }
  await refreshFailure(browser);
  await browser.close();
  console.log(results.join("\n"));
  process.exit(results.some((line) => line.startsWith("FAIL")) ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
