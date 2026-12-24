// When the Explore map lands, a screen reader hears it once (#211), as on the planner board (#153). A fast load shows and says nothing (#212).
// React's client renderer runs the real provider and the Explore view.
import { strict as assert } from "node:assert";
import { register } from "node:module";
import test, { type TestContext } from "node:test";
import { act, createElement, useEffect, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { AppProvider, useApp } from "../components/app-provider";
import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { readProgramCatalog } from "../lib/program-catalog";
import { animateLoadingBoxes, createFakeClock, createFakeDom, FakeElement } from "./fake-dom";

// The map canvas (React Flow) needs a browser layout, which the fake DOM does not have, so it renders nothing (as in catalog-retry-focus.test.ts).
// In a browser, the map code is a separate file. The view shows the loading state until the catalog and the map code are both here.
// On a first visit the map code often lands after the catalog (6 of 6 cold loads on the production runtime). After a visit to another page, the catalog is already here.
// Here the map code lands only when the test calls landMapCode. Register before the Explore view loads.
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(specifier, context, next) {
  const resolved = await next(specifier, context);
  if (resolved.url.endsWith("/components/graph-canvas.tsx")) return { url: "data:text/javascript,export function GraphCanvas() { return null; }", format: "module" };
  if (!resolved.url.endsWith("/components/course-graph.tsx") || !context.parentURL?.endsWith("/components/explore-workspace.tsx")) return resolved;
  return { url: "data:text/javascript," + encodeURIComponent("await globalThis.mapCode; export { default, FocusedCourseGraph } from " + JSON.stringify(resolved.url) + ";"), format: "module" };
}`)}`);
let landMapCode: () => void = () => {};
const globals = globalThis as Record<string, unknown>;
globals.mapCode = new Promise<void>((resolve) => { landMapCode = resolve; });
const { document, window } = createFakeDom();
// `self` stays the Node global: the TypeScript loader reads typed arrays from it, and the Link polyfill calls self.setTimeout.
Object.assign(globals, { window, self: globalThis, document, IS_REACT_ACT_ENVIRONMENT: true });
const { ExploreWorkspace } = await import("../components/explore-workspace");

const MESSAGE = "Course map loaded.";
/** What the status of the loading state says: the detail, not the visible heading again (#238). */
const LOADING_SAID = "Reading the official catalog and the plan saved in this browser.";
// A live region has the status role or an aria-live value. The zoom readout had aria-live and no role, so it spoke "100%" when the map landed (#233).
const regions = () => [...document.elements()].filter((element) => element.getAttribute("role") === "status" || (element.getAttribute("aria-live") ?? "off") !== "off");
// A status region with text speaks. An empty one stays silent until its text changes (#140).
// The roadmap selector shows "Loading universities…" while the map lands. Its status region stays empty, so it is silent (#255).
const speaking = () => regions().filter((element) => element.textContent !== "");
const loadedRegion = () => regions().find((element) => element.getAttribute("class") === "sr-only");
const mapShows = () => document.body.textContent.includes("Unlocks after this course");
const loadingBox = () => [...document.elements()].find((element) => element.getAttribute("class") === "empty-state loading-state");
/** The window timers that the view reads run on a test clock for one test. The returned function moves it, so no test waits for the loading delay in real time (#226). */
const useClock = (t: TestContext) => {
  const clock = createFakeClock();
  Object.assign(window, { setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout });
  t.after(() => { Object.assign(window, { setTimeout, clearTimeout }); });
  return Object.assign((ms: number) => act(async () => clock.tick(ms)), { clock });
};

// fetch is the system boundary. Each catalog request stays open until the test answers it or fails it. The roadmap selector's requests stay open.
const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
// A test can serve another program catalog. The fetch stub reads it when the test answers.
let served = catalog;
const response = { ok: true, headers: { get: () => null }, json: async () => served };
let answer: () => void = () => {};
let fail: () => void = () => {};
globals.fetch = (url: string) => new Promise((resolve, reject) => {
  if (!url.startsWith("/api/catalog")) return;
  answer = () => resolve(response);
  fail = () => reject(new TypeError("Failed to fetch"));
});

// The map calls useRouter(), which needs a mounted app router, and Explore reads the URL query. Nothing here navigates.
// app-shell keys the route view by path, so a page change mounts a new view under the same provider: the `main` key.
const page = (catalogKey: string, visit: string, view: ReactElement = createElement(ExploreWorkspace)) => createElement(AppRouterContext.Provider, { value: {} as never },
  createElement(SearchParamsContext.Provider, { value: new URLSearchParams() }, createElement(AppProvider, { catalogKey, children: createElement("main", { key: visit }, view) })));
