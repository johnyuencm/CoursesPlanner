// After "Set as target" on a course card, a keyboard user keeps focus on the card (#243). React's client renderer runs the real provider and the card.
// A screen reader also hears the new target, and Current target says where to change it (#247). Those tests run the program shell too.
// A keyboard user who tabs through an unchanged semester name keeps the Undo of Mark completed (#285).
// Escape in a semester name cancels the edit and keeps the Undo. Enter still saves a new name (#298).
// A keyboard press on Mark completed, Mark waived or Remove takes the card off the board. Focus then goes to Add course of that term (#304).
// A mouse click or a tap moves no focus, because the focus move scrolls the page (#304 review UA307-1).
// On Paths, Set as target replaces the Undo of Restore all defaults: that Undo is not a plan change, and leaving Paths clears it (#290).
// "Review plan checks" (Map) and "Review audit" (Audit) focus the issue rail heading and center it, so the first issue shows (#336).
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { act, createElement, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

import { AppProvider } from "../components/app-provider";
import { AppShell } from "../components/app-shell";
import { CourseCard } from "../components/course-card";
import { PathwaysWorkspace } from "../components/pathways-workspace";
import PlannerBoard from "../components/planner-board";
import { TargetPathCard } from "../components/target-path";
import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";
import { savePlan } from "../lib/plan";
import { readProgramCatalog } from "../lib/program-catalog";
import type { Catalog, StudentPlan } from "../lib/types";
import { createFakeDom, FakeElement } from "./fake-dom";
import { MAP_KEY } from "./page-text";

/**
 * Mounts `children` in the program shell, as the program layout does: the shell has the My Target field and the toast.
 * fetch is the system boundary. With `catalog`, the catalog request answers with it. Without, it stays open.
 * Each test uses its own catalog key: the provider keeps one catalog per key.
 * With `plan`, browser storage holds that plan before the shell mounts, as after an earlier visit.
 */
async function mountShell(t: TestContext, catalogKey: string, children: ReactNode, catalog?: Catalog, plan?: StudentPlan) {
  const { document, window } = createFakeDom();
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, self: globals.self, document: globals.document, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  const response = { ok: true, headers: { get: () => null }, json: async () => catalog };
  Object.assign(globals, { window, self: globalThis, document, IS_REACT_ACT_ENVIRONMENT: true, fetch: () => (catalog ? Promise.resolve(response) : new Promise(() => {})) });
  if (plan) savePlan(window.localStorage, plan, catalogKey);
  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  t.after(async () => {
    await act(async () => root.unmount());
    Object.assign(globals, saved);
  });
  const shell = createElement(AppShell, { university: "Northeastern University", program: "Computer Science, MSCS", shortName: "MSCS", children });
  await act(async () => root.render(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(AppProvider, { catalogKey, children: shell }))));
  // The provider reads the answer over a few promise steps. A timer runs after all of them.
  if (catalog) await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  const button =(label: string) => [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent.trim() === label);
  // The text of each status region that has text. The toast is a polite status region: a screen reader says its text when it changes.
  const said = () => [...document.elements()].filter((element) => element.getAttribute("role") === "status" && element.textContent !== "").map((element) => element.textContent);
  const labelled = (label: string) => [...document.elements()].find((element) => element.getAttribute("aria-label") === label);
  // The message of the toast, and its Undo button when it has one.
  const toast = () => {
    const region = [...document.elements()].find((element) => element.getAttribute("class") === "announcement");
    const parts = region ? [...region.elements()] : [];
    return { message: parts.find((element) => element.nodeName === "SPAN")?.textContent ?? "", undo: parts.find((element) => element.nodeName === "BUTTON" && element.textContent === "Undo") };
  };
  return { document, button, said, labelled, toast };
}

const cs5010 = async () => {
  const course = (await readProgramCatalog(DEFAULT_CATALOG_KEY)).courses.find((item) => item.code === "CS 5010");
  assert.ok(course, "the packaged catalog has CS 5010");
  return course;
};

const MARKED = "CS 5010 marked completed. Removed from planned semesters to avoid double counting.";

/**
 * The planner board and the CS 5010 card in the shell, with CS 5010 planned in Fall 2026.
 * The student marks CS 5010 completed on the board. That takes it out of Fall 2026, and the toast offers Undo.
 * A stored plan loads only for a known catalog key. So these tests share the default key: they all answer with the same catalog.
 */
