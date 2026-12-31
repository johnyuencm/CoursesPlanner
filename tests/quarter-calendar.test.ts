// T12 (#76): a snapshot names its term calendar and credit unit. Absent fields mean semesters and
// semester hours, so the MSCS Seattle snapshot (it has neither field) plans as before.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { AppContext, useAppContextValue } from "../components/app-provider";
import { CourseDetail, CoursePicker } from "../components/course-dialogs";
import CourseGraph from "../components/course-graph";
import { CoursesExplorer } from "../components/courses-explorer";
import { Overview } from "../components/overview";
import { PathwaysWorkspace } from "../components/pathways-workspace";
import PlannerBoard from "../components/planner-board";
import { DegreeRules } from "../components/program-summary";
import { TargetPathCard, WhyBlockedCard } from "../components/target-path";

import { validateCatalog, validateProgramRoadmap } from "../lib/catalog";
import { DEFAULT_CATALOG_KEY, catalogStorageKey } from "../lib/catalog-key";
import { creditsLabel } from "../lib/course-pages";
import { analyzeCriticalPath, analyzeResolvedCriticalPath } from "../lib/critical-path";
import { emptyPlan, planForCalendar, previewChainInsert } from "../lib/plan";
import { roadmapCatalog } from "../lib/program-catalog";
import { validatePlan } from "../lib/requirements-v2";
import { programRoutes } from "../lib/routes";
import { nextAcademicTermName, parseTermName } from "../lib/target-path";
import type { Catalog, Pathway, ProgramRoadmap, StudentPlan } from "../lib/types";
import { pageText } from "./page-text";

const ROOT = process.cwd();
const ORIGINS = ["https://catalog.northeastern.edu"];
const read = (file: string): unknown => JSON.parse(readFileSync(path.join(ROOT, file), "utf8"));
/** MSCS Seattle: the modeled Audit-tier snapshot. */
const mscs = () => read("data/catalog.json") as Catalog;
/** MSCS Boston: a Map-tier roadmap snapshot. */
const roadmap = () => read("data/catalogs/northeastern/roadmaps/computer-science-mscs-976b977119.json") as ProgramRoadmap;

/** The quarter test catalog: MSCS Seattle on a quarter calendar, counted in quarter units. */
const quarterCatalog = (): Catalog => ({ ...mscs(), termCalendar: "quarter", creditUnit: "quarter-units" });

const UNITS = ["semester-hours", "quarter-units", "mit-units"];
const CALENDARS = ["semester", "quarter"];
const BAD = ["quarter-hours", "Semester", "", " quarter", 4, null, true, ["quarter"], {}];

test("the MSCS Seattle snapshot names no calendar or unit, so it stays on semesters and semester hours", () => {
  const catalog = mscs();
  assert.equal("termCalendar" in catalog, false);
  assert.equal("creditUnit" in catalog, false);
  assert.doesNotThrow(() => validateCatalog(catalog));
});

test("a catalog snapshot accepts each known credit unit and term calendar", () => {
  for (const creditUnit of UNITS) {
    assert.doesNotThrow(() => validateCatalog({ ...mscs(), creditUnit }), creditUnit);
  }
  for (const termCalendar of CALENDARS) {
    assert.doesNotThrow(() => validateCatalog({ ...mscs(), termCalendar }), termCalendar);
  }
});

test("a catalog snapshot rejects an unknown credit unit or term calendar", () => {
  for (const value of BAD) {
    assert.throws(() => validateCatalog({ ...mscs(), creditUnit: value }), /^Error: Catalog creditUnit is invalid$/, String(value));
    assert.throws(() => validateCatalog({ ...mscs(), termCalendar: value }), /^Error: Catalog termCalendar is invalid$/, String(value));
  }
});

test("a roadmap snapshot accepts each known credit unit and term calendar", () => {
  assert.doesNotThrow(() => validateProgramRoadmap(roadmap(), ORIGINS));
  for (const creditUnit of UNITS) {
    assert.doesNotThrow(() => validateProgramRoadmap({ ...roadmap(), creditUnit }, ORIGINS), creditUnit);
  }
  for (const termCalendar of CALENDARS) {
    assert.doesNotThrow(() => validateProgramRoadmap({ ...roadmap(), termCalendar }, ORIGINS), termCalendar);
  }
});

