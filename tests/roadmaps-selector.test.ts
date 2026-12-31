import { strict as assert } from "node:assert";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";

import { AppContext, useAppContextValue } from "../components/app-provider";
import CourseGraph, { GraphInspectorActions, graphStatus, graphStudentFacts, nodeRequirementCopy } from "../components/course-graph";
import { CourseDetail } from "../components/course-dialogs";
import { RoadmapSelectorView, type RoadmapSelectorViewProps } from "../components/roadmap-selector";
import type { UniversityRoadmapSummary } from "../lib/source-types";
import { earliestTakeTerm, prerequisiteChecks, programMapCodes } from "../lib/graph";
import { emptyPlan } from "../lib/plan";
import {
  groupUniversities,
  isProgramSelectable,
  isUniversitySelectable,
  programDisplayName,
  programStatusText,
  resolveGraphCourses,
  resolveProgramScope,
  roadmapFocusCourse,
  roadmapProgramLabel,
  sortPrograms,
  universityStatusText,
} from "../lib/roadmaps";
import type { Catalog, Course, DiscoveredProgram, ProgramRoadmap, StudentPlan } from "../lib/types";
import { getEligibility } from "../lib/validation";
import { readProgramCatalog } from "../lib/program-catalog";
import { validatePlan } from "../lib/requirements-v2";
import { mscsRequirements } from "./mscs-requirements";

const summary = (overrides: Partial<UniversityRoadmapSummary>): UniversityRoadmapSummary => ({
  id: "example-university",
  university: "Example University",
  region: "us",
  priority: 1,
  catalogUrl: "https://catalog.example.edu/",
  support: "supported",
  enabled: true,
  status: { version: 1, universityId: "example-university", status: "queued", discoveryStatus: "ready", queue: [], counts: { queued: 0, ready: 0, unsupported: 0, error: 0 }, updatedAt: "2026-09-16T00:00:00.000Z" },
  ...overrides,
});

const program = (overrides: Partial<DiscoveredProgram>): DiscoveredProgram => ({
  id: "program-1",
  universityId: "example-university",
  university: "Example University",
  officialUrl: "https://catalog.example.edu/programs/1/",
  status: "queued",
  statusUpdatedAt: "2026-09-16T00:00:00.000Z",
  ...overrides,
});

const roadmap = (overrides: Partial<ProgramRoadmap>): ProgramRoadmap => ({
  universityId: "example-university",
  university: "Example University",
  programId: "program-1",
  program: "Example Program, MS",
  adapter: "fixture-adapter",
  officialUrl: "https://catalog.example.edu/programs/1/",
  programCourseCodes: ["CS 5010", "CS 5500"],
  courses: [],
  lastUpdated: "2026-09-16T00:00:00.000Z",
  sources: ["https://catalog.example.edu/programs/1/"],
  warnings: [],
  ...overrides,
});

test("groupUniversities splits US before world and preserves order", () => {
  const entries = [
    summary({ id: "world-1", region: "world" }),
    summary({ id: "us-1", region: "us" }),
    summary({ id: "us-2", region: "us" }),
  ];
  const { us, world } = groupUniversities(entries);
  assert.deepEqual(us.map((entry) => entry.id), ["us-1", "us-2"]);
  assert.deepEqual(world.map((entry) => entry.id), ["world-1"]);
});

test("university status text and selectability cover every registry state", () => {
  const statusOf = (status: UniversityRoadmapSummary["status"]["status"]) =>
    ({ ...summary({}).status, status });
  assert.equal(universityStatusText(summary({ support: "unverified" })), "Unverified");
  assert.equal(universityStatusText(summary({ support: "unsupported" })), "Unsupported");
  assert.equal(universityStatusText(summary({ status: statusOf("ready") })), "Ready");
  assert.equal(universityStatusText(summary({ status: statusOf("error") })), "Unavailable");
  assert.equal(isUniversitySelectable(summary({ support: "unverified" })), false);
  assert.equal(isUniversitySelectable(summary({ support: "unsupported" })), false);
  assert.equal(isUniversitySelectable(summary({ status: statusOf("error") })), false);
  // Supported + queued is not enough; a university needs ready program data (D1).
  assert.equal(isUniversitySelectable(summary({})), false);
  const ready = summary({
    status: { ...statusOf("ready"), counts: { queued: 0, ready: 2, unsupported: 0, error: 0 } },
  });
  assert.equal(isUniversitySelectable(ready), true);
});

