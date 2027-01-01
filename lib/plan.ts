import type { Catalog, Course, Eligibility, PlannedCourse, PlanIssue, Semester, StudentPlan, TermCalendar } from "./types";
import type { TargetPathNode, TermPlacement } from "./target-path";
import { targetPathSnapshot, termSlug } from "./target-path";
import { validatePlan } from "./requirements-v2";
import { corequisiteNote, getEligibility, requirementIssueSummary } from "./validation";
import { type CourseCodeGrammar, catalogCodeGrammar } from "./course-code";
import { canonicalCatalogKey, catalogStorageKey, DEFAULT_CATALOG_KEY, readCatalogValue, writeCatalogValue } from "./catalog-key";
import { catalogWords } from "./catalog-words";
import { isPlaceholderCourse } from "./placeholder-course";

/** LocalStorage key of the plan for one catalog key (plan storage v2, #69). */
export const planStorageKey = (catalogKey: string) => catalogStorageKey("plan", catalogKey);
export const MAX_PLAN_BACKUP_BYTES = 1_000_000;

const MAX_COURSE_CODES = 256;
const MAX_CREDIT_ENTRIES = 256;
export const MAX_SEMESTERS = 32;
export const MAX_COURSES_PER_SEMESTER = 32;
/** Typical full-time MSCS load; adding past this is an overload warning, not a hard block. */
export const TYPICAL_TERM_LOAD_CREDITS = 8;
// shortcut: the MSCS load as the same hours of work a week in each unit (a semester hour or a quarter unit is about 3, an MIT unit 1),
// not each program's own load; read the load from the snapshot when a producer has it (T16 #80, T21 #84).
const TYPICAL_TERM_LOAD: Record<NonNullable<Catalog["creditUnit"]>, number> = { "semester-hours": TYPICAL_TERM_LOAD_CREDITS, "quarter-units": 8, "mit-units": 24 };
// shortcut: 32 fits semester hours and quarter units, not a variable MIT subject above 32 units; raise it when an MIT snapshot ships (T16 #80).
const MAX_CREDITS_PER_COURSE = 32;
const MAX_TEXT_LENGTH = 100;
const SEMESTER_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/;
/** A catalog key: two catalog ids (SAFE_ID in lib/catalog.ts) with a slash between them. */
const CATALOG_KEY = /^[a-z0-9][a-z0-9-]{0,80}\/[a-z0-9][a-z0-9-]{0,80}$/;

export function recordedCourseCodes(plan: StudentPlan): Set<string> {
  return new Set([
    ...plan.completedCourses,
    ...plan.waivedCourses,
    ...plan.semesters.flatMap((semester) => semester.courses.map((course) => course.code)),
  ]);
}

export function addableLineCourses(
  codes: Iterable<string>,
  courses: Iterable<{ code: string; requirementType: string; credits: number }>,
  recorded: Iterable<string>,
): PlannedCourse[] {
  const skip = new Set(recorded);
  const catalog = new Map([...courses].map((course) => [course.code, course]));
  const added = new Set<string>();
  const items: PlannedCourse[] = [];
  for (const code of codes) {
    if (added.has(code) || skip.has(code)) continue;
    const course = catalog.get(code);
    if (!course || course.requirementType === "external") continue;
    added.add(code);
    items.push({ code: course.code, credits: course.credits });
  }
  return items;
}

export type AppendCoursesResult =
  | { ok: true; plan: StudentPlan; added: string[]; semesterName: string }
  | { ok: false; reason: "missing-term" | "capacity" | "none" };

export function appendCoursesToSemester(
  plan: StudentPlan,
  semesterId: string,
  items: readonly PlannedCourse[],
): AppendCoursesResult {
  const target = plan.semesters.find((semester) => semester.id === semesterId);
  if (!target) return { ok: false, reason: "missing-term" };
  const present = recordedCourseCodes(plan);
  const newItems = items.filter((item) => !present.has(item.code));
  if (!newItems.length) return { ok: false, reason: "none" };
  if (target.courses.length + newItems.length > MAX_COURSES_PER_SEMESTER) {
    return { ok: false, reason: "capacity" };
  }
  return {
    ok: true,
    added: newItems.map((item) => item.code),
    semesterName: target.name,
    plan: {
      ...plan,
      semesters: plan.semesters.map((semester) =>
        semester.id === semesterId ? { ...semester, courses: [...semester.courses, ...newItems] } : semester,
      ),
    },
  };
}

export type ApplyRemainingPathResult =
  | { ok: true; plan: StudentPlan; added: string[]; createdTerms: string[] }
  | { ok: false; reason: "capacity" | "missing-term" | "semester-limit"; plan: StudentPlan; added: []; createdTerms: []; semesterName?: string };