async function markCompleted(t: TestContext) {
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const course = catalog.courses.find((item) => item.code === "CS 5010");
  assert.ok(course, "the packaged catalog has CS 5010");
  const plan: StudentPlan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "CS 5010" }] }] };
  const shell = await mountShell(t, DEFAULT_CATALOG_KEY, [createElement(PlannerBoard, { key: "board" }), createElement(CourseCard, { key: "card", course })], catalog, plan);
  const complete = shell.labelled("Mark CS 5010 completed");
  assert.ok(complete && shell.labelled("Remove CS 5010 from Fall 2026"), "the board shows CS 5010 in Fall 2026");
  await act(async () => complete.click());
  assert.equal(shell.toast().message, MARKED, "the toast says what Mark completed did");
  assert.ok(shell.toast().undo, "the toast offers Undo");
  assert.ok(!shell.labelled("Remove CS 5010 from Fall 2026"), "CS 5010 is no longer in Fall 2026");
  return shell;
}

test("after Set as target on a course card, focus stays on the same control, which now says Current target and cannot be pressed (#243)", async (t) => {
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const course = catalog.courses.find((item) => item.code === "CS 5010");
  assert.ok(course, "the packaged catalog has CS 5010");
  const { document, window } = createFakeDom();
  const globals = globalThis as Record<string, unknown>;
  const saved = { window: globals.window, self: globals.self, document: globals.document, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  // fetch is the system boundary. The card does not use the catalog request, so it stays open.
  // `self`: the Link that Node loads waits for requestIdleCallback, and its polyfill calls self.setTimeout.
  Object.assign(globals, { window, self: globalThis, document, IS_REACT_ACT_ENVIRONMENT: true, fetch: () => new Promise(() => {}) });
  const root = createRoot(document.body.appendChild(document.createElement("div")) as unknown as Element);
  // Unmount first, then give the globals back: React reads the window while it unmounts.
  t.after(async () => {
    await act(async () => root.unmount());
    Object.assign(globals, saved);
  });
  // The card links (next/link) need a mounted app router. Nothing here navigates.
  const page = createElement(AppProvider, { catalogKey: "test/set-target-focus", children: createElement("main", null, createElement(CourseCard, { course })) });
  await act(async () => root.render(createElement(AppRouterContext.Provider, { value: {} as never }, page)));

  const card = [...document.elements()].find((element) => element.nodeName === "ARTICLE");
  const control = [...document.elements()].find((element) => element.nodeName === "BUTTON" && element.textContent.trim() === "Set as target");
  assert.ok(card && control, "the card footer offers Set as target");
  control.focus(); // A keyboard user tabs to Set as target and presses Enter. On a button, Enter is a click.
  await act(async () => control.click());

  const focused = document.activeElement;
  // Compare nodes with ===: a failed assert prints its values, and a node holds the whole tree.
  assert.ok(focused !== document.body && card.contains(focused), `focus stays on the card, not on ${focused.nodeName}`);
  assert.ok(focused === control, `focus stays on the control that was pressed, not on ${focused.nodeName} "${focused.textContent.trim()}"`);
  assert.equal(control.textContent.trim(), "Current target", "the control now says Current target");
  // A plain button would tell a screen reader that a press does something. This one says that it is unavailable.
  assert.equal(control.getAttribute("aria-disabled"), "true", "a screen reader hears that Current target cannot be pressed");
  // A real browser drops focus from a `disabled` button. The fake DOM does not, so check the attribute.
  assert.equal(control.getAttribute("disabled"), null, "the control is not disabled, so focus can stay on it");
  // A second press must do nothing: the target stays and the control keeps its state.
  await act(async () => control.click());
  assert.equal(control.textContent.trim(), "Current target", "a second press keeps Current target");
  assert.equal(control.getAttribute("aria-disabled"), "true", "a second press keeps the control unavailable");
});

test("Current target shows no press or hover effect, also on a keyboard press (review 2026-12-17 0131)", () => {
  // Space on a focused button makes it :active with no :hover. `.button:active:not(:disabled)` (0,3,0) then beat the 0,2,0 reset and scaled it to 0.97.
  const css = readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");
  const [rule] = css.match(/^\.target-button\[aria-disabled="true"\][^{]*\{[^}]*\}/m) ?? [];
  assert.ok(rule, "globals.css has the Current target rule");
  const selectors = rule.slice(0, rule.indexOf("{")).split(",").map((selector) => selector.trim());
  for (const state of [":hover", ":active"]) assert.ok(selectors.includes(`.target-button[aria-disabled="true"]${state}`), `the rule covers ${state}`);
  assert.match(rule, /transform: none;/, "no press scale");
  assert.match(rule, /opacity: 1;/, "no hover fade from .button:hover");
});

test("after Set as target, a screen reader hears that the course is now the target (#247)", async (t) => {
  const { button, said } = await mountShell(t, "test/set-target-announce", createElement(CourseCard, { course: await cs5010() }));
  const control = button("Set as target");
  assert.ok(control, "the card footer offers Set as target");
  assert.deepEqual(said(), [], "before the press, no status region speaks");
  await act(async () => control.click());
  // The name of the focused button changes too, but some screen readers do not say a name change.
  assert.deepEqual(said(), ["CS 5010 is your target."], "after the press, the toast says the new target");
});

test("Current target tells a screen reader where to change the target (#247)", async (t) => {
  const { document, button } = await mountShell(t, "test/current-target-hint", createElement(CourseCard, { course: await cs5010() }));
  const control = button("Set as target");
  assert.ok(control, "the card footer offers Set as target");
  assert.equal(control.getAttribute("aria-describedby"), null, "Set as target has no hint");
  await act(async () => control.click());
  // Without the hint, a screen reader says only "Current target, unavailable". A student can hear that as "not offered" (UA-L1).
  const hints = (control.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean).map((id) => document.getElementById(id));
  assert.equal(hints.map((hint) => hint?.textContent).join(" "), "Change it in My Target at the top.", "the description of Current target points to the My Target field");
  // Hidden text is still a description, but it is not page text: a screen reader does not read it a second time, and the page does not change.
  assert.ok(hints.every((hint) => hint?.hasAttribute("hidden")), "the hint is hidden page text");
});

test("after Clear target, a screen reader hears that the course is no longer the target (#247)", async (t) => {
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const course = catalog.courses.find((item) => item.code === "CS 5010");
  assert.ok(course, "the packaged catalog has CS 5010");
  // The path card has Clear target, on Plan and on Explore. It needs the catalog.
  const { button, said } = await mountShell(t, "test/clear-target-announce", [createElement(CourseCard, { key: "card", course }), createElement(TargetPathCard, { key: "path" })], catalog);
  const set = button("Set as target");
  assert.ok(set, "the card footer offers Set as target");
  await act(async () => set.click());
  const clear = button("Clear target");
  assert.ok(clear, "with a target, the path card offers Clear target");
  await act(async () => clear.click());
  // The press removes Clear target from the page, so no focused control says what changed.
  assert.deepEqual(said(), ["CS 5010 is no longer your target."], "after the press, the toast says that CS 5010 is no longer the target");
});

test("the My Target field sets the target with no toast, because the field shows the code (#247 review L2)", async (t) => {
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const course = catalog.courses.find((item) => item.code === "CS 5010");
  assert.ok(course, "the packaged catalog has CS 5010");
  // The field finds the course in the catalog. The card shows if CS 5010 is the target.
  const { document, button, said } = await mountShell(t, "test/target-field-silent", createElement(CourseCard, { course }), catalog);
  const field = [...document.elements()].find((element) => element.nodeName === "INPUT" && element.parentNode?.nodeName === "LABEL" && element.parentNode.textContent.trim() === "My Target");
  assert.ok(field, "the top bar has the My Target field");
  // As in the find test (#233): React watches a field from focusin and reads its value on keyup.
  // A browser input with no type attribute has type "text". The fake DOM has no type property.
  Object.assign(field, { type: "text", attachEvent() {}, detachEvent() {} });
  await act(async () => field.dispatch("focusin"));
  // The student types the code one key at a time. The field sets the target when the text is the full code.
  for (let end = 1; end <= "CS 5010".length; end += 1) {
    await act(async () => {
      Object.assign(field, { value: "CS 5010".slice(0, end) });
      field.dispatch("input");
      field.dispatch("keyup");
    });
  }
  assert.ok(button("Current target"), "the full code sets CS 5010 as the target");
  assert.deepEqual(said(), [], "typing does not speak: the field shows the code, and a screen reader says each key");
  // Enter and blur set the same target again. A toast here would speak a second time.
  await act(async () => field.dispatch("keydown", { key: "Enter" }));
  await act(async () => field.dispatch("focusout"));
  assert.ok(button("Current target"), "CS 5010 stays the target");
  assert.deepEqual(said(), [], "Enter and blur do not speak");
});

test("after Mark completed, Set as target keeps the Undo, and Undo puts the course back in its semester (#247 user advocate M1)", async (t) => {
  const { button, labelled, toast } = await markCompleted(t);
  const set = button("Set as target");
  assert.ok(set, "the card offers Set as target");
  await act(async () => set.click());
  // Only Undo puts the course back in its semester: Clear completion does not. So the target toast must not remove Undo.
  assert.equal(toast().message, `CS 5010 is your target. ${MARKED}`, "the toast says the new target first, then the change that Undo reverses");
  const undo = toast().undo;
  assert.ok(undo, "the toast still offers Undo");
  await act(async () => undo.click());
  assert.ok(labelled("Remove CS 5010 from Fall 2026"), "Undo puts CS 5010 back in Fall 2026");
  assert.equal(toast().message, "CS 5010 is back to its earlier status.", "the toast says what Undo did");
});

test("after Mark completed and Set as target, Clear target keeps the Undo too, and the toast does not stack target sentences (#247 user advocate M1)", async (t) => {
  const { button, labelled, toast } = await markCompleted(t);
  const set = button("Set as target");
  assert.ok(set, "the card offers Set as target");
  await act(async () => set.click());
  const clear = button("Clear target");
  assert.ok(clear, "with a target, the path card on the board offers Clear target");
  await act(async () => clear.click());
  // The target sentence before it is out of date: only the newest one goes in front of the Undo message.
  assert.equal(toast().message, `CS 5010 is no longer your target. ${MARKED}`, "the toast says the target change, then the change that Undo reverses");
  const undo = toast().undo;
  assert.ok(undo, "the toast still offers Undo");
  await act(async () => undo.click());
  assert.ok(labelled("Remove CS 5010 from Fall 2026"), "Undo puts CS 5010 back in Fall 2026");
});

test("a later plan change still withdraws the kept Undo, and the next target message then replaces the toast (#247 user advocate M1)", async (t) => {
  const { document, button, toast } = await markCompleted(t);
  const set = button("Set as target");
  assert.ok(set, "the card offers Set as target");
  await act(async () => set.click());
  assert.ok(toast().undo, "the toast still offers Undo");
  // A later edit with no toast: Fall 2026 becomes a co-op term.
  const type = [...document.elements()].find((element) => element.nodeName === "SELECT" && element.textContent.includes("Internship / co-op"));
  assert.ok(type, "the board offers the semester type");
  Object.assign(type, { value: "coop" });
  await act(async () => type.dispatch("change"));
  assert.ok([...document.elements()].some((element) => element.textContent === "Experience term"), "Fall 2026 is now a co-op term");
  // Undo puts back the whole plan from before Mark completed. Now it would also undo the co-op change.
  // Check with a boolean: a failed assert prints its values, and a node holds the whole tree.
  assert.ok(!toast().undo, "the Undo is withdrawn");
  assert.equal(toast().message, `CS 5010 is your target. ${MARKED}`, "the message stays");
  // With no live Undo, a target message replaces the toast, as any message does.
  const clear = button("Clear target");
  assert.ok(clear, "the path card on the board offers Clear target");
  await act(async () => clear.click());
  assert.equal(toast().message, "CS 5010 is no longer your target.", "the toast says only the target change");
});

test("tabbing through an unchanged semester name keeps the Undo of Mark completed, and Undo still works (#285)", async (t) => {
  const { labelled, toast } = await markCompleted(t);
  const name = labelled("Semester name");
  assert.ok(name, "the board shows the name field of Fall 2026");
  // On /planner, Shift+Tab from Mark completed back to Clear target goes through this field. No key changes the name.
  await act(async () => name.dispatch("focusin"));
  await act(async () => name.dispatch("focusout"));
  assert.equal(toast().message, MARKED, "the toast message stays");
  // Check with a boolean: a failed assert prints its values, and a node holds the whole tree.
  const undo = toast().undo;
  assert.ok(undo, "the toast still offers Undo");
  await act(async () => undo.click());
  assert.ok(labelled("Remove CS 5010 from Fall 2026"), "Undo puts CS 5010 back in Fall 2026");
});

test("a new semester name renames the term, and that plan change withdraws the Undo (#285)", async (t) => {
  const { labelled, toast } = await markCompleted(t);
  const name = labelled("Semester name");
  assert.ok(name, "the board shows the name field of Fall 2026");
  // As in the My Target test: React watches a field from focusin and reads its value on keyup.
  Object.assign(name, { type: "text", attachEvent() {}, detachEvent() {} });
  await act(async () => name.dispatch("focusin"));
  await act(async () => {
    Object.assign(name, { value: "Spring 2027" });
    name.dispatch("keyup");
  });
  await act(async () => name.dispatch("focusout"));
  assert.ok(labelled("Spring 2027"), "the term has the new name");
  // Undo puts back the whole plan from before Mark completed. Now it would also undo the new name.
  assert.ok(!toast().undo, "the Undo is withdrawn");
  assert.equal(toast().message, MARKED, "the message stays");
});

test("a semester name with only added spaces, or a blank one, keeps the old name and the Undo (#285)", async (t) => {
  const { labelled, toast } = await markCompleted(t);
  const name = labelled("Semester name");
  assert.ok(name, "the board shows the name field of Fall 2026");
  // As in the My Target test: React watches a field from focusin and reads its value on keyup.
  Object.assign(name, { type: "text", attachEvent() {}, detachEvent() {} });
  // The name is trimmed, so "  Fall 2026  " is the same name. A blank name is no name.
  for (const typed of ["  Fall 2026  ", "   "]) {
    await act(async () => name.dispatch("focusin"));
    await act(async () => {
      Object.assign(name, { value: typed });
      name.dispatch("keyup");
    });
    await act(async () => name.dispatch("focusout"));
    assert.equal((name as unknown as { value?: unknown }).value, "Fall 2026", `after "${typed}", the field shows the name again`);
    assert.ok(labelled("Fall 2026"), `after "${typed}", the term keeps its name`);
    assert.ok(toast().undo, `after "${typed}", the toast still offers Undo`);
  }
});

test("Escape after a new semester name keeps the old name and the Undo, and focus stays on the field (#298)", async (t) => {
  const { document, labelled, toast } = await markCompleted(t);
  const name = labelled("Semester name");
  assert.ok(name, "the board shows the name field of Fall 2026");
  // As in the My Target test: React watches a field from focusin and reads its value on keyup.
  // React also reads the selection of the focused field on each key. A browser text field has one.
  Object.assign(name, { type: "text", selectionStart: 0, selectionEnd: 0, attachEvent() {}, detachEvent() {} });
  name.focus(); // A keyboard user tabs to the field.
  await act(async () => name.dispatch("focusin"));
  await act(async () => {
    Object.assign(name, { value: "Spring 2027" });
    name.dispatch("keyup");
  });
  // Escape cancels the edit. Before #298, Escape blurred the field, and the blur saved the typed name.
  await act(async () => name.dispatch("keydown", { key: "Escape" }));
  assert.ok(labelled("Fall 2026") && !labelled("Spring 2027"), "the term keeps its name");
  assert.ok(toast().undo, "the toast still offers Undo");
  // Compare nodes with ===: a failed assert prints its values, and a node holds the whole tree.
  assert.ok(document.activeElement === name, `focus stays on the field, not on ${document.activeElement.nodeName}`);
  // shortcut: the fake input has no value tracker, so React reads each key, also Escape, as new text and puts the typed name back in the field.
  // A browser does not. The live proof checks the field text and Tab after Escape. Add those checks here when the fake DOM tracks values.
});

test("Enter still saves a new semester name, and that plan change withdraws the Undo (#298)", async (t) => {
  const { labelled, toast } = await markCompleted(t);
  const name = labelled("Semester name");
  assert.ok(name, "the board shows the name field of Fall 2026");
  Object.assign(name, { type: "text", selectionStart: 0, selectionEnd: 0, attachEvent() {}, detachEvent() {} });
  name.focus();
  await act(async () => name.dispatch("focusin"));
  await act(async () => {
    Object.assign(name, { value: "Spring 2027" });
    name.dispatch("keyup");
  });
  // Enter blurs the field, and the blur saves the name.
  await act(async () => name.dispatch("keydown", { key: "Enter" }));
  assert.ok(labelled("Spring 2027"), "the term has the new name");
  assert.ok(!toast().undo, "the Undo is withdrawn");
});

// CS 5010 is in the second term, so a fix that focuses the first Add course on the page fails (#304 review TLPM307-1).
for (const action of ["Mark CS 5010 completed", "Mark CS 5010 waived", "Remove CS 5010 from Spring 2027"]) {
  test(`a keyboard press on "${action}" moves focus to Add course of the same term, not to the body (#304)`, async (t) => {
    const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
    const plan: StudentPlan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [] }, { id: "spring", name: "Spring 2027", type: "academic", courses: [{ code: "CS 5010" }] }] };
    const { document, labelled } = await mountShell(t, DEFAULT_CATALOG_KEY, createElement(PlannerBoard), catalog, plan);
    const control = labelled(action);
    assert.ok(control, `the board offers ${action}`);
    control.focus(); // A keyboard user tabs to the control and presses Enter. On a button, Enter is a click.
    await act(async () => control.dispatch("click", { detail: 0 })); // A browser gives a click from the keyboard the click count 0.
    assert.ok(!labelled("Remove CS 5010 from Spring 2027"), "CS 5010 is no longer in Spring 2027");
    const addCourse = labelled("Spring 2027")?.querySelector(".add-term-course");
    assert.ok(addCourse && addCourse !== labelled("Fall 2026")?.querySelector(".add-term-course"), "Spring 2027 offers its own Add course");
    // Compare nodes with ===: a failed assert prints its values, and a node holds the whole tree.
    assert.ok(document.activeElement === addCourse, `focus goes to Add course of Spring 2027, not to ${document.activeElement.nodeName} "${document.activeElement.textContent.trim()}"`);
  });
}

