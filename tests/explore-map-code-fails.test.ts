// A load of the Explore map code that fails must not be silent (#331): the view logs it and gives it to the nearest error boundary.
import { strict as assert } from "node:assert";
import { register } from "node:module";
import test from "node:test";
import { Component, act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { AppProvider } from "../components/app-provider";
import { ExploreWorkspace } from "../components/explore-workspace";
import { createFakeDom } from "./fake-dom";

// The network is the boundary: here the file of the map code does not load.
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(specifier, context, next) {
  const resolved = await next(specifier, context);
  if (!resolved.url.endsWith("/components/course-graph.tsx")) return resolved;
  return { url: "data:text/javascript,throw new TypeError('Failed to fetch dynamically imported module')", format: "module", shortCircuit: true };
}`)}`);

let caught: unknown;
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { caught = error; }
  render() { return this.state.failed ? null : this.props.children; }
}

test("when the map code does not load, the error boundary gets the error, and the console has it (#331)", async (t) => {
  const { document, window } = createFakeDom();
  const logged = t.mock.method(console, "error", () => {});
  const globals = globalThis as Record<string, unknown>;
  // Each request stays open: only the map code matters here.
  Object.assign(globals, { window, self: globalThis, document, IS_REACT_ACT_ENVIRONMENT: true, fetch: () => new Promise(() => {}) });
  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  t.after(() => act(async () => root.unmount()));
  await act(async () => {
    root.render(createElement(AppRouterContext.Provider, { value: {} as never },
      createElement(SearchParamsContext.Provider, { value: new URLSearchParams() },
        createElement(AppProvider, { catalogKey: "test/explore-map-code-fails", children: createElement(Boundary, null, createElement(ExploreWorkspace)) }))));
  });
  await act(async () => { for (let tries = 0; tries < 400 && !caught; tries += 1) await new Promise((resolve) => setTimeout(resolve, 5)); });
  assert.match(String(caught), /Failed to fetch dynamically imported module/);
  assert.ok(logged.mock.calls.some((call) => call.arguments[0] === "The course map code did not load" && call.arguments[1] === caught), "the console has the error with its cause");
});
