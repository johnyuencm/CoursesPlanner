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
import { animateLoadingBoxes, createFakeClock, createFakeDom, FakeElement } from "./fake-dom";

/** What the status of the loading state says. The visible heading is not in it, so a screen reader does not read the heading twice (#238). */
const LOADING_SAID = "Reading the official catalog and the plan saved in this browser.";
/** A screen reader can read an element when no element from it up to the document has aria-hidden="true". */
const readable = (element: FakeElement) => {
  for (let node: FakeElement | null = element; node; node = node.parentNode as FakeElement | null) if (node.getAttribute?.("aria-hidden") === "true") return false;
  return true;
};

/**
 * Mounts the board while the catalog loads. Each catalog request stays open until the test calls `answer` or `fail`.
 * The provider keeps one loaded catalog per tab (app-provider.tsx), so each test uses its own catalog key.
 * The window timers that the board reads run on a test clock. `tick` moves it, so no test waits for the loading delay in real time (#226).
 * `animated`: the loading boxes fade in as in a browser (globals.css), so a box that shows can hold the board (#249). Without it the fake DOM has no CSS.
 */
async function mountBoard(t: TestContext, catalogKey: string, animated = false) {
  const catalog = await readProgramCatalog("northeastern/computer-science-mscs-976b977119");
  const { document, window } = createFakeDom();
  const clock = createFakeClock();
  Object.assign(window, { setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout });
  if (animated) animateLoadingBoxes(t, clock);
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
  const loadingBox = () => [...document.elements()].find((element) => element.getAttribute("class") === "empty-state loading-state");
  return { document, root, regions, speaking, landed, loadingBox, clock, tick: (ms: number) => act(async () => clock.tick(ms)), answer: () => act(async () => answer()), answerOutsideAct: () => answer(), fail: () => act(async () => fail()) };
}

test("after a slow load, the loading state speaks once the delay ends, and when the board lands, one polite status says so once (#153, #212)", async (t) => {
  const { document, root, regions, speaking, landed, loadingBox, tick, answer } = await mountBoard(t, "test/loaded-status");
  assert.equal(speaking().length, 0, "at first, no status region speaks: the load can still end fast (#212)");
  // The text is in the page at once, so it can show with slow or no JS. It shows when the fade-in of its box starts (#226).
  const box = loadingBox();
  assert.ok(box && box.textContent.includes("Loading the course map"), "the loading box has its text at once");
  // One delay for the eye and the ear: the status below speaks at 300 ms on the test clock.
  assert.equal(box.style.animationDelay, "300ms", "the loading box fades in after 300 ms");
  const words = () => [...box.elements()].filter((element) => (element.nodeName === "H2" || element.nodeName === "P") && !element.hasAttribute("role"));
  assert.ok(words().length === 2 && words().every((element) => !element.hasAttribute("aria-hidden")), "until the status speaks, a screen reader can read the visible text");
  const beforeDelay = regions();
  await tick(299);
  assert.equal(speaking().length, 0, "1 ms before the delay ends, still no status region speaks");
  await tick(1);
  const whileLoading = speaking();
  assert.equal(whileLoading.length, 1, "after the delay, only one status region speaks (#140)");
  // The box shows now. Its heading stays in the accessibility tree, so heading navigation finds it (#238 U1, WCAG 1.3.1).
  const [heading, detail] = words();
  assert.ok(readable(heading), "while the box shows, a screen reader can read the loading heading");
  // Each text has one readable copy: the heading in the box, the detail in the status.
  assert.equal(whileLoading[0].textContent, LOADING_SAID, "the one region that speaks is the loading state, and it says the detail, not the heading again");
  assert.equal(detail.getAttribute("aria-hidden"), "true", "the status says the detail, so a screen reader does not read the visible detail again");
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
  await tick(300);
  assert.equal(speaking().length, 0, "the new board stays silent after the delay too");
  await act(async () => root.unmount());
});

