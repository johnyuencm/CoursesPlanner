import { strict as assert } from "node:assert";
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

import { AppContext, useAppContextValue } from "../components/app-provider";
import { AppShell } from "../components/app-shell";
import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { readProgramCatalog } from "../lib/program-catalog";

test("the shared AppContext value keeps its identity across a render that changes nothing (CR8)", () => {
  const values: ReturnType<typeof useAppContextValue>[] = [];
  function Probe() {
    const value = useAppContextValue();
    // A render-phase update of unrelated local state re-renders this component
    // with the same hook state, like a parent re-render with no provider change.
    const [renders, setRenders] = useState(0);
    if (renders < 1) setRenders(renders + 1);
    values.push(value);
    return null;
  }
  renderToStaticMarkup(createElement(Probe));
  assert.equal(values.length, 2);
  const [first, second] = values;
  for (const handler of ["resetPlan", "setCourseStatus", "addCourse", "addCourses", "addPrerequisiteChain", "addTargetChain"] as const) {
    assert.equal(first[handler], second[handler], `${handler} identity changed`);
  }
  assert.equal(first, second, "context value identity changed");
});

test("a catalog load stays busy, not failed, until its request fails; then it stops with the error and logs it (#140, #145)", async (t) => {
  // The provider loads the catalog in an effect, so React's client renderer runs it. fetch is the system boundary.
  let failRequest: (error: Error) => void = () => {};
  // The console is for developers: the raw error goes there, and the page shows plain words (#145).
  const logged: unknown[][] = [];
  t.mock.method(console, "error", (...args: unknown[]) => { logged.push(args); });
  const events = { addEventListener() {}, removeEventListener() {} };
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(globals, { window: events, IS_REACT_ACT_ENVIRONMENT: true, fetch: () => new Promise((_, reject) => { failRequest = reject; }) });
  t.after(() => Object.assign(globals, saved));
  // shortcut: a stub DOM root, enough for a root that renders null; use a DOM library when a test needs real nodes.
  const container = { nodeType: 1, tagName: "DIV", ...events, ownerDocument: { ...events, defaultView: { HTMLIFrameElement: class {} } } };
  let app: ReturnType<typeof useAppContextValue> | undefined;
  function Probe() {
    app = useAppContextValue("test/no-cached-catalog"); // The tab cache keeps a loaded catalog per key; this key never loads.
    return null;
  }
  const load = () => ({ busy: app?.catalogBusy, error: app?.catalogError, catalog: app?.catalog });
  const root = createRoot(container as unknown as Element);

  await act(async () => root.render(createElement(Probe)));
  assert.deepEqual(load(), { busy: true, error: null, catalog: null }, "while the request is open, the load is busy and has no error");
  const failure = new TypeError("Failed to fetch");
  await act(async () => failRequest(failure));
  assert.deepEqual(load(), { busy: false, error: "Failed to fetch", catalog: null }, "after the request fails, the load is not busy and has the error");
  assert.ok(logged.some((args) => args.includes(failure)), "the raw error goes to the console");
  await act(async () => root.unmount());
});

test("after a refresh fails, the banner says so in plain words, the last catalog stays, and the raw error goes to the console (#149)", async (t) => {
  // fetch is the system boundary: the first load gets a catalog, and the refresh gets a 503 with an HTML body.
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const logged: unknown[][] = [];
  t.mock.method(console, "error", (...args: unknown[]) => { logged.push(args); });
  const events = { addEventListener() {}, removeEventListener() {} };
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  const fetch = async (_url: string, init: RequestInit) => init.method === "POST"
    ? new Response("<html>Service Unavailable</html>", { status: 503 })
    : Response.json(catalog);
  Object.assign(globals, { window: events, IS_REACT_ACT_ENVIRONMENT: true, fetch });
  t.after(() => Object.assign(globals, saved));
  // shortcut: a stub DOM root, enough for a root that renders null; use a DOM library when a test needs real nodes.
  const container = { nodeType: 1, tagName: "DIV", ...events, ownerDocument: { ...events, defaultView: { HTMLIFrameElement: class {} } } };
  let app: ReturnType<typeof useAppContextValue> | undefined;
  function Probe() {
    app = useAppContextValue("test/refresh-fails"); // Its own key: the tab cache keeps a loaded catalog per key.
    return null;
  }
  const root = createRoot(container as unknown as Element);
  await act(async () => root.render(createElement(Probe)));
  assert.ok(app?.catalog, "the first load gets the catalog");
  await act(async () => app!.refreshCatalog());
  assert.ok(app.catalog && app.catalogError && !app.catalogBusy, "after the refresh fails, the last catalog stays, with the error");

  // The page as the shell renders it with this state. The shell calls useRouter(), which needs a mounted app router.
  const shell = createElement(AppShell, { university: "Northeastern University", program: "Computer Science, MSCS", shortName: "MSCS", children: null });
  const html = renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(AppContext.Provider, { value: app }, shell)));
  const banner = html.match(/<div class="global-banner warning" role="alert">(?:(?!<\/div>)[^])*<\/div>/)?.[0];
  assert.match(banner ?? "", /<span>The catalog did not refresh\. The last loaded catalog is still in use\.<\/span>/, "the alert banner says what failed in plain words");
  assert.ok(!html.includes("Unexpected token"), "the raw error stays out of the page");
  assert.ok(logged.some((args) => args.some((arg) => arg instanceof SyntaxError && arg.message.startsWith("Unexpected token '<'"))), "the raw error goes to the console");
  await act(async () => root.unmount());
});
