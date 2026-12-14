// When the board lands, a screen reader hears it once (#153). React's client renderer runs the real provider and the planner board.
import { strict as assert } from "node:assert";
import test from "node:test";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

import { AppProvider } from "../components/app-provider";
import PlannerBoard from "../components/planner-board";
import { readProgramCatalog } from "../lib/program-catalog";
import { createFakeDom } from "./fake-dom";

test("when the board lands, one polite status says so once, from a region that was in the page before the load ended (#153)", async (t) => {
  const catalog = await readProgramCatalog("northeastern/computer-science-mscs-976b977119");
  const { document, window } = createFakeDom();
  // fetch is the system boundary. The catalog request stays open until the test answers it.
  let answer: () => void = () => {};
  const response = { ok: true, headers: { get: () => null }, json: async () => catalog };
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, self: globals.self, document: globals.document, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(globals, { window, self: window, document, IS_REACT_ACT_ENVIRONMENT: true, fetch: () => new Promise((resolve) => { answer = () => resolve(response); }) });

  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  // Unmount before the globals go back, also after a failed assert, so no effect runs against a restored document (review 2026-12-14 0131).
  t.after(async () => { await act(async () => root.unmount()); Object.assign(globals, saved); });
  // The board calls useRouter(), which needs a mounted app router. Nothing here navigates.
  const page = createElement(AppProvider, { catalogKey: "test/loaded-status", children: createElement("main", null, createElement(PlannerBoard)) });
  await act(async () => root.render(createElement(AppRouterContext.Provider, { value: {} as never }, page)));

  const regions = () => [...document.elements()].filter((element) => element.getAttribute("role") === "status");
  // A status region with text speaks. An empty one stays silent until its text changes (#140).
  const speaking = () => regions().filter((element) => element.textContent !== "");
  const whileLoading = speaking();
  assert.equal(whileLoading.length, 1, "while the catalog loads, only one status region speaks (#140)");
  assert.ok(whileLoading[0].textContent.includes("Loading the course map"), "the one region that speaks is the loading state");
  const beforeLoad = regions();

  await act(async () => answer());
  assert.ok([...document.elements()].some((element) => element.getAttribute("class") === "semester-board"), "the board lands");
  assert.deepEqual(speaking().map((element) => element.textContent), ["Course map loaded."], "one status region says that the board loaded");
  // Compare nodes with ===: a failed assert prints its values, and a node holds the whole tree.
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
  await act(async () => root.unmount());
});
