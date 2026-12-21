// Live proof for #162 on the production runtime (vite preview with workerd).
// #162 has 3 parts:
//   1. A failed "Refresh catalog" showed a banner in the page flow. On a scrolled page, the banner was above the window or under
//      the sticky top bar. The banner gave no retry, and focus went to <body> because the menu closed around the focused button.
//   2. The Explore page had no h1 in the server HTML: <Suspense fallback={null}> around the workspace rendered nothing there.
//   3. Courses, Explore and Paths moved while they loaded (CLS up to 0.58 on the base). The text below the workspace
//      (.static-page.course-index) moved down when the loaded content replaced a 220 px loading box, or nothing.
//      Overview has the same cause (CLS 0.13 at 1280 px and 0.56 at 390 px on the base), so the proof measures it too.
// Part 1: the server HTML of Overview, Courses, Explore, Paths and Plan has an h1. On Explore, the h1 is "Explore the course map".
// Part 2: the CLS of Overview, Courses, Explore, Paths and Plan at 1280x800 (mouse) and 390x844 (touch), in 3 load modes:
//   - "as served": no delay;
//   - "catalog 2.5 s late": /api/catalog answers 2500 ms late, so the loading box shows for 2.5 s;
//   - "scripts 1.5 s late": each script chunk comes 1500 ms late, so the server HTML shows before hydration and before the map code.
//   Each run waits until the page is still, then adds the layout-shift entries. PASS: the page loaded and its CLS is 0.1 or less.
//   Overview also runs at 1280x1440, 1920x1080 and 768x1024. With a late catalog or late scripts, its CLS must also be no more
//   than on the base, as this script measured there (OVERVIEW_SIZES). 7522629 and 34d6a6e (with #286) gave the same CLS.
//   The #162 review found that a loading box of one screen height made Overview worse than the base at tall windows (TL M2).
//   The other pages measured 0 at 1440x900, 1920x1080, 768x1024 and 360x640.
// Part 3: Refresh catalog on Courses, scrolled down 1500 px, at 1280 and 390 px, with a mouse and with the keyboard.
//   The refresh fails (503 with an HTML body, 800 ms late). It checks:
//   - while the refresh runs, focus is on the plan menu button, not on <body>;
//   - the warning toast shows in the window, nothing covers its center, and the page did not scroll;
//   - the toast is in the role="alert" region, as the removed banner was (TL L2);
//   - focus is on Try again. 2 presses of Try again while its refresh runs send 1 more refresh, not 2 (TL L1);
//   - after the second failure, focus is on the new Try again (PM L2).
//   One more run at 390 px: a refresh that works shows a plain toast in the window, in the role="status" region.
//   One run on Plan at 1280 px: the refresh fails while an Undo toast shows. The toast keeps its Undo, because the Undo has
//   no timer and it is the only way back. keepUndo (#286) puts the failure message in front of the Undo message (TL M1).
//   The kept toast has no Try again, so its text names Refresh catalog. It has the warning style and icon, and it is in
//   the alert region, as a plain failure toast is (UA M1). Focus stays on Undo. Then Undo still puts the removed term back.
// Part 4: with JavaScript off, at 1280 and 390 px. The catalog never loads, so nothing moves.
//   - Overview, Courses and Paths show no loading box, and their page text starts in the first screen.
//   - Explore shows its loading box with the line that says the course map needs JavaScript (#238).
// Part 5: Overview with the catalog 4 s late. During the load, the user scrolls with the wheel until the page text is in the
//   middle of the window. The loaded Overview has a different height from the loading box at most widths: 718 to 974 px from
//   620 to 320 px wide, against a box of 800 px. So the browser must keep the page text in place when the catalog lands (UA L1).
//   PASS: the page text moves 1 px or less in the window.
// The mouse runs use page.mouse.click at the center of the control. A locator click can scroll the page itself:
// when it waits for the menu animation, a retry calls scrollIntoView({ block: "start" }) on the button. A real mouse does not scroll.
// The catalog GET is changed to say refreshAvailable: true, so the menu shows "Refresh catalog". The preview server says false.
// Playwright is not in package.json. The cloud image has it preinstalled. Elsewhere: npm install -g playwright, then NODE_PATH="$(npm root -g)".
// Run from the repository root:
//   1. npm run build
//   2. setsid npx vite preview --port 8861 --host 127.0.0.1   (leave it running)
//   3. NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-21-issue162-live-proof.cjs http://127.0.0.1:8861
//   4. Stop the preview with kill -- -<its process group id>. Then rm -rf dist .vinext .wrangler .next.
// Exit 0: every check passes. Exit 1: a check failed. Exit 2: the script could not run.
const { chromium } = require("playwright");

