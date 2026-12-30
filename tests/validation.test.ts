import { strict as assert } from "node:assert";
import test from "node:test";

import type { Catalog, Course, DegreeProgressV2, RequirementExpression, StudentPlan } from "../lib/types";
import {
  dependencyClosure,
  evaluateRequirement,
  expressionLabel,
  getEligibility,
  PLAN_CHECKS,
  PLAN_CHECK_LIST,
  PLAN_ISSUE_LABELS,
  requirementIssueSummary,
  withoutFinalPeriod,
} from "../lib/validation";
import { requirementView, validatePlan } from "../lib/requirements-v2";
import { mscsRequirements } from "./mscs-requirements";

/** A top-level rule group of the MSCS v2 audit: core, breadth, electives or total. */
const group = (progress: DegreeProgressV2, id: string) => {
  const found = progress.root.children.find((child) => child.id === id);
  assert.ok(found, `No rule group ${id}`);
  return found;
};

const none: RequirementExpression = { type: "none" };
const req = (code: string, options: { minimumGrade?: string; concurrent?: boolean } = {}): RequirementExpression => ({
  type: "course",
  code,
  ...options,
});

function course(code: string, overrides: Partial<Course> = {}): Course {
  return {
    code,
    title: code,
    credits: 4,
    description: "",
    prerequisites: none,
    corequisites: none,
    prerequisiteText: "",
    corequisiteText: "",
    prerequisiteCodes: [],
    corequisiteCodes: [],
    unlocks: [],
    breadthCategories: [],
    requirementType: "elective",
    electiveEligible: true,
    topics: [],
    officialUrl: "https://example.test/course",
    uncertainties: [],
    ...overrides,
  };
}

function catalog(extraCourses: Course[] = []): Catalog {
  const courses = [
    course("CS 5010", { requirementType: "core", corequisites: req("CS 5011"), corequisiteCodes: ["CS 5011"] }),
    course("CS 5011", {
      credits: 0,
      requirementType: "core",
      corequisites: req("CS 5010"),
      corequisiteCodes: ["CS 5010"],
    }),
    course("CS 5800", { requirementType: "core" }),
    course("CS 5100", { requirementType: "breadth", breadthCategories: ["systems"] }),
    course("CS 5101", { requirementType: "breadth", breadthCategories: ["systems"] }),
    course("CS 5200", { requirementType: "breadth", breadthCategories: ["theory"] }),
    course("CS 5300", { requirementType: "breadth", breadthCategories: ["software"] }),
    course("CS 6100"),
    course("CS 6110"),
    course("CS 6120"),
    ...extraCourses,
  ];
  return {
    courses,
    requirements: mscsRequirements({
      core: ["CS 5010", "CS 5011", "CS 5800"],
      areas: [
        { id: "systems", name: "Systems", courses: ["CS 5100", "CS 5101"] },
        { id: "theory", name: "Theory", courses: ["CS 5200"] },
        { id: "software", name: "Software", courses: ["CS 5300"] },
      ],
      electives: [
        "CS 6100",
        "CS 6110",
        "CS 6120",
        ...extraCourses
          .filter((candidate) => candidate.requirementType !== "external" && candidate.electiveEligible)
          .map((candidate) => candidate.code),
      ],
    }),
    lastUpdated: "2026-09-10",
    sources: [],
    warnings: [],
  };
}

function plan(overrides: Partial<StudentPlan> = {}): StudentPlan {
  return {
    version: 1,
    completedCourses: [],
    waivedCourses: [],
    completedCredits: {},
    semesters: [],
    ...overrides,
  };
}

