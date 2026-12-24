// T12 (#76): a snapshot names its term calendar and credit unit. Absent fields mean semesters and
// semester hours, so the MSCS Seattle snapshot (it has neither field) plans as before.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { validateCatalog, validateProgramRoadmap } from "../lib/catalog";
import { analyzeCriticalPath, analyzeResolvedCriticalPath } from "../lib/critical-path";
import { emptyPlan, previewChainInsert } from "../lib/plan";
import { roadmapCatalog } from "../lib/program-catalog";
import { validatePlan } from "../lib/requirements-v2";
import type { Catalog, Pathway, ProgramRoadmap, StudentPlan } from "../lib/types";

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
