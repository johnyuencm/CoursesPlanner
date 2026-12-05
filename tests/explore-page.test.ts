// The Explore page before the map code and the catalog land (#149).
import { strict as assert } from "node:assert";
import test from "node:test";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { AppContext, useAppContextValue } from "../components/app-provider";
import CourseGraph from "../components/course-graph";
import { ExploreWorkspace } from "../components/explore-workspace";
import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";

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
  // In Node, next/dynamic always renders the loading fallback, as a browser does before the map code lands.
  const page = whileTheCatalogLoads(createElement(ExploreWorkspace));
  assert.ok(page.endsWith(map), "below the roadmap selector, the fallback is the same as the map while the catalog loads");
});
