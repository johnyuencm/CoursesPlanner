// After Try again, keyboard focus has a sensible place to go (#145, #149). React's client renderer runs the real provider and the page view.
import { strict as assert } from "node:assert";
import test from "node:test";
import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { AppProvider } from "../components/app-provider";
import CourseGraph from "../components/course-graph";
import { CoursesExplorer } from "../components/courses-explorer";
import { Overview } from "../components/overview";
import { PathwaysWorkspace } from "../components/pathways-workspace";
import PlannerBoard from "../components/planner-board";
import { createFakeDom } from "./fake-dom";

/** Every page view that shows the failure card (CatalogState), and the heading that must stay while the catalog is missing. */
const pages: [page: string, view: ReactElement, heading: string][] = [
  ["the planner", createElement(PlannerBoard), "Build your plan"],
  // Courses and Explore had no heading while the catalog was missing, so focus dropped to the body (#149).
  ["Courses", createElement(CoursesExplorer, { program: "Computer Science, MSCS" }), "Courses"],
  ["Explore", createElement(CourseGraph), "Explore the course map"],
  ["Paths", createElement(PathwaysWorkspace), "What are you trying to become?"],
  ["the overview", createElement(Overview), "Overview"],
];

for (const [page, view, title] of pages) test(`after Try again on ${page}, focus moves to the page heading and stays there while the catalog loads and fails again (#145, #149)`, async (t) => {
  const { document, window } = createFakeDom();
  // fetch is the system boundary. Each catalog request stays open until the test fails it.
  let failRequest: (error: Error) => void = () => {};
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, document: globals.document, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(globals, { window, document, IS_REACT_ACT_ENVIRONMENT: true, fetch: () => new Promise((_, reject) => { failRequest = reject; }) });
  t.after(() => Object.assign(globals, saved));
  const failure = new TypeError("Failed to fetch");
  const logged: unknown[][] = [];
  t.mock.method(console, "error", (...args: unknown[]) => { logged.push(args); });

  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  // The board calls useRouter(), which needs a mounted app router, and Courses reads the URL query. Nothing here navigates.
  const provider = createElement(AppProvider, { catalogKey: `test/retry-focus-${pages.findIndex((entry) => entry[0] === page)}`, children: createElement("main", null, view) });
  const routed = createElement(SearchParamsContext.Provider, { value: new URLSearchParams() }, provider);
  await act(async () => root.render(createElement(AppRouterContext.Provider, { value: {} as never }, routed)));
  await act(async () => failRequest(failure));

  const heading = document.querySelector("main h1");
  const retry = [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent.includes("Try again"));
  assert.equal(heading?.textContent, title);
  assert.ok(retry, "the failure card offers Try again");
  retry.focus(); // A keyboard user presses Try again.
  await act(async () => retry.click());
  // The card and its Try again button go away while the catalog loads again. Courses then shows nothing in their place (quiet).
  assert.ok(!document.body.textContent.includes("The course catalog did not load"), "the catalog loads again");
  // Compare nodes with ===: a failed assert prints its values, and a node holds the whole tree.
  // The fake DOM focuses a heading only with tabindex -1, so this also checks that the heading stays out of the Tab order.
  assert.ok(document.activeElement === heading, `focus moves to the page heading (tabindex -1), not to ${document.activeElement.nodeName}`);

  await act(async () => failRequest(failure));
  assert.ok(document.body.textContent.includes("The course catalog did not load"), "the retry fails");
  assert.ok(document.activeElement === heading, `focus stays on the page heading after the retry fails, not on ${document.activeElement.nodeName}`);
  assert.deepEqual(logged.filter((args) => !args.includes(failure)).map((args) => args.map(String).join(" ")), [], "nothing else is logged as an error");
  await act(async () => root.unmount());
});