// The root unmounts after its test, also after a failure, so the next test starts with an empty page.
const newRoot = (t: TestContext) => {
  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  t.after(() => act(async () => root.unmount()));
  return root;
};
// The map code loads in later tasks. Land it, and wait inside act until `landed`: by default, until the map shows.
const landMap = (landed = mapShows) => act(async () => {
  landMapCode();
  for (let tries = 0; tries < 400 && !landed(); tries += 1) await new Promise((resolve) => setTimeout(resolve, 5));
});
// Tests 2 to 6 need the map code before their view mounts. Each one loads it first, so each test also passes alone (#218, #226).
// The map shows only when the catalog and the map code are both here, so load it under a provider that has the catalog.
const loadMapCodeFirst = async (t: TestContext) => {
  const root = newRoot(t);
  await act(async () => root.render(page("test/explore-loaded-status/map-code", "first visit")));
  await act(async () => answer());
  await landMap();
  assert.ok(mapShows(), "the map code lands before the test");
  await act(async () => root.unmount());
};

test("when the Explore map lands after a load, one polite status says so once, also when only the map code loads (#211)", async (t) => {
  // The catalog loads on another page first. Then the first Explore visit: the catalog is here, and the map code is not.
  // The boxes fade in as in a browser, so a box that shows holds the map at least 500 ms (#249). Only this test can land the map code late.
  const tick = useClock(t);
  animateLoadingBoxes(t, tick.clock);
  const root = newRoot(t);
  const key = "test/explore-loaded-status";
  await act(async () => root.render(page(key, "plan", createElement("h1", null, "Build your plan"))));
  await act(async () => answer());
  await act(async () => root.render(page(key, "first visit")));
  assert.equal(speaking().length, 0, "at first, no status region speaks: the load can still end fast (#212)");
  const beforeDelay = regions();

  await tick(299);
  assert.equal(speaking().length, 0, "1 ms before the delay ends, still no status region speaks");
  await tick(1);
  const whileLoading = speaking();
  assert.equal(whileLoading.length, 1, "after the delay, while the map code loads, only one status region speaks (#140)");
  assert.equal(whileLoading[0].textContent, LOADING_SAID, "the one region that speaks is the loading state");
  // Compare nodes with ===: a failed assert prints its values, and a node holds the whole tree.
  assert.ok(beforeDelay.some((element) => element === whileLoading[0]), "the loading state region was in the page, silent, before its text came, so a screen reader hears the text");
  const region = loadedRegion();
  assert.ok(region, "the Explore view has a polite status region while the map code loads");
  assert.equal(region.textContent, "", "the region is silent until the map is on the screen");

  // The map code lands 50 ms after the box showed: the faint flash of the issue (#249, Explore at 4x CPU).
  await tick(50);
  const fallback = loadingBox();
  assert.ok(fallback, "the fallback of the map code shows the loading box");
  await landMap(() => loadingBox() !== fallback);
  const box = loadingBox();
  assert.ok(box && !mapShows(), "the map waits, and the map code shows its own box, because the box showed only 50 ms ago");
  assert.equal(box.getAnimations()[0].startTime, fallback.getAnimations()[0].startTime, "the new box keeps the start time of the fallback box, so it does not fade in again (#238)");
  assert.deepEqual(speaking().map((element) => element.textContent), [LOADING_SAID], "only the loading state speaks: nothing says that the map loaded yet");
  await tick(449);
  assert.ok(!mapShows(), "1 ms before the box showed for 500 ms, the map still waits");
  await tick(1);
  assert.ok(mapShows(), "the map lands when the box showed for 500 ms");
  assert.ok(loadedRegion() === region, "the region was in the page, silent, before its text changed, so a screen reader hears the change");
  assert.equal(region.textContent, MESSAGE, "the region says that the map loaded");
  // The map summary shows at once, but it does not speak: some screen readers read a status region that mounts with text (#218).
  assert.match(document.body.textContent, /\d+ courses\. \d+ relationships?\. Selected CS 5010, \d+ in focus\./, "the map summary shows");
  assert.deepEqual(speaking().map((element) => element.textContent), [MESSAGE], "only one status region speaks, and it says that the map loaded");

  // A later render: the user zooms in. The region keeps the same text node, so its DOM does not change and nothing is said again.
  const text = region.firstChild;
  const readout = () => [...document.elements()].find((element) => element.getAttribute("class") === "graph-zoom-readout")?.textContent;
  const zoom = readout();
  const zoomIn = [...document.elements()].find((element) => element.getAttribute("aria-label") === "Zoom in");
  assert.ok(zoomIn, "the map offers Zoom in");
  await act(async () => zoomIn.click());
  assert.notEqual(readout(), zoom, "the map renders again at the new zoom");
  assert.ok(loadedRegion() === region && region.firstChild === text, "the region keeps its text node, so the message does not repeat");

  // A later change: the user shows the entire program. The map summary says the change, and the loaded message does not repeat (#218).
  // The zoom readout already said the zoom that the user chose (#233), so count only the regions that start to speak.
  const silent = regions().filter((element) => element.textContent === "");
  const spoke = speaking();
  const scope = [...document.elements()].find((element) => element.nodeName === "SELECT" && element.textContent.includes("Entire program"));
  assert.ok(scope, "the map offers Entire program");
  Object.assign(scope, { value: "program" });
  await act(async () => scope.dispatch("change"));
  const changed = speaking().filter((element) => !spoke.includes(element));
  assert.equal(changed.length, 1, "one more status region speaks");
  assert.match(changed[0].textContent, /^\d+ courses\. \d+ relationships?\. Selected CS 5010, \d+ in focus\.$/, "it says the new map summary");
  assert.ok(silent.includes(changed[0]), "the summary region was in the page, silent, before its text changed, so a screen reader hears the change");
  assert.ok(loadedRegion() === region && region.firstChild === text, "the loaded message does not repeat");

  // A page change: the catalog and the map code are already here, so the map shows at once, and nothing is said.
  await act(async () => root.render(page(key, "next visit")));
  assert.ok(!document.contains(region) && mapShows(), "the page change mounts a new Explore view, and the map shows at once");
  assert.equal(loadedRegion()?.textContent, "", "the new view has the region, and it is silent");
  assert.deepEqual(speaking().map((element) => element.textContent), [], "no status region speaks: the new map summary does not speak either (#218)");
  // The map has its own status region, which reads out the map. So check the loaded region and the loading text.
  await tick(300);
  assert.equal(loadedRegion()?.textContent, "", "the region stays silent after the delay too");
  assert.ok(!document.body.textContent.includes("Loading the course map"), "no loading state shows after the delay");
});