test("program status text and selectability accept only ready programs", () => {
  assert.equal(programStatusText(program({ status: "ready" })), "Ready");
  assert.equal(programStatusText(program({ status: "error" })), "Unavailable");
  assert.equal(isProgramSelectable(program({ status: "queued" })), false);
  assert.equal(isProgramSelectable(program({ status: "ready" })), true);
});

function course(code: string): Course {
  return {
    code,
    title: code,
    credits: 4,
    description: "",
    prerequisites: { type: "none" },
    corequisites: { type: "none" },
    prerequisiteText: "",
    corequisiteText: "",
    prerequisiteCodes: [],
    corequisiteCodes: [],
    unlocks: [],
    breadthCategories: [],
    requirementType: "program",
    electiveEligible: false,
    topics: [],
    officialUrl: "https://catalog.example.edu/courses/x",
    uncertainties: [],
  };
}

function catalog(courses: Course[]): Catalog {
  return {
    courses,
    requirements: mscsRequirements({
      core: ["CS 5010"],
      areas: [{ id: "systems", name: "Systems", courses: ["CS 5010"] }],
      electives: [],
      breadth: { count: 1, minAreas: 1, credits: 1 },
      electiveCredits: 4,
      officialUrl: "https://catalog.example.edu/",
      lastUpdated: "2026-09-16T00:00:00.000Z",
    }),
    lastUpdated: "2026-09-16T00:00:00.000Z",
    sources: ["https://catalog.example.edu/"],
    warnings: [],
  };
}

test("roadmap overrides course data and program scope, and restores catalog defaults otherwise", () => {
  const defaultCatalog = catalog([course("CS 5010")]);
  const selected = roadmap({ courses: [course("CS 5500")] });

  assert.deepEqual(resolveGraphCourses(defaultCatalog, selected).map((entry) => entry.code), ["CS 5500"]);
  assert.deepEqual(resolveGraphCourses(defaultCatalog, null).map((entry) => entry.code), ["CS 5010"]);

  assert.deepEqual([...resolveProgramScope(defaultCatalog, selected)], ["CS 5010", "CS 5500"]);
  assert.equal(resolveProgramScope(defaultCatalog, null).has("CS 5010"), true);

  assert.equal(roadmapFocusCourse(selected), "CS 5010");
  assert.equal(roadmapProgramLabel(selected, { program: "Computer Science, MSCS—Seattle" }), "Example Program, MS");
  assert.equal(roadmapProgramLabel(null, { program: "Computer Science, MSCS—Seattle" }), "Computer Science, MSCS—Seattle");
  assert.equal(roadmapProgramLabel(null, null), "current");
});

test("resolveProgramScope falls back to programMapCodes for the default catalog", () => {
  const defaultCatalog = catalog([course("CS 5010"), course("CS 5500")]);
  const scope = resolveProgramScope(defaultCatalog, null);
  const expected = programMapCodes(defaultCatalog.courses, defaultCatalog.requirements);
  assert.deepEqual([...scope].sort(), [...expected].sort());
});

test("program labels remove generated suffixes and ready programs sort first", () => {
  const unnamed = program({ id: "global-doctoral-research-a4e438d122", name: undefined, status: "queued" });
  const ready = program({ id: "ready-program", name: " Ready Program ", status: "ready" });
  assert.equal(programDisplayName(unnamed), "Global Doctoral Research");
  assert.equal(programDisplayName(ready), "Ready Program");
  assert.deepEqual(sortPrograms([unnamed, ready]).map((entry) => entry.id), ["ready-program", "global-doctoral-research-a4e438d122"]);
});