test("OR alternatives, AND grouping, grade labels, and unknown propagation", () => {
  const expression: RequirementExpression = {
    type: "all",
    items: [
      req("CS 5000", { minimumGrade: "B" }),
      { type: "any", items: [req("CS 5001"), { type: "unknown", text: "department approval" }] },
    ],
  };
  assert.equal(evaluateRequirement(expression, new Set()).status, "locked");
  const uncertain = evaluateRequirement(expression, new Set(["CS 5000"]));
  assert.equal(uncertain.status, "uncertain");
  assert.deepEqual(uncertain.missing, ["CS 5001"]);
  assert.match(uncertain.reasons.join(" "), /CS 5001.*OR.*department approval/);
  assert.equal(evaluateRequirement(expression, new Set(["CS 5000", "CS 5001"])).status, "eligible");
  assert.match(expressionLabel(expression), /minimum grade B/);
  assert.match(expressionLabel(expression), /AND/);
  assert.match(expressionLabel(expression), /OR/);

  const anyWithTrue: RequirementExpression = {
    type: "any",
    items: [{ type: "unknown", text: "unparsed prose" }, req("CS 5001")],
  };
  assert.equal(evaluateRequirement(anyWithTrue, new Set(["CS 5001"])).status, "eligible");
});

test("ordinary prerequisites reject same-term courses but concurrency metadata permits them", () => {
  assert.equal(evaluateRequirement(req("CS 6100"), new Set(), new Set(["CS 6100"])).status, "locked");
  assert.equal(
    evaluateRequirement(req("CS 6100", { concurrent: true }), new Set(), new Set(["CS 6100"])).status,
    "eligible",
  );
});

test("getEligibility checks prerequisites only and communicates a separate corequisite note", () => {
  const target = course("CS 6200", { prerequisites: none, corequisites: req("CS 6201") });
  const eligibility = getEligibility(target, new Set());
  assert.equal(eligibility.status, "eligible");
  // Both tiers show this note, and a Map-tier program has no degree audit (#126).
  assert.deepEqual(eligibility.reasons, ["Corequisite checked separately: CS 6201."]);
});

