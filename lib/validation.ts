import { type CatalogWords, catalogWords } from "./catalog-words";
import { simplifyRequirement } from "./requirement-logic";
import type {
  Catalog,
  Course,
  Eligibility,
  PlanIssue,
  RequirementExpression,
  StudentPlan,
} from "./types";

function unique(values: Iterable<string>): string[] {
  return [...new Set(values)];
}

/** Catalog text without its final periods and spaces, so a caller can put it inside its own sentence (#139). */
export function withoutFinalPeriod(text: string): string {
  // A scan from the end: the regex /[.\s]+$/ takes quadratic time on a long run of spaces inside the text.
  let end = text.length;
  while (end > 0 && /[.\s]/.test(text[end - 1]!)) end -= 1;
  return text.slice(0, end);
}

/** The grade and concurrency notes of one course, such as "minimum grade C". Empty when it has none. */
function courseDetails(course: { minimumGrade?: string; concurrent?: boolean }): string {
  const details: string[] = [];
  if (course.minimumGrade) details.push(`minimum grade ${course.minimumGrade}`);
  if (course.concurrent) details.push("concurrent enrollment allowed");
  return details.join(", ");
}

/** The text of an unverified rule without its final period, such as "graduate program admission". */
function unverifiedPart(expression: { text: string }): string {
  return withoutFinalPeriod(expression.text) || "unspecified text";
}

function formatExpression(expression: RequirementExpression): string {
  switch (expression.type) {
    case "none":
      return "no requirement";
    case "unknown":
      return `unverified requirement: ${unverifiedPart(expression)}`;
    case "course": {
      const details = courseDetails(expression);
      return details ? `${expression.code} (${details})` : expression.code;
    }
    case "all":
    case "any": {
      if (expression.items.length === 0) {
        return expression.type === "all" ? "all of an empty requirement list" : "one of an empty requirement list";
      }
      const operator = expression.type === "all" ? " AND " : " OR ";
      // Courses that share one note say it one time, after the group: "(A OR B) (minimum grade C)" (#166).
      const courses = expression.items.filter((item) => item.type === "course");
      const shared = courses.length === expression.items.length ? courseDetails(courses[0]) : "";
      if (shared && courses.every((item) => courseDetails(item) === shared)) {
        return `(${courses.map((item) => item.code).join(operator)}) (${shared})`;
      }
      return `(${expression.items.map(formatExpression).join(operator)})`;
    }
  }
}

export function expressionLabel(expression: RequirementExpression): string {
  return formatExpression(expression);
}

/** A plan issue about a prerequisite or a corequisite rule. Other kinds (duplicate, credits, unknown) have their own words. */
export type RequirementIssue = PlanIssue & { kind: "prerequisite" | "corequisite" };

/** The first words of a prerequisite or corequisite issue. The issue rail, the plan card and the add notice use them (#166). */
export function requirementIssueHeadline(issue: Pick<RequirementIssue, "kind" | "severity">): string {
  return `${issue.kind === "corequisite" ? "Corequisite" : "Prerequisite"} ${issue.severity === "error" ? "not met" : "could not be verified"}`;
}

/** The severity of a rule that is not met: an error when it is locked, a warning when it could not be verified. */
export function ruleSeverity(status: Eligibility["status"]): PlanIssue["severity"] {
  return status === "locked" ? "error" : "warning";
}

/**
 * The message of a prerequisite or corequisite rule that is not met: its headline, its rule, and its other reasons.
 * The issue rail and the course picker use it (#330 TP332-1).
 */
export function requirementIssueMessage(kind: RequirementIssue["kind"], rule: RequirementExpression, result: Eligibility): string {
  // A rule that is only an unverified text gives the text, not "could not be verified: unverified requirement: X" (#330).
  const label = rule.type === "unknown" ? unverifiedPart(rule) : expressionLabel(rule);
  // The first reason states the rule again, so the message keeps only the label and the other reasons (#160).
  return [`${requirementIssueHeadline({ kind, severity: ruleSeverity(result.status) })}: ${label}.`, ...result.reasons.slice(1)].join(" ");
}

/** The unverified parts of a rule, such as "graduate program admission". */
function unverifiedParts(expression: RequirementExpression): string[] {
  if (expression.type === "unknown") return [unverifiedPart(expression)];
  return expression.type === "all" || expression.type === "any" ? expression.items.flatMap(unverifiedParts) : [];
}