test("once the loading box shows, it stays at least 500 ms, so a catalog that lands just after the delay does not flash it (#249)", async (t) => {
  const { speaking, landed, loadingBox, tick, answer } = await mountBoard(t, "test/loaded-status/min-show", true);
  // The box fades in at 300 ms. The catalog lands 50 ms later: the faint flash of the issue (Explore at 4x CPU).
  await tick(350);
  await answer();
  assert.ok(!landed(), "the board waits, because the box showed only 50 ms ago");
  assert.ok(loadingBox(), "the loading box stays");
  assert.deepEqual(speaking().map((element) => element.textContent), [LOADING_SAID], "only the loading state speaks: nothing says that the board loaded yet");
  await tick(449);
  assert.ok(!landed(), "1 ms before the box showed for 500 ms, the board still waits");
  await tick(1);
  assert.ok(landed(), "the board lands when the box showed for 500 ms");
  assert.equal(loadingBox(), undefined, "the board replaces the loading box");
  assert.deepEqual(speaking().map((element) => element.textContent), ["Course map loaded."], "one status region says that the board loaded");
});

test("a load that fails after the box shows keeps the box at least 500 ms, then shows the failure card (#249)", async (t) => {
  // The provider sends the raw error to the console (#145). Keep the test output clean.
  t.mock.method(console, "error", () => {});
  const { document, loadingBox, tick, fail } = await mountBoard(t, "test/loaded-status/failed-after-show", true);
  const alerts = () => [...document.elements()].filter((element) => element.getAttribute("role") === "alert" && element.textContent !== "");
  const description = () => document.querySelector("p.page-description")?.textContent;
  await tick(350);
  await fail();
  assert.ok(loadingBox() && alerts().length === 0, "the box stays and no alert speaks yet, because the box showed only 50 ms ago");
  assert.equal(description(), "Your local plan remains available for backup while the catalog loads.", "the heading still says that the catalog loads");
  await tick(449);
  assert.ok(loadingBox() && alerts().length === 0, "1 ms before the box showed for 500 ms, the box still stays");
  await tick(1);
  assert.equal(loadingBox(), undefined, "then the failure card replaces the box");
  assert.ok(alerts().length === 1 && alerts()[0].textContent.includes("The course catalog did not load"), "one alert speaks: the failure card");
  assert.equal(description(), "Your local plan remains available. You can download a backup below.", "the heading says that the plan is still here");
});

test("a load that ends within the delay shows and says nothing, also when the board lands (#212)", async (t) => {
  // The box fades in as in a browser. It did not show yet, so it does not hold the board (#249).
  const { root, speaking, landed, loadingBox, clock, tick, answer } = await mountBoard(t, "test/loaded-status/fast-load", true);
  // The loading delay is the timer due at 300 ms. Pick it by its delay, so another timer (a link sets a short one) cannot take its place (#238 F2).
  const [delay] = [...clock.pending].find(([, timer]) => timer.at === 300) ?? [];
  // The load ends 1 ms before the delay. The issue measured a fast load at about 150 ms (390 px, no network delay).
  await tick(299);
  assert.ok(!landed(), "the board still waits for the catalog");
  assert.equal(loadingBox()?.style.animationDelay, "300ms", "the loading text waits for the fade-in of its box at 300 ms, so it does not show yet (#226)");
  assert.equal(speaking().length, 0, "no status region speaks while the load can still end fast");

  await answer();
  assert.ok(landed(), "the board lands");
  assert.equal(loadingBox(), undefined, "the board replaces the loading box before its fade-in starts, so the text never shows");
  assert.ok(delay !== undefined && !clock.pending.has(delay), "the board stops the delay timer when it lands, so no stray timer fires later");
  // "Course map loaded." closes the message that the loading state opens. With no loading state, it is noise.
  assert.equal(speaking().length, 0, "the board lands with no message, because the user heard no loading state");
  await tick(300);
  assert.equal(speaking().length, 0, "nothing speaks after the delay either");
  await act(async () => root.unmount());
});

test("after a failed load, Try again shows the loading state at once, and the board says that it loaded (#145, #212)", async (t) => {
  // The provider sends the raw error to the console (#145). Keep the test output clean.
  t.mock.method(console, "error", () => {});
  const { document, root, speaking, landed, tick, answer, fail } = await mountBoard(t, "test/loaded-status/failed-load");
  await fail();
  const alerts = () => [...document.elements()].filter((element) => element.getAttribute("role") === "alert" && element.textContent !== "");
  assert.ok(alerts().length === 1 && alerts()[0].textContent.includes("The course catalog did not load"), "one alert speaks: the failure card");
  // The user reads the alert. The board still waits for the catalog, so the delay ends (#212).
  await tick(300);
  assert.equal(speaking().length, 0, "after the delay, still no status region speaks");

  const tryAgain = [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent.includes("Try again"));
  assert.ok(tryAgain, "the failure card offers Try again");
  await act(async () => tryAgain.click());
  // A new loading state mounts in place of the failure card. It reads the board clock, so it does not wait again.
  const whileLoading = speaking();
  assert.equal(whileLoading.length, 1, "after Try again, the loading state shows at once, and only one status region speaks (#140)");
  assert.equal(whileLoading[0].textContent, LOADING_SAID, "the one region that speaks is the loading state");

  await answer();
  assert.ok(landed(), "the board lands");
  assert.deepEqual(speaking().map((element) => element.textContent), ["Course map loaded."], "one status region says that the board loaded");
  await act(async () => root.unmount());
});

