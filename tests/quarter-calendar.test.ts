// T12 (#76): a snapshot names its term calendar and credit unit. Absent fields mean semesters and
// semester hours, so the MSCS Seattle snapshot (it has neither field) plans as before.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { validateCatalog, validateProgramRoadmap } from "../lib/catalog";
import { roadmapCatalog } from "../lib/program-catalog";
import type { Catalog, ProgramRoadmap } from "../lib/types";

const ROOT = process.cwd();
const ORIGINS = ["https://catalog.northeastern.edu"];
const read = (file: string): unknown => JSON.parse(readFileSync(path.join(ROOT, file), "utf8"));
/** MSCS Seattle: the modeled Audit-tier snapshot. */
const mscs = () => read("data/catalog.json") as Catalog;
/** MSCS Boston: a Map-tier roadmap snapshot. */
const roadmap = () => read("data/catalogs/northeastern/roadmaps/computer-science-mscs-976b977119.json") as ProgramRoadmap;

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