const [base] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node docs/reviews/2026-12-21-issue162-live-proof.cjs <base URL, such as http://127.0.0.1:8861>");
  process.exit(2);
}
const PROGRAM = "/northeastern/computer-science-mscs-sea-8b0d00dbda";
const SIZES = [
  { width: 1280, height: 800, touch: false },
  { width: 390, height: 844, touch: true },
];
// `base`: the Overview CLS on the base with the catalog 2.5 s late. The scripts 1.5 s late gave the same CLS.
const OVERVIEW_SIZES = [
  { ...SIZES[0], base: 0.1285 },
  { ...SIZES[1], base: 0.5593 },
  { width: 1280, height: 1440, touch: false, base: 0.1326 },
  { width: 1920, height: 1080, touch: false, base: 0.0622 },
  { width: 768, height: 1024, touch: false, base: 0.3114 },
];
// `loaded`: an element that shows only after the catalog has loaded, so a run that never loaded cannot pass.
// `quiet`: the page text below the view works with no JS (CatalogState quiet). `sizes`: the CLS sizes, if not SIZES.
const PAGES = [
  { name: "Overview", path: PROGRAM, loaded: ".status-card-row", quiet: true, sizes: OVERVIEW_SIZES },
  { name: "Courses", path: `${PROGRAM}/courses`, loaded: ".page-with-rail", quiet: true },
  { name: "Explore", path: `${PROGRAM}/explore`, loaded: ".graph-layout", h1: "Explore the course map" },
  { name: "Paths", path: `${PROGRAM}/pathways`, loaded: ".pathway-layout", quiet: true },
  { name: "Plan", path: `${PROGRAM}/planner`, loaded: ".planner-layout" },
];
const COURSES = PAGES[1];
const PLAN = PAGES[4];
const MODES = [
  { name: "as served", catalog: 0, scripts: 0 },
  { name: "catalog 2.5 s late", catalog: 2500, scripts: 0 },
  { name: "scripts 1.5 s late", catalog: 0, scripts: 1500 },
];
const CLS_LIMIT = 0.1;
const SCROLL = 1500;
const FAILED = "The catalog did not refresh. The last loaded catalog is still in use.";
const RETRY = "Use Refresh catalog in the Local plan menu to try again.";
const results = [];
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Part 1: the HTML that the server sends, before any script runs.
async function serverHtml() {
  for (const page of PAGES) {
    const html = await (await fetch(base + page.path)).text();
    const h1 = html.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1];
    check(`${page.name}: the server HTML has an h1${page.h1 ? ` "${page.h1}"` : ""}`, Boolean(h1) && (!page.h1 || h1 === page.h1), h1 ? `h1 "${h1}"` : "no h1");
  }
}