test("when the catalog lands after the map code, one polite status says so once (#211)", async (t) => {
  // The map code is here. A new provider (another program) has no catalog yet, so the view shows the loading state.
  const tick = useClock(t);
  await loadMapCodeFirst(t);
  const root = newRoot(t);
  await act(async () => root.render(page("test/explore-loaded-status/another-program", "first visit")));
  assert.equal(speaking().length, 0, "at first, no status region speaks: the load can still end fast (#212)");
  const beforeDelay = regions();
  await tick(299);
  assert.equal(speaking().length, 0, "1 ms before the delay ends, still no status region speaks");
  await tick(1);
  const whileLoading = speaking();
  assert.equal(whileLoading.length, 1, "after the delay, while the catalog loads, only one status region speaks (#140)");
  assert.equal(whileLoading[0].textContent, LOADING_SAID, "the one region that speaks is the loading state");
  assert.ok(beforeDelay.some((element) => element === whileLoading[0]), "the loading state region was in the page, silent, before its text came");
  const region = loadedRegion();
  assert.ok(region, "the Explore view has a polite status region while the catalog loads");
  assert.equal(region.textContent, "", "the region is silent while the catalog loads");

  await act(async () => answer());
  assert.ok(mapShows(), "the map lands");
  assert.ok(loadedRegion() === region, "the region was in the page, silent, before its text changed");
  assert.equal(region.textContent, MESSAGE, "the region says that the map loaded");
  assert.deepEqual(speaking().map((element) => element.textContent), [MESSAGE], "only one status region speaks, and it says that the map loaded");
});

test("when the catalog lands less than 500 ms after the box showed, the map waits until then (#249)", async (t) => {
  // The map code is here. A new provider (another program) loads the catalog, and the box fades in as in a browser.
  const tick = useClock(t);
  await loadMapCodeFirst(t);
  animateLoadingBoxes(t, tick.clock);
  const root = newRoot(t);
  await act(async () => root.render(page("test/explore-loaded-status/min-show", "first visit")));
  const box = loadingBox();
  assert.ok(box, "the loading box is in the page");
  // The box fades in at 300 ms. The catalog lands 50 ms later.
  await tick(350);
  await act(async () => answer());
  assert.ok(!mapShows() && loadingBox() === box, "the map waits, and the same box stays, because it showed only 50 ms ago");
  assert.deepEqual(speaking().map((element) => element.textContent), [LOADING_SAID], "only the loading state speaks: nothing says that the map loaded yet");
  await tick(449);
  assert.ok(!mapShows(), "1 ms before the box showed for 500 ms, the map still waits");
  await tick(1);
  assert.ok(mapShows(), "the map lands when the box showed for 500 ms");
  assert.equal(loadingBox(), undefined, "the map replaces the loading box");
  assert.deepEqual(speaking().map((element) => element.textContent), [MESSAGE], "one status region says that the map loaded");
});

