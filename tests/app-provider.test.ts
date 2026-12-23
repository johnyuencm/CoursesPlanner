import { strict as assert } from "node:assert";
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import test, { type TestContext } from "node:test";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

import { AppContext, AppProvider, useApp, useAppContextValue } from "../components/app-provider";
import { AppShell } from "../components/app-shell";
import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { readProgramCatalog } from "../lib/program-catalog";
import { createFakeDom, type FakeElement } from "./fake-dom";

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

/** The page as the shell renders it with `app`. The shell calls useRouter(), which needs a mounted app router. */
function shellHtml(app: ReturnType<typeof useAppContextValue>): string {
  const shell = createElement(AppShell, { university: "Northeastern University", program: "Computer Science, MSCS", shortName: "MSCS", children: null });
  return renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(AppContext.Provider, { value: app }, shell)));
}

/** Waits one macrotask at a time, at most 100 times, until `done()`. React flushes its work after each wait. */
async function settle(done: () => boolean) {
  for (let wait = 0; wait < 100 && !done(); wait++) await act(() => new Promise<void>((resolve) => setImmediate(resolve)));
}

test("after a refresh fails, a warning toast says so in plain words and offers Try again; the last catalog stays, and the raw error goes to the console (#149, #162)", async (t) => {
  // fetch is the system boundary: the first load gets a catalog, and each refresh gets a 503 with an HTML body.
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const logged: unknown[][] = [];
  t.mock.method(console, "error", (...args: unknown[]) => { logged.push(args); });
  const events = { addEventListener() {}, removeEventListener() {} };
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  let refreshes = 0;
  const fetch = async (_url: string, init: RequestInit) => {
    if (init.method !== "POST") return Response.json(catalog);
    refreshes += 1;
    return new Response("<html>Service Unavailable</html>", { status: 503 });
  };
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

  // The toast is fixed to the viewport, so it is in view at any scroll position. A banner in the page flow went under the sticky top bar (#162).
  const html = shellHtml(app);
  const toast = html.match(/<div class="toast toast-warning">(?:(?!<\/div>)[^])*<\/div>/)?.[0] ?? "";
  assert.match(toast, /<span>The catalog did not refresh\. The last loaded catalog is still in use\.<\/span>/, "the warning toast says what failed in plain words");
  assert.match(toast, /<button type="button" class="toast-action">Try again<\/button>/, "the toast offers Try again");
  // A failure is an alert, as the banner was (role="alert"). A toast that only confirms stays polite (TL L2, PM L1).
  // Both live regions are in the page with no toast too: a region must exist before its text changes, or screen readers can miss it.
  assert.ok(html.includes('<div class="announcement"><div role="status" aria-live="polite"></div><div role="alert"><div class="toast toast-warning">'), "the warning toast is in the alert region, and the status region is empty");
  // The node test has no localStorage, so the storage banner shows. The refresh outcome shows once only: in the toast, not in a banner.
  assert.equal(html.split("The catalog did not refresh.").length, 2, "no banner in the page flow says it again");
  assert.ok(!html.includes("Unexpected token"), "the raw error stays out of the page");
  assert.ok(logged.some((args) => args.some((arg) => arg instanceof SyntaxError && arg.message.startsWith("Unexpected token '<'"))), "the raw error goes to the console");

  // Try again sends the refresh again. It fails again, so a new warning toast with Try again replaces the first one.
  const first = app.notice;
  await act(async () => app!.notice?.action?.run());
  await settle(() => app!.notice !== first && !app!.catalogBusy);
  assert.equal(refreshes, 2, "Try again sends a second refresh");
  assert.ok(app.notice && app.notice !== first, "a new toast replaces the first one");
  assert.deepEqual([app.notice.message, app.notice.tone, app.notice.action?.label], ["The catalog did not refresh. The last loaded catalog is still in use.", "warning", "Try again"]);
  await act(async () => root.unmount());
});

test("after a refresh works, a toast says so and the page shows no banner (#162)", async (t) => {
  // fetch is the system boundary: the first refresh rebuilds the cache, and the second one meets the server cooldown.
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const events = { addEventListener() {}, removeEventListener() {} };
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  let refreshes = 0;
  const fetch = async (_url: string, init: RequestInit) => init.method === "POST" && ++refreshes > 1
    ? Response.json(catalog, { headers: { "x-catalog-refresh": "cooldown" } })
    : Response.json(catalog);
  Object.assign(globals, { window: events, IS_REACT_ACT_ENVIRONMENT: true, fetch });
  t.after(() => Object.assign(globals, saved));
  // shortcut: a stub DOM root, enough for a root that renders null; use a DOM library when a test needs real nodes.
  const container = { nodeType: 1, tagName: "DIV", ...events, ownerDocument: { ...events, defaultView: { HTMLIFrameElement: class {} } } };
  let app: ReturnType<typeof useAppContextValue> | undefined;
  function Probe() {
    app = useAppContextValue("test/refresh-works");
    return null;
  }
  const root = createRoot(container as unknown as Element);
  await act(async () => root.render(createElement(Probe)));
  for (const message of [
    "Catalog cache rebuilt. Any stale-source fallbacks remain listed in catalog warnings.",
    "Refresh cooldown active. The current validated catalog remains loaded.",
  ]) {
    await act(async () => app!.refreshCatalog());
    assert.deepEqual([app!.notice?.message, app!.notice?.tone, app!.notice?.action], [message, undefined, undefined], "a plain toast with no action, so it hides after 6 s");
    const html = shellHtml(app!);
    assert.ok(html.includes(`<div class="toast"><svg`) && html.includes(`<span>${message}</span>`), "the toast shows the message");
    assert.ok(html.includes('<div class="announcement"><div role="status" aria-live="polite"><div class="toast">') && html.includes('<div role="alert"></div>'), "the toast is in the polite status region, and the alert region is empty");
    assert.equal(html.split(message).length, 2, "no banner in the page flow says it again");
  }
  await act(async () => root.unmount());
});

test("a failed refresh moves focus to Try again only when focus stayed where it was when the refresh started (#162)", async (t) => {
  // fetch is the system boundary: each refresh stays open until the test fails it. The fake DOM gives document.activeElement.
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  t.mock.method(console, "error", () => {});
  const { document, window } = createFakeDom();
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, document: globals.document, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  let failRefresh = () => {};
  const fetch = (_url: string, init: RequestInit) => init.method === "POST"
    ? new Promise<Response>((resolve) => { failRefresh = () => resolve(new Response("<html>Service Unavailable</html>", { status: 503 })); })
    : Promise.resolve(Response.json(catalog));
  Object.assign(globals, { window, document, IS_REACT_ACT_ENVIRONMENT: true, fetch });
  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  // Unmount first, then give the globals back: React reads the window while it unmounts.
  t.after(async () => {
    await act(async () => root.unmount());
    Object.assign(globals, saved);
  });
  let app: ReturnType<typeof useAppContextValue> | undefined;
  function Probe() {
    app = useAppContextValue("test/refresh-focus");
    return null;
  }
  await act(async () => root.render(createElement(Probe)));
  const menu = document.body.appendChild(document.createElement("button"));
  const search = document.body.appendChild(document.createElement("button"));

  // Focus stays on the menu button while the refresh runs, so Try again takes focus: a keyboard user can press it at once.
  menu.focus();
  await act(async () => { void app!.refreshCatalog(); });
  await act(async () => failRefresh());
  await settle(() => Boolean(app!.notice) && !app!.catalogBusy);
  assert.equal(app!.notice?.action?.label, "Try again");
  assert.equal(app!.notice?.focusAction, true, "focus did not move, so the toast takes it");

  // The user moves on while the refresh runs. The toast must not take focus away from that work.
  const first = app!.notice;
  await act(async () => { void app!.refreshCatalog(); });
  search.focus();
  await act(async () => failRefresh());
  await settle(() => app!.notice !== first && !app!.catalogBusy);
  assert.equal(app!.notice?.action?.label, "Try again");
  assert.equal(app!.notice?.focusAction, false, "focus moved, so the toast leaves it where it is");
});

test("a refresh that ends while an Undo toast shows keeps the Undo: keepUndo puts the refresh message in front of the Undo message (#162)", async (t) => {
  // fetch is the system boundary: each refresh stays open until the test ends it, so the plan can change while it runs.
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  t.mock.method(console, "error", () => {});
  const events = { addEventListener() {}, removeEventListener() {} };
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  let endRefresh: (response: Response) => void = () => {};
  const fetch = (_url: string, init: RequestInit) => init.method === "POST"
    ? new Promise<Response>((resolve) => { endRefresh = resolve; })
    : Promise.resolve(Response.json(catalog));
  Object.assign(globals, { window: events, IS_REACT_ACT_ENVIRONMENT: true, fetch });
  t.after(() => Object.assign(globals, saved));
  // shortcut: a stub DOM root, enough for a root that renders null; use a DOM library when a test needs real nodes.
  const container = { nodeType: 1, tagName: "DIV", ...events, ownerDocument: { ...events, defaultView: { HTMLIFrameElement: class {} } } };
  let app: ReturnType<typeof useAppContextValue> | undefined;
  function Probe() {
    app = useAppContextValue("test/refresh-keeps-undo");
    return null;
  }
  const root = createRoot(container as unknown as Element);
  await act(async () => root.render(createElement(Probe)));
  const [first, second] = catalog.courses;
  const works = "Catalog cache rebuilt. Any stale-source fallbacks remain listed in catalog warnings.";
  const fails = "The catalog did not refresh. The last loaded catalog is still in use.";
  const retry = "Use Refresh catalog in the Local plan menu to try again.";
  const failure = () => new Response("<html>Service Unavailable</html>", { status: 503 });
  const shown = () => [app!.notice?.id, app!.notice?.message, app!.notice?.action?.label, app!.notice?.tone];

  // An Undo toast has no timer. If the refresh toast replaced it, the plan change could not be undone (TL M1).
  // keepUndo (#286) keeps the Undo toast, its id and its message, and puts the refresh message in front.
  await act(async () => { void app!.refreshCatalog(); });
  await act(async () => app!.setCourseStatus(first.code, "completed"));
  const undo = app!.notice!;
  assert.equal(undo.action?.label, "Undo");
  await act(async () => endRefresh(Response.json(catalog)));
  await settle(() => !app!.catalogBusy);
  assert.deepEqual(shown(), [undo.id, `${works} ${undo.message}`, "Undo", undefined], "after the refresh works, the Undo stays under its message");
  await act(async () => app!.notice!.action!.run());
  assert.equal(app!.notice?.message, `${first.code} is back to its earlier status.`);
  assert.ok(!app!.plan.completedCourses.includes(first.code), "Undo still reverses the plan change");

  // A failure keeps the Undo too. That toast has no Try again, so its text names the other way to try again (UA M1).
  // The failure leads the text, so the toast takes the warning tone. The next message gives back the tone of the Undo toast.
  await act(async () => { void app!.refreshCatalog(); });
  await act(async () => app!.setCourseStatus(second.code, "waived"));
  const undoWaiver = app!.notice!;
  await act(async () => endRefresh(failure()));
  await settle(() => !app!.catalogBusy);
  assert.deepEqual(shown(), [undoWaiver.id, `${fails} ${retry} ${undoWaiver.message}`, "Undo", "warning"], "after the refresh fails, the Undo stays under its message");
  await act(async () => { void app!.refreshCatalog(); });
  await act(async () => endRefresh(Response.json(catalog)));
  await settle(() => !app!.catalogBusy);
  assert.deepEqual(shown(), [undoWaiver.id, `${works} ${undoWaiver.message}`, "Undo", undoWaiver.tone], "the next refresh message replaces the last one, and the Undo stays");
  await act(async () => app!.notice!.action!.run());
  assert.ok(!app!.plan.waivedCourses.includes(second.code), "Undo still reverses the plan change");

  // A refresh toast is not an Undo. The next refresh toast replaces it: its text and its Try again do not stay.
  await act(async () => app!.announce(""));
  await act(async () => { void app!.refreshCatalog(); });
  await act(async () => endRefresh(failure()));
  await settle(() => !app!.catalogBusy);
  const failed = app!.notice!;
  assert.deepEqual([failed.message, failed.tone, failed.action?.label], [fails, "warning", "Try again"]);
  await act(async () => failed.action!.run());
  await act(async () => endRefresh(Response.json(catalog)));
  await settle(() => !app!.catalogBusy);
  assert.deepEqual([app!.notice?.message, app!.notice?.tone, app!.notice?.action], [works, undefined, undefined], "after Try again works, a plain toast replaces the failure toast");
  assert.notEqual(app!.notice?.id, failed.id);
  await act(async () => root.unmount());
});

test("keepUndo keeps the live toast only when its action undoes a plan change; Try again or an Undo outside the plan is replaced (#290)", async (t) => {
  // fetch is the system boundary: each refresh stays open until the test ends it.
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  t.mock.method(console, "error", () => {});
  const events = { addEventListener() {}, removeEventListener() {} };
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  let endRefresh: (response: Response) => void = () => {};
  const fetch = (_url: string, init: RequestInit) => init.method === "POST"
    ? new Promise<Response>((resolve) => { endRefresh = resolve; })
    : Promise.resolve(Response.json(catalog));
  Object.assign(globals, { window: events, IS_REACT_ACT_ENVIRONMENT: true, fetch });
  t.after(() => Object.assign(globals, saved));
  // shortcut: a stub DOM root, enough for a root that renders null; use a DOM library when a test needs real nodes.
  const container = { nodeType: 1, tagName: "DIV", ...events, ownerDocument: { ...events, defaultView: { HTMLIFrameElement: class {} } } };
  let app: ReturnType<typeof useAppContextValue> | undefined;
  function Probe() {
    app = useAppContextValue("test/keep-undo-plan-change-only");
    return null;
  }
  const root = createRoot(container as unknown as Element);
  await act(async () => root.render(createElement(Probe)));
  const [first] = catalog.courses;
  const target = "CS 5010 is your target.";
  const works = "Catalog cache rebuilt. Any stale-source fallbacks remain listed in catalog warnings.";
  const fails = "The catalog did not refresh. The last loaded catalog is still in use.";
  const failure = () => new Response("<html>Service Unavailable</html>", { status: 503 });
  const shown = () => [app!.notice?.message, app!.notice?.action?.label, app!.notice?.tone];
  // As the Paths page does after Restore all defaults: an Undo of the suggestions, not of the plan (#290 comment).
  const pathsUndo = () => app!.announce("Default suggestions restored. Your degree plan did not change.", { action: { label: "Undo", run: () => {} } });

  // The first case of the issue: Set target while a refresh failure toast offers Try again.
  await act(async () => { void app!.refreshCatalog(); });
  await act(async () => endRefresh(failure()));
  await settle(() => !app!.catalogBusy);
  const failed = app!.notice!;
  assert.deepEqual(shown(), [fails, "Try again", "warning"]);
  let id = 0;
  await act(async () => { id = app!.announce(target, { keepUndo: true }); });
  assert.notEqual(id, failed.id, "the target toast is a new toast");
  assert.deepEqual(shown(), [target, undefined, undefined], "the target text replaces the failure: Try again does not stay under it");

  // The second case: Set target while the Paths reset toast offers its Undo.
  let resetId = 0;
  await act(async () => { resetId = pathsUndo(); });
  await act(async () => { id = app!.announce(target, { keepUndo: true }); });
  assert.notEqual(id, resetId, "the target toast is a new toast, so leaving Paths does not clear it");
  assert.deepEqual(shown(), [target, undefined, undefined], "the target text replaces the reset toast");

  // A refresh that ends under that Undo replaces it too. The failure keeps its own Try again, so its text does not name another way.
  for (const [response, message, action, tone] of [[failure, fails, "Try again", "warning"], [() => Response.json(catalog), works, undefined, undefined]] as const) {
    await act(async () => { resetId = pathsUndo(); });
    await act(async () => { void app!.refreshCatalog(); });
    await act(async () => endRefresh(response()));
    await settle(() => !app!.catalogBusy);
    assert.notEqual(app!.notice?.id, resetId, `the refresh toast (${message}) is a new toast`);
    assert.deepEqual(shown(), [message, action, tone], "the refresh toast replaces the reset toast");
    if (action) await act(async () => app!.announce(""));
  }

  // An Undo of a plan change still stays: the target text goes in front of its message.
  await act(async () => app!.setCourseStatus(first.code, "completed"));
  const undo = app!.notice!;
  assert.equal(undo.action?.label, "Undo");
  await act(async () => { id = app!.announce(target, { keepUndo: true }); });
  assert.equal(id, undo.id, "the Undo toast keeps its id");
  assert.deepEqual(shown(), [`${target} ${undo.message}`, "Undo", undo.tone], "the Undo stays under its message");
  await act(async () => app!.notice!.action!.run());
  assert.ok(!app!.plan.completedCourses.includes(first.code), "Undo still reverses the plan change");
  await act(async () => root.unmount());
});

test("Try again sends nothing while its refresh runs, so presses do not stack refresh requests (#162)", async (t) => {
  // fetch is the system boundary: each refresh stays open until the test fails it.
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  t.mock.method(console, "error", () => {});
  const events = { addEventListener() {}, removeEventListener() {} };
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  let refreshes = 0;
  let failRefresh = () => {};
  const fetch = (_url: string, init: RequestInit) => {
    if (init.method !== "POST") return Promise.resolve(Response.json(catalog));
    refreshes += 1;
    return new Promise<Response>((resolve) => { failRefresh = () => resolve(new Response("<html>Service Unavailable</html>", { status: 503 })); });
  };
  Object.assign(globals, { window: events, IS_REACT_ACT_ENVIRONMENT: true, fetch });
  t.after(() => Object.assign(globals, saved));
  // shortcut: a stub DOM root, enough for a root that renders null; use a DOM library when a test needs real nodes.
  const container = { nodeType: 1, tagName: "DIV", ...events, ownerDocument: { ...events, defaultView: { HTMLIFrameElement: class {} } } };
  let app: ReturnType<typeof useAppContextValue> | undefined;
  function Probe() {
    app = useAppContextValue("test/refresh-once");
    return null;
  }
  const root = createRoot(container as unknown as Element);
  await act(async () => root.render(createElement(Probe)));
  await act(async () => { void app!.refreshCatalog(); });
  await act(async () => failRefresh());
  await settle(() => app!.notice?.action?.label === "Try again" && !app!.catalogBusy);

  // The toast keeps Try again on screen while its refresh runs. More presses must not send more requests.
  const tryAgain = app!.notice!.action!;
  await act(async () => { tryAgain.run(); tryAgain.run(); });
  await act(async () => tryAgain.run());
  assert.equal(refreshes, 2, "only the first press sends a refresh");
  await act(async () => failRefresh());
  await settle(() => !app!.catalogBusy);
  await act(async () => app!.notice!.action!.run());
  assert.equal(refreshes, 3, "after that refresh ends, Try again sends a refresh again");
  await act(async () => root.unmount());
});

/** The real provider and shell, rendered by React's client renderer on the fake DOM. Each refresh stays open until `failRefresh`. */
async function shellPage(t: TestContext, key: string) {
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  t.mock.method(console, "error", () => {});
  const { document, window } = createFakeDom();
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, self: globals.self, document: globals.document, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  let endRefresh: (response: Response) => void = () => {};
  const fetch = (_url: string, init: RequestInit) => init.method === "POST"
    ? new Promise<Response>((resolve) => { endRefresh = resolve; })
    : Promise.resolve(Response.json(catalog));
  // `self`: the Link that Node loads waits for requestIdleCallback, and its polyfill calls self.setTimeout.
  Object.assign(globals, { window, self: globalThis, document, IS_REACT_ACT_ENVIRONMENT: true, fetch });
  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  // Unmount first, then give the globals back: React reads the window while it unmounts.
  t.after(async () => {
    await act(async () => root.unmount());
    Object.assign(globals, saved);
  });
  let app: ReturnType<typeof useApp> | undefined;
  function Probe() {
    app = useApp();
    return null;
  }
  // Every page has its heading in main, as PageHeading renders it.
  const page = [createElement("h1", { key: "heading" }, "Build your plan"), createElement(Probe, { key: "probe" })];
  const shell = createElement(AppShell, { university: "Northeastern University", program: "Computer Science, MSCS", shortName: "MSCS", children: page });
  // The shell calls useRouter(), which needs a mounted app router. Nothing here navigates.
  await act(async () => root.render(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(AppProvider, { catalogKey: key, children: shell }))));
  return {
    catalog,
    document,
    app: () => app!,
    button: (label: string) => [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent === label),
    /** A short name for an assert message. Compare nodes with ===: a failed assert prints its values, and a node holds the whole tree. */
    name: (element: FakeElement) => `${element.nodeName} "${element.getAttribute("aria-label") ?? element.textContent.trim()}"`,
    failRefresh: () => act(async () => endRefresh(new Response("<html>Service Unavailable</html>", { status: 503 }))),
    workRefresh: () => act(async () => endRefresh(Response.json(catalog))),
  };
}

test("Refresh catalog moves focus to the plan menu button, so focus does not drop to <body> while the button is disabled (#162)", async (t) => {
  const { document, button, name } = await shellPage(t, "test/refresh-menu-focus");
  const refresh = button("Refresh catalog");
  const summary = document.querySelector("details summary");
  assert.ok(refresh && summary, "the plan menu has Refresh catalog");
  refresh.focus(); // A keyboard user opens the menu and presses Enter on Refresh catalog. On a button, Enter is a click.
  await act(async () => refresh.click());
  // A browser drops focus from a disabled button to <body>. The fake DOM does not, so the button keeps focus if nothing moves it.
  assert.ok(refresh.hasAttribute("disabled"), "the button is disabled while the refresh runs");
  assert.ok(document.activeElement === summary, `focus is on the plan menu button, not on ${name(document.activeElement)}`);
});

test("after Try again fails again, focus is on the new Try again; a toast that comes while its refresh runs does not take focus (#162)", async (t) => {
  const { catalog, document, app, button, name, failRefresh } = await shellPage(t, "test/refresh-retry-focus");
  const refresh = button("Refresh catalog")!;
  refresh.focus();
  await act(async () => refresh.click());
  await failRefresh();
  await settle(() => Boolean(button("Try again")));
  const tryAgain = button("Try again");
  assert.ok(tryAgain && document.activeElement === tryAgain, `after the first failure, focus is on Try again, not on ${name(document.activeElement)}`);

  // Try again fails again. A keyboard user must be able to press Try again at once, so Dismiss must not take focus (PM L2).
  await act(async () => tryAgain.click());
  await failRefresh();
  await settle(() => Boolean(button("Try again")) && button("Try again") !== tryAgain);
  const again = button("Try again");
  assert.ok(again && again !== tryAgain, "a new toast replaced the first one");
  assert.ok(document.activeElement === again, `after the second failure, focus is on the new Try again, not on ${name(document.activeElement)}`);

  // The user presses Try again and goes on with other work while the refresh runs. The next toast must leave focus there.
  await act(async () => again.click());
  const search = document.querySelector("form input")!;
  search.focus();
  await act(async () => app().setCourseStatus(catalog.courses[0].code, "completed"));
  assert.equal(app().notice?.action?.label, "Undo", "the plan change shows its Undo toast");
  assert.ok(document.activeElement === search, `focus stays in the search box, not on ${name(document.activeElement)}`);
  // The refresh fails while the Undo toast shows. The toast keeps its Undo, and focus stays in the search box (TL M1).
  await failRefresh();
  await settle(() => !app().catalogBusy);
  assert.ok(button("Undo") && !button("Try again"), "the toast keeps its Undo");
  assert.ok(document.activeElement === search, `after the refresh fails, focus stays in the search box, not on ${name(document.activeElement)}`);
});

test("a refresh failure kept under an Undo is a warning in the alert region, names the way to try again, and keeps focus on Undo (#162)", async (t) => {
  const { catalog, document, app, button, name, failRefresh, workRefresh } = await shellPage(t, "test/refresh-undo-warning");
  const roleOf = (element: FakeElement) => {
    let node = element.parentNode as FakeElement | null;
    while (node && !node.getAttribute?.("role")) node = node.parentNode as FakeElement | null;
    return node?.getAttribute("role");
  };
  const code = catalog.courses[0].code;
  await act(async () => { void app().refreshCatalog(); });
  await act(async () => app().setCourseStatus(code, "completed"));
  const undo = button("Undo");
  assert.ok(undo && roleOf(undo) === "status", "the Undo toast is in the polite region");
  undo.focus(); // A keyboard user moves to Undo while the refresh runs.
  await failRefresh();
  await settle(() => !app().catalogBusy);
  // The failure leads the text, so the toast has the warning style, icon and region, as a plain failure toast has (UA M1).
  const kept = button("Undo");
  assert.ok(kept, "the toast keeps its Undo");
  const toast = kept.parentNode as FakeElement;
  assert.deepEqual([toast.getAttribute("class"), roleOf(kept)], ["toast toast-warning", "alert"]);
  assert.equal(toast.querySelector("span")?.textContent, `The catalog did not refresh. The last loaded catalog is still in use. Use Refresh catalog in the Local plan menu to try again. ${code} marked completed. Removed from planned semesters to avoid double counting.`);
  // The toast went to the other region as new buttons. Focus goes with it, not to <body>.
  assert.ok(document.activeElement === kept, `focus is on the Undo button, not on ${name(document.activeElement)}`);

  // The next refresh works. Its message replaces the failure, and the toast goes back to the style and region of the Undo toast.
  await act(async () => { void app().refreshCatalog(); });
  await workRefresh();
  await settle(() => !app().catalogBusy);
  const back = button("Undo");
  assert.ok(back && back !== kept, "the toast keeps its Undo, in the other region");
  assert.deepEqual([(back.parentNode as FakeElement).getAttribute("class"), roleOf(back)], ["toast", "status"]);
  assert.ok(document.activeElement === back, `focus is on the Undo button again, not on ${name(document.activeElement)}`);
  await act(async () => back.click());
  assert.ok(!app().plan.completedCourses.includes(code), "Undo still reverses the plan change");
  assert.equal(app().notice?.message, `${code} is back to its earlier status.`);
});

test("after Undo, focus goes to Dismiss on the toast that confirms it, not to <body>", async (t) => {
  const { catalog, document, app, button, name } = await shellPage(t, "test/undo-focus");
  const code = catalog.courses[0].code;
  await act(async () => app().setCourseStatus(code, "completed"));
  const undo = button("Undo");
  assert.ok(undo, "the plan change shows its Undo toast");
  undo.focus();
  await act(async () => undo.click());
  assert.equal(app().notice?.message, `${code} is back to its earlier status.`);
  // The new toast has no Undo, so the pressed button is gone and focus would drop to <body>.
  const dismiss = [...document.elements()].find((element) => element.getAttribute("aria-label") === "Dismiss notification");
  assert.ok(dismiss && document.activeElement === dismiss, `focus is on Dismiss, not on ${name(document.activeElement)}`);
});

test("Escape in the toast dismisses it, and focus goes back to where it came from, not to <body> (#291)", async (t) => {
  const { catalog, document, app, button, name } = await shellPage(t, "test/toast-escape");
  const search = document.querySelector("form input")!;
  search.focus(); // The student is in the search box.
  await act(async () => app().setCourseStatus(catalog.courses[0].code, "completed"));
  const undo = button("Undo");
  assert.ok(undo, "the plan change shows its Undo toast");
  // A keyboard user moves to Undo. The browser sends focusin with the element that lost focus.
  undo.focus();
  await act(async () => undo.dispatch("focusin", { relatedTarget: search }));
  await act(async () => undo.dispatch("keydown", { key: "Escape" }));
  assert.equal(app().notice, null, "Escape dismisses the toast");
  assert.ok(document.activeElement === search, `focus is back in the search box, not on ${name(document.activeElement)}`);
});

test("Dismiss notification puts focus back where it came from, not on <body> (#291)", async (t) => {
  const { catalog, document, app, button, name } = await shellPage(t, "test/toast-dismiss-focus");
  const search = document.querySelector("form input")!;
  search.focus(); // The student is in the search box.
  await act(async () => app().setCourseStatus(catalog.courses[0].code, "completed"));
  const undo = button("Undo");
  const dismiss = [...document.elements()].find((element) => element.getAttribute("aria-label") === "Dismiss notification");
  assert.ok(undo && dismiss, "the toast has Undo and Dismiss notification");
  // A keyboard user tabs to Undo, then to Dismiss, and presses Enter. On a button, Enter is a click.
  // Each focusin names the element that lost focus. The move inside the toast must not replace the search box.
  undo.focus();
  await act(async () => undo.dispatch("focusin", { relatedTarget: search }));
  dismiss.focus();
  await act(async () => dismiss.dispatch("focusin", { relatedTarget: undo }));
  await act(async () => dismiss.click());
  assert.equal(app().notice, null, "the toast is gone");
  assert.ok(document.activeElement === search, `focus is back in the search box, not on ${name(document.activeElement)}`);
});

test("when focus cannot go back, Escape and Dismiss put it on the page heading, not on <body> (#291)", async (t) => {
  const { catalog, document, app, button, name } = await shellPage(t, "test/toast-heading-focus");
  const heading = document.querySelector("main h1")!;
  const search = document.querySelector("form input")!;
  const dismissButton = () => [...document.elements()].find((element) => element.getAttribute("aria-label") === "Dismiss notification");
  // An earlier toast: focus came from the search box, and Escape put it back there.
  await act(async () => app().setCourseStatus(catalog.courses[0].code, "completed"));
  const first = dismissButton()!;
  first.focus();
  await act(async () => first.dispatch("focusin", { relatedTarget: search }));
  await act(async () => first.dispatch("keydown", { key: "Escape" }));
  assert.ok(document.activeElement === search, `focus is back in the search box, not on ${name(document.activeElement)}`);

  // No element: the confirmed reset removes its button, and the reset toast takes focus itself.
  await act(async () => app().resetPlan());
  const undo = button("Undo");
  assert.ok(undo && document.activeElement === undo, "the reset toast puts focus on Undo");
  await act(async () => undo.click());
  const dismiss = dismissButton();
  assert.ok(dismiss && document.activeElement === dismiss, `after Undo, focus is on Dismiss, not on ${name(document.activeElement)}`);
  await act(async () => dismiss.click());
  // Not the search box: focus came from there for the earlier toast, not for this one.
  assert.ok(document.activeElement === heading, `after Dismiss, focus is on the page heading, not on ${name(document.activeElement)}`);
  // A browser focuses a heading only with a tabindex. -1 keeps the heading out of the Tab order.
  assert.equal(heading.getAttribute("tabindex"), "-1");

  // Gone: focus came from a control that left the page while focus was in the toast.
  const control = document.querySelector("main")!.appendChild(document.createElement("button"));
  await act(async () => app().setCourseStatus(catalog.courses[1].code, "completed"));
  const last = dismissButton()!;
  last.focus();
  await act(async () => last.dispatch("focusin", { relatedTarget: control }));
  control.parentNode!.removeChild(control);
  await act(async () => last.dispatch("keydown", { key: "Escape" }));
  assert.equal(app().notice, null, "Escape dismisses the toast");
  assert.ok(document.activeElement === heading, `after Escape, focus is on the page heading, not on ${name(document.activeElement)}`);
});

test("after Undo, Dismiss puts focus back where it was before the toast, not on the page heading (#291)", async (t) => {
  const { catalog, document, app, button, name } = await shellPage(t, "test/toast-undo-dismiss-focus");
  const search = document.querySelector("form input")!;
  search.focus(); // The student is in the search box.
  await act(async () => app().setCourseStatus(catalog.courses[0].code, "completed"));
  const undo = button("Undo")!;
  // A keyboard user tabs to Undo and presses Enter. On a button, Enter is a click.
  undo.focus();
  await act(async () => undo.dispatch("focusin", { relatedTarget: search }));
  await act(async () => undo.click());
  const dismiss = [...document.elements()].find((element) => element.getAttribute("aria-label") === "Dismiss notification");
  assert.ok(dismiss && document.activeElement === dismiss, `after Undo, focus is on Dismiss, not on ${name(document.activeElement)}`);
  // Undo left the page, so the browser sends a focusin that names no element. It must not replace the search box.
  await act(async () => dismiss.dispatch("focusin", { relatedTarget: null }));
  await act(async () => dismiss.click());
  assert.equal(app().notice, null, "the toast is gone");
  assert.ok(document.activeElement === search, `focus is back in the search box, not on ${name(document.activeElement)}`);
});

test("after focus leaves the toast for the page, Escape does not send it back to an old place (review 2026-12-23 0131, CR305-1)", async (t) => {
  const { catalog, document, app, button, name } = await shellPage(t, "test/toast-stale-came-from");
  const heading = document.querySelector("main h1")!;
  const search = document.querySelector("form input")!;
  const board = document.querySelector("main")!.appendChild(document.createElement("button"));
  search.focus(); // The student is in the search box.
  await act(async () => app().setCourseStatus(catalog.courses[0].code, "completed"));
  const undo = button("Undo")!;
  // A keyboard user tabs to Undo, then tabs out to the board. The Undo toast stays.
  undo.focus();
  await act(async () => undo.dispatch("focusin", { relatedTarget: search }));
  board.focus();
  await act(async () => undo.dispatch("focusout", { relatedTarget: board }));
  // Later the confirmed reset removes its button, and the reset toast takes focus itself: focusin names no element.
  await act(async () => app().resetPlan());
  const resetUndo = button("Undo")!;
  assert.ok(document.activeElement === resetUndo, "the reset toast puts focus on Undo");
  await act(async () => resetUndo.dispatch("focusin", { relatedTarget: null }));
  await act(async () => resetUndo.dispatch("keydown", { key: "Escape" }));
  assert.equal(app().notice, null, "Escape dismisses the toast");
  // Not the search box: focus left the toast for the board long ago, so that place is out of date.
  assert.ok(document.activeElement === heading, `after Escape, focus is on the page heading, not on ${name(document.activeElement)}`);
});

test("a click on Dismiss that does not focus it leaves focus where it is (#291)", async (t) => {
  const { catalog, document, app, name } = await shellPage(t, "test/toast-dismiss-no-focus");
  const search = document.querySelector("form input")!;
  search.focus(); // The student is in the search box.
  await act(async () => app().setCourseStatus(catalog.courses[0].code, "completed"));
  const dismiss = [...document.elements()].find((element) => element.getAttribute("aria-label") === "Dismiss notification");
  assert.ok(dismiss, "the toast has Dismiss notification");
  // Safari does not focus a button on a click or a tap. Focus did not come into the toast, so the toast must not move it.
  await act(async () => dismiss.click());
  assert.equal(app().notice, null, "the toast is gone");
  assert.ok(document.activeElement === search, `focus stays in the search box, not on ${name(document.activeElement)}`);
});

test("a click or a tap on Dismiss that focuses it puts focus back where it came from, and never on the page heading (#303)", async (t) => {
  const { catalog, document, app, name } = await shellPage(t, "test/toast-dismiss-pointer");
  const heading = document.querySelector("main h1")!;
  const search = document.querySelector("form input")!;
  const dismissButton = () => [...document.elements()].find((element) => element.getAttribute("aria-label") === "Dismiss notification");
  // Before the press, focus is in the search box, or on <body> (a click on Mark completed took its card off the board, #304).
  for (const [index, cameFrom] of [search, null].entries()) {
    cameFrom?.focus();
    await act(async () => app().setCourseStatus(catalog.courses[index].code, "completed"));
    const dismiss = dismissButton();
    assert.ok(dismiss, "the toast has Dismiss notification");
    // Chrome, Edge, Firefox on Windows and Linux, and Android focus a button on a click or a tap. The focusin names the element that lost focus.
    dismiss.focus();
    await act(async () => dismiss.dispatch("focusin", { relatedTarget: cameFrom }));
    // A click or a tap has the click count 1 or more. A press of Enter or Space has 0.
    await act(async () => dismiss.dispatch("click", { detail: 1 }));
    assert.equal(app().notice, null, "the toast is gone");
    // Back in the search box, the student can type on (#291 review, probe P3). With no place to go back to, the pressed button
    // left the page, so focus is on <body>, as the browser puts it. A move to the heading sends the next Tab to the top of the page.
    const where = (element: FakeElement) => element === document.body ? "<body>" : name(element);
    const want = cameFrom ?? document.body;
    assert.ok(document.activeElement === want, `focus came from ${where(want)}: after a click on Dismiss, it is on ${where(document.activeElement)}, not on ${where(want)}`);
  }
  assert.equal(heading.getAttribute("tabindex"), null, "the page heading did not get a tabindex, so the toast did not focus it");
});

test("on a scrolled page, the page heading that gets focus after Escape or Enter on Dismiss scrolls into view (#303)", async (t) => {
  const { document, app, button, name } = await shellPage(t, "test/toast-heading-scroll");
  const heading = document.querySelector("main h1")!;
  const footer = document.querySelector("footer")!;
  const dismissButton = () => [...document.elements()].find((element) => element.getAttribute("aria-label") === "Dismiss notification")!;
  for (const how of ["Escape", "Enter on Dismiss"]) {
    // The confirmed reset removes its button, and the reset toast takes focus itself: focus has no place to go back to.
    await act(async () => app().resetPlan());
    const undo = button("Undo")!;
    assert.ok(document.activeElement === undo, "the reset toast puts focus on Undo");
    await act(async () => undo.dispatch("focusin", { relatedTarget: null }));
    // A keyboard user can tab from Undo to Dismiss. A move inside the toast does not give focus a place to go back to.
    const target = how === "Escape" ? undo : dismissButton();
    if (target !== undo) {
      target.focus();
      await act(async () => target.dispatch("focusin", { relatedTarget: undo }));
    }
    // The student scrolled down to the end of the page. The toast is fixed to the viewport, so it shows there, and the heading is off screen.
    document.scrolledIntoView = footer;
    // Enter on a button is a click with the click count 0.
    await act(async () => how === "Escape" ? target.dispatch("keydown", { key: "Escape" }) : target.dispatch("click", { detail: 0 }));
    assert.equal(app().notice, null, `${how} dismisses the toast`);
    assert.ok(document.activeElement === heading, `after ${how}, focus is on the page heading, not on ${name(document.activeElement)}`);
    const shown = document.scrolledIntoView ? name(document.scrolledIntoView) : "nothing";
    assert.ok(document.scrolledIntoView === heading, `after ${how}, the page heading must scroll into view, so its focus shows; the page shows ${shown}`);
  }
});

test("Escape in the toast prevents its default, so an open dialog does not close too (#291)", async (t) => {
  const { catalog, document, app, button } = await shellPage(t, "test/toast-escape-default");
  await act(async () => app().setCourseStatus(catalog.courses[0].code, "completed"));
  const undo = button("Undo")!;
  undo.focus();
  // A modal dialog closes on an Escape keydown that nothing prevented. The fake DOM has no dialog, so check the event itself.
  let escape: { defaultPrevented: boolean } | undefined;
  document.addEventListener("keydown", (event) => { escape = event as { defaultPrevented: boolean }; });
  await act(async () => undo.dispatch("keydown", { key: "Escape" }));
  assert.equal(app().notice, null, "Escape dismisses the toast");
  assert.equal(escape?.defaultPrevented, true, "the toast calls preventDefault on Escape");
});