test("after Try again, the box shows at once and stays at least 500 ms, also when the catalog answers fast (#249)", async (t) => {
  // The provider sends the raw error to the console (#145). Keep the test output clean.
  t.mock.method(console, "error", () => {});
  const { document, speaking, landed, loadingBox, tick, answer, fail } = await mountBoard(t, "test/loaded-status/fast-retry", true);
  await fail();
  // The user reads the failure card for one second.
  await tick(1000);
  const tryAgain = [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent.includes("Try again"));
  assert.ok(tryAgain, "the failure card offers Try again");
  await act(async () => tryAgain.click());
  assert.ok(loadingBox(), "after Try again, the loading box shows at once");
  // The issue measured a 120 ms answer: the full box showed for about 133 ms, then the board replaced it.
  await tick(120);
  await answer();
  assert.ok(!landed() && loadingBox(), "the board waits, because the box showed only 120 ms ago");
  await tick(379);
  assert.ok(!landed(), "1 ms before the box showed for 500 ms, the board still waits");
  await tick(1);
  assert.ok(landed(), "the board lands 500 ms after Try again");
  assert.deepEqual(speaking().map((element) => element.textContent), ["Course map loaded."], "one status region says that the board loaded");
});

test("after a load that fails once the box showed, Try again keeps the box at least 500 ms, then the board lands (#249, live walk)", async (t) => {
  // The provider sends the raw error to the console (#145). Keep the test output clean.
  t.mock.method(console, "error", () => {});
  const { document, landed, loadingBox, tick, answer, fail } = await mountBoard(t, "test/loaded-status/retry-after-show", true);
  // The box shows at 300 ms. The load fails at 400 ms, so the failure card comes at 800 ms.
  await tick(400);
  await fail();
  // The new box sets `shown` again. React renders the board for it, sees no change, and drops that render. In the live walk, the board then never landed.
  // A browser clock has fractions of a ms, and a browser drops the fraction of a timer delay. The press comes at 1000.5 ms.
  await tick(600.5);
  const tryAgain = [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent.includes("Try again"));
  assert.ok(tryAgain, "the failure card offers Try again");
  await act(async () => tryAgain.click());
  await tick(119.5);
  await answer();
  assert.ok(!landed() && loadingBox(), "the board waits, because the box showed only 119.5 ms ago");
  await tick(380);
  assert.ok(!landed(), "half a ms before the box showed for 500 ms, the board still waits");
  await tick(1);
  assert.ok(landed(), "the board lands once the box showed for 500 ms");
});

test("a box that replaces a box of the same wait keeps the first start time, so it does not replay the fade-in (#238)", async (t) => {
  // The provider sends the raw error to the console (#145). Keep the test output clean.
  t.mock.method(console, "error", () => {});
  const { document, loadingBox, tick, fail } = await mountBoard(t, "test/loaded-status/fade-sync", true);
  const first = loadingBox();
  assert.ok(first, "the first loading box shows");
  const [{ startTime }] = first.getAnimations();
  await fail();
  await tick(1000);
  const tryAgain = [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent.includes("Try again"));
  assert.ok(tryAgain, "the failure card offers Try again");
  await act(async () => tryAgain.click());
  const box = loadingBox();
  assert.ok(box && box !== first, "after Try again, a new loading box shows");
  assert.equal(box.getAnimations()[0].startTime, startTime, "the new box uses the start time of the first box, so it shows at once and does not fade in again");
});