test("when the catalog load fails, only the alert speaks, and after Try again one polite status says so once (#211)", async (t) => {
  // The provider sends the raw error to the console (#145). Keep the test output clean.
  t.mock.method(console, "error", () => {});
  // The map code is here. A new provider (another program) loads the catalog, and the first request fails.
  const tick = useClock(t);
  await loadMapCodeFirst(t);
  const root = newRoot(t);
  await act(async () => root.render(page("test/explore-loaded-status/failed-load", "first visit")));
  const region = loadedRegion();
  assert.ok(region, "the Explore view has a polite status region while the catalog loads");

  await act(async () => fail());
  const alerts = () => [...document.elements()].filter((element) => element.getAttribute("role") === "alert" && element.textContent !== "");
  assert.equal(speaking().length, 0, "after the load fails, no status region speaks");
  assert.equal(alerts().length, 1, "one alert speaks");
  assert.ok(alerts()[0].textContent.includes("The course catalog did not load"), "the alert is the failure card");
  assert.equal(region.textContent, "", "the region stays silent after the failure");
  // The user reads the alert. The view still waits for the catalog, so the delay ends (#212).
  await tick(300);
  assert.equal(speaking().length, 0, "after the delay, still no status region speaks");

  const tryAgain = [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent.includes("Try again"));
  assert.ok(tryAgain, "the failure card offers Try again");
  await act(async () => tryAgain.click());
  // A new loading state mounts in place of the failure card. It reads the view clock, so it does not wait again.
  const whileLoading = speaking();
  assert.equal(whileLoading.length, 1, "after Try again, the loading state shows at once, and only one status region speaks (#140)");
  assert.equal(whileLoading[0].textContent, LOADING_SAID, "the one region that speaks is the loading state");
  assert.equal(region.textContent, "", "the region is silent while the catalog loads again");

  await act(async () => answer());
  assert.ok(mapShows(), "the map lands");
  assert.ok(loadedRegion() === region, "the region was in the page, silent, before its text changed");
  assert.equal(region.textContent, MESSAGE, "the region says that the map loaded");
  assert.deepEqual(speaking().map((element) => element.textContent), [MESSAGE], "only one status region speaks, and it says that the map loaded");
});

test("after Try again, the Explore box stays at least 500 ms, also when the catalog answers fast (#331, TL327-3)", async (t) => {
  // The provider sends the raw error to the console (#145). Keep the test output clean.
  t.mock.method(console, "error", () => {});
  const tick = useClock(t);
  await loadMapCodeFirst(t);
  animateLoadingBoxes(t, tick.clock);
  const root = newRoot(t);
  await act(async () => root.render(page("test/explore-loaded-status/fast-retry", "first visit")));
  await act(async () => fail());
  await tick(1000);
  const tryAgain = [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent.includes("Try again"));
  assert.ok(tryAgain, "the failure card offers Try again");
  await act(async () => tryAgain.click());
  await tick(120);
  await act(async () => answer());
  assert.ok(!mapShows() && loadingBox(), "the map waits, because the box showed only 120 ms ago");
  await tick(379);
  assert.ok(!mapShows(), "1 ms before the box showed for 500 ms, the map still waits");
  await tick(1);
  assert.ok(mapShows(), "the map lands 500 ms after Try again");
});

test("a load that ends within the delay shows and says nothing, also when the map lands (#212)", async (t) => {
  // The map code is here. A new provider (another program) loads the catalog, and it lands within the delay.
  const tick = useClock(t);
  await loadMapCodeFirst(t);
  // The box fades in as in a browser. It did not show yet, so it does not hold the map (#249).
  animateLoadingBoxes(t, tick.clock);
  const root = newRoot(t);
  await act(async () => root.render(page("test/explore-loaded-status/fast-load", "first visit")));
  const region = loadedRegion();
  assert.ok(region, "the Explore view has a polite status region while the catalog loads");
  // The load ends 1 ms before the delay. The issue measured a fast load at about 150 ms (390 px, no network delay).
  await tick(299);
  assert.equal(loadingBox()?.style.animationDelay, "300ms", "the loading text waits for the fade-in of its box at 300 ms, so it does not show yet (#226)");
  assert.equal(speaking().length, 0, "no status region speaks while the load can still end fast");

  await act(async () => answer());
  assert.ok(mapShows(), "the map lands");
  assert.equal(loadingBox(), undefined, "the map replaces the loading box before its fade-in starts, so the text never shows");
  // "Course map loaded." closes the message that the loading state opens. With no loading state, it is noise.
  assert.ok(loadedRegion() === region, "the view keeps its region");
  assert.equal(region.textContent, "", "the map lands with no message, because the user heard no loading state");
  // The map has its own status region, which reads out the map. So check the loaded region and the loading text.
  await tick(300);
  assert.equal(region.textContent, "", "the region stays silent after the delay too");
  assert.ok(!document.body.textContent.includes("Loading the course map"), "no loading state shows after the delay");
});