test("a roadmap snapshot rejects an unknown credit unit or term calendar", () => {
  for (const value of BAD) {
    assert.throws(() => validateProgramRoadmap({ ...roadmap(), creditUnit: value }, ORIGINS), /^Error: Program roadmap creditUnit is invalid$/, String(value));
    assert.throws(() => validateProgramRoadmap({ ...roadmap(), termCalendar: value }, ORIGINS), /^Error: Program roadmap termCalendar is invalid$/, String(value));
  }
});

test("a roadmap catalog keeps the roadmap's credit unit and term calendar", () => {
  const quarter = roadmapCatalog({ ...roadmap(), creditUnit: "quarter-units", termCalendar: "quarter" });
  assert.equal(quarter.creditUnit, "quarter-units");
  assert.equal(quarter.termCalendar, "quarter");
  assert.doesNotThrow(() => validateCatalog(structuredClone(quarter)));

  const plain = roadmapCatalog(roadmap());
  assert.equal(plain.creditUnit, undefined);
  assert.equal(plain.termCalendar, undefined);
});

/** Term names and types of a plan, in order. */
const terms = (plan: StudentPlan) => plan.semesters.map(({ id, name, type }) => `${id} ${name} ${type}`);

test("a quarter calendar gives a default plan of quarters over the same two years", () => {
  const plan = emptyPlan("quarter");
  assert.deepEqual(terms(plan), [
    "fall-2026 Fall 2026 academic",
    "winter-2027 Winter 2027 academic",
    "spring-2027 Spring 2027 academic",
    "summer-2027-coop Summer 2027 Co-op coop",
    "fall-2027 Fall 2027 academic",
    "winter-2028 Winter 2028 academic",
    "spring-2028 Spring 2028 academic",
  ]);
  assert.ok(plan.semesters.every((term) => term.courses.length === 0));
  assert.deepEqual([plan.completedCourses, plan.waivedCourses, plan.completedCredits], [[], [], {}]);
});

test("the semester calendar keeps the MSCS default plan", () => {
  const expected = [
    "fall-2026 Fall 2026 academic",
    "spring-2027 Spring 2027 academic",
    "summer-2027-coop Summer 2027 Co-op coop",
    "fall-2027 Fall 2027 academic",
    "spring-2028 Spring 2028 academic",
  ];
  assert.deepEqual(terms(emptyPlan()), expected);
  assert.deepEqual(terms(emptyPlan("semester")), expected);
});

/** A plan with only its first term, so a chain must create the later terms. CS 5011 is the corequisite lab of CS 5010. */
const firstTermOnly = (plan: StudentPlan): StudentPlan => ({ ...plan, semesters: plan.semesters.slice(0, 1) });
const placed = (preview: ReturnType<typeof previewChainInsert>) => preview.placements.map((item) => `${item.code} ${item.termName}`);

test("a quarter catalog places a prerequisite chain in quarters", () => {
  const catalog = quarterCatalog();
  const preview = previewChainInsert("CS 6510", catalog.courses, emptyPlan("quarter"), catalog);
  assert.deepEqual(placed(preview), ["CS 5010 Fall 2026", "CS 5011 Fall 2026", "CS 5500 Winter 2027", "CS 6510 Spring 2027"]);
  assert.equal(preview.earliestTermName, "Spring 2027");
  assert.deepEqual(preview.createdTerms, []);
});

test("a quarter catalog creates the next quarters when the plan runs out of terms", () => {
  const catalog = quarterCatalog();
  const preview = previewChainInsert("CS 6510", catalog.courses, firstTermOnly(emptyPlan("quarter")), catalog);
  assert.deepEqual(placed(preview), ["CS 5010 Fall 2026", "CS 5011 Fall 2026", "CS 5500 Winter 2027", "CS 6510 Spring 2027"]);
  assert.deepEqual(preview.createdTerms, ["Winter 2027", "Spring 2027"]);

  // MSCS Seattle on the same one-term plan still creates semesters.
  const seattle = mscs();
  const semester = previewChainInsert("CS 6510", seattle.courses, firstTermOnly(emptyPlan()), seattle);
  assert.deepEqual(placed(semester), ["CS 5010 Fall 2026", "CS 5011 Fall 2026", "CS 5500 Spring 2027", "CS 6510 Fall 2027"]);
  assert.deepEqual(semester.createdTerms, ["Spring 2027", "Fall 2027"]);
});