/**
 * The headline of a prerequisite or corequisite issue. An unverified rule adds its short cause:
 * "Prerequisite could not be verified: graduate program admission" (#330 PM326-2).
 */
export function requirementIssueSummary(issue: Pick<RequirementIssue, "kind" | "severity">, course: Pick<Course, "prerequisites" | "corequisites">): string {
  const headline = requirementIssueHeadline(issue);
  // shortcut: names every unverified part, also one in a met alternative. Exact while no rule has two unverified texts; walk with the history if one does.
  const cause = issue.severity === "warning" ? unique(unverifiedParts(issue.kind === "corequisite" ? course.corequisites : course.prerequisites)).join("; ") : "";
  return cause ? `${headline}: ${cause}` : headline;
}

/**
 * The note that the corequisite is checked separately from the prerequisite. None when the course has no corequisite,
 * or when the corequisite is the same unverified text as the prerequisite, as on a placeholder course (#330 PM326-3).
 */
export function corequisiteNote(course: Pick<Course, "prerequisites" | "corequisites">): string | null {
  const prerequisites = simplifyRequirement(course.prerequisites);
  const corequisites = simplifyRequirement(course.corequisites);
  if (corequisites.type === "none") return null;
  if (corequisites.type === "unknown" && prerequisites.type === "unknown" && corequisites.text === prerequisites.text) return null;
  return `Corequisite checked separately: ${expressionLabel(corequisites)}.`;
}

/** The next step for a rule that the planner cannot verify. The path card, the plan card and the issue rail show it after "Suggested:" (#173). */
export const REVIEW_NEXT_STEP = "confirm it with your advisor";

/**
 * The prerequisite or corequisite issue to show for planned courses: an unmet rule (error) before an unverified one
 * (warning), so a blocked course never reads only "Needs review". The plan card passes one course; the add notice
 * passes every added course, so an earlier course's warning does not hide a later course's error.
 */
export function courseRequirementIssue(issues: PlanIssue[], courseCodes: string | readonly string[], semesterId?: string): RequirementIssue | undefined {
  const codes = typeof courseCodes === "string" ? [courseCodes] : courseCodes;
  const matching = issues.filter((issue): issue is RequirementIssue =>
    codes.includes(issue.courseCode) && (semesterId === undefined || issue.semesterId === semesterId) &&
    (issue.kind === "prerequisite" || issue.kind === "corequisite"));
  return matching.find((issue) => issue.severity === "error") ?? matching[0];
}

export function evaluateRequirement(
  expression: RequirementExpression,
  prior: Set<string>,
  concurrent: Set<string> = new Set<string>(),
): Eligibility {
  switch (expression.type) {
    case "none":
      return { status: "eligible", missing: [], reasons: [] };
    case "unknown":
      return {
        status: "uncertain",
        missing: [],
        // Not "Could not verify unverified requirement": the headline already says "could not be verified" (#330).
        reasons: [`Unverified requirement: ${unverifiedPart(expression)}.`],
      };
    case "course": {
      if (prior.has(expression.code)) {
        const reasons = expression.minimumGrade
          ? [`Completion of ${expression.code} is treated as attesting the ${expression.minimumGrade} minimum grade.`]
          : [];
        return { status: "eligible", missing: [], reasons };
      }
      if (expression.concurrent && concurrent.has(expression.code)) {
        return {
          status: "eligible",
          missing: [],
          reasons: [
            expression.minimumGrade
              ? `${expression.code} may be taken concurrently; completion must meet the ${expression.minimumGrade} minimum grade.`
              : `${expression.code} may be taken concurrently.`,
          ],
        };
      }
      return {
        status: "locked",
        missing: [expression.code],
        reasons: [`Missing ${expressionLabel(expression)}.`],
      };
    }
    case "all": {
      if (expression.items.length === 0) return { status: "eligible", missing: [], reasons: [] };
      const results = expression.items.map((item) => evaluateRequirement(item, prior, concurrent));
      if (results.every((result) => result.status === "eligible")) {
        return {
          status: "eligible",
          missing: [],
          reasons: results.flatMap((result) => result.reasons),
        };
      }
      const status = results.some((result) => result.status === "locked") ? "locked" : "uncertain";
      // Name the unmet parts only when another part is met; else the label says it all.
      // The label marks an unverified part, so its reason is left out too (#160).
      const met = results.some((result) => result.status === "eligible");
      const unmet = results.filter(
        (result, index) => met && result.status !== "eligible" && expression.items[index].type !== "unknown",
      );
      return {
        status,
        missing: unique(results.flatMap((result) => result.missing)),
        reasons: [`Requires all of ${expressionLabel(expression)}.`, ...unmet.flatMap((result) => result.reasons)],
      };
    }
    case "any": {
      if (expression.items.length === 0) {
        return { status: "locked", missing: [], reasons: ["No prerequisite alternatives were listed."] };
      }
      const results = expression.items.map((item) => evaluateRequirement(item, prior, concurrent));
      const eligible = results.find((result) => result.status === "eligible");
      if (eligible) return { status: "eligible", missing: [], reasons: eligible.reasons };
      const status = results.every((result) => result.status === "locked") ? "locked" : "uncertain";
      return {
        status,
        missing: unique(results.flatMap((result) => result.missing)),
        // No alternative is met and the label names each one, so their reasons only say them again (#160).
        reasons: [`Requires one of the alternatives in ${expressionLabel(expression)}.`],
      };
    }
  }
}

