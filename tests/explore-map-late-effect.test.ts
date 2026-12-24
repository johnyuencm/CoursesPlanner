// A view can render before the map code lands and run its effect after it: here a hidden view, shown after another view loaded the code.
// It must show the map, not stay on the loading box (#331).
// A view that mounts after the code landed shows the map in its first render, also before its effect runs, and renders once.
import { strict as assert } from "node:assert";
import { register } from "node:module";
import test from "node:test";
import { Activity, Profiler, createElement } from "react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { readProgramCatalog } from "../lib/program-catalog";
import { createFakeDom } from "./fake-dom";

// The map view is a stand-in: only whether each Explore view gets it matters here.
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(specifier, context, next) {
  const resolved = await next(specifier, context);
  if (!resolved.url.endsWith("/components/course-graph.tsx")) return resolved;
  return { url: "data:text/javascript,await new Promise((done) => setTimeout(done, 50)); export function FocusedCourseGraph() { return 'MAP;'; }", format: "module", shortCircuit: true };
}`)}`);

test("a view whose effect runs after the map code landed shows the map, and a later view shows it in its first render (#331)", async (t) => {
  const { document, window } = createFakeDom();
  const globals = globalThis as Record<string, unknown>;
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const response = { ok: true, headers: { get: () => null }, json: async () => catalog };
  Object.assign(globals, { window, self: globalThis, document, IS_REACT_ACT_ENVIRONMENT: false, fetch: (url: string) => (url.startsWith("/api/catalog") ? Promise.resolve(response) : new Promise(() => {})) });
  const { createRoot } = await import("react-dom/client");
  const { flushSync } = await import("react-dom");
  const { AppProvider } = await import("../components/app-provider");
  const { ExploreWorkspace } = await import("../components/explore-workspace");

  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  t.after(() => root.unmount());
  // Each commit in which the later view renders.
  const phases: string[] = [];
  const render = (mode: "hidden" | "visible", later = false) => root.render(createElement(AppRouterContext.Provider, { value: {} as never },
    createElement(SearchParamsContext.Provider, { value: new URLSearchParams() },
      createElement(AppProvider, { catalogKey: DEFAULT_CATALOG_KEY, children: createElement("main", null,
        createElement(ExploreWorkspace), createElement(Activity, { mode, children: createElement(ExploreWorkspace) }), later && createElement(Profiler, { id: "later", onRender: (_id, phase) => phases.push(phase) }, createElement(ExploreWorkspace))) }))));
  const maps = () => document.body.textContent.split("MAP;").length - 1;
  const settle = async (done: () => boolean) => { for (let tries = 0; tries < 400 && !done(); tries += 1) await new Promise((resolve) => setTimeout(resolve, 5)); };

  render("hidden");
  await settle(() => maps() === 1);
  assert.equal(maps(), 1, "the visible view shows the map");
  render("visible");
  await settle(() => maps() === 2);
  assert.equal(maps(), 2, "the shown view shows the map too");
  // flushSync ends with the first commit of the later view. An update from its effect would come in a later render.
  flushSync(() => render("visible", true));
  assert.equal(maps(), 3, "a later view shows the map in its first render, with no loading box");
  // Its effect keeps the view that its first render had, so it does not render again.
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual(phases, ["mount"], "a later view renders once");
});