test("a load that ends in the same render as the delay says nothing (#212)", async (t) => {
  // A long task (on a slow phone) can hold the delay past its time. Then React can render the end of the delay and the catalog together.
  // The board replaces the loading state in that render, so its status never says the loading text. Here the test ends the delay just before the catalog answers.
  // The visible text follows its own CSS fade-in, which a long task does not hold (#226). The board can come after it, so this test checks only the status.
  const { document, root, speaking, landed, clock, answerOutsideAct } = await mountBoard(t, "test/loaded-status/one-render");
  let loadingSaid = false;
  const insertBefore = FakeElement.prototype.insertBefore;
  t.after(() => { FakeElement.prototype.insertBefore = insertBefore; });
  FakeElement.prototype.insertBefore = function (this: FakeElement, ...args: Parameters<typeof insertBefore>) {
    const node = insertBefore.apply(this, args);
    if (document.body.contains(this) && speaking().some((element) => element.textContent.includes(LOADING_SAID))) loadingSaid = true;
    return node;
  } as typeof insertBefore;

  // From here React's own scheduler runs, as in a browser. In act, React does all its work in one task.
  const globals = globalThis as Record<string, unknown>;
  globals.IS_REACT_ACT_ENVIRONMENT = false;
  clock.tick(300);
  answerOutsideAct();
  await new Promise((resolve) => setTimeout(resolve, 100));
  globals.IS_REACT_ACT_ENVIRONMENT = true;
  assert.ok(landed(), "the board lands");
  assert.ok(!loadingSaid, "the loading text never comes into a status region");
  // "Course map loaded." closes the message that the loading state opens. With no loading state, it is noise.
  assert.equal(speaking().length, 0, "the board lands with no message, because the user heard no loading state");
  await act(async () => root.unmount());
});

test("while the box holds after the load, the backup panel says the same: the catalog loads (#331, TL327-2)", async (t) => {
  const { document, landed, tick, answer } = await mountBoard(t, "test/loaded-status/held-backup", true);
  const panel = () => document.body.textContent;
  await tick(350);
  await answer();
  assert.ok(!landed(), "the board waits, because the box showed only 50 ms ago");
  assert.ok(panel().includes("Wait for the catalog to finish loading before restoring."), "the backup panel says that the catalog loads, as the box does");
  await tick(450);
  assert.ok(landed() && !panel().includes("Wait for the catalog"), "then the board and its backup panel show the loaded state");
});

test("while the box holds after a failed load, the backup panel does not show the outage yet (#331, TL327-2)", async (t) => {
  // The provider sends the raw error to the console (#145). Keep the test output clean.
  t.mock.method(console, "error", () => {});
  const { document, tick, fail } = await mountBoard(t, "test/loaded-status/held-backup-outage", true);
  const outage = () => [...document.elements()].some((element) => element.getAttribute("class")?.includes("planner-backup-outage"));
  await tick(350);
  await fail();
  assert.ok(!outage(), "the box stays, so the panel does not show the outage reason");
  await tick(450);
  assert.ok(outage(), "with the failure card, the panel shows the outage");
});

test("a box that shows before the status clock ends also says its text, when it holds (#331, UA327-2)", async (t) => {
  // A slow phone: the page hydrates after the box of the server HTML started its fade-in. So the box shows before the 300 ms of the status clock.
  // Here it shows at 50 ms on the test clock.
  const { speaking, landed, loadingBox, tick, answer } = await mountBoard(t, "test/loaded-status/held-silent", true);
  loadingBox()!.getAnimations()[0].startTime = -250;
  await tick(50);
  await answer();
  assert.ok(!landed() && loadingBox(), "the box holds the board");
  assert.deepEqual(speaking().map((element) => element.textContent), [LOADING_SAID], "the box shows, so its status says its text");
  await tick(500);
  assert.ok(landed(), "the board lands when the box showed for 500 ms");
  assert.deepEqual(speaking().map((element) => element.textContent), ["Course map loaded."], "and one status region says that the board loaded");
});

test("a box whose fade-in did not start yet holds nothing (#331, TL327-3)", async (t) => {
  // A browser gives a new animation no start time until its first frame.
  const { speaking, landed, loadingBox, tick, answer } = await mountBoard(t, "test/loaded-status/pending-start", true);
  loadingBox()!.getAnimations()[0].startTime = null;
  await tick(100);
  await answer();
  assert.ok(landed(), "the box did not show, so the board lands at once (#212)");
  assert.equal(speaking().length, 0, "and nothing is said");
});
