// When the Explore map lands, a screen reader hears it once (#211), as on the planner board (#153). React's client renderer runs the real provider and the Explore view.
import { strict as assert } from "node:assert";
import { register } from "node:module";
import test, { type TestContext } from "node:test";
import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { AppProvider } from "../components/app-provider";
import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { readProgramCatalog } from "../lib/program-catalog";
import { createFakeDom, type FakeElement } from "./fake-dom";

// The map canvas (React Flow) needs a browser layout, which the fake DOM does not have, so it renders nothing (as in catalog-retry-focus.test.ts).
// In a browser, the map code is a separate file. The view shows the loading state until the catalog and the map code are both here.
// On a first visit the map code often lands after the catalog (6 of 6 cold loads on the production runtime). After a visit to another page, the catalog is already here.
// Here the map code lands only when the test calls landMapCode. Register before the Explore view loads.
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(specifier, context, next) {
  const resolved = await next(specifier, context);
  if (resolved.url.endsWith("/components/graph-canvas.tsx")) return { url: "data:text/javascript,export function GraphCanvas() { return null; }", format: "module" };
  if (!resolved.url.endsWith("/components/course-graph.tsx") || !context.parentURL?.endsWith("/components/explore-workspace.tsx")) return resolved;
  return { url: "data:text/javascript," + encodeURIComponent("await globalThis.mapCode; export { default } from " + JSON.stringify(resolved.url) + ";"), format: "module" };
}`)}`);
let landMapCode: () => void = () => {};
const globals = globalThis as Record<string, unknown>;
globals.mapCode = new Promise<void>((resolve) => { landMapCode = resolve; });
const { document, window } = createFakeDom();
// next/dynamic looks for a window when it loads. With one, it loads the map code as a browser does. Without one, it shows only the fallback.
// `self` stays the Node global: the TypeScript loader reads typed arrays from it, and the Link polyfill calls self.setTimeout.
Object.assign(globals, { window, self: globalThis, document, IS_REACT_ACT_ENVIRONMENT: true });
const { ExploreWorkspace } = await import("../components/explore-workspace");

const MESSAGE = "Course map loaded.";
const regions = () => [...document.elements()].filter((element) => element.getAttribute("role") === "status");
// A closed disclosure hides its content from a screen reader. The roadmap selector is one, and it says "Loading universities…" there.
const hidden = (element: FakeElement) => {
  for (let node = element.parentNode; node; node = node.parentNode) if (node.nodeName === "DETAILS" && !(node as FakeElement).hasAttribute("open")) return true;
  return false;
};
// A status region with text speaks. An empty one stays silent until its text changes (#140).
const speaking = () => regions().filter((element) => element.textContent !== "" && !hidden(element));
const loadedRegion = () => regions().find((element) => element.getAttribute("class") === "sr-only");
const mapShows = () => document.body.textContent.includes("Unlocks after this course");