// Part 2: one page load. The observer starts before the page, and inputs do not count (there are none).
async function cls(browser, page, size, mode) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, hasTouch: size.touch, isMobile: false });
  try {
    const tab = await context.newPage();
    if (mode.catalog) await tab.route("**/api/catalog**", async (route) => { await sleep(mode.catalog); await route.continue(); });
    if (mode.scripts) await tab.route("**/_next/static/chunks/**", async (route) => { await sleep(mode.scripts); await route.continue(); });
    await tab.addInitScript(() => {
      window.__cls = 0;
      window.__shifts = [];
      const name = (node) => !node || node.nodeType !== 1 ? String(node?.nodeName) : node.tagName.toLowerCase() + (typeof node.className === "string" && node.className ? `.${node.className.trim().split(/\s+/).join(".")}` : "");
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.hadRecentInput) continue;
          window.__cls += entry.value;
          window.__shifts.push(`${entry.value.toFixed(4)} ${entry.sources.map((source) => `${name(source.node)} y ${Math.round(source.previousRect.y)}->${Math.round(source.currentRect.y)}`).join(", ")}`);
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await tab.goto(base + page.path, { waitUntil: "load" });
    await sleep(mode.catalog + 2 * mode.scripts + 2500);
    const result = await tab.evaluate((selector) => ({ cls: window.__cls, shifts: window.__shifts, loaded: Boolean(document.querySelector(selector)) }), page.loaded);
    const detail = `CLS ${result.cls.toFixed(4)}${result.loaded ? "" : ", the catalog did not load"}${result.shifts.length ? `; ${result.shifts.slice(0, 3).join("; ")}` : ""}`;
    const baseCls = mode.catalog || mode.scripts ? size.base : undefined;
    check(`${page.name} at ${size.width}x${size.height}, ${mode.name}: CLS ${CLS_LIMIT} or less${baseCls === undefined ? "" : `, and not more than the base ${baseCls}`}`, result.loaded && result.cls <= CLS_LIMIT && (baseCls === undefined || result.cls <= baseCls), detail);
  } finally {
    await context.close();
  }
}

// Part 3: a page with a catalog that can refresh. `outcome` is "fails" or "works". The refresh answers `delay` ms late.
async function refreshPage(browser, size, outcome, page = COURSES, scroll = SCROLL, delay = 800) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, hasTouch: size.touch, isMobile: false });
  const tab = await context.newPage();
  const state = { refreshes: 0, catalog: null };
  await tab.route("**/api/catalog?key=**", async (route) => {
    const response = await route.fetch();
    state.catalog = { ...(await response.json()), refreshAvailable: true };
    return route.fulfill({ response, json: state.catalog });
  });
  await tab.route("**/api/catalog", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    state.refreshes += 1;
    await sleep(delay);
    return outcome === "fails"
      ? route.fulfill({ status: 503, contentType: "text/html", body: "<html>Service Unavailable</html>" })
      : route.fulfill({ json: state.catalog });
  });
  await tab.goto(base + page.path);
  await tab.locator(page.loaded).waitFor();
  await tab.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), scroll);
  return { context, tab, state };
}

