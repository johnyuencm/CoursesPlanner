// The Explore page before the map code and the catalog land (#149).
import { strict as assert } from "node:assert";
import test from "node:test";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import ExplorePage from "../app/[universityId]/[programId]/explore/page";
import { AppContext, useAppContextValue } from "../components/app-provider";
import CourseGraph from "../components/course-graph";
import { ExploreWorkspace } from "../components/explore-workspace";
import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { withoutJs } from "./page-text";

/** `view` as HTML, with the provider's first state: the catalog loads. */
function whileTheCatalogLoads(view: ReactElement): string {
  function Page() {
    return createElement(AppContext.Provider, { value: useAppContextValue(DEFAULT_CATALOG_KEY) }, view);
  }
  return renderToStaticMarkup(createElement(SearchParamsContext.Provider, { value: new URLSearchParams() }, createElement(Page)));
}

test("while the map code loads, Explore shows what the map shows while the catalog loads, so the heading does not move in later (#149)", () => {
  // The browser shows the map's loading fallback first. On a slow catalog, the map code lands first: about 600 ms before
  // the catalog with an 800 ms catalog delay (local production build). If only the map had the heading, it would push the page down then.
  const map = whileTheCatalogLoads(createElement(CourseGraph));
  assert.match(map, /^<header class="page-heading"><div><h1>Explore the course map<\/h1>/, "the map shows its heading while the catalog loads");
  // A server render runs no effect, so it shows the loading fallback of the map code, as a browser does before the map code lands.
  const page = whileTheCatalogLoads(createElement(ExploreWorkspace));
  assert.ok(page.endsWith(map), "below the roadmap selector, the fallback is the same as the map while the catalog loads");
});

test("the Explore page has its heading and loading box in the server HTML: no part of it reads the URL there (#162)", async (t) => {
  // A static prerender has no URL query. A component that reads it there renders in the browser only, and the server HTML gets the
  // fallback of the nearest Suspense boundary. The page wrapped the workspace in <Suspense fallback={null}>, so the server HTML had no h1.
  // This query throws when a component reads it, as the prerender does.
  const unreadable = { [Symbol.iterator]() { throw new Error("A component read the URL query during the server render."); } };
  const errors: unknown[][] = [];
  t.mock.method(console, "error", (...args: unknown[]) => { errors.push(args); });
  const [universityId = "", programId = ""] = DEFAULT_CATALOG_KEY.split("/");
  const page = await ExplorePage({ params: Promise.resolve({ universityId, programId }) });
  function Page() {
    return createElement(AppContext.Provider, { value: useAppContextValue(DEFAULT_CATALOG_KEY) }, page);
  }
  const html = renderToStaticMarkup(createElement(SearchParamsContext.Provider, { value: unreadable as never }, createElement(Page)));
  assert.match(html, /<h1>Explore the course map<\/h1>/, "the server HTML has the page heading");
  assert.match(html, /<h2>Loading the course map<\/h2>/, "the server HTML has the loading box of the map");
  assert.deepEqual(errors.map((args) => String(args[0])), [], "no component read the URL query");
});

test("with no JavaScript, Explore keeps its heading, and says only that the map needs JavaScript (#249)", () => {
  // The server HTML stays as it is: with no JS, the map code, the catalog and the university list never load.
  const text = withoutJs(whileTheCatalogLoads(createElement(ExploreWorkspace))).root().text();
  assert.ok(text.includes("Explore the course map"), "the page heading shows (#162)");
  assert.ok(text.includes("The course map needs JavaScript."), "the box says why the map does not show (#238)");
  for (const loading of ["Loading the course map", "Reading the official catalog", "Loading universities"]) {
    assert.ok(!text.includes(loading), `with no JS, "${loading}" does not show`);
  }
});