export function getEligibility(
  course: Course,
  prior: Set<string>,
  concurrent: Set<string> = new Set<string>(),
): Eligibility {
  // Flatten "(A OR B) OR C" to one list. The result stays the same, also for an empty group (#160).
  const eligibility = evaluateRequirement(simplifyRequirement(course.prerequisites), prior, concurrent);
  const note = corequisiteNote(course);
  return note ? { ...eligibility, reasons: [...eligibility.reasons, note] } : eligibility;
}

function expressionCodes(expression: RequirementExpression): Set<string> {
  switch (expression.type) {
    case "course":
      return new Set([expression.code]);
    case "all":
    case "any":
      return new Set(expression.items.flatMap((item) => [...expressionCodes(item)]));
    case "none":
    case "unknown":
      return new Set();
  }
}

export function dependencyClosure(
  code: string,
  courses: Course[],
  direction: "upstream" | "downstream",
): Set<string> {
  const upstream = new Map<string, Set<string>>();
  for (const course of courses) {
    upstream.set(
      course.code,
      new Set([
        ...expressionCodes(course.prerequisites),
        ...expressionCodes(course.corequisites),
        ...course.prerequisiteCodes,
        ...course.corequisiteCodes,
      ]),
    );
  }

  const graph = direction === "upstream" ? upstream : new Map<string, Set<string>>();
  if (direction === "downstream") {
    for (const course of courses) {
      if (!graph.has(course.code)) graph.set(course.code, new Set());
      for (const dependency of upstream.get(course.code) ?? []) {
        const unlocked = graph.get(dependency) ?? new Set<string>();
        unlocked.add(course.code);
        graph.set(dependency, unlocked);
      }
      for (const unlockedCode of course.unlocks) {
        const unlocked = graph.get(course.code) ?? new Set<string>();
        unlocked.add(unlockedCode);
        graph.set(course.code, unlocked);
      }
    }
  }

  const result = new Set<string>();
  const visited = new Set([code]);
  const queue = [code];
  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) break;
    for (const next of graph.get(current) ?? []) {
      if (visited.has(next)) continue;
      visited.add(next);
      result.add(next);
      queue.push(next);
    }
  }
  return result;
}

export interface CountedCourse {
  code: string;
  credits: number;
  source: "earned" | "planned";
}

/** Result of the plan pass that every requirement model shares. */
export interface PlanCourseAudit {
  issues: PlanIssue[];
  /** Completed and valid planned degree courses with resolved credits; each code once. */
  counted: CountedCourse[];
  completed: Set<string>;
  waived: Set<string>;
  validPlanned: Set<string>;
}

/**
 * The plan checks: one name for each PlanIssue kind that auditPlanCourses raises on every tier (#141).
 * The planner text names the checks from this list. A degree audit also checks the degree rules (Audit tier only).
 */