export function applyRemainingPathToPlan(
  plan: StudentPlan,
  courses: Iterable<{ code: string; requirementType: string; credits: number }>,
  placements: readonly TermPlacement[],
): ApplyRemainingPathResult {
  const original = plan;
  const catalog = [...courses];
  let next = plan;
  const createdTerms: string[] = [];
  const resolved: TermPlacement[] = [];
  for (const placement of placements) {
    if (placement.semesterId && next.semesters.some((semester) => semester.id === placement.semesterId)) {
      resolved.push(placement);
      continue;
    }
    const existing = next.semesters.find((semester) => semester.name === placement.termName && semester.type === "academic");
    if (existing) {
      resolved.push({ ...placement, semesterId: existing.id });
      continue;
    }
    if (next.semesters.length >= MAX_SEMESTERS) {
      return { ok: false, reason: "semester-limit", plan: original, added: [], createdTerms: [] };
    }
    let id = termSlug(placement.termName);
    if (next.semesters.some((semester) => semester.id === id)) id = `${id}-${next.semesters.length}`;
    next = {
      ...next,
      semesters: [...next.semesters, { id, name: placement.termName, type: "academic", courses: [] }],
    };
    createdTerms.push(placement.termName);
    resolved.push({ ...placement, semesterId: id });
  }
  const added: string[] = [];
  const byTerm = new Map<string, TermPlacement[]>();
  for (const placement of resolved) {
    if (!placement.semesterId) continue;
    const group = byTerm.get(placement.semesterId) ?? [];
    group.push(placement);
    byTerm.set(placement.semesterId, group);
  }
  for (const [semesterId, group] of byTerm) {
    const items = addableLineCourses(
      group.map((item) => item.code),
      catalog,
      recordedCourseCodes(next),
    );
    if (!items.length) continue;
    const result = appendCoursesToSemester(next, semesterId, items);
    if (!result.ok) {
      if (result.reason === "none") continue;
      return {
        ok: false,
        reason: result.reason,
        plan: original,
        added: [],
        createdTerms: [],
        semesterName: next.semesters.find((semester) => semester.id === semesterId)?.name,
      };
    }
    next = result.plan;
    added.push(...result.added);
  }
  return { ok: true, plan: next, added, createdTerms };
}

export type ChainConflictKind =
  | "capacity"
  | "semester-limit"
  | "missing-term"
  | "unscheduled"
  | "overload"
  | "issue"
  | "unknown-course"
  | "cyclic"
  | "missing-data";

export type ChainConflict = {
  severity: "error" | "warning";
  kind: ChainConflictKind;
  message: string;
};

export type TermLoadPreview = {
  termName: string;
  semesterId: string | null;
  created: boolean;
  existingCredits: number;
  addedCredits: number;
  totalCredits: number;
  addedCodes: string[];
  overload: boolean;
};

export type ChainInsertPreview = {
  code: string;
  eligibility: Eligibility["status"];
  blocked: boolean;
  why: string[];
  remainingCodes: string[];
  reusedCodes: string[];
  nodes: TargetPathNode[];
  earliestTermName: string | null;
  summary: string;
  placements: TermPlacement[];
  addedCodes: string[];
  createdTerms: string[];
  termLoads: TermLoadPreview[];
  conflicts: ChainConflict[];
  canApply: boolean;
  applyBlockedReason: string | null;
};

function plannedCreditsOf(
  code: string,
  plan: StudentPlan,
  courses: Map<string, Pick<Course, "credits">>,
): number {
  for (const semester of plan.semesters) {
    const item = semester.courses.find((course) => course.code === code);
    if (item) return item.credits ?? courses.get(code)?.credits ?? 0;
  }
  return courses.get(code)?.credits ?? 0;
}

function semesterCreditTotal(
  semester: Pick<Semester, "courses">,
  courses: Map<string, Pick<Course, "credits">>,
): number {
  return semester.courses.reduce(
    (sum, item) => sum + (item.credits ?? courses.get(item.code)?.credits ?? 0),
    0,
  );
}

function blockedWhy(
  course: Course | undefined,
  eligibility: Eligibility,
  remainingCodes: readonly string[],
  reusedCodes: readonly string[],
  summary: string,
  code: string,
): string[] {
  const why: string[] = [];
  if (remainingCodes.length) {
    why.push(`You still need ${remainingCodes.join(", ")} before ${code} is open.`);
  } else if (reusedCodes.length && eligibility.status !== "eligible") {
    why.push(
      `Prerequisites are already on your plan (${reusedCodes.join(", ")}) but are not yet completed or waived.`,
    );
  } else if (eligibility.status === "locked") {
    why.push(...eligibility.reasons.filter(Boolean));
    if (!why.length) why.push("Prerequisites are not met from completed or waived history.");
  }
  if (eligibility.status === "uncertain" && course) {
    // The unverified rule is the reason for the review, so it shows also next to remaining courses (#173).
    // Only its short cause: the warning of the target gives the whole rule (#330 UA326-3).
    why.push(`${requirementIssueSummary({ kind: "prerequisite", severity: "warning" }, course)}.`);
    const note = corequisiteNote(course);
    if (note) why.push(note);
  } else if (summary && !why.includes(summary)) {
    // Not for a review: the count and the earliest term take an unverified rule as met (#173).
    why.push(summary);
  }
  return why;
}