test("a quarter catalog delays a bottleneck course by one quarter", () => {
  const catalog = quarterCatalog();
  const analysis = analyzeCriticalPath(["CS 6510"], catalog.courses, emptyPlan("quarter"), undefined, "quarter");
  assert.deepEqual(analysis.bottleneck, ["CS 5010", "CS 5500", "CS 6510"]);
  assert.equal(analysis.earliestTermName, "Spring 2027");
  // Summer is the co-op term, so the slip goes from Spring to Fall.
  assert.equal(analysis.headline, "delaying CS 5010 moves earliest CS 6510 from Spring 2027 → Fall 2027");
  // CS 5500 sits in Winter 2027: one quarter later is Spring 2027, so CS 6510 slips to Fall 2027.
  assert.ok(analysis.delayImpacts.some((item) => item.delayedCode === "CS 5500" && item.toTerm === "Fall 2027"));
});

test("a quarter catalog gives the same critical path through a course target", () => {
  const catalog = quarterCatalog();
  const pathways: Pathway[] = [];
  const analysis = analyzeResolvedCriticalPath("CS 6510", null, pathways, catalog.courses, emptyPlan("quarter"), "quarter");
  assert.equal(analysis.headline, "delaying CS 5010 moves earliest CS 6510 from Spring 2027 → Fall 2027");
});

test("a Winter term name now reads in a semester catalog too, and the academic term after it is Spring", () => {
  // Before #76 a user-named "Winter 2027" term did not read, and the next term had the same name.
  assert.deepEqual(parseTermName("Winter 2027"), { season: "Winter", year: 2027 });
  assert.equal(nextAcademicTermName("Winter 2027", "semester"), "Spring 2027");
});

/** A plan with a recorded history and no terms. */
const history = (completedCourses: string[], waivedCourses: string[] = [], completedCredits: Record<string, number> = {}): StudentPlan => ({
  version: 1,
  completedCourses,
  waivedCourses,
  completedCredits,
  semesters: [],
});
const mitCatalog = (): Catalog => ({ ...mscs(), creditUnit: "mit-units" });

test("a catalog in units counts the degree audit in units", () => {
  const summaries = (catalog: Catalog) => validatePlan(history(["CS 5010", "CS 5800"], ["CS 5011"]), catalog).root.children.map((group) => group.summary);
  const units = ["3 of 3 courses", "0 of 3 courses, 0 of 2 areas, 0 of 12 units", "0 of 12 units", "8 of 32 units"];
  assert.deepEqual(summaries(quarterCatalog()), units);
  assert.deepEqual(summaries(mitCatalog()), units);
  const credits = ["3 of 3 courses", "0 of 3 courses, 0 of 2 areas, 0 of 12 credits", "0 of 12 credits", "8 of 32 credits"];
  assert.deepEqual(summaries(mscs()), credits);
  assert.deepEqual(summaries({ ...mscs(), creditUnit: "semester-hours" }), credits);
});

test("the credit limits of a plan check name the catalog's unit", () => {
  // CS 5800 has a recorded value but is not completed. CS 5963 takes 1 to 4. CS 5500 is fixed at 4.
  const plan: StudentPlan = {
    ...history(["CS 5010"], [], { "CS 5800": 4 }),
    semesters: [{ id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 5963", credits: 5 }, { code: "CS 5500", credits: 2 }] }],
  };
  const messages = (catalog: Catalog) => validatePlan(plan, catalog).issues.filter((issue) => issue.kind === "credits").map((issue) => issue.message);
  assert.deepEqual(messages(quarterCatalog()), [
    "Completed units were recorded for CS 5800, but the course is not completed.",
    "CS 5963 units must be between 1 and 4.",
    "CS 5500 is fixed at 4 units; the 2-unit override was ignored.",
  ]);
  assert.deepEqual(messages(mscs()), [
    "Completed credits were recorded for CS 5800, but the course is not completed.",
    "CS 5963 credits must be between 1 and 4.",
    "CS 5500 is fixed at 4 credits; the 2-credit override was ignored.",
  ]);
});

test("the audit notes name the catalog's terms and unit", () => {
  const notes = (catalog: Catalog) => validatePlan(history([]), catalog).notes.filter((note) => /^(Course offerings|Waivers)/.test(note));
  assert.deepEqual(notes(quarterCatalog()), [
    "Course offerings and quarter availability are unknown and are not verified by this planner.",
    "Waivers satisfy only the named course requirement or prerequisite; they award no units and do not count toward breadth or electives.",
  ]);
  assert.deepEqual(notes(mscs()), [
    "Course offerings and semester availability are unknown and are not verified by this planner.",
    "Waivers satisfy only the named course requirement or prerequisite; they award no credits and do not count toward breadth or electives.",
  ]);
});

/** `plan` with `codes` in Fall 2026, 4 each. */
const loadedFall = (plan: StudentPlan, codes: string[]): StudentPlan => ({
  ...plan,
  semesters: plan.semesters.map((term) => (term.id === "fall-2026" ? { ...term, courses: codes.map((code) => ({ code, credits: 4 })) } : term)),
});
const overloads = (catalog: Catalog, plan: StudentPlan) =>
  previewChainInsert("CS 5500", catalog.courses, plan, catalog).conflicts.filter((item) => item.kind === "overload").map((item) => item.message);

test("the typical term load is in the catalog's unit", () => {
  // The chain to CS 5500 adds CS 5010 (4) and its lab CS 5011 (0) to Fall 2026.
  const two = ["CS 5800", "CS 6140"];
  assert.deepEqual(overloads(mscs(), loadedFall(emptyPlan(), two)), ["Fall 2026 would be 12 credits after adding CS 5010, CS 5011 (typical load is 8)."]);
  assert.deepEqual(overloads(quarterCatalog(), loadedFall(emptyPlan("quarter"), two)), [
    "Fall 2026 would be 12 units after adding CS 5010, CS 5011 (typical load is 8).",
  ]);
  // An MIT unit is one hour of work a week, so the same load is 24 units.
  assert.deepEqual(overloads(mitCatalog(), loadedFall(emptyPlan(), two)), []);
  const six = [...two, "CS 5200", "CS 5400", "CS 5600", "CS 5700"];
  assert.deepEqual(overloads(mitCatalog(), loadedFall(emptyPlan(), six)), ["Fall 2026 would be 28 units after adding CS 5010, CS 5011 (typical load is 24)."]);
});

test("with no academic term, a quarter catalog asks for a term to find the earliest quarter", () => {
  const coopOnly = (plan: StudentPlan): StudentPlan => ({ ...plan, semesters: plan.semesters.filter((term) => term.type === "coop") });
  const catalog = quarterCatalog();
  assert.equal(previewChainInsert("CS 6510", catalog.courses, coopOnly(emptyPlan("quarter")), catalog).summary, "Add an academic term to estimate an earliest quarter.");
  const seattle = mscs();
  assert.equal(previewChainInsert("CS 6510", seattle.courses, coopOnly(emptyPlan()), seattle).summary, "Add an academic term to estimate an earliest semester.");
});

test("a course's credit label names the catalog's unit", () => {
  const catalog = mscs();
  const course = (code: string) => catalog.courses.find((item) => item.code === code)!;
  const one = { ...course("CS 5010"), credits: 1 };
  // CIS 200M is the scraper's placeholder: its 0 credits are not known, so the label says so, as on its card (#330 TL326-4).
  const labels = (unit: Catalog) => [creditsLabel(course("CS 5010"), unit), creditsLabel(course("CS 5963"), unit), creditsLabel(one, unit), creditsLabel(course("CIS 200M"), unit)];
  assert.deepEqual(labels(mscs()), ["4 credits", "1–4 credits", "1 credit", "Unknown credits"]);
  assert.deepEqual(labels({ ...mscs(), creditUnit: "semester-hours" }), ["4 credits", "1–4 credits", "1 credit", "Unknown credits"]);
  assert.deepEqual(labels(quarterCatalog()), ["4 units", "1–4 units", "1 unit", "Unknown units"]);
  assert.deepEqual(labels(mitCatalog()), ["4 units", "1–4 units", "1 unit", "Unknown units"]);
});

/** Catalog text that says "semester" or "credit" in its own words gets other words, so in a page only the planner's words say them. */
const DATA_TEXT = new Set(["description", "title", "rawText", "label", "name"]);
const DATA_LISTS = new Set(["uncertainties", "warnings", "notes"]);
const renamed = (text: string) => text.replace(/semester/gi, "term").replace(/credit/gi, "point");
function withoutDataWords(value: unknown, key = ""): unknown {
  if (typeof value === "string") return DATA_TEXT.has(key) ? renamed(value) : value;
  if (Array.isArray(value)) return value.map((item) => (DATA_LISTS.has(key) && typeof item === "string" ? renamed(item) : withoutDataWords(item)));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, withoutDataWords(item, name)]));
  return value;
}