const selectorViewProps = (overrides: Partial<RoadmapSelectorViewProps> = {}): RoadmapSelectorViewProps => ({
  universities: [],
  loading: false,
  error: null,
  universityId: "",
  programs: [],
  programsLoading: false,
  programsError: null,
  programId: "",
  roadmapLoading: false,
  roadmapError: null,
  onUniversityChange: () => {},
  onProgramChange: () => {},
  onReset: () => {},
  onRetryUniversities: () => {},
  onRetryPrograms: () => {},
  onRetryRoadmap: () => {},
  ...overrides,
});

test("selector render groups universities, prioritizes ready programs, and exposes status guidance", () => {
  const readyUniversity = summary({
    id: "us-ready",
    university: "Ready US University",
    status: { ...summary({}).status, status: "ready", counts: { queued: 0, ready: 1, unsupported: 0, error: 0 } },
  });
  const blockedUniversity = summary({
    id: "us-blocked",
    university: "Blocked US University",
    support: "unverified",
  });
  const worldUniversity = summary({ id: "world-queued", university: "Queued World University", region: "world" });
  const markup = renderToStaticMarkup(createElement(RoadmapSelectorView, selectorViewProps({
    universities: [worldUniversity, blockedUniversity, readyUniversity],
    universityId: "us-ready",
    programs: [
      program({ id: "queued-program-a4e438d122", name: undefined, status: "queued" }),
      program({ id: "ready-program", name: "Ready Program, MS", status: "ready" }),
    ],
  })));

  const usGroup = markup.indexOf('<optgroup label="United States">');
  const worldGroup = markup.indexOf('<optgroup label="World">');
  assert.ok(usGroup >= 0 && worldGroup > usGroup);
  const blockedOption = markup.slice(markup.indexOf('value="us-blocked"'), markup.indexOf('value="us-blocked"') + 120);
  assert.match(blockedOption, /disabled/);
  assert.ok(markup.indexOf('value="ready-program"') < markup.indexOf('value="queued-program-a4e438d122"'));
  assert.match(markup, /Global|Ready Program, MS/);
  assert.match(markup, /Status guide/);
  assert.match(markup, /Queued.*waiting for crawl/);
  assert.match(markup, /Unverified.*needs review/);

  const errorMarkup = renderToStaticMarkup(createElement(RoadmapSelectorView, selectorViewProps({ error: "temporary failure" })));
  assert.match(errorMarkup, /Retry loading universities/);
  // The list failed, so no option has a status label. "Queued ... waiting for crawl" must not sit above the true cause (#151).
  assert.doesNotMatch(errorMarkup, /Status guide|waiting for crawl/);
});

test("selector hides the university control when no university has ready data (D1)", () => {
  // Queued is not enough: production ships no data/catalogs/, so a supported but
  // queued university still has zero programs and must not render a dead control.
  const statusOf = (status: UniversityRoadmapSummary["status"]["status"]): UniversityRoadmapSummary["status"] =>
    ({ ...summary({}).status, status });
  const queued = summary({ id: "northeastern", university: "Northeastern", status: { ...statusOf("queued"), counts: { queued: 0, ready: 0, unsupported: 0, error: 0 } } });
  assert.equal(isUniversitySelectable(queued), false);
  const hidden = renderToStaticMarkup(createElement(RoadmapSelectorView, selectorViewProps({ universities: [queued] })));
  assert.equal(hidden, "");

  const ready = summary({
    id: "example-university",
    status: { ...statusOf("ready"), counts: { queued: 0, ready: 1, unsupported: 0, error: 0 } },
  });
  const shown = renderToStaticMarkup(createElement(RoadmapSelectorView, selectorViewProps({ universities: [ready] })));
  assert.match(shown, /id="roadmap-university"/);

  const unverified = summary({ id: "mit", university: "MIT", support: "unverified" });
  assert.equal(
    renderToStaticMarkup(createElement(RoadmapSelectorView, selectorViewProps({ universities: [unverified] }))),
    "",
  );
});

