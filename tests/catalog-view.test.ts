import { strict as assert } from "node:assert";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { CourseDependencyFields } from "../components/course-card";
import {
  catalogTakeStatus,
  consumeExploreFocus,
  courseDependencyStats,
  creditFilterValues,
  DEFAULT_CATALOG_FILTERS,
  filterCatalogCourses,
} from "../lib/catalog-view";
import { emptyPlan } from "../lib/plan";
import { parseExploreFocus, programRoutes } from "../lib/routes";
import { DEFAULT_CATALOG_KEY } from "../lib/catalog-key";

const exploreFocusHref = programRoutes(DEFAULT_CATALOG_KEY).exploreFocus;
import type { Catalog, Course, Pathway, RequirementExpression, StudentPlan } from "../lib/types";

const seattle = JSON.parse(readFileSync(path.join(process.cwd(), "data", "catalog.json"), "utf8")) as Catalog;
const pathways = JSON.parse(readFileSync(path.join(process.cwd(), "config", "pathways.json"), "utf8")) as Pathway[];
const byCode = new Map(seattle.courses.map((course) => [course.code, course] as const));

function course(code: string): Course {
  const found = byCode.get(code);
  assert.ok(found, `missing ${code}`);
  return found;
}

function plan(overrides: Partial<StudentPlan> = {}): StudentPlan {
  return { ...emptyPlan(), ...overrides };
}

const none: RequirementExpression = { type: "none" };

test("dependency stats lead with prereqs, unlocks, required-by pathways, and terms", () => {
  const stats = courseDependencyStats(
    { ...course("CS 5010"), termOfferings: ["Fall", "Spring"] },
    pathways,
  );
  assert.equal(stats.prereqCount, 0);
  assert.equal(stats.hasPrereqs, false);
  assert.equal(stats.unlockCount, 4);
  assert.equal(stats.requiredByPathwayCount, 1);
  assert.deepEqual(stats.pathwayNames, ["General Software Engineer"]);
  assert.deepEqual(stats.terms, ["Fall", "Spring"]);

  const algorithms = courseDependencyStats(course("CS 5800"), pathways);
  assert.equal(algorithms.unlockCount, 6);
  assert.equal(algorithms.requiredByPathwayCount, 2);
  assert.ok(algorithms.pathwayNames.includes("Machine Learning"));
  assert.ok(algorithms.pathwayNames.includes("Data Engineering"));
  assert.deepEqual(algorithms.terms, []);

  const software = courseDependencyStats(course("CS 5500"), pathways);
  assert.equal(software.prereqCount, 2);
  assert.equal(software.hasPrereqs, true);
  assert.equal(software.unlockCount, 1);
  assert.equal(software.requiredByPathwayCount, 2);
});

test("catalog cards render dependency fields and an Explore focus link", () => {
  const stats = courseDependencyStats(course("CS 5800"), pathways);
  const markup = renderToStaticMarkup(
    createElement(CourseDependencyFields, {
      stats,
      graphHref: exploreFocusHref("CS 5800"),
    }),
  );
  assert.match(markup, /Prereqs/);
  assert.match(markup, /Unlocks/);
  assert.match(markup, />6</);
  assert.match(markup, /Required by/);
  assert.match(markup, /2 pathways/);
  // No term offerings in this catalog, so the Terms row is hidden (T3).
  assert.doesNotMatch(markup, /Terms/);
  assert.doesNotMatch(markup, /Unknown/);
  assert.match(markup, /View dependency graph/);
  assert.ok(markup.includes(`href="/${DEFAULT_CATALOG_KEY}/explore?focus=CS%205800"`), markup);

  const withTerms = renderToStaticMarkup(
    createElement(CourseDependencyFields, {
      stats: { ...stats, terms: ["Fall", "Spring"] },
      graphHref: exploreFocusHref("CS 5800"),
    }),
  );
  assert.match(withTerms, /Terms/);
  assert.match(withTerms, /Fall, Spring/);
});