/**
 * A plan on `terms`: Fall 2026 holds CS 5010, its lab and a 1–4 credit elective, CS 5800 is completed and CS 5004 is waived.
 * The co-op term stays empty.
 */
const uiPlan = (terms: StudentPlan["semesters"]): StudentPlan => ({
  version: 1,
  completedCourses: ["CS 5800"],
  waivedCourses: ["CS 5004"],
  completedCredits: { "CS 5800": 4 },
  semesters: terms.map((term) =>
    term.id === "fall-2026" ? { ...term, courses: [{ code: "CS 5010", credits: 4 }, { code: "CS 5011", credits: 0 }, { code: "CS 5963", credits: 2 }] } : term,
  ),
});

/** The text of each page part that shows credits or terms, with `catalog` loaded and `plan`, as a person reads it. */
function pageWords(catalog: Catalog, plan: StudentPlan): string {
  const views = (code: string): ReactElement[] => [
    createElement(PlannerBoard, { key: "board" }),
    createElement(CourseDetail, { key: "detail", code }),
    createElement(CourseDetail, { key: "waived", code: "CS 5004" }),
    createElement(CourseDetail, { key: "missing", code: "CS 0000" }),
    createElement(CoursePicker, { key: "picker" }),
    createElement(CoursesExplorer, { key: "courses", program: "MSCS" }),
    createElement(Overview, { key: "overview" }),
    createElement(PathwaysWorkspace, { key: "paths" }),
    createElement(DegreeRules, { key: "rules", catalog, routes: programRoutes(DEFAULT_CATALOG_KEY) }),
    createElement(CourseGraph, { key: "map" }),
    createElement(TargetPathCard, { key: "target" }),
    createElement(WhyBlockedCard, { key: "blocked", code: "CS 6510" }),
  ];
  const render = (current: StudentPlan, picked: string, selected?: string) => {
    function Page() {
      const app = useAppContextValue(DEFAULT_CATALOG_KEY);
      const workspaceSelection = selected ? { selectedCode: selected, focusCode: selected } : app.workspaceSelection;
      const value = { ...app, catalog, plan: current, progress: validatePlan(current, catalog), hydrated: true, picker: { courseCode: picked }, courseTargetCode: "CS 6510", workspaceSelection };
      return createElement(AppContext.Provider, { value }, ...views(picked));
    }
    const page = createElement(SearchParamsContext.Provider, { value: new URLSearchParams() }, createElement(Page));
    return pageText(renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} as never }, page)));
  };
  // The picker shows a fixed course with its lab, then a 1–4 credit course. A plan with no terms shows the first-term prompts,
  // and the map shows the waived course.
  return [render(plan, "CS 5010"), render(plan, "CS 5963"), render({ ...plan, semesters: [] }, "CS 5010", "CS 5004")].join(" ");
}

/** Each place in `text` that says `pattern`, with some text around it. */
const places = (text: string, pattern: RegExp) => [...text.matchAll(new RegExp(`.{0,50}${pattern.source}.{0,30}`, "gi"))].map((match) => match[0]);
/** "credit" as a name of a check or a rule, not as the unit of a number. */
const CREDIT_NAMES = /credit values?|degree credit|elective credit|credit audit|variable-credit|credit selection|credit bounds/gi;