test("a partly crawled university is selectable once it has a ready program (D1)", () => {
  // summarize() reports "queued" while ANY program is queued, so a partial local
  // crawl (1 ready, many queued) must still open its ready roadmaps.
  const partial = summary({
    status: { ...summary({}).status, status: "queued", queue: ["q-1"], counts: { queued: 1, ready: 1, unsupported: 0, error: 0 } },
  });
  assert.equal(isUniversitySelectable(partial), true);
  const shown = renderToStaticMarkup(createElement(RoadmapSelectorView, selectorViewProps({ universities: [partial] })));
  assert.match(shown, /id="roadmap-university"/);
  assert.doesNotMatch(shown, /<option[^>]*value="example-university"[^>]*disabled/);
});

test("a supported queued university with no ready program is not selectable (D1)", () => {
  const empty = summary({
    status: { ...summary({}).status, status: "queued", queue: ["q-1"], counts: { queued: 1, ready: 0, unsupported: 0, error: 0 } },
  });
  assert.equal(isUniversitySelectable(empty), false);
});

test("a fully ready university is selectable (D1)", () => {
  const ready = summary({
    status: { ...summary({}).status, status: "ready", counts: { queued: 0, ready: 3, unsupported: 0, error: 0 } },
  });
  assert.equal(isUniversitySelectable(ready), true);
});

test("a partly crawled university lists only its ready programs as openable (D1)", () => {
  const partial = summary({
    status: { ...summary({}).status, status: "queued", queue: ["queued-program"], counts: { queued: 1, ready: 1, unsupported: 0, error: 0 } },
  });
  const markup = renderToStaticMarkup(createElement(RoadmapSelectorView, selectorViewProps({
    universities: [partial],
    universityId: "example-university",
    programs: [program({ id: "queued-program", name: "Queued Program", status: "queued" }), program({ id: "ready-program", name: "Ready Program", status: "ready" })],
  })));
  assert.match(markup, /Ready programs \(1\)/);
  assert.match(markup, /<option value="ready-program">Ready Program/);
  assert.match(markup, /<option value="queued-program" disabled="">Queued Program/);
});

test("the real shipped university list has no selectable university without catalogs (D1)", async () => {
  const { loadUniversityDirectory } = await import("../lib/university-directory");
  const { listRoadmapUniversities } = await import("../lib/roadmap-reader");
  const rootDir = await mkdtemp(path.join(tmpdir(), "roadmap-no-catalogs-"));
  try {
    const universities = await loadUniversityDirectory(
      path.join(process.cwd(), "catalog-service", "universities.json"),
    );
    const summaries = await listRoadmapUniversities(universities, rootDir);
    assert.equal(summaries.length, 40);
    assert.equal(summaries.filter(isUniversitySelectable).length, 0);
    assert.equal(
      renderToStaticMarkup(createElement(RoadmapSelectorView, selectorViewProps({ universities: summaries }))),
      "",
    );
  } finally {
    await rm(rootDir, { recursive: true, force: true });
  }
});

test("a lost program list keeps the selector on screen: it opens by itself and gives the cause (#186)", async (t) => {
  const { loadUniversityDirectory } = await import("../lib/university-directory");
  const { listRoadmapUniversities } = await import("../lib/roadmap-reader");
  const { PROGRAMS, publishedCopy } = await import("./published-copy");
  const rootDir = await publishedCopy();
  t.after(() => rm(rootDir, { recursive: true, force: true }));
  await rm(path.join(rootDir, PROGRAMS));
  t.mock.method(console, "error", () => {}); // The reader logs the lost list (#151).
  // The app list (/api/roadmaps). Northeastern is published, so its list is lost, not queued.
  const universities = await listRoadmapUniversities(
    await loadUniversityDirectory(path.join(rootDir, "catalog-service", "universities.json")),
    rootDir,
  );
  assert.equal(universities.filter(isUniversitySelectable).length, 0);
  const markup = renderToStaticMarkup(createElement(RoadmapSelectorView, selectorViewProps({ universities })));
  // No university can open, but the cause must stay on screen (#151). The panel opens, as for a failed list load.
  assert.match(markup, /^<details[^>]* open=""/);
  assert.match(markup, />Northeastern \(Unavailable\)</);
  assert.match(markup, /Unable to load programs for Northeastern: The program list \(programs\.json\) is missing\. <button[^>]*>Retry loading programs</);
});

