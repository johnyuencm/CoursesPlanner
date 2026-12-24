// After Try again, keyboard focus has a sensible place to go (#145, #149). React's client renderer runs the real provider and the page view.
import { strict as assert } from "node:assert";
import { register } from "node:module";
import test from "node:test";
import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { AppProvider } from "../components/app-provider";
import { CoursesExplorer } from "../components/courses-explorer";
import { Overview } from "../components/overview";
import { PathwaysWorkspace } from "../components/pathways-workspace";
import PlannerBoard from "../components/planner-board";
import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { readProgramCatalog } from "../lib/program-catalog";
import { createFakeDom } from "./fake-dom";

// The map canvas (React Flow) needs a browser layout (sizes, ResizeObserver), which the fake DOM does not have.
// In this test process it renders nothing. The rest of each loaded view is real. Register before the map loads.
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(specifier, context, next) {
  const resolved = await next(specifier, context);
  return resolved.url.endsWith("/components/graph-canvas.tsx") ? { url: "data:text/javascript,export function GraphCanvas() { return null; }", format: "module" } : resolved;
}`)}`);
const { default: CourseGraph } = await import("../components/course-graph");
const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);

/** Every page view that shows the failure card (CatalogState), the heading that must stay while the catalog is missing, and a text of the loaded view. */
const pages: [page: string, view: ReactElement, heading: string, loaded: string][] = [
  ["the planner", createElement(PlannerBoard), "Build your plan", "Arrange semesters"],
  // Courses and Explore had no heading while the catalog was missing, so focus dropped to the body (#149).
  ["Courses", createElement(CoursesExplorer, { program: "Computer Science, MSCS" }), "Courses", "Prerequisite status"],
  ["Explore", createElement(CourseGraph), "Explore the course map", "Unlocks after this course"],
  ["Paths", createElement(PathwaysWorkspace), "What are you trying to become?", "Suggested persona — not a degree requirement."],
  ["the overview", createElement(Overview), "Overview", "Modeled from your local plan."],
];

for (const [page, view, title, loaded] of pages) test(`after Try again on ${page}, focus moves to the page heading and stays there while the catalog loads, fails again and then lands (#145, #149)`, async (t) => {
  const { document, window } = createFakeDom();
  // fetch is the system boundary. Each catalog request stays open until the test fails it or answers it.
  let request: { resolve: (response: Response) => void; reject: (error: Error) => void } | undefined;
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, document: globals.document, self: globals.self, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  // `self`: the Link that Node loads waits for requestIdleCallback, and its polyfill calls self.setTimeout.
  Object.assign(globals, { window, document, self: globalThis, IS_REACT_ACT_ENVIRONMENT: true, fetch: () => new Promise<Response>((resolve, reject) => { request = { resolve, reject }; }) });
  t.after(() => Object.assign(globals, saved));
  const failure = new TypeError("Failed to fetch");
  const logged: unknown[][] = [];
  t.mock.method(console, "error", (...args: unknown[]) => { logged.push(args); });
  const pressTryAgain = async () => {
    const retry = [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent.includes("Try again"));
    assert.ok(retry, "the failure card offers Try again");
    retry.focus(); // A keyboard user presses Try again.
    await act(async () => retry.click());
  };

  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  // The board calls useRouter(), which needs a mounted app router, and Courses reads the URL query. Nothing here navigates.
  // Only MSCS Seattle has paths (#73). The test before Paths loads another key, so this provider still asks for its catalog.
  const catalogKey = page === "Paths" ? DEFAULT_CATALOG_KEY : `test/retry-focus-${pages.findIndex((entry) => entry[0] === page)}`;
  const provider = createElement(AppProvider, { catalogKey, children: createElement("main", null, view) });
  const routed = createElement(SearchParamsContext.Provider, { value: new URLSearchParams() }, provider);
  await act(async () => root.render(createElement(AppRouterContext.Provider, { value: {} as never }, routed)));
  await act(async () => request?.reject(failure));

  const heading = document.querySelector("main h1");
  assert.equal(heading?.textContent, title);
  await pressTryAgain();
  // The card and its Try again button go away while the catalog loads again. Courses then shows nothing in their place (quiet).
  assert.ok(!document.body.textContent.includes("The course catalog did not load"), "the catalog loads again");
  // Compare nodes with ===: a failed assert prints its values, and a node holds the whole tree.
  // The fake DOM focuses a heading only with tabindex -1, so this also checks that the heading stays out of the Tab order.
  assert.ok(document.activeElement === heading, `focus moves to the page heading (tabindex -1), not to ${document.activeElement.nodeName}`);

  await act(async () => request?.reject(failure));
  assert.ok(document.body.textContent.includes("The course catalog did not load"), "the retry fails");
  assert.ok(document.activeElement === heading, `focus stays on the page heading after the retry fails, not on ${document.activeElement.nodeName}`);

  // A good retry, the common case: the loaded view replaces the card. The heading must stay the same node, or focus drops to the body (#149).
  await pressTryAgain();
  await act(async () => {
    request?.resolve(Response.json(catalog));
    // The provider reads the response body in later tasks. Wait for the loaded view inside act.
    for (let tries = 0; tries < 200 && !document.body.textContent.includes(loaded); tries += 1) await new Promise((resolve) => setTimeout(resolve, 5));
  });
  assert.ok(document.body.textContent.includes(loaded), `the retry loads the catalog, so "${loaded}" shows`);
  assert.ok(document.activeElement === heading, `focus stays on the page heading after the catalog lands, not on ${document.activeElement.nodeName}`);
  assert.deepEqual(logged.filter((args) => !args.includes(failure)).map((args) => args.map(String).join(" ")), [], "nothing else is logged as an error");
  await act(async () => root.unmount());
});