const center = async (locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error("the control has no box");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const press = async (tab, locator, keyboard) => {
  if (keyboard) return tab.keyboard.press("Enter");
  const point = await center(locator);
  await tab.mouse.click(point.x, point.y);
};
// The toast box, what is at its center, the scroll position and the focused element.
const toastState = (tab, selector) => tab.evaluate((toastSelector) => {
  const toast = document.querySelector(toastSelector);
  const box = toast?.getBoundingClientRect();
  const hit = box && document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  const active = document.activeElement;
  return {
    text: toast?.querySelector("span")?.textContent ?? null,
    action: toast?.querySelector(".toast-action")?.textContent ?? null,
    className: toast?.className ?? null,
    icon: toast?.querySelector("svg")?.getAttribute("class") ?? null,
    region: toast?.parentElement?.getAttribute("role") ?? null,
    inWindow: Boolean(box) && box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight && box.right <= innerWidth,
    box: box ? `${Math.round(box.top)}..${Math.round(box.bottom)} of ${innerHeight}` : "none",
    uncovered: Boolean(hit && toast.contains(hit)),
    scrollY: Math.round(scrollY),
    focusInToast: Boolean(toast?.contains(active)),
    focus: `${active.tagName}${active.getAttribute("aria-label") ? ` "${active.getAttribute("aria-label")}"` : active.textContent ? ` "${active.textContent.trim().slice(0, 30)}"` : ""}`,
    banners: [...document.querySelectorAll(".global-banner")].map((banner) => banner.textContent.trim()),
  };
}, selector);

async function refreshFails(browser, size, keyboard) {
  const label = `Refresh fails on scrolled Courses at ${size.width} px, ${keyboard ? "keyboard" : "mouse"}`;
  const { context, tab, state } = await refreshPage(browser, size, "fails");
  try {
    const menu = tab.locator('summary[aria-label="Local plan menu"]');
    const refresh = tab.getByRole("button", { name: "Refresh catalog" });
    if (keyboard) {
      await menu.focus();
      await tab.keyboard.press("Enter");
      await tab.keyboard.press("Tab");
      const focused = await tab.evaluate(() => document.activeElement.textContent.trim());
      if (focused !== "Refresh catalog") throw new Error(`Tab from the open menu focused "${focused}", not Refresh catalog`);
    } else {
      await press(tab, menu, false);
      await refresh.waitFor();
      await sleep(400); // The menu animation (menu-in) ends.
    }
    await press(tab, refresh, keyboard);
    await sleep(300);
    const busy = await tab.evaluate(() => ({ tag: document.activeElement.tagName, label: document.activeElement.getAttribute("aria-label") }));
    check(`${label}: while it runs, focus is on the plan menu button`, busy.tag === "SUMMARY" && busy.label === "Local plan menu", `focus ${busy.tag}${busy.label ? ` "${busy.label}"` : ""}`);

    const warning = ".toast.toast-warning";
    const shown = await tab.locator(warning).waitFor({ timeout: 5000 }).then(() => true, () => false);
    const first = await toastState(tab, warning);
    check(`${label}: a warning toast says the refresh failed`, shown && first.text === FAILED, `toast "${first.text}"; banners ${JSON.stringify(first.banners)}`);
    check(`${label}: the toast is in the window and nothing covers it`, first.inWindow && first.uncovered, `toast ${first.box}, center ${first.uncovered ? "uncovered" : "covered"}`);
    check(`${label}: the page did not scroll`, first.scrollY === SCROLL, `scrollY ${first.scrollY}`);
    check(`${label}: the toast is in the alert region`, first.region === "alert", `region ${first.region}`);
    check(`${label}: focus is on Try again`, first.focus === 'BUTTON "Try again"', `focus ${first.focus}`);
    if (!shown) return;

    const again = tab.locator(`${warning} .toast-action`);
    await press(tab, again, keyboard);
    await sleep(200);
    await press(tab, again, keyboard); // This press comes while the refresh runs, so it sends nothing.
    await sleep(1500); // The refresh answers 800 ms late.
    const second = await toastState(tab, warning);
    check(`${label}: 2 presses of Try again send 1 more refresh, and its failure shows in the window`, state.refreshes === 2 && second.text === FAILED && second.inWindow, `refreshes ${state.refreshes}, toast ${second.box}`);
    check(`${label}: after the second failure, focus is on the new Try again`, second.focus === 'BUTTON "Try again"', `focus ${second.focus}`);
  } finally {
    await context.close();
  }
}

async function refreshWorks(browser, size) {
  const label = `Refresh works on scrolled Courses at ${size.width} px, mouse`;
  const { context, tab } = await refreshPage(browser, size, "works");
  try {
    const menu = tab.locator('summary[aria-label="Local plan menu"]');
    const refresh = tab.getByRole("button", { name: "Refresh catalog" });
    await press(tab, menu, false);
    await refresh.waitFor();
    await sleep(400);
    await press(tab, refresh, false);
    const plain = ".toast:not(.toast-warning)";
    const shown = await tab.locator(plain).waitFor({ timeout: 5000 }).then(() => true, () => false);
    const toast = await toastState(tab, plain);
    check(`${label}: a plain toast says the catalog refreshed, in the window`, shown && /^Catalog cache rebuilt\./.test(toast.text ?? "") && toast.inWindow && toast.uncovered && toast.scrollY === SCROLL, `toast "${toast.text}" ${toast.box}, scrollY ${toast.scrollY}; banners ${JSON.stringify(toast.banners)}`);
    check(`${label}: the toast is in the polite status region`, toast.region === "status", `region ${toast.region}`);
  } finally {
    await context.close();
  }
}

// The refresh fails 1500 ms after the press. In that time, a removed term shows an Undo toast.
async function refreshKeepsUndo(browser, size) {
  const label = `Refresh fails on Plan at ${size.width} px while an Undo toast shows, mouse`;
  const { context, tab, state } = await refreshPage(browser, size, "fails", PLAN, 0, 1500);
  try {
    const menu = tab.locator('summary[aria-label="Local plan menu"]');
    const refresh = tab.getByRole("button", { name: "Refresh catalog" });
    await press(tab, menu, false);
    await refresh.waitFor();
    await sleep(400);
    await press(tab, refresh, false);
    await sleep(300);
    const remove = tab.locator(".semester-remove").first();
    await remove.scrollIntoViewIfNeeded();
    const term = (await remove.getAttribute("aria-label")).replace(/^Remove /, "");
    await press(tab, remove, false);
    await sleep(300);
    const undo = await toastState(tab, ".toast");
    check(`${label}: before the refresh ends, the Undo toast shows, plain, in the status region`, state.refreshes === 1 && Boolean(undo.text?.startsWith(`${term} removed`)) && undo.action === "Undo" && undo.className === "toast" && undo.region === "status", `refreshes ${state.refreshes}, toast "${undo.text}", action ${undo.action}, class "${undo.className}", region ${undo.region}`);
    await tab.locator(".toast .toast-action").focus(); // A keyboard user is on Undo when the failure comes.
    await sleep(2200); // The refresh fails 1500 ms after the press.
    const kept = await toastState(tab, ".toast");
    check(`${label}: the failure message and the way to try again go in front of the Undo message, and the toast keeps its Undo`, kept.text === `${FAILED} ${RETRY} ${undo.text}` && kept.action === "Undo", `toast "${kept.text}", action ${kept.action}`);
    check(`${label}: the kept toast has the warning style and icon, in the alert region`, kept.className === "toast toast-warning" && /triangle/.test(kept.icon ?? "") && kept.region === "alert", `class "${kept.className}", icon "${kept.icon}", region ${kept.region}`);
    check(`${label}: focus stays on Undo when the toast moves to the alert region`, kept.focus === 'BUTTON "Undo"' && kept.focusInToast, `focus ${kept.focus}, in the toast ${kept.focusInToast}`);
    await press(tab, tab.locator(".toast .toast-action"), false);
    await sleep(300);
    const back = await toastState(tab, ".toast");
    const restored = await tab.locator(`.semester-remove[aria-label="Remove ${term}"]`).count();
    check(`${label}: Undo puts the term back`, restored === 1 && back.text === `${term} is back.`, `${restored} term named ${term}, toast "${back.text}"`);
  } finally {
    await context.close();
  }
}

// Part 5: one page load. The user scrolls during the load, and the page text must not move when the catalog lands.
async function scrollDuringLoad(browser, size) {
  const label = `Overview at ${size.width}x${size.height}, scrolled during a slow load`;
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height } });
  try {
    const tab = await context.newPage();
    await tab.route("**/api/catalog**", async (route) => { await sleep(4000); await route.continue(); });
    await tab.goto(base + PROGRAM, { waitUntil: "load" });
    await sleep(800);
    const textTop = () => tab.evaluate(() => ({ top: Math.round(document.querySelector(".static-page.course-index").getBoundingClientRect().top), box: Boolean(document.querySelector(".quiet-placeholder")), y: Math.round(scrollY) }));
    const start = await textTop();
    await tab.mouse.move(size.width / 2, size.height / 2);
    await tab.mouse.wheel(0, start.top - Math.round(size.height / 2));
    await sleep(800);
    const before = await textTop();
    await tab.locator(".status-card-row").waitFor({ timeout: 10000 });
    await sleep(1000);
    const after = await textTop();
    check(`${label}: the page text stays in place when the catalog lands`, before.box && !after.box && Math.abs(after.top - before.top) <= 1, `page text at y ${before.top} -> ${after.top}, scrollY ${before.y} -> ${after.y}`);
  } finally {
    await context.close();
  }
}