test("a fast load says nothing also when the delay ends just after the map lands (#212)", async (t) => {
  // A map can land at about the delay. Then the delay can end in the first task after the map lands. Here it ends there on purpose: the test moves the clock to the end of the delay there.
  const { clock } = useClock(t);
  await loadMapCodeFirst(t);
  const insertBefore = FakeElement.prototype.insertBefore;
  t.after(() => {
    FakeElement.prototype.insertBefore = insertBefore;
    globals.IS_REACT_ACT_ENVIRONMENT = true;
  });
  let mapLanded = false;
  FakeElement.prototype.insertBefore = function (this: FakeElement, ...args: Parameters<typeof insertBefore>) {
    const node = insertBefore.apply(this, args);
    if (!mapLanded && document.body.contains(this) && mapShows()) {
      mapLanded = true;
      // The map takes time to show in a browser. React's scheduler then gives its next work (the effects) to a later task: it yields after 5 ms.
      for (const end = performance.now() + 10; performance.now() < end;);
      // A stopped delay timer is not pending, so it does not run.
      queueMicrotask(() => clock.tick(300));
    }
    return node;
  } as typeof insertBefore;

  const root = newRoot(t);
  await act(async () => root.render(page("test/explore-loaded-status/at-the-delay", "first visit")));
  const region = loadedRegion();
  assert.ok(region && !mapShows(), "the map waits for the catalog, and the view has its status region");
  // From here React's own scheduler runs, as in a browser. In act, React does all its work in one task.
  globals.IS_REACT_ACT_ENVIRONMENT = false;
  answer();
  await new Promise((resolve) => setTimeout(resolve, 200));
  globals.IS_REACT_ACT_ENVIRONMENT = true;
  assert.ok(mapLanded && mapShows(), "the map lands");
  assert.ok(loadedRegion() === region, "the view keeps its region");
  assert.equal(region.textContent, "", "nothing says that the map loaded, because the user heard no loading state");
  assert.ok(!document.body.textContent.includes("Loading the course map"), "no loading state shows");
});

test("a load that ends in the same render as the delay says nothing (#212)", async (t) => {
  // A long task (on a slow phone) can hold the delay past its time. Then React can render the end of the delay and the catalog together.
  // The map replaces the loading state in that render, so its status never says the loading text. Here the test ends the delay just before the catalog answers.
  // The visible text follows its own CSS fade-in, which a long task does not hold (#226). The map can come after it, so this test checks only the status.
  const { clock } = useClock(t);
  await loadMapCodeFirst(t);
  const insertBefore = FakeElement.prototype.insertBefore;
  t.after(() => {
    FakeElement.prototype.insertBefore = insertBefore;
    globals.IS_REACT_ACT_ENVIRONMENT = true;
  });
  let loadingSaid = false;
  FakeElement.prototype.insertBefore = function (this: FakeElement, ...args: Parameters<typeof insertBefore>) {
    const node = insertBefore.apply(this, args);
    if (document.body.contains(this) && speaking().some((element) => element.textContent.includes(LOADING_SAID))) loadingSaid = true;
    return node;
  } as typeof insertBefore;

  // The map code is here. A new provider (another program) loads the catalog.
  const root = newRoot(t);
  await act(async () => root.render(page("test/explore-loaded-status/one-render", "first visit")));
  const region = loadedRegion();
  assert.ok(region && !mapShows(), "the map waits for the catalog, and the view has its status region");
  // From here React's own scheduler runs, as in a browser. In act, React does all its work in one task.
  globals.IS_REACT_ACT_ENVIRONMENT = false;
  clock.tick(300);
  answer();
  await new Promise((resolve) => setTimeout(resolve, 200));
  globals.IS_REACT_ACT_ENVIRONMENT = true;
  assert.ok(mapShows(), "the map lands");
  assert.ok(!loadingSaid, "the loading text never comes into a status region");
  assert.ok(loadedRegion() === region, "the view keeps its region");
  assert.equal(region.textContent, "", "nothing says that the map loaded, because the user heard no loading state");
});

// The map changes its own summary in effects just after it lands: a career target shows the entire program with the persona overlay,
// and a program without CS 5010 selects its first program course (#74). The user did nothing, so the summary must not speak (#218, #212).
// Review 2026-12-15 0131: the summary spoke at landing in both cases.
function SetCareerTarget() {
  const { setCareerTargetId } = useApp();
  useEffect(() => setCareerTargetId("robotics-software-engineer"), [setCareerTargetId]);
  return createElement("h1", null, "Build your plan");
}

test("with a career target, the map summary does not speak when the map lands (review 2026-12-15 0131)", async (t) => {
  await loadMapCodeFirst(t);
  const root = newRoot(t);
  // Only MSCS Seattle has paths (#73). No other test here gives its key to a provider, so this one still asks for the catalog.
  const key = DEFAULT_CATALOG_KEY;
  await act(async () => root.render(page(key, "plan", createElement(SetCareerTarget))));
  await act(async () => answer());
  await act(async () => root.render(page(key, "first visit")));
  assert.ok(mapShows(), "the map shows at once");
  assert.match(document.body.textContent, /Robotics Software Engineer overlay\./, "the summary shows the persona overlay");
  assert.match(document.body.textContent, /Pathway relevance/, "the course panel says how the course fits the paths");
  assert.deepEqual(speaking().map((element) => element.textContent), [], "no status region speaks: the overlay came from the career target, not from the user");
});

test("for a program without CS 5010, the map summary does not speak when the map lands, and speaks after a user change (review 2026-12-15 0131)", async (t) => {
  await loadMapCodeFirst(t);
  served = await readProgramCatalog("northeastern/data-science-ms-ptl-0da0db71be");
  t.after(() => { served = catalog; });
  const root = newRoot(t);
  const key = "test/explore-loaded-status/no-cs-5010";
  await act(async () => root.render(page(key, "plan", createElement("h1", null, "Build your plan"))));
  await act(async () => answer());
  await act(async () => root.render(page(key, "first visit")));
  assert.ok(mapShows(), "the map shows at once");
  assert.doesNotMatch(document.body.textContent, /Selected CS 5010/, "the map selects the first program course (#74)");
  assert.doesNotMatch(document.body.textContent, /Pathway relevance/, "a program with no pathway file has no path to be relevant to (#73)");
  assert.deepEqual(speaking().map((element) => element.textContent), [], "no status region speaks: the selection came from the map, not from the user");

  const scope = [...document.elements()].find((element) => element.nodeName === "SELECT" && element.textContent.includes("Entire program"));
  assert.ok(scope, "the map offers Entire program");
  Object.assign(scope, { value: "program" });
  await act(async () => scope.dispatch("change"));
  const changed = speaking();
  assert.equal(changed.length, 1, "after the user change, one status region speaks");
  assert.match(changed[0].textContent, /^\d+ courses\. \d+ relationships?\. Selected [A-Z]+ \d+, \d+ in focus\.$/, "it says the new map summary");
});

// The zoom readout, the find status and the full screen status follow the map summary (#233).
// Each one is in the page with an empty status region. Its text goes into the region only after a user change, so the change speaks.
/** The map lands at once: the catalog loads on another page first, and the map code is here. */
const showMap = async (t: TestContext, key: string) => {
  await loadMapCodeFirst(t);
  const root = newRoot(t);
  await act(async () => root.render(page(key, "plan", createElement("h1", null, "Build your plan"))));
  await act(async () => answer());
  await act(async () => root.render(page(key, "first visit")));
  assert.ok(mapShows(), "the map shows at once");
};
const withClass = (name: string) => [...document.elements()].find((element) => element.getAttribute("class") === name);
/** The live regions in an element, the element included. */
const liveIn = (element: FakeElement) => regions().filter((region) => element.contains(region));

test("the zoom readout shows the zoom when the map lands, does not speak, and speaks the zoom that the user chooses (#233)", async (t) => {
  await showMap(t, "test/explore-loaded-status/zoom-readout");
  const readout = withClass("graph-zoom-readout");
  assert.ok(readout, "the map shows the zoom readout");
  assert.equal(readout.textContent, "100%", "the readout shows the zoom");
  const [region, ...more] = liveIn(readout);
  assert.ok(region && more.length === 0, "the readout has one live region");
  assert.equal(region.textContent, "", "the region is in the page, empty: some screen readers read a region that mounts with text");
  assert.equal(region.getAttribute("role"), "status", "the region is a polite status");

  const zoomIn = [...document.elements()].find((element) => element.getAttribute("aria-label") === "Zoom in");
  assert.ok(zoomIn, "the map offers Zoom in");
  await act(async () => zoomIn.click());
  assert.ok(liveIn(readout)[0] === region, "the region stays in the page");
  assert.equal(region.textContent, "125%", "the region says the new zoom, so a screen reader hears the change");
  assert.equal(readout.textContent, "125%", "the readout shows the new zoom once");
});

/** The find field, with focus, and a function that types a value in it. */
const findField = async () => {
  const input = document.getElementById("graph-find");
  assert.ok(input, "the map offers Find");
  // React's DOM code loads before the fake DOM, so it reads a text field as in a browser without the input event:
  // from focusin it watches the field (with attachEvent, which the fake DOM does not have), and it reads the value on keyup.
  Object.assign(input, { attachEvent() {}, detachEvent() {} });
  // It reads the value on keydown too. In a browser, React tracks the value, so a key that keeps the value, such as Enter, is not a change.
  // The fake DOM has no value that React can track. This tracker keeps the value of the last change, as React's does (#255).
  let changed = String((input as unknown as { value?: unknown }).value ?? "");
  Object.assign(input, { _valueTracker: { getValue: () => changed, setValue: (value: string) => { changed = value; }, stopTracking() {} } });
  await act(async () => input.dispatch("focusin"));
  const type = (value: string) => act(async () => {
    Object.assign(input, { value });
    input.dispatch("input");
    input.dispatch("keyup");
  });
  return { input, type };
};
/** The count on the screen. A screen reader does not read it. It reads the region of the find status (#255). */
const shownCount = (status: FakeElement) => [...status.elements()].find((element) => element.getAttribute("aria-hidden") === "true")?.textContent;
/** The find status speaks a result when the typing stops for this time (#255). */
const FIND_SETTLES = 500;

test("the find status is in the page, empty, before a search, and speaks the result of the search that the user types (#233)", async (t) => {
  const tick = useClock(t);
  await showMap(t, "test/explore-loaded-status/find-status");
  const status = document.getElementById("graph-find-status");
  assert.ok(status, "the find status is in the page before a search, so its first result is a change");
  const [region, ...more] = liveIn(status);
  assert.ok(region && more.length === 0, "the find status has one live region");
  assert.equal(status.textContent, "", "the find status is empty before a search");

  const { input, type } = await findField();
  assert.equal(input.getAttribute("aria-describedby"), "graph-find-status", "the find field names the find status as its description");
  // No course has "zzz" in its code or title.
  await type("zzz");
  await tick(FIND_SETTLES);
  assert.ok(liveIn(status)[0] === region, "the region stays in the page");
  assert.equal(region.textContent, `No match in ${catalog.courses.length} courses`, "the region says the result, so a screen reader hears it");
  assert.equal(shownCount(status), "No matches", "the screen shows the result");
  assert.equal((region.parentNode as FakeElement).getAttribute("class"), "sr-only", "the region is off the screen, so the screen shows the result once");

  // The user clears the search. The status stays in the page, empty, for the next search.
  await type("");
  assert.ok(document.getElementById("graph-find-status") === status && liveIn(status)[0] === region, "the find status and its region stay in the page");
  assert.equal(status.textContent, "", "the find status is empty again");
  await act(async () => input.dispatch("focusout"));
});

test("the find status speaks the result once the typing stops, not a count for each key, and a search with no match says so (#255)", async (t) => {
  const tick = useClock(t);
  await showMap(t, "test/explore-loaded-status/find-burst");
  const status = document.getElementById("graph-find-status");
  assert.ok(status, "the map shows the find status");
  const [region] = liveIn(status);
  assert.ok(region, "the find status has a live region");
  const { input, type } = await findField();

  // A fast burst: a key each 100 ms. The count on the screen follows each key. The region stays silent.
  const shown: (string | undefined)[] = [];
  for (const value of ["c", "cs", "cs5"]) {
    await type(value);
    assert.equal(region.textContent, "", `after "${value}", the region is silent: the user still types`);
    shown.push(shownCount(status));
    await tick(100);
  }
  assert.equal(new Set(shown).size, 3, `the screen shows a new count for each key: ${shown.join(", ")}`);
  // "0 of N" on the screen means N matches and no current match. Spoken, "0" can sound like no result.
  const count = /^0 of (\d+)$/.exec(shown[2] ?? "")?.[1];
  assert.ok(count, `the screen shows the matches with no current match: ${shown[2]}`);
  // The loop moved the clock 100 ms after the last key.
  await tick(FIND_SETTLES - 100 - 1);
  assert.equal(region.textContent, "", "1 ms before the typing settles, the region is still silent");
  await tick(1);
  assert.equal(region.textContent, `${count} matches`, "when the typing stops, the region says the result once, as a number of matches");

  // No course has "zzz" in its code or title.
  await type("zzz");
  assert.equal(shownCount(status), "No matches", "the screen shows the result at once");
  assert.equal(region.textContent, `${count} matches`, "the region does not speak at once");
  await tick(FIND_SETTLES);
  assert.equal(region.textContent, `No match in ${catalog.courses.length} courses`, "a search with no match says so, not a count of 0");
  await act(async () => input.dispatch("focusout"));
});

