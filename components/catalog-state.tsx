"use client";

import { useContext } from "react";
import { BookOpen, RefreshCw } from "lucide-react";
import { useApp } from "./app-provider";
import { EmptyState, LoadingState, SlowLoadContext } from "./ui";

/**
 * One screen that holds the place of a view while it loads. The page text below then starts below the fold.
 * A view that is taller than one screen when it lands keeps that text below the fold, so the text does not move in view (#144, #162).
 */
export function LoadingPlaceholder() {
  return <div className="board-placeholder"><LoadingState /></div>;
}

/**
 * `quiet`: the server-rendered page text below this view is enough until the catalog loads, also with no JS.
 * While the catalog loads, the view holds one screen with a loading box that says nothing to a screen reader. With no JS, the box does not show (globals.css).
 * On Overview, the box has the height of the loaded view, because that view is shorter than one screen (globals.css).
 * Before, a quiet view showed nothing, and it pushed the page text down when it landed (#162).
 * Do not use `quiet` when this view is the main tool of the page (the map, the planner board): that page says the loading state (#140).
 * `placeholder`: while the catalog loads, hold one screen for this view (LoadingPlaceholder). The planner board holds its own place.
 * `held`: the view keeps the loading box after the load, because the box showed less than 500 ms ago (useBoxHold, #249).
 */
export function CatalogState({ quiet = false, placeholder = false, held = false }: { quiet?: boolean; placeholder?: boolean; held?: boolean }) {
  const { catalogBusy, reloadCatalog } = useApp();
  const { again } = useContext(SlowLoadContext);
  const busy = catalogBusy || held;
  // The map has its own loading heading. These pages show no map.
  if (busy && quiet) return <div className="board-placeholder quiet-placeholder"><LoadingState title="Loading the course catalog" /></div>;
  if (busy) return placeholder ? <LoadingPlaceholder /> : <LoadingState />;
  // The failure card stays in the box of the loading state. A bare card shrank the box, and the page text moved up into view (review 2026-12-22 1654).
  const box = quiet ? "board-placeholder quiet-placeholder" : placeholder ? "board-placeholder" : null;
  const retry = () => {
    // Try again goes away while the catalog loads again. Focus moves to the page heading, because the heading stays (#145).
    // Every page that shows this card keeps its `main h1` while the catalog is missing (#149, tests/catalog-retry-focus.test.ts).
    const heading = document.querySelector<HTMLElement>("main h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
    // The box of the same wait shows at once (#238), so its 500 ms start now (useBoxHold, #249).
    // shortcut: only Try again marks the time. The Refresh catalog menu (hidden in production) does not, so a fast refresh after a failure can still flash the box; mark it there too if production shows the menu.
    if (again) again.current = performance.now();
    void reloadCatalog();
  };
  // Plain words only: the provider sends the raw error to the console (#145).
  // One sentence for a lost connection and for a server error. Keep it on one line at 360 px, or the card grows past 15rem (globals.css).
  const card = <EmptyState role="alert" icon={<BookOpen size={25} />} title="The course catalog did not load" action={<button className="button button-primary" onClick={retry}><RefreshCw size={16} aria-hidden="true" /> Try again</button>}>Check your connection, or try later.</EmptyState>;
  return box ? <div className={box}>{card}</div> : card;
}
