// T12 (#76): a snapshot names its term calendar and credit unit. Absent fields mean semesters and
// semester hours, so the MSCS Seattle snapshot (it has neither field) plans as before.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { validateCatalog, validateProgramRoadmap } from "../lib/catalog";
import { emptyPlan, previewChainInsert } from "../lib/plan";
import { roadmapCatalog } from "../lib/program-catalog";
import type { Catalog, ProgramRoadmap, StudentPlan } from "../lib/types";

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
