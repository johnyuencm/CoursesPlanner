// While the catalog loads, a page holds one screen for its view. The page text below starts below the fold and stays there when the view lands (#144, #162).
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import OverviewPage from "../app/[universityId]/[programId]/page";
import CoursesPage from "../app/[universityId]/[programId]/courses/page";
import ExplorePage from "../app/[universityId]/[programId]/explore/page";
import PathwaysPage from "../app/[universityId]/[programId]/pathways/page";
import { AppContext, useAppContextValue } from "../components/app-provider";
import { CatalogState } from "../components/catalog-state";
import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";

const [universityId = "", programId = ""] = DEFAULT_CATALOG_KEY.split("/");
const params = () => Promise.resolve({ universityId, programId });
const PAGE_TEXT = '<div class="static-page course-index">';

/**
 * The server HTML of `page` with the provider's first state: the catalog loads.
 * The prerender has no URL query. A component that reads it there throws, and its Suspense boundary shows the fallback, as here.
 */
function serverHtml(page: ReactNode): string {
  const unreadable = { [Symbol.iterator]() { throw new Error("The prerender has no URL query."); } };
  function Page() {
    return createElement(AppContext.Provider, { value: useAppContextValue(DEFAULT_CATALOG_KEY) }, page);
  }
  return renderToStaticMarkup(createElement(SearchParamsContext.Provider, { value: unreadable as never }, createElement(Page)));
}

/** The place of the first `box` in `html`, if it is after the page heading and before the page text. Else -1. */
function boxAbovePageText(html: string, box: string): number {
  const at = html.indexOf(box);
  const pageText = html.replace(/<section class="static-page course-index"/, PAGE_TEXT).indexOf(PAGE_TEXT);
  return at > html.indexOf("<h1>") && at < pageText ? at : -1;
}

test("while the catalog loads, Overview, Courses and Paths hold the place of the view with a loading box, above the page text (#162)", async () => {
  // These views lay out only when the catalog lands. Before, they showed nothing until then, so they pushed the page text down:
  // CLS up to 0.56 at 390 px on the production runtime with a late catalog (docs/reviews/2026-12-21-issue162-live-proof.cjs).
  for (const [name, page] of [["Overview", OverviewPage], ["Courses", CoursesPage], ["Paths", PathwaysPage]] as const) {
    const html = serverHtml(await page({ params: params() }));
    assert.ok(boxAbovePageText(html, '<div class="board-placeholder quiet-placeholder"><div class="empty-state loading-state"') > 0, `${name}: the loading box holds the place of the view between the heading and the page text`);
    // The map has its own loading heading (ui.tsx). These pages show no map.
    assert.match(html, /<h2>Loading the course catalog<\/h2>/, `${name}: the box says what loads, not "Loading the course map"`);
  }
});

test("while the catalog or the map code loads, Explore holds one screen with its loading box, above the page text (#162)", async () => {
  // The map replaced a loading box of 220 px and pushed "About the course map" down: CLS 0.25 at 1280 and 390 px.
  const html = serverHtml(await ExplorePage({ params: params() }));
  assert.ok(boxAbovePageText(html, '<div class="board-placeholder"><div class="empty-state loading-state"') > 0, "the loading box holds one screen between the heading and the page text");
});

test("the placeholder is one screen tall, but not on Overview, and with no JS a page with static text shows that text at once (#162)", () => {
  const css = readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");
  assert.match(css, /\.board-placeholder \{ min-height: 100vh; \}/, "the placeholder is one screen tall");
  // The loaded Overview is shorter than one screen. With a box of one screen, the page text moved up into view when it landed:
  // CLS 0.30 at 1280x1440, against 0.13 on the base (#162 review, TL M2). The live proof measures each size against the base.
  assert.match(css, /\.overview-stack > \.quiet-placeholder \{ min-height: [\d.]+rem; \}\n@media \(max-width: 1180px\) \{ \.overview-stack > \.quiet-placeholder \{ min-height: [\d.]+rem; \} \}\n@media \(max-width: 620px\) \{ \.overview-stack > \.quiet-placeholder \{ min-height: [\d.]+rem; \} \}/, "Overview: the box has the height of the loaded Overview at 4, 3 or 2, and 1 card columns, not one screen");
  // The loaded Overview is 718 to 974 px tall from 620 to 320 px wide, so one box height cannot fit each width. A user who scrolls
  // during the load saw the page text move up to 174 px. The browser anchors the scroll on the stack, which stays, so the stack
  // must not be an anchor. Then the browser anchors on the page text and keeps it in place (#162 review, UA L1).
  // The rule must hold after the load too: the browser picks the anchor at the first layout after the catalog lands, with no box.
  assert.match(css, /\.overview-stack \{ overflow-anchor: none; \}/, "Overview: the scroll anchors on the page text, not on the stack");
  // With no JS the catalog never loads, so nothing moves. Overview, Courses and Paths work with no JS: their page text is plain HTML.
  assert.match(css, /@media \(scripting: none\) \{ \.quiet-placeholder \{ display: none; \} \}/, "with no JS, the quiet loading box does not show");
});

test("a failed load keeps the box of the loading view, so the page text below does not move up (review 2026-12-22 1654)", () => {
  // The failure card was bare, so the one-screen box shrank to the card when the load failed. On the production runtime
  // with a catalog that fails after 2.5 s, the Explore text moved up 575 px at 1280x800 (CLS 0.10, base 0.01).
  const render = (props: { quiet?: boolean; placeholder?: boolean }, failed: boolean) => {
    function View() {
      const value = useAppContextValue(DEFAULT_CATALOG_KEY);
      return createElement(AppContext.Provider, { value: failed ? { ...value, catalogBusy: false, catalogError: "Failed to fetch" } : value }, createElement(CatalogState, props));
    }
    return renderToStaticMarkup(createElement(View));
  };
  const box = (html: string) => html.slice(0, html.indexOf(">") + 1);
  for (const props of [{ quiet: true }, { placeholder: true }]) {
    const failed = render(props, true);
    assert.match(failed, /role="alert"/, `${JSON.stringify(props)}: the failure card shows`);
    assert.equal(box(failed), box(render(props, false)), `${JSON.stringify(props)}: the failure card is in the same box as the loading state`);
  }
});
