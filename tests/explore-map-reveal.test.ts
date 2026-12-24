// The Explore map takes the place of its fallback as soon as its code and the catalog are here (#331).
// next/dynamic with `ssr: false` mounted a new Suspense fallback, and React holds the content of a fallback until 300 ms after it.
// The box then showed on a fast load (#212). `act` hides that wait, so this test runs React's own scheduler, as a browser does.
import { strict as assert } from "node:assert";
import { register } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { readProgramCatalog } from "../lib/program-catalog";
import { createFakeDom } from "./fake-dom";

// The map canvas (React Flow) needs a browser layout, which the fake DOM does not have, so it renders nothing.
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(specifier, context, next) {
  const resolved = await next(specifier, context);
  if (resolved.url.endsWith("/components/graph-canvas.tsx")) return { url: "data:text/javascript,export function GraphCanvas() { return null; }", format: "module" };
  return resolved;
}`)}`);

test("React sets no timer to hold back the map after the fallback of its code (#331)", async (t) => {
  const { document, window } = createFakeDom();
  const globals = globalThis as Record<string, unknown>;
  // react-dom keeps the setTimeout that it finds when it loads. Record each wait that it sets before it shows content.
  const realSetTimeout = globalThis.setTimeout;
  const holds: number[] = [];
  globals.setTimeout = (run: (...args: unknown[]) => void, ms = 0, ...args: unknown[]) => {
    if (ms > 0 && new Error().stack?.includes("react-dom-client")) holds.push(ms);
    return realSetTimeout(run, ms, ...args);
  };
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const response = { ok: true, headers: { get: () => null }, json: async () => catalog };
  Object.assign(globals, { window, self: globalThis, document, IS_REACT_ACT_ENVIRONMENT: false, fetch: (url: string) => (url.startsWith("/api/catalog") ? Promise.resolve(response) : new Promise(() => {})) });
  const { createRoot } = await import("react-dom/client");
  const { AppProvider } = await import("../components/app-provider");
  const { ExploreWorkspace } = await import("../components/explore-workspace");
  // The map code is in the module cache, so its import ends at once, as a preloaded chunk does.
  await import("../components/course-graph");

  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  t.after(() => { root.unmount(); globals.setTimeout = realSetTimeout; });
  root.render(createElement(AppRouterContext.Provider, { value: {} as never },
    createElement(SearchParamsContext.Provider, { value: new URLSearchParams() },
      createElement(AppProvider, { catalogKey: DEFAULT_CATALOG_KEY, children: createElement("main", null, createElement(ExploreWorkspace)) }))));
  const mapShows = () => document.body.textContent.includes("Unlocks after this course");
  for (let tries = 0; tries < 1000 && !mapShows(); tries += 1) await new Promise((resolve) => realSetTimeout(resolve, 5));
  assert.ok(mapShows(), "the map shows");
  assert.deepEqual(holds, [], "React holds no content back with a timer");
});
