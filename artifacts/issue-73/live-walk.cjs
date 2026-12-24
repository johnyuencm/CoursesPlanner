// Live walk for #73 on the production runtime (vite preview with workerd), Playwright chromium.
// #73: pathway files are optional and keyed by catalog key. Only MSCS Seattle (the default program) has one.
//   A program with no pathway file shows an empty state on Paths and never the paths of another program.
// Each size (390x844 phone, 1440x900 desktop), keyboard (Tab, Enter) and pointer (click):
//   Map-tier program (Boston MSCS): Paths shows the empty state, noindex, no Become control, no persona text, no loading box,
//     no side scroll, and nothing covers the empty state. Its "Open the course map" link opens Explore by keyboard and by click.
//     /pathways/systems answers 404. The course page and the course cards show no path rows.
//     Data saved before #73 (a career target and edited paths under this key) does not show.
//   MSCS Seattle: Paths keeps the five personas and the Become control. A persona press sets the career target,
//     by keyboard and by click. Its path pages, the paths of each course and the card path rows stay.
//   The sitemap lists the path pages of MSCS Seattle only. No page errors.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// Run from the repository root:
//   1. npm run build
//   2. npx vite preview --port 8873 --host 127.0.0.1 --strictPort   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node artifacts/issue-73/live-walk.cjs http://127.0.0.1:8873
//   4. Stop the preview. Then delete the build output: dist .vinext .next .cloudflare next-env.d.ts.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { readFileSync } = require("node:fs");
const { chromium } = require("playwright");
const base = process.argv[2];
const MAP = "northeastern/computer-science-mscs-976b977119";
const SEATTLE = "northeastern/computer-science-mscs-sea-8b0d00dbda";
const PERSONAS = JSON.parse(readFileSync("config/pathways.json", "utf8"));
const SIZES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "1440x900", width: 1440, height: 900 },
];
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);

async function open(browser, size, path, seed) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.route((url) => url.hostname !== new URL(base).hostname, (route) => route.abort());
  let response = await page.goto(`${base}/${path}`);
  if (seed) {
    await page.evaluate(seed);
    response = await page.reload();
  }
  await page.waitForLoadState("networkidle");
  return { context, page, errors, status: response?.status() };
}

const text = (page) => page.evaluate(() => document.body.innerText);
const robots = (page) => page.evaluate(() => document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "");
const becomeCount = (page) => page.locator('select[aria-label="What are you trying to become?"]').count();
const sideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/** Tab from the top of the page until `matches` is true for the focused element. Returns the number of presses, or -1. */
async function tabTo(page, matches) {
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
  for (let presses = 1; presses <= 80; presses += 1) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(matches)) return presses;
  }
  return -1;
}
/** The persona button of `name`. Match the name only: a description can hold the name of another persona. */
const persona = (page, name) => page.locator(".persona-picker button").filter({ has: page.locator("strong", { hasText: new RegExp(`^${name}$`) }) });
const focusRing = (page) => page.evaluate(() => {
  const style = getComputedStyle(document.activeElement);
  return (style.outlineStyle !== "none" && style.outlineWidth !== "0px") || style.boxShadow !== "none";
});

