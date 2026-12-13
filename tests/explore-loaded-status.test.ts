// When the Explore map lands, a screen reader hears it once (#211), as on the planner board (#153). React's client renderer runs the real provider and the Explore view.
import { strict as assert } from "node:assert";
import { register } from "node:module";
import test from "node:test";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { AppProvider } from "../components/app-provider";
import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { readProgramCatalog } from "../lib/program-catalog";
import { createFakeDom, type FakeElement } from "./fake-dom";

// The map canvas (React Flow) needs a browser layout, which the fake DOM does not have, so it renders nothing (as in catalog-retry-focus.test.ts).
// In a browser, the map code is a separate file. On a first visit it lands after the catalog (6 of 6 cold loads on the production runtime).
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

test("when the Explore map lands after a load, one polite status says so once, also when the map code lands after the catalog (#211)", async (t) => {
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  // fetch is the system boundary. The catalog request stays open until the test answers it. The roadmap selector's requests stay open.
  let answer: () => void = () => {};
  const response = { ok: true, headers: { get: () => null }, json: async () => catalog };
  const saved = { fetch: globals.fetch };
  globals.fetch = (url: string) => new Promise((resolve) => { if (url.startsWith("/api/catalog")) answer = () => resolve(response); });
  t.after(() => Object.assign(globals, saved));

  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  // The map calls useRouter(), which needs a mounted app router, and Explore reads the URL query. Nothing here navigates.
  // app-shell keys the route view by path, so a page change mounts a new Explore view under the same provider: the `main` key.
  const page = (visit: string) => createElement(AppRouterContext.Provider, { value: {} as never }, createElement(SearchParamsContext.Provider, { value: new URLSearchParams() },
    createElement(AppProvider, { catalogKey: "test/explore-loaded-status", children: createElement("main", { key: visit }, createElement(ExploreWorkspace)) })));
  await act(async () => root.render(page("first visit")));

  const whileLoading = speaking();
  assert.equal(whileLoading.length, 1, "while the catalog loads, only one status region speaks (#140)");
  assert.ok(whileLoading[0].textContent.includes("Loading the course map"), "the one region that speaks is the loading state");
  const region = loadedRegion();
  assert.ok(region, "the Explore view has a polite status region while the catalog loads");
  assert.equal(region.textContent, "", "the region is silent while the catalog loads");

  // The catalog lands first. The map code has not landed, so the loading state stays, and the region stays silent.
  await act(async () => answer());
  assert.ok(!mapShows() && speaking().length === 1 && speaking()[0].textContent.includes("Loading the course map"), "until the map code lands, only the loading state speaks");
  assert.equal(region.textContent, "", "the region is silent until the map is on the screen");

  await act(async () => {
    landMapCode();
    // The map code loads in later tasks. Wait for the map inside act.
    for (let tries = 0; tries < 400 && !mapShows(); tries += 1) await new Promise((resolve) => setTimeout(resolve, 5));
  });
  assert.ok(mapShows(), "the map lands");
  // Compare nodes with ===: a failed assert prints its values, and a node holds the whole tree.
  assert.ok(loadedRegion() === region, "the region was in the page, silent, before its text changed, so a screen reader hears the change");
  assert.equal(region.textContent, MESSAGE, "the region says that the map loaded");
  assert.equal(speaking().filter((element) => element.textContent === MESSAGE).length, 1, "one status region says it");

  // A later render: the user zooms in. The region keeps the same text node, so its DOM does not change and nothing is said again.
  const text = region.firstChild;
  const readout = () => [...document.elements()].find((element) => element.getAttribute("class") === "graph-zoom-readout")?.textContent;
  const zoom = readout();
  const zoomIn = [...document.elements()].find((element) => element.getAttribute("aria-label") === "Zoom in");
  assert.ok(zoomIn, "the map offers Zoom in");
  await act(async () => zoomIn.click());
  assert.notEqual(readout(), zoom, "the map renders again at the new zoom");
  assert.ok(loadedRegion() === region && region.firstChild === text, "the region keeps its text node, so the message does not repeat");

  // A page change: the catalog and the map code are already here, so the map shows at once, and nothing is said.
  await act(async () => root.render(page("next visit")));
  assert.ok(!document.contains(region) && mapShows(), "the page change mounts a new Explore view, and the map shows at once");
  assert.equal(loadedRegion()?.textContent, "", "the new view has the region, and it is silent");
  await act(async () => root.unmount());
});