test("roadmap override hides Northeastern inspector actions", () => {
  const selected = course("CS 5500");
  const props = {
    selected,
    recorded: false,
    onAddToPlan: () => {},
    onOpenCourse: () => {},
  };
  const defaultMarkup = renderToStaticMarkup(createElement(GraphInspectorActions, { ...props, overrideActive: false }));
  assert.match(defaultMarkup, /Add to Plan/);
  assert.match(defaultMarkup, /Full course details/);
  assert.equal(renderToStaticMarkup(createElement(GraphInspectorActions, { ...props, overrideActive: true })), "");
});

test("foreign roadmap does not reuse NEU plan status for overlapping course codes", () => {
  const neuPlan: StudentPlan = {
    ...emptyPlan(),
    completedCourses: ["CS 5010"],
    waivedCourses: ["CS 5500"],
  };
  neuPlan.semesters[0]!.courses.push({ code: "CS 5800" });
  const overlapping = course("CS 5010");
  const waivedTwin = course("CS 5500");
  const dependent: Course = {
    ...course("CS 5800"),
    prerequisites: { type: "course", code: "CS 5010" },
    prerequisiteCodes: ["CS 5010"],
  };
  const foreignRoadmap = roadmap({
    universityId: "example-university",
    university: "Example University",
    programCourseCodes: ["CS 5010", "CS 5500", "CS 5800"],
    courses: [overlapping, waivedTwin, dependent],
  });

  const neu = graphStudentFacts(false, neuPlan);
  const foreign = graphStudentFacts(foreignRoadmap !== null, neuPlan);

  assert.equal(graphStatus(overlapping, "CS 5010", neu).id, "completed");
  assert.equal(graphStatus(overlapping, "CS 5010", foreign).id, "available");
  assert.equal(graphStatus(waivedTwin, "CS 5500", neu).id, "completed");
  assert.notEqual(graphStatus(waivedTwin, "CS 5500", foreign).id, "completed");
  assert.equal(graphStatus(dependent, "CS 5800", neu).id, "in-progress");
  assert.equal(graphStatus(dependent, "CS 5800", foreign).id, "blocked");

  assert.equal(getEligibility(dependent, neu.history).status, "eligible");
  assert.equal(getEligibility(dependent, foreign.history).status, "locked");
  assert.deepEqual(prerequisiteChecks(["CS 5010"], neu.history), [{ code: "CS 5010", met: true }]);
  assert.deepEqual(prerequisiteChecks(["CS 5010"], foreign.history), [{ code: "CS 5010", met: false }]);

  const neuTake = earliestTakeTerm({
    completed: neu.completed.has("CS 5010"),
    waived: neu.waived.has("CS 5010"),
    plannedTermName: neu.plannedByCode.get("CS 5010")?.name ?? null,
    eligibility: getEligibility(overlapping, neu.history).status,
    missing: getEligibility(overlapping, neu.history).missing,
    firstAcademicTermName: neu.firstAcademicTermName,
  });
  const foreignTake = earliestTakeTerm({
    completed: foreign.completed.has("CS 5010"),
    waived: foreign.waived.has("CS 5010"),
    plannedTermName: foreign.plannedByCode.get("CS 5010")?.name ?? null,
    eligibility: getEligibility(overlapping, foreign.history).status,
    missing: getEligibility(overlapping, foreign.history).missing,
    firstAcademicTermName: foreign.firstAcademicTermName,
  });
  assert.equal(neuTake.label, "Already completed");
  assert.notEqual(foreignTake.label, "Already completed");
  assert.equal(foreign.completed.size, 0);
  assert.equal(foreign.waived.size, 0);
  assert.equal(foreign.planned.size, 0);
  assert.equal(foreign.history.size, 0);
  assert.equal(foreign.recorded.size, 0);
  assert.equal(foreign.plannedByCode.size, 0);
  assert.equal(foreign.currentTermId, null);
  assert.equal(foreign.firstAcademicTermName, null);
});