export function previewChainInsert(
  code: string,
  courses: readonly Course[],
  plan: StudentPlan,
  catalog?: Catalog,
): ChainInsertPreview {
  const catalogCourses = new Map(courses.map((course) => [course.code, course]));
  const course = catalogCourses.get(code);
  const history = new Set([...plan.completedCourses, ...plan.waivedCourses]);
  const eligibility = course
    ? getEligibility(course, history)
    : { status: "locked" as const, missing: [code], reasons: [`${code} is not in this catalog.`] };
  const snapshot = targetPathSnapshot(code, courses, plan, catalog?.termCalendar);
  const remainingCodes = snapshot.path.remainingCodes;
  const reusedCodes = snapshot.path.nodes
    .filter((node) => node.role === "completed" || node.role === "waived" || node.role === "planned")
    .map((node) => node.code);
  const why = blockedWhy(course, eligibility, remainingCodes, reusedCodes, snapshot.earliest.summary, code);
  const blocked =
    snapshot.earliest.reason !== "already-recorded" &&
    (eligibility.status !== "eligible" ||
      snapshot.path.status !== "ok" ||
      snapshot.earliest.reason !== "ok" ||
      remainingCodes.length > 0);
  const conflicts: ChainConflict[] = [];
  const schedulingKind: ChainConflictKind | null =
    snapshot.path.status === "unknown-course"
      ? "unknown-course"
      : snapshot.path.status === "cyclic"
        ? "cyclic"
        : snapshot.path.status === "missing-data"
          ? "missing-data"
          : snapshot.earliest.reason === "ok" || snapshot.earliest.reason === "already-recorded"
            ? null
            : "unscheduled";
  if (schedulingKind) {
    conflicts.push({
      severity: "error",
      kind: schedulingKind,
      message: snapshot.earliest.summary,
    });
  }

  let addedCodes: string[] = [];
  let createdTerms: string[] = [];
  const termLoads: TermLoadPreview[] = [];
  let canApply = snapshot.earliest.reason === "ok" && snapshot.earliest.placements.length > 0;
  let applyBlockedReason: string | null = schedulingKind ? snapshot.earliest.summary : null;

  if (snapshot.earliest.placements.length) {
    const applied = applyRemainingPathToPlan(plan, courses, snapshot.earliest.placements);
    if (!applied.ok) {
      canApply = false;
      const message =
        applied.reason === "capacity"
          ? `${applied.semesterName ?? "That term"} already has ${MAX_COURSES_PER_SEMESTER} planned courses. The chain was not applied.`
          : applied.reason === "semester-limit"
            ? `This local plan supports up to ${MAX_SEMESTERS} terms. The chain was not applied.`
            : "A planned term for this path is missing. The chain was not applied.";
      applyBlockedReason = message;
      conflicts.push({ severity: "error", kind: applied.reason, message });
    } else {
      addedCodes = applied.added;
      createdTerms = applied.createdTerms;
      const typicalLoad = TYPICAL_TERM_LOAD[catalog?.creditUnit ?? "semester-hours"];
      const byTerm = new Map<string, string[]>();
      for (const placement of snapshot.earliest.placements) {
        if (!applied.added.includes(placement.code)) continue;
        const key = placement.semesterId ?? placement.termName;
        const group = byTerm.get(key) ?? [];
        group.push(placement.code);
        byTerm.set(key, group);
      }
      for (const [key, codes] of byTerm) {
        const placement = snapshot.earliest.placements.find(
          (item) => (item.semesterId ?? item.termName) === key && codes.includes(item.code),
        );
        const termName = placement?.termName ?? key;
        const existing = plan.semesters.find(
          (semester) => semester.id === placement?.semesterId || semester.name === termName,
        );
        const created = createdTerms.includes(termName);
        const existingCredits = existing && !created ? semesterCreditTotal(existing, catalogCourses) : 0;
        const addedCredits = codes.reduce(
          (sum, item) => sum + plannedCreditsOf(item, applied.plan, catalogCourses),
          0,
        );
        const totalCredits = existingCredits + addedCredits;
        const overload = (existing?.type ?? "academic") === "academic" && totalCredits > typicalLoad;
        termLoads.push({
          termName,
          semesterId: existing?.id ?? placement?.semesterId ?? null,
          created,
          existingCredits,
          addedCredits,
          totalCredits,
          addedCodes: codes,
          overload,
        });
        if (overload) {
          conflicts.push({
            severity: "warning",
            kind: "overload",
            message: `${termName} would be ${totalCredits} ${catalogWords(catalog).credits} after adding ${codes.join(", ")} (typical load is ${typicalLoad}).`,
          });
        }
      }
      if (catalog) {
        const before = new Set(validatePlan(plan, catalog).issues.map((issue) => `${issue.kind}:${issue.courseCode}:${issue.message}`));
        for (const issue of validatePlan(applied.plan, catalog).issues) {
          if (before.has(`${issue.kind}:${issue.courseCode}:${issue.message}`)) continue;
          if (!applied.added.includes(issue.courseCode) && issue.courseCode !== code) continue;
          conflicts.push({
            severity: issue.severity,
            kind: "issue",
            message: issue.message,
          });
        }
      }
      if (!addedCodes.length) {
        canApply = false;
        // The path never adds an external target (addableLineCourses), so say that (#330 PM326-3).
        applyBlockedReason = course?.requirementType === "external"
          ? `${code} is ${isPlaceholderCourse(course) ? "not in this catalog" : "an external prerequisite"}, so the path adds no course.`
          : "Every course on this path is already in your plan or history, or cannot be added.";
      }
    }
  } else if (!applyBlockedReason && snapshot.earliest.reason !== "already-recorded") {
    canApply = false;
    applyBlockedReason = snapshot.earliest.summary;
  } else if (snapshot.earliest.reason === "already-recorded") {
    canApply = false;
    applyBlockedReason = snapshot.earliest.summary;
  }

  return {
    code,
    eligibility: eligibility.status,
    blocked: blocked && snapshot.earliest.reason !== "already-recorded",
    why,
    remainingCodes,
    reusedCodes,
    nodes: snapshot.path.nodes,
    earliestTermName: snapshot.earliest.termName,
    summary: snapshot.earliest.summary,
    placements: snapshot.earliest.placements,
    addedCodes,
    createdTerms,
    termLoads,
    conflicts,
    canApply,
    applyBlockedReason,
  };
}