export const PLAN_CHECKS: Record<PlanIssue["kind"], string> = {
  prerequisite: "prerequisites",
  corequisite: "corequisites",
  duplicate: "duplicate courses",
  unknown: "courses not in the catalog",
  credits: "credit values",
};
/** The singular of each PLAN_CHECKS name: the issue rail labels one issue with it (#214). */
export const PLAN_ISSUE_LABELS: Record<PlanIssue["kind"], string> = {
  prerequisite: "prerequisite",
  corequisite: "corequisite",
  duplicate: "duplicate course",
  unknown: "course not in the catalog",
  credits: "credit value",
};
const planChecks = Object.values(PLAN_CHECKS);
// Not Intl.ListFormat: the server and the browser must render the same text.
export const PLAN_CHECK_LIST = `${planChecks.slice(0, -1).join(", ")}, and ${planChecks.at(-1)}`;

/**
 * Runs the plan checks (PLAN_CHECKS): duplicates, credits, unknown codes, prerequisites and corequisites.
 * Only codes in `degreeCodes` earn degree credit.
 */
export function auditPlanCourses(plan: StudentPlan, catalog: Catalog, degreeCodes: Set<string>): PlanCourseAudit {
  const courseByCode = new Map(catalog.courses.map((course) => [course.code, course]));
  const issues: PlanIssue[] = [];
  const counted: CountedCourse[] = [];
  const words = catalogWords(catalog);

  const addIssue = (
    kind: PlanIssue["kind"],
    severity: PlanIssue["severity"],
    courseCode: string,
    message: string,
    relatedCourses: string[] = [],
    semesterId?: string,
  ) => issues.push({ kind, severity, courseCode, semesterId, message, relatedCourses });

  const completedSet = new Set<string>();
  for (const code of plan.completedCourses) {
    if (completedSet.has(code)) {
      addIssue("duplicate", "error", code, `${code} appears more than once in completed courses.`, [code]);
    }
    completedSet.add(code);
  }

  const waivedSet = new Set<string>();
  for (const code of plan.waivedCourses) {
    if (waivedSet.has(code)) {
      addIssue("duplicate", "error", code, `${code} appears more than once in waived courses.`, [code]);
    }
    waivedSet.add(code);
  }
  for (const code of completedSet) {
    if (waivedSet.has(code)) {
      addIssue("duplicate", "error", code, `${code} is marked both completed and waived.`, [code]);
    }
  }

  for (const code of Object.keys(plan.completedCredits)) {
    if (!completedSet.has(code)) {
      addIssue("credits", "error", code, `Completed ${words.credits} were recorded for ${code}, but the course is not completed.`, [code]);
    }
  }

  const resolveCredits = (
    course: Course,
    selected: number | undefined,
    source: "completed" | "planned",
    semesterId?: string,
  ): number | null => {
    const minimum = course.credits;
    const maximum = course.maxCredits;
    if (
      !Number.isFinite(minimum) ||
      minimum < 0 ||
      (maximum !== undefined && (!Number.isFinite(maximum) || maximum < minimum))
    ) {
      addIssue("credits", "error", course.code, `${course.code} has invalid catalog credit bounds.`, [course.code], semesterId);
      return null;
    }
    const variable = maximum !== undefined && maximum > minimum;
    if (variable) {
      if (selected === undefined) {
        addIssue(
          "credits",
          "error",
          course.code,
          `${source === "completed" ? "Completed" : "Planned"} variable-credit course ${course.code} requires an explicit credit selection.`,
          [course.code],
          semesterId,
        );
        return null;
      }
      if (!Number.isFinite(selected) || selected < minimum || selected > maximum) {
        addIssue(
          "credits",
          "error",
          course.code,
          `${course.code} ${words.credits} must be between ${minimum} and ${maximum}.`,
          [course.code],
          semesterId,
        );
        return null;
      }
      return selected;
    }
    if (selected !== undefined && (!Number.isFinite(selected) || selected !== minimum)) {
      addIssue(
        "credits",
        "error",
        course.code,
        `${course.code} is fixed at ${minimum} ${words.credits}; the ${String(selected)}-${words.credit} override was ignored.`,
        [course.code],
        semesterId,
      );
    }
    return minimum;
  };

  for (const code of completedSet) {
    const course = courseByCode.get(code);
    if (!course) {
      addIssue("unknown", "warning", code, `${code} is not in the current catalog and earns no degree credit.`, [code]);
      continue;
    }
    const selected = Object.prototype.hasOwnProperty.call(plan.completedCredits, code)
      ? plan.completedCredits[code]
      : undefined;
    const credits = resolveCredits(course, selected, "completed");
    if (credits !== null && degreeCodes.has(code)) counted.push({ code, credits, source: "earned" });
  }
  for (const code of waivedSet) {
    if (!courseByCode.has(code)) {
      addIssue("unknown", "warning", code, `${code} is waived but is not in the current catalog.`, [code]);
    }
  }

  const prior = new Set([...completedSet, ...waivedSet]);
  const plannedSeen = new Set<string>();
  const validPlanned = new Set<string>();

  for (const semester of plan.semesters) {
    const concurrent = new Set(semester.courses.map((course) => course.code));
    const validThisSemester = new Set<string>();
    for (const planned of semester.courses) {
      const code = planned.code;
      if (completedSet.has(code)) {
        addIssue("duplicate", "error", code, `${code} is both completed and planned.`, [code], semester.id);
        continue;
      }
      if (plannedSeen.has(code)) {
        addIssue("duplicate", "error", code, `${code} is planned more than once.`, [code], semester.id);
        continue;
      }
      plannedSeen.add(code);

      const course = courseByCode.get(code);
      if (!course) {
        addIssue("unknown", "warning", code, `${code} is not in the current catalog and earns no degree credit.`, [code], semester.id);
        continue;
      }

      // Flat rules, as in getEligibility (#160).
      const prerequisites = simplifyRequirement(course.prerequisites);
      const prerequisite = evaluateRequirement(prerequisites, prior, concurrent);
      if (prerequisite.status !== "eligible") {
        addIssue(
          "prerequisite",
          ruleSeverity(prerequisite.status),
          code,
          requirementIssueMessage("prerequisite", prerequisites, prerequisite),
          prerequisite.missing,
          semester.id,
        );
      }

      const priorOrConcurrent = new Set([...prior, ...concurrent]);
      const corequisites = simplifyRequirement(course.corequisites);
      const corequisite = evaluateRequirement(corequisites, priorOrConcurrent);
      if (corequisite.status !== "eligible") {
        addIssue(
          "corequisite",
          ruleSeverity(corequisite.status),
          code,
          requirementIssueMessage("corequisite", corequisites, corequisite),
          corequisite.missing,
          semester.id,
        );
      }

      const credits = resolveCredits(course, planned.credits, "planned", semester.id);
      const academicallyEligible = prerequisite.status === "eligible" && corequisite.status === "eligible";
      if (academicallyEligible) {
        validThisSemester.add(code);
        validPlanned.add(code);
        if (credits !== null && degreeCodes.has(code)) counted.push({ code, credits, source: "planned" });
      }
    }
    for (const code of validThisSemester) prior.add(code);
  }

  return { issues, counted, completed: completedSet, waived: waivedSet, validPlanned };
}