test("every page part of a quarter catalog in quarter units says quarters and units", () => {
  const catalog = withoutDataWords(quarterCatalog()) as Catalog;
  const text = pageWords(catalog, uiPlan(emptyPlan("quarter").semesters));
  assert.deepEqual(places(text, /semester/), []);
  assert.deepEqual(places(text.replace(CREDIT_NAMES, ""), /credit/), []);
  assert.deepEqual(places(text, /\bcr\b/), []);
  for (const shown of [
    "Arrange quarters, test prerequisites, and see every degree requirement update as you go.",
    "Total units in plan",
    "Add quarter",
    "Quarter name",
    "Quarter type",
    "Drag CS 5010 to another quarter",
    "4 units",
    " planned units",
    "Start with your first quarter",
    "Create a quarter to calculate next-course eligibility.",
    "Units for CS 5963",
    "A waiver satisfies a requirement, but earns no units.",
    "Requirement waived, 0 units earned",
    "Its title, units, and eligibility have not been inferred.",
    "Offerings and units are not implied.",
    "Add to quarter",
    "Choose a quarter",
    "Create a new quarter",
    "New quarter name",
    "Quarter 1",
    "Any units",
    "Variable units",
    "Units, low to high",
    " Units ",
    "asks for 32 units",
    "Complete 12 units from the listed courses.",
  ]) assert.ok(text.includes(shown), `"${shown}" is missing`);
});

test("every page part of MSCS Seattle keeps its semester and credit words", () => {
  const catalog = withoutDataWords(mscs()) as Catalog;
  const text = pageWords(catalog, uiPlan(emptyPlan().semesters));
  for (const kept of [
    "Arrange semesters, test prerequisites, and see every degree requirement update as you go.",
    "Total credits in plan",
    "Add semester",
    "Semester name",
    "Semester type",
    "Drag CS 5010 to another semester",
    "4 credits",
    " planned credits",
    "Start with your first semester",
    "Create a semester to calculate next-course eligibility.",
    "Credits for CS 5963",
    "A waiver satisfies a requirement, but earns no credits.",
    "Requirement waived, 0 credits earned",
    "Its title, credits, and eligibility have not been inferred.",
    "Offerings and credits are not implied.",
    "Add to semester",
    "Choose a semester",
    "Create a new semester",
    "New semester name",
    "Semester 1",
    "Any credits",
    "Variable credits",
    "Credits, low to high",
    " Credits ",
    "asks for 32 credits",
    "Complete 12 credits from the listed courses.",
  ]) assert.ok(text.includes(kept), `"${kept}" is missing`);
});

/** Waits one macrotask at a time, at most 100 times, until `done()`. React flushes its work after each wait. */
async function settle(done: () => boolean) {
  for (let wait = 0; wait < 100 && !done(); wait++) await act(() => new Promise<void>((resolve) => setImmediate(resolve)));
}

/**
 * The app state of the provider for `key` once `catalog` has loaded, with `saved` as the plan in browser storage
 * (a plan, or the saved text as it is).
 * fetch and the browser storage are the system boundary. The tab keeps the last catalog that it loaded,
 * so a test must not use the key of the test just before it.
 * A test that reads or writes the stored plan needs a published key: the storage checks course codes with the key's grammar.
 * With `hold`, the catalog answer waits for `release()`: the app has read the saved plan, and its catalog is still loading.
 */
async function loadedApp(t: TestContext, key: string, catalog: Catalog, saved?: StudentPlan | string, { hold = false } = {}) {
  const raw = typeof saved === "string" ? saved : saved && JSON.stringify(saved);
  const stored = new Map<string, string>(raw ? [[catalogStorageKey("plan", key), raw]] : []);
  const localStorage = { getItem: (name: string) => stored.get(name) ?? null, setItem: (name: string, value: string) => void stored.set(name, value), removeItem: (name: string) => void stored.delete(name) };
  const events = { addEventListener() {}, removeEventListener() {} };
  const globals = globalThis as Record<string, unknown>;
  const before = { window: globals.window, fetch: globals.fetch, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT };
  let release = () => {};
  const answer = new Promise<void>((resolve) => { release = resolve; });
  if (!hold) release();
  Object.assign(globals, { window: { ...events, localStorage }, IS_REACT_ACT_ENVIRONMENT: true, fetch: async () => { await answer; return Response.json(catalog); } });
  t.after(() => { release(); Object.assign(globals, before); });
  // shortcut: a stub DOM root, enough for a root that renders null; use a DOM library when a test needs real nodes.
  const container = { nodeType: 1, tagName: "DIV", ...events, ownerDocument: { ...events, defaultView: { HTMLIFrameElement: class {} } } };
  const app: { current?: ReturnType<typeof useAppContextValue> } = {};
  function Probe() {
    app.current = useAppContextValue(key);
    return null;
  }
  const root = createRoot(container as unknown as Element);
  await act(async () => root.render(createElement(Probe)));
  await settle(() => Boolean(app.current?.hydrated && (hold || app.current.catalog)));
  if (hold) assert.equal(app.current?.catalog, null, "the catalog is still loading");
  else assert.ok(app.current?.catalog, "the catalog loads");
  return { app: app as { current: ReturnType<typeof useAppContextValue> }, stored, release, unmount: () => act(async () => root.unmount()) };
}