export type MoveCourseResult =
  | { ok: true; plan: StudentPlan; semesterName: string }
  | { ok: false; reason: "same-term" | "missing-source" | "missing-term" | "capacity" | "duplicate" };

export function moveCourseToSemester(
  plan: StudentPlan,
  code: string,
  fromId: string,
  targetId: string,
): MoveCourseResult {
  if (fromId === targetId) return { ok: false, reason: "same-term" };
  const source = plan.semesters.find((semester) => semester.id === fromId);
  const target = plan.semesters.find((semester) => semester.id === targetId);
  if (!source) return { ok: false, reason: "missing-source" };
  if (!target) return { ok: false, reason: "missing-term" };
  const item = source.courses.find((course) => course.code === code);
  if (!item) return { ok: false, reason: "missing-source" };
  if (target.courses.some((course) => course.code === code)) return { ok: false, reason: "duplicate" };
  if (target.courses.length >= MAX_COURSES_PER_SEMESTER) return { ok: false, reason: "capacity" };
  return {
    ok: true,
    semesterName: target.name,
    plan: {
      ...plan,
      semesters: plan.semesters.map((semester) =>
        semester.id === fromId
          ? { ...semester, courses: semester.courses.filter((course) => course.code !== code) }
          : semester.id === targetId
            ? { ...semester, courses: [...semester.courses, item] }
            : semester,
      ),
    },
  };
}

function lastAcademicBefore(plan: StudentPlan, semesterId: string): Semester | undefined {
  const index = plan.semesters.findIndex((semester) => semester.id === semesterId);
  if (index <= 0) return undefined;
  return plan.semesters.slice(0, index).findLast((semester) => semester.type === "academic");
}

function plannedSemesterOf(plan: StudentPlan, code: string): { semester: Semester; index: number } | undefined {
  const index = plan.semesters.findIndex((semester) => semester.courses.some((course) => course.code === code));
  if (index < 0) return undefined;
  return { semester: plan.semesters[index]!, index };
}

export type PrerequisiteFix = {
  issueCourseCode: string;
  issueSemesterId: string;
  relatedCode: string;
  suggestion: string;
  detail: string;
  action: { type: "move"; fromId: string; toId: string } | { type: "add"; toId: string };
};

export type ApplyFixResult =
  | { ok: true; plan: StudentPlan; message: string }
  | { ok: false; reason: Extract<MoveCourseResult, { ok: false }>["reason"] | Extract<AppendCoursesResult, { ok: false }>["reason"] };

function pickRelatedCode(
  relatedCourses: readonly string[],
  plan: StudentPlan,
  issueIndex: number,
  addable: ReadonlySet<string>,
): string | undefined {
  const ranked = relatedCourses.map((code) => ({
    code,
    index: plan.semesters.findIndex((semester) => semester.courses.some((course) => course.code === code)),
  }));
  const plannedLater = ranked.find((item) => item.index >= issueIndex);
  if (plannedLater) return plannedLater.code;
  const unplanned = ranked.find((item) => item.index < 0 && (!addable.size || addable.has(item.code)));
  if (unplanned) return unplanned.code;
  return ranked.find((item) => !addable.size || addable.has(item.code))?.code ?? relatedCourses[0];
}

/** Suggested semester repair for a catalog prereq/coreq issue. Null when no earlier (or same-term coreq) academic term exists. */
export function suggestedPrerequisiteFix(
  issue: Pick<PlanIssue, "kind" | "courseCode" | "semesterId" | "relatedCourses">,
  plan: StudentPlan,
  addableCodes: Iterable<string> = [],
): PrerequisiteFix | null {
  if ((issue.kind !== "prerequisite" && issue.kind !== "corequisite") || !issue.semesterId || !issue.relatedCourses.length) {
    return null;
  }
  const issueIndex = plan.semesters.findIndex((semester) => semester.id === issue.semesterId);
  if (issueIndex < 0) return null;
  const issueTerm = plan.semesters[issueIndex]!;
  const resolutionTerm = issue.kind === "corequisite" ? issueTerm : lastAcademicBefore(plan, issue.semesterId);
  if (!resolutionTerm || resolutionTerm.courses.length >= MAX_COURSES_PER_SEMESTER) return null;
  const addable = addableCodes instanceof Set ? addableCodes : new Set(addableCodes);
  const relatedCode = pickRelatedCode(issue.relatedCourses, plan, issueIndex, addable);
  if (!relatedCode) return null;
  const current = plannedSemesterOf(plan, relatedCode);
  if (current) {
    const needsMove = issue.kind === "corequisite" ? current.semester.id !== resolutionTerm.id : current.index >= issueIndex;
    if (!needsMove || current.semester.id === resolutionTerm.id) return null;
    return {
      issueCourseCode: issue.courseCode,
      issueSemesterId: issue.semesterId,
      relatedCode,
      suggestion: `move ${relatedCode} earlier`,
      detail: `Move ${relatedCode} to ${resolutionTerm.name}`,
      action: { type: "move", fromId: current.semester.id, toId: resolutionTerm.id },
    };
  }
  if (addable.size && !addable.has(relatedCode)) return null;
  return {
    issueCourseCode: issue.courseCode,
    issueSemesterId: issue.semesterId,
    relatedCode,
    suggestion: `add ${relatedCode} to ${resolutionTerm.name}`,
    detail: `Add ${relatedCode} to ${resolutionTerm.name}`,
    action: { type: "add", toId: resolutionTerm.id },
  };
}

export function applyPrerequisiteFix(
  plan: StudentPlan,
  fix: PrerequisiteFix,
  courses: Iterable<{ code: string; requirementType: string; credits: number }>,
): ApplyFixResult {
  if (fix.action.type === "move") {
    const moved = moveCourseToSemester(plan, fix.relatedCode, fix.action.fromId, fix.action.toId);
    if (!moved.ok) return moved;
    return { ok: true, plan: moved.plan, message: `${fix.detail}.` };
  }
  const items = addableLineCourses([fix.relatedCode], courses, recordedCourseCodes(plan));
  const added = appendCoursesToSemester(plan, fix.action.toId, items);
  if (!added.ok) return added;
  return { ok: true, plan: added.plan, message: `${fix.detail}.` };
}

export function addableProgramCodes(courses: Iterable<{ code: string; requirementType: string }>): string[] {
  return [...courses].filter((course) => course.requirementType !== "external").map((course) => course.code);
}

/** The default plan of the catalog's term calendar. A quarter plan adds Winter terms over the same two years (#76). */
export function emptyPlan(calendar: TermCalendar = "semester"): StudentPlan {
  const winter = (year: number): Semester[] =>
    calendar === "quarter" ? [{ id: `winter-${year}`, name: `Winter ${year}`, type: "academic", courses: [] }] : [];
  return {
    version: 1,
    completedCourses: [],
    waivedCourses: [],
    completedCredits: {},
    semesters: [
      { id: "fall-2026", name: "Fall 2026", type: "academic", courses: [] },
      ...winter(2027),
      { id: "spring-2027", name: "Spring 2027", type: "academic", courses: [] },
      { id: "summer-2027-coop", name: "Summer 2027 Co-op", type: "coop", courses: [] },
      { id: "fall-2027", name: "Fall 2027", type: "academic", courses: [] },
      ...winter(2028),
      { id: "spring-2028", name: "Spring 2028", type: "academic", courses: [] },
    ],
  };
}