async function mapWalk(browser, size) {
  const at = (name) => `${size.name} Map-tier: ${name}`;
  // Paths shows the empty state at once: it needs no catalog.
  {
    const { context, page, errors, status } = await open(browser, size, `${MAP}/pathways`);
    check(at("/pathways answers 200"), status === 200, `status ${status}`);
    const body = await text(page);
    check(at("the page heading is Paths"), (await page.locator("main h1").first().textContent())?.trim() === "Paths");
    const title = page.getByRole("heading", { name: "No suggested paths for this program yet" });
    check(at("the empty state shows"), await title.isVisible());
    check(at("Paths is noindex"), (await robots(page)).includes("noindex"), await robots(page));
    check(at("the top bar has no Become control"), (await becomeCount(page)) === 0);
    const leaked = PERSONAS.filter((persona) => body.includes(persona.description)).map((persona) => persona.id);
    check(at("no persona of MSCS Seattle shows"), leaked.length === 0, leaked.join(", "));
    check(at("no loading box"), !body.includes("Loading the course catalog"));
    check(at("no side scroll"), (await sideScroll(page)) <= 0, `${await sideScroll(page)} px`);
    const covered = await title.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return hit !== element && !element.contains(hit) ? `${hit?.nodeName}.${hit?.className}` : "";
    });
    check(at("nothing covers the empty state"), covered === "", covered);
    await page.screenshot({ path: `artifacts/issue-73/map-paths-${size.name}.png` });
    // Keyboard: Tab to the link of the empty state, then Enter.
    const presses = await tabTo(page, () => document.activeElement?.textContent === "Open the course map");
    check(at("keyboard: Tab reaches Open the course map"), presses > 0, `${presses} presses`);
    check(at("keyboard: the link shows the focus ring"), presses > 0 && await focusRing(page));
    if (presses > 0) {
      await page.keyboard.press("Enter");
      await page.waitForURL(`${base}/${MAP}/explore`, { timeout: 10000 }).catch(() => {});
    }
    check(at("keyboard: Enter opens Explore"), page.url() === `${base}/${MAP}/explore`, page.url());
    // Pointer: back to Paths, then a click on the link.
    await page.goto(`${base}/${MAP}/pathways`);
    await page.getByRole("link", { name: "Open the course map" }).click();
    await page.waitForURL(`${base}/${MAP}/explore`, { timeout: 10000 }).catch(() => {});
    check(at("pointer: a click opens Explore"), page.url() === `${base}/${MAP}/explore`, page.url());
    check(at("Paths: no page errors"), errors.length === 0, errors.slice(0, 3).join(" | "));
    await context.close();
  }
  // A course that the paths of MSCS Seattle use: no path rows here.
  {
    const { context, page, errors, status } = await open(browser, size, `${MAP}/courses/cs-5500`);
    check(at("/courses/cs-5500 answers 200"), status === 200, `status ${status}`);
    check(at("the course page shows no Paths that use it"), !(await text(page)).includes("Paths that use it"));
    check(at("course page: no page errors"), errors.length === 0, errors.slice(0, 3).join(" | "));
    await context.close();
  }
  {
    const { context, page, errors } = await open(browser, size, `${MAP}/courses`);
    await page.locator(".course-card dt", { hasText: "Prereqs" }).first().waitFor({ timeout: 15000 }).catch(() => {});
    const cards = await page.locator(".course-card").count();
    const body = await text(page);
    check(at("the course cards show their dependency rows"), cards > 0 && await page.locator(".course-card dt", { hasText: "Prereqs" }).count() > 0, `${cards} cards`);
    check(at("no course card has a Required by row"), !body.includes("Required by"));
    check(at("Courses: no page errors"), errors.length === 0, errors.slice(0, 3).join(" | "));
    await context.close();
  }
  // Data saved under this key before #73, when every program offered the paths of MSCS Seattle.
  {
    const seed = ({ key, personas }) => {
      localStorage.clear();
      localStorage.setItem(`coursesplanner:v2:${key}:career-target`, "systems");
      localStorage.setItem(`coursesplanner:v2:${key}:pathways`, JSON.stringify([{ ...personas[0], name: "Boston robotics path" }, ...personas.slice(1)]));
    };
    const { context, page, errors } = await open(browser, size, `${MAP}/pathways`);
    await page.evaluate(seed, { key: MAP, personas: PERSONAS });
    await page.reload();
    await page.waitForLoadState("networkidle");
    const body = await text(page);
    check(at("saved data: Paths still shows the empty state"), body.includes("No suggested paths for this program yet"));
    check(at("saved data: the saved paths do not show"), !body.includes("Boston robotics path"));
    await page.goto(`${base}/${MAP}/explore`);
    await page.getByText("Unlocks after this course").first().waitFor({ timeout: 20000 }).catch(() => {});
    const map = await text(page);
    check(at("saved data: the map shows"), map.includes("Unlocks after this course"));
    // The help text names the overlay on every map. An active overlay adds its toggle, its legend and the summary words.
    const toggles = await page.getByRole("button", { name: "Persona overlay" }).count();
    check(at("saved data: the map has no persona overlay"), toggles === 0 && !map.includes("Systems overlay") && !map.includes("Outside Systems fades"), `${toggles} toggles`);
    check(at("saved data: the course panel has no Pathway relevance row"), !map.includes("Pathway relevance"));
    check(at("saved data: no page errors"), errors.length === 0, errors.slice(0, 3).join(" | "));
    await context.close();
  }
  {
    const context = await browser.newContext();
    const response = await context.request.get(`${base}/${MAP}/pathways/systems`);
    check(at("/pathways/systems answers 404"), response.status() === 404, `status ${response.status()}`);
    await context.close();
  }
}

async function seattleWalk(browser, size) {
  const at = (name) => `${size.name} MSCS Seattle: ${name}`;
  {
    const { context, page, errors, status } = await open(browser, size, `${SEATTLE}/pathways`, () => localStorage.clear());
    check(at("/pathways answers 200"), status === 200, `status ${status}`);
    await page.locator(".persona-picker button").first().waitFor({ timeout: 15000 }).catch(() => {});
    check(at("the page heading asks the persona question"), (await page.locator("main h1").first().textContent())?.trim() === "What are you trying to become?");
    check(at("five persona buttons"), (await page.locator(".persona-picker button").count()) === PERSONAS.length);
    check(at("the top bar has the Become control"), (await becomeCount(page)) === 1);
    check(at("Paths is not noindex"), !(await robots(page)).includes("noindex"), await robots(page));
    check(at("no side scroll"), (await sideScroll(page)) <= 0, `${await sideScroll(page)} px`);
    await page.screenshot({ path: `artifacts/issue-73/seattle-paths-${size.name}.png` });
    const become = page.locator('select[aria-label="What are you trying to become?"]');
    // Keyboard: Tab to the Machine Learning persona, then Enter.
    const presses = await tabTo(page, () => document.activeElement?.closest(".persona-picker button")?.querySelector("strong")?.textContent === "Machine Learning");
    check(at("keyboard: Tab reaches the Machine Learning persona"), presses > 0, `${presses} presses`);
    check(at("keyboard: the persona shows the focus ring"), presses > 0 && await focusRing(page));
    if (presses > 0) await page.keyboard.press("Enter");
    const learning = persona(page, "Machine Learning");
    check(at("keyboard: Enter selects the persona"), (await learning.getAttribute("aria-pressed")) === "true");
    check(at("keyboard: the Become control follows"), (await become.inputValue()) === "machine-learning", await become.inputValue());
    // Pointer: a click on the Systems persona.
    const systems = persona(page, "Systems");
    await systems.click();
    check(at("pointer: a click selects the persona"), (await systems.getAttribute("aria-pressed")) === "true");
    check(at("pointer: the Become control follows"), (await become.inputValue()) === "systems", await become.inputValue());
    check(at("Paths: no page errors"), errors.length === 0, errors.slice(0, 3).join(" | "));
    await context.close();
  }
  {
    const { context, page, errors, status } = await open(browser, size, `${SEATTLE}/pathways/systems`);
    check(at("/pathways/systems answers 200"), status === 200, `status ${status}`);
    check(at("the path page names the path"), ((await page.locator("main h1").first().textContent()) ?? "").includes("Systems"));
    check(at("path page: no page errors"), errors.length === 0, errors.slice(0, 3).join(" | "));
    await context.close();
  }
  {
    const { context, page, errors } = await open(browser, size, `${SEATTLE}/courses/cs-5335`);
    check(at("the course page lists the paths that use it"), (await text(page)).includes("Paths that use it"));
    check(at("course page: no page errors"), errors.length === 0, errors.slice(0, 3).join(" | "));
    await context.close();
  }
  {
    const { context, page, errors } = await open(browser, size, `${SEATTLE}/courses`);
    await page.locator(".course-card dt", { hasText: "Required by" }).first().waitFor({ timeout: 15000 }).catch(() => {});
    check(at("the course cards keep their Required by row"), (await page.locator(".course-card dt", { hasText: "Required by" }).count()) > 0);
    check(at("Courses: no page errors"), errors.length === 0, errors.slice(0, 3).join(" | "));
    await context.close();
  }
}

(async () => {
  if (!base) { console.error("usage: node artifacts/issue-73/live-walk.cjs <preview URL>"); process.exit(2); }
  const browser = await chromium.launch();
  try {
    {
      const context = await browser.newContext();
      const sitemap = await (await context.request.get(`${base}/sitemap.xml`)).text();
      check("sitemap lists the path pages of MSCS Seattle", PERSONAS.every((persona) => sitemap.includes(`/${SEATTLE}/pathways/${persona.id}</loc>`)));
      check("sitemap lists no Paths page of the Map-tier program", !sitemap.includes(`/${MAP}/pathways`));
      check("sitemap keeps the course pages of the Map-tier program", sitemap.includes(`/${MAP}/courses</loc>`));
      await context.close();
    }
    for (const size of SIZES) {
      await mapWalk(browser, size);
      await seattleWalk(browser, size);
    }
  } finally {
    await browser.close();
  }
  for (const line of results) console.log(line);
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