export function sumCredits(courses: CountedCourse[], source?: CountedCourse["source"]): number {
  return courses
    .filter((course) => source === undefined || course.source === source)
    .reduce((sum, course) => sum + course.credits, 0);
}

export function auditNotes(minimumGpa: number | undefined, uncertainties: string[], warnings: string[], words: CatalogWords): string[] {
  return unique([
    "Course completion is the student's attestation that applicable minimum-grade requirements were met.",
    minimumGpa === undefined
      ? "Grade floors and advisor or department approvals require an official university audit and are not verified here."
      : `The ${minimumGpa} minimum GPA, grade floors, and advisor or department approvals require an official university audit and are not verified here.`,
    `Course offerings and ${words.term} availability are unknown and are not verified by this planner.`,
    `Waivers satisfy only the named course requirement or prerequisite; they award no ${words.credits} and do not count toward breadth or electives.`,
    ...uncertainties,
    ...warnings,
  ]);
}

/** Errors, unknown courses, and unverifiable prerequisites block a satisfied audit. */
export function hasBlockingIssue(issues: PlanIssue[]): boolean {
  return issues.some(
    (issue) =>
      issue.severity === "error" ||
      issue.kind === "unknown" ||
      ((issue.kind === "prerequisite" || issue.kind === "corequisite") && issue.severity === "warning"),
  );
}