test("the course status messages of a quarter catalog in quarter units say quarters and units", async (t) => {
  const { app, unmount } = await loadedApp(t, "test/quarter-status", quarterCatalog());
  await act(async () => app.current.setCourseStatus("CS 5010", "completed"));
  assert.equal(app.current.notice?.message, "CS 5010 marked completed. Removed from planned quarters to avoid double counting.");
  await act(async () => app.current.setCourseStatus("CS 5800", "waived"));
  assert.equal(app.current.notice?.message, "CS 5800 marked waived. Waivers do not earn units.");
  await unmount();
});

test("the course status messages of MSCS Seattle keep semesters and credits", async (t) => {
  const { app, unmount } = await loadedApp(t, "test/semester-status", mscs());
  await act(async () => app.current.setCourseStatus("CS 5010", "completed"));
  assert.equal(app.current.notice?.message, "CS 5010 marked completed. Removed from planned semesters to avoid double counting.");
  await act(async () => app.current.setCourseStatus("CS 5800", "waived"));
  assert.equal(app.current.notice?.message, "CS 5800 marked waived. Waivers do not earn credits.");
  await unmount();
});

test("an untouched default plan follows the catalog's term calendar, and a changed plan stays as it is", () => {
  assert.deepEqual(planForCalendar(emptyPlan(), "quarter"), emptyPlan("quarter"));
  assert.deepEqual(planForCalendar(emptyPlan("quarter"), "semester"), emptyPlan());
  // A plan that already fits stays the same object, so React does not render again.
  const semester = emptyPlan();
  assert.equal(planForCalendar(semester, undefined), semester, "MSCS Seattle names no calendar");
  assert.equal(planForCalendar(semester, "semester"), semester);
  const quarter = emptyPlan("quarter");
  assert.equal(planForCalendar(quarter, "quarter"), quarter);
  const base = emptyPlan();
  const changed: StudentPlan[] = [
    { ...base, completedCourses: ["CS 5800"], completedCredits: { "CS 5800": 4 } },
    { ...base, waivedCourses: ["CS 5004"] },
    { ...base, semesters: base.semesters.map((term, index) => (index === 0 ? { ...term, courses: [{ code: "CS 5010" }] } : term)) },
    { ...base, semesters: base.semesters.map((term, index) => (index === 0 ? { ...term, name: "Autumn 2026" } : term)) },
    { ...base, semesters: base.semesters.slice(1) },
    { ...base, semesters: [] },
  ];
  for (const plan of changed) assert.equal(planForCalendar(plan, "quarter"), plan, JSON.stringify(plan));
});

test("a new visitor of a quarter catalog gets the quarter default plan, and the browser saves it", async (t) => {
  const { app, stored, unmount } = await loadedApp(t, DEFAULT_CATALOG_KEY, quarterCatalog());
  assert.deepEqual(app.current.plan, emptyPlan("quarter"));
  assert.deepEqual(JSON.parse(stored.get(catalogStorageKey("plan", DEFAULT_CATALOG_KEY)) ?? "null"), emptyPlan("quarter"));
  await unmount();
});

test("a saved default semester plan becomes the quarter default plan in a quarter catalog", async (t) => {
  const { app, unmount } = await loadedApp(t, "northeastern/computer-science-mscs-976b977119", quarterCatalog(), emptyPlan());
  assert.deepEqual(app.current.plan, emptyPlan("quarter"));
  await unmount();
});