// Part 4: one page load with JavaScript off. The fade-in of the loading box needs no script, so wait until it ends.
async function noScript(browser, page, size) {
  const label = `${page.name} at ${size.width} px with no JS`;
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, javaScriptEnabled: false });
  try {
    const tab = await context.newPage();
    await tab.goto(base + page.path, { waitUntil: "load" });
    await sleep(1000);
    const state = await tab.evaluate(() => {
      const box = document.querySelector(".loading-state");
      const text = document.querySelector(".static-page.course-index")?.getBoundingClientRect();
      return { box: Boolean(box?.getClientRects().length), line: box?.innerText.includes("The course map needs JavaScript.") ?? false, text: text ? Math.round(text.top) : null, height: innerHeight };
    });
    if (page.quiet) check(`${label}: no loading box, and the page text starts in the first screen`, !state.box && state.text !== null && state.text < state.height, `loading box ${state.box ? "shown" : "hidden"}, page text at y ${state.text} of ${state.height}`);
    else check(`${label}: the loading box says that the course map needs JavaScript`, state.box && state.line, `loading box ${state.box ? "shown" : "hidden"}, line ${state.line ? "shown" : "missing"}`);
  } finally {
    await context.close();
  }
}

(async () => {
  await serverHtml().catch((error) => check("Server HTML: the check runs", false, error.message.split("\n")[0]));
  const browser = await chromium.launch();
  try {
    for (const page of PAGES) {
      for (const size of page.sizes ?? SIZES) {
        for (const mode of MODES) {
          // A run that cannot finish is a FAIL line, not the end of the proof.
          await cls(browser, page, size, mode).catch((error) => check(`${page.name} at ${size.width}x${size.height}, ${mode.name}: the check runs`, false, error.message.split("\n")[0]));
        }
      }
    }
    for (const size of SIZES) {
      for (const keyboard of [false, true]) {
        await refreshFails(browser, size, keyboard).catch((error) => check(`Refresh fails at ${size.width} px, ${keyboard ? "keyboard" : "mouse"}: the check runs`, false, error.message.split("\n")[0]));
      }
    }
    await refreshWorks(browser, SIZES[1]).catch((error) => check("Refresh works at 390 px: the check runs", false, error.message.split("\n")[0]));
    await refreshKeepsUndo(browser, SIZES[0]).catch((error) => check("Refresh keeps an Undo toast at 1280 px: the check runs", false, error.message.split("\n")[0]));
    for (const page of PAGES.filter((each) => each.quiet || each.name === "Explore")) {
      for (const size of SIZES) {
        await noScript(browser, page, size).catch((error) => check(`${page.name} at ${size.width} px with no JS: the check runs`, false, error.message.split("\n")[0]));
      }
    }
    for (const size of [...SIZES, { width: 768, height: 1024 }, { width: 600, height: 900 }, { width: 320, height: 568 }]) {
      await scrollDuringLoad(browser, size).catch((error) => check(`Overview at ${size.width}x${size.height}, scrolled during a slow load: the check runs`, false, error.message.split("\n")[0]));
    }
  } finally {
    await browser.close();
  }
  console.log(results.join("\n"));
  const failed = results.filter((line) => line.startsWith("FAIL")).length;
  console.log(`${results.length - failed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });
