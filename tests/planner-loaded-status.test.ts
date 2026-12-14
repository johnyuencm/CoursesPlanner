// When the board lands, a screen reader hears it once (#153). A fast load shows and says nothing (#212).
// React's client renderer runs the real provider and the planner board.
import { strict as assert } from "node:assert";
import test, { type TestContext } from "node:test";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

import { AppProvider } from "../components/app-provider";
import PlannerBoard from "../components/planner-board";
import { readProgramCatalog } from "../lib/program-catalog";
import { createFakeDom, FakeElement } from "./fake-dom";

/** Real time passes. The loading state shows only after a short delay, about 300 ms (#212). */
const wait = (ms: number) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

/**
 * Mounts the board while the catalog loads. Each catalog request stays open until the test calls `answer` or `fail`.
 * The provider keeps one loaded catalog per tab (app-provider.tsx), so each test uses its own catalog key.
 * `timers` replaces the window timers that the board reads.
 */
async function mountBoard(t: TestContext, catalogKey: string, timers?: Pick<typeof globalThis, "setTimeout" | "clearTimeout">) {
  const catalog = await readProgramCatalog("northeastern/computer-science-mscs-976b977119");
  const { document, window } = createFakeDom();
  Object.assign(window, timers);
  // fetch is the system boundary.
  let answer: () => void = () => {};
  let fail: () => void = () => {};
  const response = { ok: true, headers: { get: () => null }, json: async () => catalog };
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, self: globals.self, document: globals.document, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(globals, { window, self: window, document, IS_REACT_ACT_ENVIRONMENT: true, fetch: () => new Promise((resolve, reject) => { answer = () => resolve(response); fail = () => reject(new TypeError("Failed to fetch")); }) });

  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  // Unmount before the globals go back, also after a failed assert, so no effect runs against a restored document (review 2026-12-14 0131).
  t.after(async () => { await act(async () => root.unmount()); Object.assign(globals, saved); });
  // The board calls useRouter(), which needs a mounted app router. Nothing here navigates.
  const page = createElement(AppProvider, { catalogKey, children: createElement("main", null, createElement(PlannerBoard)) });
  await act(async () => root.render(createElement(AppRouterContext.Provider, { value: {} as never }, page)));

  const regions = () => [...document.elements()].filter((element) => element.getAttribute("role") === "status");
  // A status region with text speaks. An empty one stays silent until its text changes (#140).
  const speaking = () => regions().filter((element) => element.textContent !== "");
  const landed = () => [...document.elements()].some((element) => element.getAttribute("class") === "semester-board");
  return { document, root, regions, speaking, landed, answer: () => act(async () => answer()), answerOutsideAct: () => answer(), fail: () => act(async () => fail()) };
}

test("after a slow load, the loading state speaks once the delay ends, and when the board lands, one polite status says so once (#153, #212)", async (t) => {
  const { document, root, regions, speaking, landed, answer } = await mountBoard(t, "test/loaded-status");
  assert.equal(speaking().length, 0, "at first, no status region speaks: the load can still end fast (#212)");
  const beforeDelay = regions();
  await wait(350);
  const whileLoading = speaking();
  assert.equal(whileLoading.length, 1, "after the delay, only one status region speaks (#140)");
  assert.ok(whileLoading[0].textContent.includes("Loading the course map"), "the one region that speaks is the loading state");
  // Compare nodes with ===: a failed assert prints its values, and a node holds the whole tree.
  assert.ok(beforeDelay.some((element) => element === whileLoading[0]), "the loading state region was in the page, silent, before its text came, so a screen reader hears the text");
  const beforeLoad = regions();

  await answer();
  assert.ok(landed(), "the board lands");
  assert.deepEqual(speaking().map((element) => element.textContent), ["Course map loaded."], "one status region says that the board loaded");
  const loaded = speaking()[0];
  assert.ok(beforeLoad.some((element) => element === loaded), "the region was in the page, silent, before its text changed, so a screen reader hears the change");

  // A later render: the user adds a semester. The region keeps the same text node, so its DOM does not change and nothing is said again.
  const text = loaded.firstChild;
  const columns = () => [...document.elements()].filter((element) => element.getAttribute("class")?.startsWith("semester-column")).length;
  const before = columns();
  const addSemester = [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent.includes("Add semester"));
  assert.ok(addSemester, "the board offers Add semester");
  await act(async () => addSemester.click());
  assert.equal(columns(), before + 1, "the board renders again with one more semester");
  assert.ok(document.contains(loaded) && loaded.firstChild === text, "the region keeps its text node, so the message does not repeat");
  assert.deepEqual(speaking().map((element) => element.textContent), ["Course map loaded."], "still only that status region has text");

  // A page change mounts a new board under the same provider (app-shell keys the route view by path). The catalog did not load again, so nothing is said.
  const again = createElement(AppProvider, { catalogKey: "test/loaded-status", children: createElement("main", { key: "next-visit" }, createElement(PlannerBoard)) });
  await act(async () => root.render(createElement(AppRouterContext.Provider, { value: {} as never }, again)));
  assert.ok(!document.contains(loaded), "the page change mounts a new board");
  assert.ok(regions().length > 0 && speaking().length === 0, "the new board has the region, and it is silent");
  await wait(350);
  assert.equal(speaking().length, 0, "the new board stays silent after the delay too");
  await act(async () => root.unmount());
});

test("a load that ends within the delay shows and says nothing, also when the board lands (#212)", async (t) => {
  // Real window timers, with a record. The first timer is the loading delay. A link sets a short timer later.
  const started: unknown[] = [];
  const stopped = new Set<unknown>();
  const timers = {
    setTimeout: (run: () => void, ms: number) => { const timer = setTimeout(run, ms); started.push(timer); return timer; },
    clearTimeout: (timer: ReturnType<typeof setTimeout>) => { stopped.add(timer); clearTimeout(timer); },
  } as unknown as Pick<typeof globalThis, "setTimeout" | "clearTimeout">;
  const { document, root, speaking, landed, answer } = await mountBoard(t, "test/loaded-status/fast-load", timers);
  // About 150 ms: the fast load that the issue measured (390 px, no network delay).
  await wait(150);
  assert.ok(!landed(), "the board still waits for the catalog");
  assert.ok(!document.body.textContent.includes("Loading the course map"), "the loading state does not show yet");
  assert.equal(speaking().length, 0, "no status region speaks while the load can still end fast");

  await answer();
  assert.ok(landed(), "the board lands");
  assert.ok(started.length > 0 && stopped.has(started[0]), "the board stops the delay timer when it lands, so no stray timer fires later");
  // "Course map loaded." closes the message that the loading state opens. With no loading state, it is noise.
  assert.equal(speaking().length, 0, "the board lands with no message, because the user heard no loading state");
  await wait(350);
  assert.equal(speaking().length, 0, "nothing speaks after the delay either");
  await act(async () => root.unmount());
});

test("after a failed load, Try again shows the loading state at once, and the board says that it loaded (#145, #212)", async (t) => {
  // The provider sends the raw error to the console (#145). Keep the test output clean.
  t.mock.method(console, "error", () => {});
  const { document, root, speaking, landed, answer, fail } = await mountBoard(t, "test/loaded-status/failed-load");
  await fail();
  const alerts = () => [...document.elements()].filter((element) => element.getAttribute("role") === "alert" && element.textContent !== "");
  assert.ok(alerts().length === 1 && alerts()[0].textContent.includes("The course catalog did not load"), "one alert speaks: the failure card");
  // The user reads the alert. The board still waits for the catalog, so the delay ends (#212).
  await wait(350);
  assert.equal(speaking().length, 0, "after the delay, still no status region speaks");

  const tryAgain = [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent.includes("Try again"));
  assert.ok(tryAgain, "the failure card offers Try again");
  await act(async () => tryAgain.click());
  // A new loading state mounts in place of the failure card. It reads the board clock, so it does not wait again.
  const whileLoading = speaking();
  assert.equal(whileLoading.length, 1, "after Try again, the loading state shows at once, and only one status region speaks (#140)");
  assert.ok(whileLoading[0].textContent.includes("Loading the course map"), "the one region that speaks is the loading state");

  await answer();
  assert.ok(landed(), "the board lands");
  assert.deepEqual(speaking().map((element) => element.textContent), ["Course map loaded."], "one status region says that the board loaded");
  await act(async () => root.unmount());
});

test("a load that ends in the same render as the delay shows and says nothing (#212)", async (t) => {
  // A long task (on a slow phone) can hold the delay past its time. Then React can render the end of the delay and the catalog together.
  // The board replaces the loading state in that render, so the loading text never shows. Here the test holds the delay and ends it there.
  let endDelay = () => {};
  const timers = { setTimeout: (end: () => void) => { endDelay = end; return 0; }, clearTimeout: () => {} } as unknown as Pick<typeof globalThis, "setTimeout" | "clearTimeout">;
  const { document, root, speaking, landed, answerOutsideAct } = await mountBoard(t, "test/loaded-status/one-render", timers);
  let loadingShowed = false;
  const insertBefore = FakeElement.prototype.insertBefore;
  t.after(() => { FakeElement.prototype.insertBefore = insertBefore; });
  FakeElement.prototype.insertBefore = function (this: FakeElement, ...args: Parameters<typeof insertBefore>) {
    const node = insertBefore.apply(this, args);
    if (document.body.contains(this) && document.body.textContent.includes("Loading the course map")) loadingShowed = true;
    return node;
  } as typeof insertBefore;

  // From here React's own scheduler runs, as in a browser. In act, React does all its work in one task.
  const globals = globalThis as Record<string, unknown>;
  globals.IS_REACT_ACT_ENVIRONMENT = false;
  endDelay();
  answerOutsideAct();
  await new Promise((resolve) => setTimeout(resolve, 100));
  globals.IS_REACT_ACT_ENVIRONMENT = true;
  assert.ok(landed(), "the board lands");
  assert.ok(!loadingShowed, "the loading text never comes into the page");
  // "Course map loaded." closes the message that the loading state opens. With no loading state, it is noise.
  assert.equal(speaking().length, 0, "the board lands with no message, because the user heard no loading state");
  await act(async () => root.unmount());
});