/** An untouched default plan follows the catalog's term calendar (#76). A plan with any change stays the same object. */
export function planForCalendar(plan: StudentPlan, calendar: TermCalendar = "semester"): StudentPlan {
  const other = emptyPlan(calendar === "quarter" ? "semester" : "quarter");
  return JSON.stringify(plan) === JSON.stringify(other) ? emptyPlan(calendar) : plan;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function fail(path: string, message: string): never {
  throw new Error(`Invalid saved plan at ${path}: ${message}`);
}

function parseCode(value: unknown, path: string, grammar: CourseCodeGrammar): string {
  if (typeof value !== "string" || !grammar.pattern.test(value)) {
    fail(path, 'expected a course code such as "CS 5010"');
  }
  return value;
}

function parseCodeArray(value: unknown, path: string, grammar: CourseCodeGrammar): string[] {
  if (!Array.isArray(value)) fail(path, "expected an array");
  if (value.length > MAX_COURSE_CODES) fail(path, `cannot contain more than ${MAX_COURSE_CODES} entries`);
  return value.map((entry, index) => parseCode(entry, `${path}[${index}]`, grammar));
}

function parseCredits(value: unknown, path: string): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > MAX_CREDITS_PER_COURSE
  ) {
    fail(path, `expected a finite number from 0 to ${MAX_CREDITS_PER_COURSE}`);
  }
  return value;
}

function parsePlannedCourse(value: unknown, path: string, grammar: CourseCodeGrammar): PlannedCourse {
  if (!isRecord(value)) fail(path, "expected an object");
  const code = parseCode(value.code, `${path}.code`, grammar);
  if (value.credits === undefined) return { code };
  return { code, credits: parseCredits(value.credits, `${path}.credits`) };
}

function parseSemester(value: unknown, path: string, grammar: CourseCodeGrammar): Semester {
  if (!isRecord(value)) fail(path, "expected an object");
  if (typeof value.id !== "string" || !SEMESTER_ID.test(value.id)) {
    fail(`${path}.id`, "expected a non-empty ID using letters, numbers, dot, colon, underscore, or hyphen");
  }
  if (
    typeof value.name !== "string" ||
    value.name.length === 0 ||
    value.name.length > MAX_TEXT_LENGTH ||
    value.name.trim() !== value.name
  ) {
    fail(`${path}.name`, `expected trimmed text from 1 to ${MAX_TEXT_LENGTH} characters`);
  }
  if (value.type !== "academic" && value.type !== "coop") {
    fail(`${path}.type`, 'expected "academic" or "coop"');
  }
  if (!Array.isArray(value.courses)) fail(`${path}.courses`, "expected an array");
  if (value.courses.length > MAX_COURSES_PER_SEMESTER) {
    fail(`${path}.courses`, `cannot contain more than ${MAX_COURSES_PER_SEMESTER} entries`);
  }
  return {
    id: value.id,
    name: value.name,
    type: value.type,
    courses: value.courses.map((course, index) => parsePlannedCourse(course, `${path}.courses[${index}]`, grammar)),
  };
}

/**
 * Schema migration hook (D4). The stored schema is version 1, so this is an
 * identity pass-through today; when the first schema bump lands, add a
 * `1 -> 2` step here instead of letting old plans fall into the unreadable path.
 */
export function migratePlan(input: unknown): unknown {
  return input;
}

/** `grammar`: the code grammar of the plan's catalog. The default is Northeastern (see `catalogCodeGrammar`). */
export function parsePlan(input: unknown, grammar: CourseCodeGrammar = catalogCodeGrammar()): StudentPlan {
  if (!isRecord(input)) fail("plan", "expected an object");
  if (input.version !== 1) fail("plan.version", "expected version 1");

  const completedCourses = parseCodeArray(input.completedCourses, "plan.completedCourses", grammar);
  const waivedCourses = parseCodeArray(input.waivedCourses, "plan.waivedCourses", grammar);

  if (!isRecord(input.completedCredits)) fail("plan.completedCredits", "expected an object");
  const creditEntries = Object.entries(input.completedCredits);
  if (creditEntries.length > MAX_CREDIT_ENTRIES) {
    fail("plan.completedCredits", `cannot contain more than ${MAX_CREDIT_ENTRIES} entries`);
  }
  const completedCredits: Record<string, number> = {};
  for (const [rawCode, rawCredits] of creditEntries) {
    const code = parseCode(rawCode, `plan.completedCredits.${rawCode}`, grammar);
    completedCredits[code] = parseCredits(rawCredits, `plan.completedCredits.${code}`);
  }

  if (!Array.isArray(input.semesters)) fail("plan.semesters", "expected an array");
  if (input.semesters.length > MAX_SEMESTERS) {
    fail("plan.semesters", `cannot contain more than ${MAX_SEMESTERS} entries`);
  }
  const semesters = input.semesters.map((semester, index) => parseSemester(semester, `plan.semesters[${index}]`, grammar));
  const ids = new Set<string>();
  for (const semester of semesters) {
    if (ids.has(semester.id)) fail("plan.semesters", `semester ID "${semester.id}" is duplicated`);
    ids.add(semester.id);
  }

  return { version: 1, completedCourses, waivedCourses, completedCredits, semesters };
}

function backupSize(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

export const PLAN_BACKUP_FILENAME = "course-plan-backup.json";
export const PLAN_RECOVERY_FILENAME = "course-plan-storage-recovery.txt";

export type PlanBackupDownload =
  | {
      kind: "backup";
      filename: typeof PLAN_BACKUP_FILENAME;
      body: string;
      mimeType: "application/json";
      message: string;
    }
  | {
      kind: "recovery";
      filename: typeof PLAN_RECOVERY_FILENAME;
      body: string;
      mimeType: "text/plain";
      message: string;
    };

export interface PlanBackupSummary {
  termCount: number;
  plannedCourseCount: number;
  completedCount: number;
  waivedCount: number;
  terms: { id: string; name: string; type: Semester["type"]; courseCodes: string[] }[];
  completedCourses: string[];
  waivedCourses: string[];
}

/**
 * The program of a plan backup (#77): its catalog key and its catalog edition, the catalog year that the rules come from.
 * The edition is null while the catalog is not loaded.
 */
export type BackupCatalog = { key: string; edition: string | null };

/** The program of a backup in the catalog `key`. `catalog`: the loaded catalog, or null while it is not loaded. */
export function backupCatalog(key: string, catalog: Pick<Catalog, "requirements"> | null): BackupCatalog {
  return { key, edition: catalog?.requirements.catalogYear || null };
}

export function serializePlanBackup(plan: StudentPlan, catalog: BackupCatalog): string {
  let checked: StudentPlan;
  try {
    checked = parsePlan(plan, catalogCodeGrammar(null, catalog.key));
  } catch (error) {
    // A student does not know a field path such as plan.completedCourses[0]. `cause` keeps it for developers (#352).
    throw new Error("This plan has data that this app cannot put in a backup file.", { cause: error });
  }
  const { version, ...fields } = checked;
  const backup = JSON.stringify({ version, catalogKey: catalog.key, ...(catalog.edition ? { edition: catalog.edition } : {}), ...fields });
  if (backupSize(backup) > MAX_PLAN_BACKUP_BYTES) {
    throw new Error("Plan backup is too large.");
  }
  return backup;
}

export function createPlanBackupDownload(input: {
  blocked: boolean;
  plan: StudentPlan;
  rawStored: string | null;
  catalog: BackupCatalog;
}): PlanBackupDownload {
  if (input.blocked) {
    if (input.rawStored == null || input.rawStored === "") {
      throw new Error(
        "Saved plan data is unreadable, so a backup was not created from the empty on-screen plan. The original browser data was not overwritten.",
      );
    }
    return {
      kind: "recovery",
      filename: PLAN_RECOVERY_FILENAME,
      body: input.rawStored,
      mimeType: "text/plain",
      message:
        "Downloaded a recovery copy of the unreadable saved data. This is not a validated plan backup. Do not restore it unless you have inspected the file. The empty on-screen plan was not exported.",
    };
  }
  return {
    kind: "backup",
    filename: PLAN_BACKUP_FILENAME,
    body: serializePlanBackup(input.plan, input.catalog),
    mimeType: "application/json",
    message: "Backup downloaded. This is separate from the saved-on-this-device status.",
  };
}

export function summarizePlan(plan: StudentPlan): PlanBackupSummary {
  return {
    termCount: plan.semesters.length,
    plannedCourseCount: plan.semesters.reduce((count, semester) => count + semester.courses.length, 0),
    completedCount: plan.completedCourses.length,
    waivedCount: plan.waivedCourses.length,
    terms: plan.semesters.map((semester) => ({
      id: semester.id,
      name: semester.name,
      type: semester.type,
      courseCodes: semester.courses.map((course) => course.code),
    })),
    completedCourses: [...plan.completedCourses],
    waivedCourses: [...plan.waivedCourses],
  };
}

export function isCatalogOutage(input: {
  hydrated: boolean;
  catalogAvailable: boolean;
  catalogBusy: boolean;
}): boolean {
  return input.hydrated && !input.catalogAvailable && !input.catalogBusy;
}

export function canRestorePlanBackup(input: {
  hydrated: boolean;
  catalogAvailable: boolean;
  catalogBusy: boolean;
  acknowledgedOutageRestore: boolean;
}): boolean {
  if (!input.hydrated) return false;
  if (input.catalogAvailable) return true;
  if (input.catalogBusy) return false;
  return input.acknowledgedOutageRestore;
}

/**
 * The refusal of a backup of another program (#77). `catalogKey`: the key of that program, for a link to its planner (#352).
 * It is null when this app does not have that program, because the student cannot open it.
 */
export class OtherProgramBackupError extends Error {
  readonly catalogKey: string | null;
  constructor(key: string) {
    // CATALOGS has every program of this app, so the check needs no catalog load.
    const known = canonicalCatalogKey(key);
    // The link of the panel names a known program, so this reason does not name it again.
    // The student cannot open an unknown program, so its step is to choose another file.
    super(known ? "This backup is for another program." : `This backup is for a program that this app does not have (${key}). Choose another backup file.`);
    this.catalogKey = known;
  }
}

/**
 * The reason of each format error of a backup file: plain words and one recovery step (#352).
 * The step fits a damaged file of this program and a file of another program.
 */
const UNREADABLE_BACKUP = "This file is not a plan backup that this app can read. Choose another backup file, or download a new backup from the program it belongs to.";

/** `catalog`: the program that restores the backup. `warning`: a note for the student to read after the restore, or null. */
export function parsePlanBackup(text: string, catalog: BackupCatalog): { plan: StudentPlan; warning: string | null } {
  if (backupSize(text) > MAX_PLAN_BACKUP_BYTES) {
    throw new Error("Plan backup is too large.");
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error(UNREADABLE_BACKUP, { cause: error });
    throw error;
  }
  const { catalogKey: backupKey, edition }: Record<string, unknown> = isRecord(data) ? data : {};
  const grammar = catalogCodeGrammar(null, catalog.key);
  let plan: StudentPlan;
  try {
    // The program comes first: the plan of another program can have codes that this program does not accept.
    if (backupKey !== undefined) {
      if (typeof backupKey !== "string" || !CATALOG_KEY.test(backupKey)) fail("plan.catalogKey", `expected a catalog key such as "${DEFAULT_CATALOG_KEY}"`);
      if (backupKey !== catalog.key) throw new OtherProgramBackupError(backupKey);
    }
    if (edition !== undefined && (typeof edition !== "string" || edition.length === 0 || edition.length > MAX_TEXT_LENGTH || edition.trim() !== edition)) {
      fail("plan.edition", `expected trimmed text from 1 to ${MAX_TEXT_LENGTH} characters`);
    }
    plan = parsePlan(migratePlan(data), grammar);
  } catch (error) {
    if (error instanceof OtherProgramBackupError) throw error;
    // A student does not know a field path such as plan.catalogKey. `cause` keeps it for developers (#352).
    throw new Error(UNREADABLE_BACKUP, { cause: error });
  }
  // A file from before #77 has only the plan. Since #69 it can be the plan of any program.
  if (backupKey === undefined) return { plan, warning: "This backup does not name its program or catalog edition. Check that the plan is for this program." };
  const warning = !catalog.edition || edition === catalog.edition ? null
    : edition === undefined ? `This backup does not name its catalog edition. This program uses the ${catalog.edition} catalog, so some rules may have changed.`
      : `This backup was made for the ${edition} catalog. This program uses the ${catalog.edition} catalog, so some rules may have changed.`;
  return { plan, warning };
}

type PlanStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * Save the plan under its catalog key. The v1 plan stays until the v2 plan is read back unchanged.
 * Throws when the plan is invalid or the browser does not keep it.
 */
export function savePlan(storage: PlanStorage, plan: StudentPlan, catalogKey: string): void {
  writeCatalogValue(storage, "plan", catalogKey, JSON.stringify(parsePlan(plan, catalogCodeGrammar(null, catalogKey))));
}

export function restorePlan(storage: PlanStorage, candidate: unknown, catalogKey: string): StudentPlan {
  const restored = parsePlan(candidate, catalogCodeGrammar(null, catalogKey));
  savePlan(storage, restored, catalogKey);
  return restored;
}

/**
 * Load the plan of one catalog key. With no v2 plan, the default catalog loads the v1 plan.
 * This never writes. Unreadable data stays in storage, and `raw` keeps it for a recovery copy.
 */
export function loadPlan(storage: Pick<Storage, "getItem">, catalogKey: string): {
  plan: StudentPlan;
  error: string | null;
  raw: string | null;
} {
  let stored: string | null = null;
  try {
    const value = readCatalogValue(storage, "plan", catalogKey);
    if (value === null) return { plan: emptyPlan(), error: null, raw: null };
    if (typeof value !== "string") throw new Error("storage returned a non-text value");
    stored = value;
    return { plan: parsePlan(migratePlan(JSON.parse(stored)), catalogCodeGrammar(null, catalogKey)), error: null, raw: stored };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown storage error";
    return { plan: emptyPlan(), error: `Could not load the saved plan: ${detail}`, raw: stored };
  }
}