// fetch is the system boundary. Each catalog request stays open until the test answers it or fails it. The roadmap selector's requests stay open.
const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
const response = { ok: true, headers: { get: () => null }, json: async () => catalog };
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
// The map code loads in later tasks. Land it, and wait for the map inside act.
const landMap = () => act(async () => {
  landMapCode();
  for (let tries = 0; tries < 400 && !mapShows(); tries += 1) await new Promise((resolve) => setTimeout(resolve, 5));
});
// Tests 2 and 3 need the map code before their view mounts. Each one loads it first, so each test also passes alone (#218).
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
  const root = newRoot(t);
  const key = "test/explore-loaded-status";
  await act(async () => root.render(page(key, "plan", createElement("h1", null, "Build your plan"))));
  await act(async () => answer());
  await act(async () => root.render(page(key, "first visit")));

  const whileLoading = speaking();
  assert.equal(whileLoading.length, 1, "while the map code loads, only one status region speaks (#140)");
  assert.ok(whileLoading[0].textContent.includes("Loading the course map"), "the one region that speaks is the loading state");
  const region = loadedRegion();
  assert.ok(region, "the Explore view has a polite status region while the map code loads");
  assert.equal(region.textContent, "", "the region is silent until the map is on the screen");

  await landMap();
  assert.ok(mapShows(), "the map lands");
  // Compare nodes with ===: a failed assert prints its values, and a node holds the whole tree.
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
  const silent = regions().filter((element) => element.textContent === "");
  const scope = [...document.elements()].find((element) => element.nodeName === "SELECT" && element.textContent.includes("Entire program"));
  assert.ok(scope, "the map offers Entire program");
  Object.assign(scope, { value: "program" });
  await act(async () => scope.dispatch("change"));
  const changed = speaking().filter((element) => element !== region);
  assert.equal(changed.length, 1, "one more status region speaks");
  assert.match(changed[0].textContent, /^\d+ courses\. \d+ relationships?\. Selected CS 5010, \d+ in focus\.$/, "it says the new map summary");
  assert.ok(silent.includes(changed[0]), "the summary region was in the page, silent, before its text changed, so a screen reader hears the change");
  assert.ok(loadedRegion() === region && region.firstChild === text, "the loaded message does not repeat");

  // A page change: the catalog and the map code are already here, so the map shows at once, and nothing is said.
  await act(async () => root.render(page(key, "next visit")));
  assert.ok(!document.contains(region) && mapShows(), "the page change mounts a new Explore view, and the map shows at once");
  assert.equal(loadedRegion()?.textContent, "", "the new view has the region, and it is silent");
  assert.deepEqual(speaking().map((element) => element.textContent), [], "no status region speaks: the new map summary does not speak either (#218)");
});

test("when the catalog lands after the map code, one polite status says so once (#211)", async (t) => {
  // The map code is here. A new provider (another program) has no catalog yet, so the view shows the loading state.
  await loadMapCodeFirst(t);
  const root = newRoot(t);
  await act(async () => root.render(page("test/explore-loaded-status/another-program", "first visit")));
  const whileLoading = speaking();
  assert.equal(whileLoading.length, 1, "while the catalog loads, only one status region speaks (#140)");
  assert.ok(whileLoading[0].textContent.includes("Loading the course map"), "the one region that speaks is the loading state");
  const region = loadedRegion();
  assert.ok(region, "the Explore view has a polite status region while the catalog loads");
  assert.equal(region.textContent, "", "the region is silent while the catalog loads");

  await act(async () => answer());
  assert.ok(mapShows(), "the map lands");
  assert.ok(loadedRegion() === region, "the region was in the page, silent, before its text changed");
  assert.equal(region.textContent, MESSAGE, "the region says that the map loaded");
  assert.deepEqual(speaking().map((element) => element.textContent), [MESSAGE], "only one status region speaks, and it says that the map loaded");
});

test("when the catalog load fails, only the alert speaks, and after Try again one polite status says so once (#211)", async (t) => {
  // The provider sends the raw error to the console (#145). Keep the test output clean.
  t.mock.method(console, "error", () => {});
  // The map code is here. A new provider (another program) loads the catalog, and the first request fails.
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

  const tryAgain = [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent.includes("Try again"));
  assert.ok(tryAgain, "the failure card offers Try again");
  await act(async () => tryAgain.click());
  const whileLoading = speaking();
  assert.equal(whileLoading.length, 1, "while the catalog loads again, only one status region speaks (#140)");
  assert.ok(whileLoading[0].textContent.includes("Loading the course map"), "the one region that speaks is the loading state");
  assert.equal(region.textContent, "", "the region is silent while the catalog loads again");

  await act(async () => answer());
  assert.ok(mapShows(), "the map lands");
  assert.ok(loadedRegion() === region, "the region was in the page, silent, before its text changed");
  assert.equal(region.textContent, MESSAGE, "the region says that the map loaded");
  assert.deepEqual(speaking().map((element) => element.textContent), [MESSAGE], "only one status region speaks, and it says that the map loaded");
});