test("a press on Mark completed when the pressed button does not have focus leaves focus where it was (#304)", async (t) => {
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const plan: StudentPlan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "CS 5010" }] }] };
  const { document, labelled } = await mountShell(t, DEFAULT_CATALOG_KEY, createElement(PlannerBoard), catalog, plan);
  const before = labelled("Semester name");
  const control = labelled("Mark CS 5010 completed");
  assert.ok(before && control, "the board offers the semester name field and Mark completed");
  before.focus();
  await act(async () => control.dispatch("click", { detail: 0 }));
  assert.ok(!labelled("Remove CS 5010 from Fall 2026"), "CS 5010 is no longer in Fall 2026");
  assert.ok(document.activeElement === before, `focus stays on the semester name field, not on ${document.activeElement.nodeName}`);
});

// Chrome gives a button focus on a mouse click or a tap. The focus move then scrolled the page by most of a screen (#304 review UA307-1).
// shortcut: the fake DOM has no layout or scroll, so this test checks only that focus does not move; the live walk checks scrollY.
test("a mouse click or a tap on a focused Mark completed button moves no focus to Add course (#304)", async (t) => {
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const plan: StudentPlan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [] }, { id: "spring", name: "Spring 2027", type: "academic", courses: [{ code: "CS 5010" }] }] };
  const { document, labelled } = await mountShell(t, DEFAULT_CATALOG_KEY, createElement(PlannerBoard), catalog, plan);
  const control = labelled("Mark CS 5010 completed");
  assert.ok(control, "the board offers Mark completed");
  control.focus(); // As in Chrome: the click focuses the button.
  await act(async () => control.dispatch("click", { detail: 1 }));
  assert.ok(!labelled("Remove CS 5010 from Spring 2027"), "CS 5010 is no longer in Spring 2027");
  const addCourse = labelled("Spring 2027")?.querySelector(".add-term-course");
  assert.ok(addCourse && document.activeElement !== addCourse, "focus does not go to Add course, so the page does not scroll");
});