test("an unverified requirement ends in one period, and its plan issue says it one time (#139, #160)", () => {
  // The scraper's placeholder for an external course: its text already ends in a period.
  const unavailable: RequirementExpression = {
    type: "unknown",
    text: "Course details for CS 2500 are unavailable in the cached department sources.",
  };
  const external = course("CS 2500", { prerequisites: unavailable, corequisites: unavailable });
  const planned = validatePlan(
    plan({ semesters: [{ id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 2500" }] }] }),
    catalog([external]),
  );
  const unverified = "Course details for CS 2500 are unavailable in the cached department sources.";
  assert.deepEqual(
    {
      reasons: getEligibility(external, new Set()).reasons,
      messages: planned.issues.filter((issue) => issue.courseCode === "CS 2500").map((issue) => issue.message),
    },
    {
      // The reason does not echo "could not be verified", and the corequisite repeats the same text, so it gets no note (#330).
      reasons: ["Unverified requirement: Course details for CS 2500 are unavailable in the cached department sources."],
      // A rule that is only the text gives the text, not "could not be verified: unverified requirement: ..." (#330).
      messages: [`Prerequisite could not be verified: ${unverified}`, `Corequisite could not be verified: ${unverified}`],
    },
  );
});

test("an OR rule with an unverified alternative names each alternative one time (#160)", () => {
  // CS 5330 on the Audit tier. The reasons named each unmet alternative again after the rule.
  const cs5330 = course("CS 5330", {
    prerequisites: { type: "any", items: [req("MATH 2331", { minimumGrade: "D-" }), { type: "unknown", text: "graduate program admission" }] },
  });
  const planned = validatePlan(
    plan({ semesters: [{ id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 5330" }] }] }),
    catalog([cs5330]),
  );
  const rule = "(MATH 2331 (minimum grade D-) OR unverified requirement: graduate program admission)";
  assert.deepEqual(
    {
      reasons: getEligibility(cs5330, new Set()).reasons,
      messages: planned.issues.filter((issue) => issue.courseCode === "CS 5330").map((issue) => issue.message),
    },
    { reasons: [`Requires one of the alternatives in ${rule}.`], messages: [`Prerequisite could not be verified: ${rule}.`] },
  );
});

test("a nested OR rule shows as one flat list of alternatives (#160)", () => {
  // CY 5200 on the Map tier: four nested OR groups gave about 1000 characters of "((((... OR ...)".
  const grade = (code: string, minimumGrade: string) => req(code, { minimumGrade });
  const nested: RequirementExpression = { type: "any", items: [grade("CS 2550", "D-"), grade("CY 2550", "D-")] };
  const cy5200 = course("CY 5200", {
    prerequisites: {
      type: "any",
      items: [
        { type: "any", items: [{ type: "any", items: [nested, grade("IA 5010", "C-")] }, grade("CY 5010", "C-")] },
        { type: "unknown", text: "graduate program admission" },
      ],
    },
  });
  const planned = validatePlan(
    plan({ semesters: [{ id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CY 5200" }] }] }),
    catalog([cy5200]),
  );
  const rule =
    "(CS 2550 (minimum grade D-) OR CY 2550 (minimum grade D-) OR IA 5010 (minimum grade C-) OR CY 5010 (minimum grade C-) OR unverified requirement: graduate program admission)";
  assert.deepEqual(
    {
      reasons: getEligibility(cy5200, new Set()).reasons,
      messages: planned.issues.filter((issue) => issue.courseCode === "CY 5200").map((issue) => issue.message),
    },
    { reasons: [`Requires one of the alternatives in ${rule}.`], messages: [`Prerequisite could not be verified: ${rule}.`] },
  );
});

test("a rule whose courses share one grade says the grade one time (#166)", () => {
  // DADS 7305 on the Audit tier: 13 nested OR alternatives, and each one said "(minimum grade C)".
  const gradeC = (code: string) => req(code, { minimumGrade: "C" });
  const dads7305 = course("DADS 7305", {
    prerequisites: { type: "any", items: [{ type: "any", items: [gradeC("CS 6140"), gradeC("CS 6180")] }, gradeC("IE 7615")] },
  });
  const planned = validatePlan(
    plan({ semesters: [{ id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "DADS 7305" }] }] }),
    catalog([dads7305]),
  );
  const rule = "(CS 6140 OR CS 6180 OR IE 7615) (minimum grade C)";
  assert.deepEqual(
    {
      reasons: getEligibility(dads7305, new Set()).reasons,
      messages: planned.issues.filter((issue) => issue.courseCode === "DADS 7305").map((issue) => issue.message),
      // Concurrent enrollment is a course detail too. Different details stay with each course.
      shared: expressionLabel({ type: "all", items: [req("MATH 2341", { concurrent: true }), req("MATH 315M", { concurrent: true })] }),
      mixed: expressionLabel({ type: "any", items: [gradeC("CS 6140"), req("CS 6180", { minimumGrade: "B" }), req("IE 7615")] }),
    },
    {
      reasons: [`Requires one of the alternatives in ${rule}.`],
      messages: [`Prerequisite not met: ${rule}.`],
      shared: "(MATH 2341 AND MATH 315M) (concurrent enrollment allowed)",
      mixed: "(CS 6140 (minimum grade C) OR CS 6180 (minimum grade B) OR IE 7615)",
    },
  );
});

test("an unmet AND rule names the missing parts only when another part is met (#160)", () => {
  const target = course("CS 6650", {
    prerequisites: { type: "all", items: [req("CS 5010"), req("CS 5800"), { type: "unknown", text: "instructor permission" }] },
  });
  const messages = (completedCourses: string[]) =>
    validatePlan(
      plan({ completedCourses, semesters: [{ id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 6650" }] }] }),
      catalog([target]),
    ).issues.filter((issue) => issue.courseCode === "CS 6650").map((issue) => issue.message);
  const rule = "(CS 5010 AND CS 5800 AND unverified requirement: instructor permission)";
  assert.deepEqual(
    { noneMet: messages([]), oneMet: messages(["CS 5010"]), reasons: getEligibility(target, new Set(["CS 5010"])).reasons },
    {
      noneMet: [`Prerequisite not met: ${rule}.`],
      oneMet: [`Prerequisite not met: ${rule}. Missing CS 5800.`],
      reasons: [`Requires all of ${rule}.`, "Missing CS 5800."],
    },
  );
});

test("a nested corequisite rule shows as one flat list in the eligibility note and the plan issue (#160)", () => {
  const nestedOr: RequirementExpression = { type: "any", items: [{ type: "any", items: [req("CS 6202"), req("CS 6203")] }, req("CS 6204")] };
  const target = course("CS 6201", { corequisites: nestedOr });
  const planned = validatePlan(
    plan({ semesters: [{ id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 6201" }] }] }),
    catalog([target]),
  );
  const rule = "(CS 6202 OR CS 6203 OR CS 6204)";
  assert.deepEqual(
    {
      reasons: getEligibility(target, new Set()).reasons,
      messages: planned.issues.filter((issue) => issue.courseCode === "CS 6201").map((issue) => issue.message),
    },
    { reasons: [`Corequisite checked separately: ${rule}.`], messages: [`Corequisite not met: ${rule}.`] },
  );
});

test("an empty OR rule stays locked after the rules are flattened (#160)", () => {
  // The catalog validator rejects an empty group, but the planner must still fail closed on one.
  const emptyOr: RequirementExpression = { type: "any", items: [] };
  const top = course("CS 6660", { prerequisites: emptyOr });
  const inAnd = course("CS 6661", { prerequisites: { type: "all", items: [req("CS 5010"), emptyOr] } });
  const planned = validatePlan(
    plan({ semesters: [{ id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 6660" }] }] }),
    catalog([top]),
  );
  assert.deepEqual(
    {
      status: [getEligibility(top, new Set()).status, getEligibility(inAnd, new Set(["CS 5010"])).status],
      messages: planned.issues.filter((issue) => issue.courseCode === "CS 6660").map((issue) => issue.message),
    },
    { status: ["locked", "locked"], messages: ["Prerequisite not met: one of an empty requirement list."] },
  );
});

test("the short form of a requirement issue names only the unverified part of its own rule (#330 PM326-2)", () => {
  const target = course("CS 6300", {
    prerequisites: { type: "any", items: [req("CS 5010", { minimumGrade: "C" }), { type: "unknown", text: "graduate program admission." }] },
    corequisites: { type: "all", items: [req("CS 6301"), { type: "unknown", text: "instructor permission" }, { type: "unknown", text: "" }, { type: "unknown", text: "instructor permission." }] },
  });
  assert.deepEqual(
    [
      requirementIssueSummary({ kind: "prerequisite", severity: "warning" }, target),
      requirementIssueSummary({ kind: "corequisite", severity: "warning" }, target),
      requirementIssueSummary({ kind: "prerequisite", severity: "error" }, target),
      requirementIssueSummary({ kind: "corequisite", severity: "warning" }, course("CS 6302")),
    ],
    [
      "Prerequisite could not be verified: graduate program admission",
      "Corequisite could not be verified: instructor permission; unspecified text",
      // An unmet rule has no unverified cause to name: the issue rail gives its full rule.
      "Prerequisite not met",
      "Corequisite could not be verified",
    ],
  );
});

test("an unverified requirement reason drops the final period and spaces of its catalog text (#139)", () => {
  const approval: RequirementExpression = { type: "unknown", text: "department approval. " };
  assert.deepEqual(evaluateRequirement(approval, new Set()).reasons, [
    "Unverified requirement: department approval.",
  ]);
});

test("dependency closures are cycle safe in both directions", () => {
  const a = course("CS 7000", { prerequisites: req("CS 7001"), prerequisiteCodes: ["CS 7001"] });
  const b = course("CS 7001", { prerequisites: req("CS 7000"), prerequisiteCodes: ["CS 7000"] });
  assert.deepEqual([...dependencyClosure("CS 7000", [a, b], "upstream")], ["CS 7001"]);
  assert.deepEqual([...dependencyClosure("CS 7000", [a, b], "downstream")], ["CS 7001"]);
});

test("plan ordering enforces earlier prerequisites and accepts same-term corequisites", () => {
  const prerequisiteTarget = course("CS 6200", { prerequisites: req("CS 6100") });
  const sameTerm = validatePlan(
    plan({
      semesters: [
        {
          id: "fall-2026",
          name: "Fall 2026",
          type: "academic",
          courses: [{ code: "CS 6100" }, { code: "CS 6200" }],
        },
      ],
    }),
    catalog([prerequisiteTarget]),
  );
  assert.ok(sameTerm.issues.some((issue) => issue.kind === "prerequisite" && issue.courseCode === "CS 6200"));
  assert.equal(sameTerm.plannedCredits, 4);

  const earlier = validatePlan(
    plan({
      semesters: [
        { id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 6100" }] },
        { id: "spring-2027", name: "Spring 2027", type: "academic", courses: [{ code: "CS 6200" }] },
      ],
    }),
    catalog([prerequisiteTarget]),
  );
  assert.equal(earlier.issues.some((issue) => issue.kind === "prerequisite"), false);
  assert.equal(earlier.plannedCredits, 8);

  const concurrentTarget = course("CS 6210", { prerequisites: req("CS 6100", { concurrent: true }) });
  const concurrentPlan = validatePlan(
    plan({
      semesters: [
        {
          id: "fall-2026",
          name: "Fall 2026",
          type: "academic",
          courses: [{ code: "CS 6100" }, { code: "CS 6210" }],
        },
      ],
    }),
    catalog([concurrentTarget]),
  );
  assert.equal(concurrentPlan.issues.some((issue) => issue.kind === "prerequisite"), false);
  assert.equal(concurrentPlan.plannedCredits, 8);

  const waivedPrerequisite = validatePlan(
    plan({
      waivedCourses: ["CS 6100"],
      semesters: [
        { id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 6200" }] },
      ],
    }),
    catalog([prerequisiteTarget]),
  );
  assert.equal(waivedPrerequisite.issues.some((issue) => issue.kind === "prerequisite"), false);
  assert.equal(waivedPrerequisite.plannedCredits, 4);
  assert.equal(waivedPrerequisite.earnedCredits, 0);

  const reciprocalCorequisites = validatePlan(
    plan({
      semesters: [
        {
          id: "fall-2026",
          name: "Fall 2026",
          type: "academic",
          courses: [{ code: "CS 5010" }, { code: "CS 5011" }],
        },
      ],
    }),
    catalog(),
  );
  assert.equal(reciprocalCorequisites.issues.some((issue) => issue.kind === "corequisite"), false);
  assert.equal(reciprocalCorequisites.plannedCredits, 4);
  assert.ok(group(reciprocalCorequisites, "core").courses.includes("CS 5011"));
});

test("the plan checks name one check for each kind of issue that the planner raises (#141)", () => {
  // One plan that has each kind of plan issue.
  const progress = validatePlan(
    plan({
      completedCourses: ["MATH 5999"],
      completedCredits: { "CS 6100": 4 },
      semesters: [
        {
          id: "fall-2026",
          name: "Fall 2026",
          type: "academic",
          courses: [{ code: "CS 6200" }, { code: "CS 5010" }, { code: "CS 5010" }],
        },
      ],
    }),
    catalog([course("CS 6200", { prerequisites: req("CS 5800") })]),
  );
  const raised = [...new Set(progress.issues.map((issue) => issue.kind))].sort();
  assert.deepEqual(raised, ["corequisite", "credits", "duplicate", "prerequisite", "unknown"]);
  assert.deepEqual(Object.keys(PLAN_CHECKS).sort(), raised);
  assert.equal(PLAN_CHECK_LIST, "prerequisites, corequisites, duplicate courses, courses not in the catalog, and credit values");
});

test("each issue rail label is the name of its plan check in the singular (#330 TP335-1)", () => {
  // Two maps hold the words. A rename of one plan check name must also rename its label.
  for (const [kind, name] of Object.entries(PLAN_CHECKS) as [keyof typeof PLAN_CHECKS, string][]) {
    // The singular drops one final "s" of a word: "courses not in the catalog" -> "course not in the catalog".
    const singulars = [...name.matchAll(/s\b/g)].map((match) => name.slice(0, match.index) + name.slice(match.index + 1));
    assert.ok(singulars.includes(PLAN_ISSUE_LABELS[kind]), `${kind}: the label "${PLAN_ISSUE_LABELS[kind]}" is not "${name}" in the singular`);
  }
});

test("breadth allocation uses three unique courses across category ids and leaves extra breadth for electives", () => {
  const progress = validatePlan(
    plan({
      completedCourses: [
        "CS 5010",
        "CS 5011",
        "CS 5800",
        "CS 5100",
        "CS 5101",
        "CS 5200",
        "CS 5300",
        "CS 6100",
        "CS 6110",
      ],
    }),
    catalog(),
  );
  assert.equal(progress.earnedCredits, 32);
  assert.equal(group(progress, "breadth").courses.length, 3);
  assert.equal(new Set(group(progress, "breadth").courses).size, 3);
  assert.ok(group(progress, "breadth").areas.length >= 2);
  assert.equal(group(progress, "breadth").satisfied, true);
  assert.equal(group(progress, "electives").credits, 12);
  assert.equal(progress.satisfied, true);
});

test("breadth diversity cannot count one course twice", () => {
  const narrowCatalog = catalog();
  requirementView(narrowCatalog.requirements).breadth!.areas = [
    { id: "systems", name: "Systems", courses: ["CS 5100", "CS 5101", "CS 5200"] },
    { id: "theory", name: "Theory", courses: [] },
  ];
  const progress = validatePlan(
    plan({ completedCourses: ["CS 5100", "CS 5101", "CS 5200"] }),
    narrowCatalog,
  );
  assert.equal(group(progress, "breadth").courses.length, 3);
  assert.deepEqual(group(progress, "breadth").areas, ["systems"]);
  assert.equal(group(progress, "breadth").satisfied, false);
});

test("waived core grants no credit while zero-credit recitation remains satisfied", () => {
  const progress = validatePlan(
    plan({
      waivedCourses: ["CS 5010"],
      completedCourses: [
        "CS 5011",
        "CS 5800",
        "CS 5100",
        "CS 5101",
        "CS 5200",
        "CS 5300",
        "CS 6100",
        "CS 6110",
        "CS 6120",
      ],
    }),
    catalog(),
  );
  assert.equal(progress.earnedCredits, 32);
  assert.deepEqual(group(progress, "core").waived, ["CS 5010"]);
  assert.ok(group(progress, "core").courses.includes("CS 5011"));
  assert.equal(group(progress, "core").satisfied, true);
  assert.equal(progress.satisfied, true);
});

test("duplicate completed/planned courses count once and fixed overrides cannot inflate credits", () => {
  const progress = validatePlan(
    plan({
      completedCourses: ["CS 6100", "CS 6100"],
      completedCredits: { "CS 6100": 20 },
      semesters: [
        {
          id: "fall-2026",
          name: "Fall 2026",
          type: "academic",
          courses: [{ code: "CS 6100", credits: 20 }, { code: "CS 6110", credits: 20 }],
        },
      ],
    }),
    catalog(),
  );
  assert.equal(progress.earnedCredits, 4);
  assert.equal(progress.plannedCredits, 4);
  assert.ok(progress.issues.some((issue) => issue.kind === "duplicate"));
  assert.ok(progress.issues.some((issue) => issue.kind === "credits" && issue.courseCode === "CS 6110"));
  assert.equal(progress.satisfied, false);
});

test("known external and unknown completed prerequisites unlock without earning degree credit", () => {
  const external = course("MATH 5000", { credits: 0, requirementType: "external", electiveEligible: false });
  const target = course("CS 6200", { prerequisites: req("MATH 5000") });
  const known = validatePlan(
    plan({
      completedCourses: ["MATH 5000"],
      semesters: [
        { id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 6200" }] },
      ],
    }),
    catalog([external, target]),
  );
  assert.equal(known.earnedCredits, 0);
  assert.equal(known.plannedCredits, 4);
  assert.equal(known.issues.some((issue) => issue.kind === "prerequisite"), false);

  const unknownTarget = course("CS 6210", { prerequisites: req("MATH 5999") });
  const unknown = validatePlan(
    plan({
      completedCourses: ["MATH 5999"],
      semesters: [
        { id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 6210" }] },
      ],
    }),
    catalog([unknownTarget]),
  );
  assert.equal(unknown.earnedCredits, 0);
  assert.equal(unknown.plannedCredits, 4);
  assert.ok(unknown.issues.some((issue) => issue.kind === "unknown" && issue.courseCode === "MATH 5999"));
  assert.equal(unknown.satisfied, false);
});

test("variable credits require explicit bounded selections for completed and planned courses", () => {
  const variable = course("CS 6200", { credits: 1, maxCredits: 4 });
  const missing = validatePlan(plan({ completedCourses: ["CS 6200"] }), catalog([variable]));
  assert.equal(missing.earnedCredits, 0);
  assert.ok(missing.issues.some((issue) => issue.kind === "credits"));

  const selected = validatePlan(
    plan({
      completedCourses: ["CS 6200"],
      completedCredits: { "CS 6200": 3 },
      semesters: [
        { id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 6120" }] },
      ],
    }),
    catalog([variable]),
  );
  assert.equal(selected.earnedCredits, 3);
  assert.equal(selected.plannedCredits, 4);

  const outOfRange = validatePlan(
    plan({
      semesters: [
        { id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 6200", credits: 5 }] },
      ],
    }),
    catalog([variable]),
  );
  assert.equal(outOfRange.plannedCredits, 0);
  assert.ok(outOfRange.issues.some((issue) => issue.kind === "credits"));
});

test("unknown requirement syntax remains an audit blocker", () => {
  const uncertainCourse = course("CS 6200", { prerequisites: { type: "unknown", text: "permission wording" } });
  const progress = validatePlan(
    plan({
      semesters: [
        { id: "fall-2026", name: "Fall 2026", type: "academic", courses: [{ code: "CS 6200" }] },
      ],
    }),
    catalog([uncertainCourse]),
  );
  assert.equal(progress.plannedCredits, 0);
  assert.ok(progress.issues.some((issue) => issue.kind === "prerequisite" && issue.severity === "warning"));
  assert.equal(progress.satisfied, false);
  assert.ok(progress.notes.some((note) => /GPA.*official university audit/i.test(note)));
  assert.ok(progress.notes.some((note) => /offerings.*unknown/i.test(note)));
});

test("withoutFinalPeriod removes final periods and spaces in linear time", () => {
  assert.deepEqual(
    ["sources.", "sources. . \n", "Ph.D", "...", "a", ""].map(withoutFinalPeriod),
    ["sources", "sources", "Ph.D", "", "a", ""],
  );
  // Scraped text can hold a long run of spaces that does not end the text. A /[.\s]+$/ regex retries that run
  // from each start, so 10 times the spaces take about 100 times as long. A linear scan takes 10 times at most.
  // A slow runner slows both sizes alike, so compare two sizes, not a fixed wall-clock limit (#180).
  // The fastest of 5 runs skips a GC or scheduler pause. For this input the real scan is O(1), about 0.0005 ms,
  // so the 1 ms floor, not the ratio, is the real limit for the real function. The ratio catches the regex (#316).
  const fastestMs = (spaces: number) => {
    const text = `${" ".repeat(spaces)}x`;
    let fastest = Infinity;
    for (let run = 0; run < 5; run += 1) {
      const started = performance.now();
      const result = withoutFinalPeriod(text);
      fastest = Math.min(fastest, performance.now() - started);
      assert.equal(result, text);
    }
    return fastest;
  };
  const small = fastestMs(5_000);
  const large = fastestMs(50_000);
  const limit = small * 30 + 1;
  assert.ok(
    large < limit,
    `withoutFinalPeriod is linear: ${small.toFixed(3)} ms for 5 000 spaces, ${large.toFixed(3)} ms for 50 000 (limit ${limit.toFixed(3)} ms)`,
  );
});