test("a saved plan with a change stays as it is in a quarter catalog", async (t) => {
  const saved = uiPlan(emptyPlan().semesters);
  const { app, unmount } = await loadedApp(t, "northeastern/computer-science-mscs-align-a4f8db6b17", quarterCatalog(), saved);
  assert.deepEqual(app.current.plan, saved);
  await unmount();
});

test("MSCS Seattle keeps its semester default plan", async (t) => {
  const { app, unmount } = await loadedApp(t, "test/semester-new", mscs());
  assert.deepEqual(app.current.plan, emptyPlan());
  await unmount();
});

test("Reset gives the quarter default plan in a quarter catalog, and Undo gives the plan back", async (t) => {
  const saved = uiPlan(emptyPlan("quarter").semesters);
  const { app, unmount } = await loadedApp(t, "northeastern/cybersecurity-ms-429a5fa183", quarterCatalog(), saved);
  await act(async () => app.current.resetPlan());
  assert.deepEqual(app.current.plan, emptyPlan("quarter"));
  await act(async () => app.current.notice?.action?.run());
  assert.deepEqual(app.current.plan, saved);
  await unmount();
});

test("a Reset before a quarter catalog loads keeps its Undo, and Undo gives the saved plan back", async (t) => {
  const key = "northeastern/data-science-ms-ptl-0da0db71be";
  const base = emptyPlan();
  const saved: StudentPlan = { ...base, semesters: base.semesters.map((term, index) => (index === 0 ? { ...term, courses: [{ code: "CS 5010" }] } : term)) };
  const { app, stored, release, unmount } = await loadedApp(t, key, quarterCatalog(), saved, { hold: true });
  await act(async () => app.current.resetPlan());
  release();
  await settle(() => Boolean(app.current.catalog));
  assert.deepEqual(app.current.plan, emptyPlan("quarter"), "the reset plan follows the quarter calendar");
  assert.equal(app.current.notice?.action?.label, "Undo", "the catalog load does not take away the Undo of Reset");
  await act(async () => app.current.notice?.action?.run());
  assert.deepEqual(app.current.plan, saved);
  assert.deepEqual(JSON.parse(stored.get(catalogStorageKey("plan", key)) ?? "null"), saved, "the browser saves the plan again");
  await unmount();
});

test("the banner Reset of unreadable saved data before a quarter catalog loads keeps its Undo, and Undo puts the saved text back", async (t) => {
  const key = "northeastern/computer-science-mscs-976b977119";
  const planKey = catalogStorageKey("plan", key);
  const { app, stored, release, unmount } = await loadedApp(t, key, quarterCatalog(), "{not-json", { hold: true });
  assert.equal(app.current.persistence, "blocked");
  await act(async () => app.current.resetPlan());
  assert.deepEqual(JSON.parse(stored.get(planKey) ?? "null"), emptyPlan(), "Reset replaces the unreadable saved text");
  release();
  await settle(() => Boolean(app.current.catalog));
  assert.equal(app.current.notice?.action?.label, "Undo", "the catalog load does not take away the Undo of Reset");
  await act(async () => app.current.notice?.action?.run());
  assert.equal(stored.get(planKey), "{not-json", "Undo puts the unreadable saved text back");
  assert.equal(app.current.persistence, "blocked", "saving is blocked again");
  await unmount();
});

test("after a Reset before a quarter catalog loads, the next plan change still withdraws the Undo", async (t) => {
  const { app, release, unmount } = await loadedApp(t, "test/quarter-reset-edit", quarterCatalog(), undefined, { hold: true });
  await act(async () => app.current.resetPlan());
  release();
  await settle(() => Boolean(app.current.catalog));
  assert.equal(app.current.notice?.action?.label, "Undo");
  await act(async () => app.current.setPlan((plan) => ({ ...plan, semesters: plan.semesters.slice(1) })));
  assert.equal(app.current.notice?.action, undefined, "the Undo would roll back the later change, so it is withdrawn");
  assert.equal(app.current.notice?.message, "Plan reset. No courses are planned, completed or waived.");
  await unmount();
});