test("on Paths, Set as target replaces the Undo of Restore all defaults, so leaving Paths keeps the target message (#290)", async (t) => {
  const catalog = await readProgramCatalog(DEFAULT_CATALOG_KEY);
  const course = await cs5010();
  // The program layout swaps the page under the shell. Here a state switch takes the Paths page away, as a link to another page does.
  let leavePaths = () => {};
  function Page() {
    const [onPaths, setOnPaths] = useState(true);
    leavePaths = () => setOnPaths(false);
    return [onPaths ? createElement(PathwaysWorkspace, { key: "paths" }) : null, createElement(CourseCard, { key: "card", course })];
  }
  // Only MSCS Seattle has paths to edit and restore (#73).
  const { button, said, toast } = await mountShell(t, DEFAULT_CATALOG_KEY, createElement(Page), catalog);
  const edit = button("Edit suggestions");
  assert.ok(edit, "Paths offers Edit suggestions");
  await act(async () => edit.click());
  const restore = button("Restore all defaults");
  assert.ok(restore, "in edit mode, Paths offers Restore all defaults");
  await act(async () => restore.click());
  assert.ok(toast().undo, "the reset toast offers Undo");
  const set = button("Set as target");
  assert.ok(set, "the card offers Set as target");
  await act(async () => set.click());
  // The reset Undo restores suggestions, not the plan. The target text must not join it.
  assert.equal(toast().message, "CS 5010 is your target.", "the toast says only the target change");
  assert.ok(!toast().undo, "the reset Undo does not stay under the target text");
  await act(async () => leavePaths());
  assert.deepEqual(said(), ["CS 5010 is your target."], "after the user leaves Paths, the toast still says the new target");
});