test("the graph catalog rule shows a nested rule as one flat list, like the plan issues (#160)", () => {
  const nested: Course["prerequisites"] = {
    type: "any",
    items: [
      { type: "any", items: [{ type: "course", code: "CS 2550" }, { type: "course", code: "CY 2550" }] },
      { type: "unknown", text: "graduate program admission" },
    ],
  };
  assert.equal(
    nodeRequirementCopy({ requirementType: "core", description: "", unlocks: [], prerequisites: nested, corequisites: { type: "none" } }, "prerequisites"),
    "(CS 2550 OR CY 2550 OR unverified requirement: graduate program admission)",
  );
});

test("the graph shows the rule of an external course that the catalog has, as the planner and the drawer do (#166)", async () => {
  // EECE 2150 is outside the program, but the catalog has its rule. The graph said "Not in this catalog".
  const catalog = await readProgramCatalog("northeastern/data-science-ms-ptl-0da0db71be");
  const course = (code: string) => catalog.courses.find((item) => item.code === code);
  const plan: StudentPlan = { ...emptyPlan(), semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "EECE 2150" }] }] };
  const label = nodeRequirementCopy(course("EECE 2150"), "prerequisites");
  assert.match(label, /^\(\(GE 1111 OR GE 1502 OR ENGR 155M\) \(minimum grade D-\) AND /, "the graph shows the catalog rule");
  assert.deepEqual(
    {
      planner: validatePlan(plan, catalog).issues.find((issue) => issue.courseCode === "EECE 2150")?.message,
      drawer: getEligibility(course("EECE 2150")!, new Set()).reasons[0],
      // GE 1111 is only a code that EECE 2150 names. The catalog has no text or rule for it.
      placeholder: nodeRequirementCopy(course("GE 1111"), "prerequisites"),
    },
    {
      planner: `Prerequisite not met: ${label}.`,
      drawer: `Requires all of ${label}.`,
      placeholder: "Not in this catalog. Named as a prerequisite by EECE 2150.",
    },
  );
});

test("the graph inspector shows the rule tree and the prerequisite count of an external course that the catalog has (#166)", async () => {
  const key = "northeastern/data-science-ms-ptl-0da0db71be";
  const catalog = await readProgramCatalog(key);
  /** The Prerequisites section of the graph inspector on `code`, as plain text. */
  const inspectorPrerequisites = (code: string) => {
    function LoadedGraph() {
      return createElement(AppContext.Provider, { value: { ...useAppContextValue(key), catalog } }, createElement(CourseGraph, { requestedFocus: code }));
    }
    const html = renderToStaticMarkup(createElement(LoadedGraph));
    return html.slice(html.indexOf("<h3>Prerequisites"), html.indexOf("<h3>Unlocks")).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  };
  // EECE 2150 is outside the program, but the catalog has its rule of 9 courses. The tree shows the rule.
  assert.match(inspectorPrerequisites("EECE 2150"), /^Prerequisites 9 ALL of the following \(AND\) ANY of the following \(OR\) GE 1111 /);
  // GE 1111 is a placeholder. The catalog has no text or rule for it, so no tree shows.
  assert.equal(inspectorPrerequisites("GE 1111"), "Prerequisites 0 Not in this catalog. Named as a prerequisite by EECE 2150.");
});