test("a new search that settles on the same words as the last one still speaks (review 2026-12-21 0131 F1)", async (t) => {
  const tick = useClock(t);
  await showMap(t, "test/explore-loaded-status/find-same-words");
  const status = document.getElementById("graph-find-status");
  assert.ok(status, "the map shows the find status");
  const [region] = liveIn(status);
  assert.ok(region, "the find status has a live region");
  const { input, type } = await findField();

  // No course has "zzz" or "qqq" in its code or title, so both searches have the same result words.
  await type("zzz");
  await tick(FIND_SETTLES);
  const said = region.textContent;
  assert.equal(said, `No match in ${catalog.courses.length} courses`, "the first search speaks its result");
  const before = region.firstChild;
  await type("qqq");
  await tick(FIND_SETTLES);
  assert.equal(region.textContent, said, "the second search has the same result words");
  assert.ok(liveIn(status)[0] === region, "the region stays in the page");
  // A live region speaks a node that is added to it. Same words in the same node are no change, so a screen reader hears nothing.
  assert.ok(region.firstChild && region.firstChild !== before, "the region gets new words for the new search, so a screen reader hears its result");
  await act(async () => input.dispatch("focusout"));
});

test("Enter and the find buttons speak the new position at once: only typing waits for the settle (#255)", async (t) => {
  // A new position scrolls its match into view and, on the next frame, focuses the find field. This test does not check either.
  const element = FakeElement.prototype as unknown as { scrollIntoView?: () => void };
  element.scrollIntoView = () => {};
  globals.requestAnimationFrame = () => 0;
  t.after(() => {
    delete element.scrollIntoView;
    delete globals.requestAnimationFrame;
  });
  const tick = useClock(t);
  await showMap(t, "test/explore-loaded-status/find-enter");
  const status = document.getElementById("graph-find-status");
  assert.ok(status, "the map shows the find status");
  const [region] = liveIn(status);
  assert.ok(region, "the find status has a live region");
  const { input, type } = await findField();
  const press = (key: string) => act(async () => input.dispatch("keydown", { key }));

  await type("cs5");
  await tick(FIND_SETTLES);
  const count = /^(\d+) matches$/.exec(region.textContent)?.[1];
  assert.ok(count, `when the typing stops, the region says the result: ${region.textContent}`);
  await press("Enter");
  assert.equal(region.textContent, `1 of ${count}`, "Enter speaks the new position at once, with no wait");
  assert.equal(shownCount(status), `1 of ${count}`, "the screen shows the same position");
  await press("Enter");
  assert.equal(region.textContent, `2 of ${count}`, "each Enter speaks its position at once");
  const next = [...document.elements()].find((element) => element.getAttribute("aria-label") === "Next match");
  assert.ok(next, "the find field has a Next match button");
  await act(async () => next.click());
  assert.equal(region.textContent, `3 of ${count}`, "the Next match button speaks the new position at once");

  // Enter right after a key: the user stops typing, so the position speaks at once.
  await type("cs");
  assert.equal(region.textContent, `3 of ${count}`, "a key does not speak at once");
  await press("Enter");
  const position = region.textContent;
  assert.match(position, /^1 of \d+$/, "Enter right after a key speaks the new position at once");
  assert.equal(shownCount(status), position, "the screen shows the same position");
  await tick(FIND_SETTLES);
  assert.equal(region.textContent, position, "the timer of the last key does not change the spoken position later");
  await act(async () => input.dispatch("focusout"));
});

test("the full screen status is in the page, empty, and speaks when the browser blocks full screen (#233)", async (t) => {
  // The browser has full screen, and it blocks the request, for example in a frame without permission. Set it before the map mounts: the map reads it then.
  const element = FakeElement.prototype as unknown as { requestFullscreen?: () => Promise<void> };
  element.requestFullscreen = () => Promise.reject(new TypeError("Permissions check failed"));
  Object.assign(document, { exitFullscreen: async () => {} });
  t.after(() => {
    delete element.requestFullscreen;
    delete (document as unknown as { exitFullscreen?: unknown }).exitFullscreen;
  });
  await showMap(t, "test/explore-loaded-status/full-screen-status");
  const status = withClass("graph-fullscreen-status");
  assert.ok(status, "the full screen status is in the page before a message, so its first message is a change");
  const [region, ...more] = liveIn(status);
  assert.ok(region && more.length === 0, "the full screen status has one live region");
  assert.equal(status.textContent, "", "the full screen status is empty");

  const button = [...document.elements()].find((element) => element.getAttribute("class")?.includes("graph-fullscreen-toggle"));
  assert.ok(button && !button.hasAttribute("disabled"), "the map offers Full screen");
  await act(async () => button.click());
  assert.ok(liveIn(status)[0] === region, "the region stays in the page");
  assert.equal(region.textContent, "Full screen was blocked. You can still zoom and scroll the map here.", "the region says the message, so a screen reader hears it");
  assert.equal(status.textContent, region.textContent, "the full screen status shows the message once");
});