// Before #336, the press focused the whole issue rail, and Chrome centered it. At 390 px the rail is about 1968 px tall,
// so its heading and its issues were above the screen. A plain block "start" puts the heading under the sticky top bar (179 px tall at 390 px).
// #336 centered the heading. That hid the issue count at 844x390 and cut a long first issue on a small phone (#330 TP337-2, UA337-1, UA337-2).
// Now the count line of the rail goes to the top, 8 px below the top bar, so the most issues show.
// A plain focus() does not scroll when the heading shows, even when the first issue below it does not.
// shortcut: the fake DOM has no layout, so this test checks the focus and the scroll request; artifacts/reviews/logs-330/live-check.cjs checks the positions.
for (const [label, catalogKey] of [["Review plan checks", MAP_KEY], ["Review audit", DEFAULT_CATALOG_KEY]] as const) {
  for (const issues of [true, false]) {
    test(`"${label}" focuses the issue rail heading and shows the rail from its count line, ${issues ? "with a plan issue" : "also with no plan issues"} (#336, #330)`, async (t) => {
      const scrolls: { element: unknown; block?: ScrollLogicalPosition }[] = [];
      const element = FakeElement.prototype as unknown as { scrollIntoView?: (options?: ScrollIntoViewOptions) => void; getBoundingClientRect?: () => { bottom: number } };
      element.scrollIntoView = function (this: unknown, options?: ScrollIntoViewOptions) { scrolls.push({ element: this, block: options?.block }); };
      // The fake DOM has no layout. The top bar is 179 px tall, as at 390 px.
      element.getBoundingClientRect = function (this: FakeElement) { return { bottom: this.getAttribute("class") === "topbar" ? 179 : 0 }; };
      t.after(() => { delete element.scrollIntoView; delete element.getBoundingClientRect; });
      const catalog = await readProgramCatalog(catalogKey);
      const plan: StudentPlan = { version: 1, completedCourses: [], waivedCourses: [], completedCredits: {}, semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: issues ? [{ code: "ZZ 9999" }] : [] }] };
      const { document, button } = await mountShell(t, catalogKey, createElement(PlannerBoard), catalog, plan);
      // The heading also gives the count to a screen reader (#330 UA337-3).
      const title = issues ? "Plan checks that need attention. 1 issue." : "No plan check issues found.";
      const heading = [...document.elements()].find((item) => item.nodeName === "H2" && item.textContent === title);
      const press = button(label);
      const count = [...document.elements()].find((item) => item.getAttribute("class") === "audit-heading");
      assert.ok(heading && press && count, `the board shows the rail heading "${title}", its count line and "${label}"`);
      // A browser gives a click from the keyboard (Enter) the click count 0, and a mouse click or a tap the count 1.
      for (const detail of [0, 1]) {
        press.focus();
        scrolls.length = 0;
        document.scrolledIntoView = null;
        await act(async () => press.dispatch("click", { detail }));
        assert.ok(document.activeElement === heading, `focus goes to the rail heading, not to ${document.activeElement.nodeName} (click count ${detail})`);
        // The focus does not scroll by itself (preventScroll), so only the scroll request below moves the page (#330 TP337-1).
        assert.ok(document.scrolledIntoView === null, `the focus does not scroll the page (click count ${detail})`);
        assert.ok(scrolls.length === 1 && scrolls[0].element === count, `the press scrolls the count line of the rail into view, and nothing else (click count ${detail})`);
        assert.deepEqual({ block: scrolls[0].block, margin: count.style.scrollMarginTop }, { block: "start", margin: "187px" }, `the count line goes to the top, 8 px below the top bar (click count ${detail})`);
      }
    });
  }
}