/** The graph inspector on `code` in the catalog of `key`, as static markup. `plan` replaces the default plan. */
async function inspectorMarkup(key: string, code: string, plan?: StudentPlan, override?: ProgramRoadmap): Promise<string> {
  const catalog = await readProgramCatalog(key);
  function LoadedGraph() {
    const app = useAppContextValue(key);
    return createElement(AppContext.Provider, { value: { ...app, catalog, plan: plan ?? app.plan } }, createElement(CourseGraph, { requestedFocus: code, roadmap: override }));
  }
  return renderToStaticMarkup(createElement(LoadedGraph));
}

/** The course drawer on `code` in the catalog of `key`, as static markup. */
async function drawerMarkup(key: string, code: string): Promise<string> {
  const catalog = await readProgramCatalog(key);
  function LoadedDrawer() {
    return createElement(AppContext.Provider, { value: { ...useAppContextValue(key), catalog } }, createElement(CourseDetail, { code }));
  }
  return renderToStaticMarkup(createElement(LoadedDrawer));
}

/** Markup as plain text: tags become spaces, entities become characters. */
const markupText = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

test("the inspector card of an unverified course says it needs review and names a next step, like its status (#173)", async () => {
  const key = "northeastern/data-science-ms-ptl-0da0db71be";
  /** The text of the card under the inspector facts. */
  const card = async (code: string) => {
    const html = await inspectorMarkup(key, code);
    const start = html.indexOf('<section class="target-path-card why-blocked-card');
    assert.ok(start >= 0, `${code} has a card`);
    return markupText(html.slice(start, html.indexOf("</section>", start)));
  };
  // GE 1111 is a placeholder, so its rule is unknown and its status is "Needs review". The card says the same.
  // It does not say "blocked", and it does not count "0 prerequisites remaining" or give an earliest term for an unknown rule.
  assert.equal(
    await card("GE 1111"),
    // The cause shows one time: the corequisite of a placeholder repeats the same text, so it gets no note (#330 PM326-3).
    "GE 1111 needs review Why does this need review? " +
      "Prerequisite could not be verified: Course details for GE 1111 are unavailable in the cached department sources. " +
      "Suggested: confirm it with your advisor. " +
      // The path never adds a course outside the program, so the card says that, not "already in your plan or history" (#330 PM326-3).
      "GE 1111 Target GE 1111 is not in this catalog, so the path adds no course.",
  );
  // EECE 2150 has a known rule that is not met. Its card stays a blocked card, with the count and the earliest term.
  const eece = await card("EECE 2150");
  assert.match(eece, /^EECE 2150 is blocked 4 prerequisites remaining · earliest Spring 2027 Why can't I take this\? You still need ENGR 155M, MATH 2341, PHYS 1155, EECE 2140 before EECE 2150 is open\./);
  assert.match(eece, /Earliest term for EECE 2150: Spring 2027 \./);
  assert.match(eece, /Spring 2027 \. EECE 2150 is an external prerequisite, so the path adds no course\.$/);
  assert.doesNotMatch(eece, /needs review|Suggested/);
});

test("the graph and the drawer tell a course that the catalog lacks from an outside course with a known rule (#173)", async () => {
  const key = "northeastern/data-science-ms-ptl-0da0db71be";
  /** The kind badge on the graph node, in the inspector heading and in the course drawer of `code`. */
  const kind = async (code: string) => {
    const graph = await inspectorMarkup(key, code);
    const heading = graph.indexOf('<div class="inspector-heading-meta">');
    const drawer = await drawerMarkup(key, code);
    const meta = drawer.indexOf('<div class="detail-meta">');
    return {
      node: graph.match(new RegExp(`aria-label="Select ${code}, [^."]*\\. ([^."]+)\\.`))?.[1],
      inspector: markupText(graph.slice(heading, graph.indexOf("</span>", heading))),
      drawer: markupText(drawer.slice(meta, drawer.indexOf("</span>", meta))),
    };
  };
  // GE 1111 is a placeholder: the catalog has no text, credits or rule for it.
  assert.deepEqual(await kind("GE 1111"), { node: "Not in this catalog", inspector: "Not in this catalog", drawer: "Not in this catalog" });
  // EECE 2150 is outside the program, but the catalog has its text and its rule.
  assert.deepEqual(await kind("EECE 2150"), { node: "External", inspector: "External", drawer: "External prerequisite" });
});

test("the graph and the drawer show unknown credits for a course that the catalog lacks, not 0 credits (#173)", async () => {
  const key = "northeastern/data-science-ms-ptl-0da0db71be";
  /** The credits of `code` on the graph node, in the inspector and in the course drawer. */
  const credits = async (code: string) => {
    const graph = await inspectorMarkup(key, code);
    const drawer = await drawerMarkup(key, code);
    return {
      node: markupText(graph.match(new RegExp(`aria-label="Select ${code},.*?<span class="credits">(.*?)</span>`))?.[1] ?? ""),
      inspector: markupText(graph.match(/<p class="inspector-course-title">.*?<\/p><p class="muted small-text">(.*?)<\/p>/)?.[1] ?? ""),
      drawer: markupText(drawer.match(/<div class="detail-meta">.*?<strong>(.*?)<\/strong>/)?.[1] ?? ""),
    };
  };
  // The scraper gives the placeholder GE 1111 0 credits, but its real credits are unknown.
  assert.deepEqual(await credits("GE 1111"), { node: "Unknown cr", inspector: "Unknown credits", drawer: "Unknown credits" });
  assert.deepEqual(await credits("EECE 2150"), { node: "5 cr", inspector: "5 credits", drawer: "5 credits" });
  // CS 6954 is a real course with 0 credits. Only a placeholder has unknown credits.
  assert.deepEqual(await credits("CS 6954"), { node: "0 cr", inspector: "0 credits", drawer: "0 credits" });
});

test("the inspector gives an earliest take term after the route of the path card, not after every OR alternative (#173)", async () => {
  const key = "northeastern/data-science-ms-ptl-0da0db71be";
  const term = async (plan?: StudentPlan) => markupText((await inspectorMarkup(key, "EECE 2150", plan)).match(/<dt>Earliest take term<\/dt><dd>(.*?)<span/)?.[1] ?? "");
  // EECE 2150 needs one course of each OR group: (GE 1111 or GE 1502 or ENGR 155M), (MATH 2341 or MATH 315M), and so on.
  // The path card counts 4 courses, so the term waits for the same 4, not for all 9 codes of the rule.
  assert.equal(await term(), "After ENGR 155M, MATH 2341, PHYS 1155, EECE 2140");
  // A planned alternative is on the route, so the term names it in place of ENGR 155M.
  const planned: StudentPlan = { ...emptyPlan(), semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "GE 1502" }] }] };
  assert.equal(await term(planned), "After GE 1502, MATH 2341, PHYS 1155, EECE 2140");
});

test("on a roadmap the earliest take term ignores the student's plan, as the rest of the inspector does (#330 TL326-2)", async () => {
  const key = "northeastern/data-science-ms-ptl-0da0db71be";
  // A roadmap opens on its first program course. The map of a roadmap uses no plan, so a planned GE 1502 is not on the route.
  const override = roadmap({ programCourseCodes: ["EECE 2150"], courses: (await readProgramCatalog(key)).courses });
  const planned: StudentPlan = { ...emptyPlan(), semesters: [{ id: "fall", name: "Fall 2026", type: "academic", courses: [{ code: "GE 1502" }] }] };
  const term = markupText((await inspectorMarkup(key, "EECE 2150", planned, override)).match(/<dt>Earliest take term<\/dt><dd>(.*?)<span/)?.[1] ?? "");
  assert.equal(term, "After ENGR 155M, MATH 2341, PHYS 1155, EECE 2140");
});