test("I can take now and Blocked filters use completed/waived plan history", () => {
  const empty = plan();
  const takeNow = filterCatalogCourses(seattle.courses, empty, { ...DEFAULT_CATALOG_FILTERS, takeNow: true }).map(
    (item) => item.code,
  );
  const blocked = filterCatalogCourses(seattle.courses, empty, { ...DEFAULT_CATALOG_FILTERS, blocked: true }).map(
    (item) => item.code,
  );
  assert.ok(takeNow.includes("CS 5010"));
  assert.ok(takeNow.includes("CS 5800"));
  assert.equal(takeNow.includes("CS 5500"), false);
  assert.ok(blocked.includes("CS 5500"));
  assert.equal(blocked.includes("CS 5010"), false);
  assert.equal(catalogTakeStatus(course("CS 5500"), empty), "blocked");
  assert.equal(catalogTakeStatus(course("CS 5010"), empty), "can-take-now");

  const after5010 = plan({ completedCourses: ["CS 5010"] });
  assert.equal(catalogTakeStatus(course("CS 5010"), after5010), "recorded");
  assert.equal(catalogTakeStatus(course("CS 5500"), after5010), "can-take-now");
  const takeAfter = filterCatalogCourses(seattle.courses, after5010, { ...DEFAULT_CATALOG_FILTERS, takeNow: true }).map(
    (item) => item.code,
  );
  assert.ok(takeAfter.includes("CS 5500"));
  assert.equal(takeAfter.includes("CS 5010"), false);

  const planned5500 = plan({
    semesters: emptyPlan().semesters.map((semester, index) =>
      index === 0 ? { ...semester, courses: [{ code: "CS 5010", credits: 4 }] } : semester,
    ),
  });
  assert.equal(catalogTakeStatus(course("CS 5010"), planned5500), "recorded");
  // CS 5500 is planned here too, so it reads "recorded", not "blocked" (D3).
  assert.equal(catalogTakeStatus(course("CS 5500"), planned5500), "blocked");

  const plannedBlocked = plan({
    semesters: emptyPlan().semesters.map((semester, index) =>
      index === 0 ? { ...semester, courses: [{ code: "CS 5500", credits: 4 }] } : semester,
    ),
  });
  assert.equal(catalogTakeStatus(course("CS 5500"), plannedBlocked), "recorded");
});

test("No prereqs, Area, and Unlocks > N filters compose with plan+catalog state", () => {
  const empty = plan();
  const noPrereq = filterCatalogCourses(seattle.courses, empty, { ...DEFAULT_CATALOG_FILTERS, noPrereq: true });
  assert.ok(noPrereq.some((item) => item.code === "CS 5010"));
  assert.equal(noPrereq.some((item) => item.code === "CS 5500"), false);
  assert.ok(noPrereq.every((item) => item.prerequisites.type === "none"));

  const area = filterCatalogCourses(seattle.courses, empty, {
    ...DEFAULT_CATALOG_FILTERS,
    category: "systems-and-software",
  });
  assert.ok(area.some((item) => item.code === "CS 5500"));
  assert.ok(area.every((item) => item.breadthCategories.includes("systems-and-software")));

  const unlocks = filterCatalogCourses(seattle.courses, empty, { ...DEFAULT_CATALOG_FILTERS, minUnlocks: 3 });
  assert.ok(unlocks.some((item) => item.code === "CS 5010"));
  assert.ok(unlocks.some((item) => item.code === "CS 5800"));
  assert.ok(unlocks.every((item) => item.unlocks.length > 3));
  assert.equal(unlocks.some((item) => item.code === "CS 5500"), false);

  const takeNowAndNoPrereq = filterCatalogCourses(seattle.courses, empty, {
    ...DEFAULT_CATALOG_FILTERS,
    takeNow: true,
    noPrereq: true,
  });
  assert.ok(takeNowAndNoPrereq.some((item) => item.code === "CS 5800"));
  assert.ok(takeNowAndNoPrereq.every((item) => item.prerequisites.type === none.type && catalogTakeStatus(item, empty) === "can-take-now"));
});

test("the Credits filter keeps a placeholder out: its 0 credits are not known (#330 TL326-3)", () => {
  // CIS 200M is the scraper's placeholder with 0 credits; its card says "Unknown credits". CS 5003 really has 0 credits.
  const found = (search: string, credits: string) =>
    filterCatalogCourses(seattle.courses, plan(), { ...DEFAULT_CATALOG_FILTERS, search, credits }).some((item) => item.code === search);
  assert.deepEqual(
    { placeholder: found("CIS 200M", "all"), placeholderAt0: found("CIS 200M", "0"), realAt0: found("CS 5003", "0") },
    { placeholder: true, placeholderAt0: false, realAt0: true },
  );
});

test("the Credits options leave out a placeholder: its 0 credits are not known (#330 TLPM330-4)", () => {
  // CIS 200M is the scraper's placeholder and the only course here with 0 credits. A variable course gives its lowest and highest value.
  const variable: Course = { ...course("CS 5800"), code: "CS 9990", credits: 1, maxCredits: 3 };
  assert.deepEqual(creditFilterValues([course("CIS 200M"), course("CS 5800"), variable]), [1, 3, 4]);
});

test("Explore focus deep-link parses course codes and is consumed once", () => {
  assert.equal(parseExploreFocus("CS 5500"), "CS 5500");
  assert.equal(parseExploreFocus("CS5500"), "CS 5500");
  assert.equal(parseExploreFocus("cs-5500"), "CS 5500");
  assert.equal(parseExploreFocus("not-a-course"), null);
  assert.equal(exploreFocusHref("CS 5500"), `/${DEFAULT_CATALOG_KEY}/explore?focus=CS%205500`);

  const lastApplied = { current: null as string | null };
  const known = new Set(["CS 5500", "CS 5800"]);
  assert.equal(consumeExploreFocus("CS 5500", known, lastApplied), "CS 5500");
  assert.equal(consumeExploreFocus("CS 5500", known, lastApplied), null);
  assert.equal(consumeExploreFocus("CS 5800", known, lastApplied), "CS 5800");
  assert.equal(consumeExploreFocus("CS 9999", known, lastApplied), null);
});
