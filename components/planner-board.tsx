"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  ArrowDown,
  ArrowUp,
  BriefcaseBusiness,
  CalendarPlus,
  Check,
  CheckCircle2,
  CircleAlert,
  Clock3,
  GripVertical,
  Info,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import type { Course, PlanIssue, PlannedCourse, RuleGroupResult, Semester } from "@/lib/types";
import {
  addableProgramCodes,
  applyPrerequisiteFix,
  moveCourseToSemester,
  suggestedPrerequisiteFix,
  type PrerequisiteFix,
} from "@/lib/plan";
import { catalogWords } from "@/lib/catalog-words";
import { termCollision } from "@/lib/drag-collision";
import { courseDragData, dragAnnouncements, dragInstructions, keyboardSensorOptions, termDropData } from "@/lib/drag-keyboard";
import { creditLabel } from "@/lib/course-pages";
import { isPlaceholderCourse } from "@/lib/placeholder-course";
import { courseRequirementIssue, getEligibility, PLAN_CHECK_LIST, PLAN_ISSUE_LABELS, REVIEW_NEXT_STEP, requirementIssueHeadline, requirementIssueSummary } from "@/lib/validation";
import { useApp, useRoutes } from "./app-provider";
import { PlanBackup } from "./plan-backup";
import { CatalogState } from "./catalog-state";
import { requirementBadge } from "./course-card";
import { CriticalPathCard, TargetPathCard } from "./target-path";
import { ConfirmButton, CreditSelect, EmptyState, Meter, PageHeading, ScriptText, SlowLoadContext, useBoxHold, useSlowLoad } from "./ui";

const groupTone: Partial<Record<RuleGroupResult["kind"], string>> = { "choose-courses": "core", "choose-areas": "breadth", "choose-credits": "elective" };

/** Top-level requirement groups; total credits has its own status card. */
function topLevelGroups(root: RuleGroupResult): RuleGroupResult[] {
  return (root.kind === "all" ? root.children : [root]).filter((group) => group.kind !== "total-credits");
}

/** The step after "Suggested:": the fix of an issue, else the review step of an unverified rule (#173). */
function nextStep(issue: PlanIssue, fix: PrerequisiteFix | null): string | null {
  return fix?.suggestion ?? (issue.severity === "warning" && (issue.kind === "prerequisite" || issue.kind === "corequisite") ? REVIEW_NEXT_STEP : null);
}

function planCourseDomId(code: string) {
  return `plan-course-${code.replaceAll(" ", "-")}`;
}

/** "View <code>" buttons of an issue. A list of more than four shows three, and a disclosure holds the rest (#166). */
function ViewCourseButtons({ codes }: { codes: string[] }) {
  const { openCourse } = useApp();
  const view = (code: string) => <button type="button" key={code} className="text-button" onClick={() => openCourse(code)}>View {code}</button>;
  if (codes.length <= 4) return <>{codes.map(view)}</>;
  return <>{codes.slice(0, 3).map(view)}<details className="more-courses"><summary>{codes.length - 3} more courses</summary><div className="button-row">{codes.slice(3).map(view)}</div></details></>;
}

function PlanCourseCard({
  item,
  semester,
  terms,
  course,
  onMove,
  onRemove,
  onCredits,
}: {
  item: PlannedCourse;
  semester: Semester;
  terms: Semester[];
  course?: Course;
  onMove: (targetId: string) => void;
  onRemove: () => void;
  onCredits: (credits: number) => void;
}) {
  const router = useRouter();
  const { openCourse, setCourseStatus, plan, catalog, progress, workspaceSelection, setWorkspaceSelection, setPlan, announce } = useApp();
  const routes = useRoutes();
  const words = catalogWords(catalog);
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `course:${semester.id}:${item.code}`,
    data: courseDragData(semester, item.code),
  });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  const badge = course ? requirementBadge(course) : null;
  const topic = course?.topics[0];
  const issue = progress ? courseRequirementIssue(progress.issues, item.code, semester.id) : undefined;
  const fix = issue ? suggestedPrerequisiteFix(issue, plan, catalog ? addableProgramCodes(catalog.courses) : []) : null;
  const step = issue ? nextStep(issue, fix) : null;
  const selected = workspaceSelection.selectedCode === item.code;
  const applyFix = (next: PrerequisiteFix) => {
    if (!catalog) return;
    let applied: ReturnType<typeof applyPrerequisiteFix> | undefined;
    setPlan((current) => {
      applied = applyPrerequisiteFix(current, next, catalog.courses);
      return applied.ok ? applied.plan : current;
    });
    if (!applied) return;
    if (!applied.ok) {
      announce(applied.reason === "capacity" ? "That term is full. Move a course out of it, then try again." : "Could not apply that fix. Use the Move menu on the course instead.", { tone: "warning" });
      return;
    }
    announce(applied.message);
  };
  const viewDependency = (next: PrerequisiteFix) => {
    setWorkspaceSelection({ selectedCode: next.relatedCode, focusCode: next.issueCourseCode });
    router.push(routes.explore);
  };
  // The press takes this card off the board, so a focused control would drop focus to the body. Add course of the term stays (#304).
  // Only a keyboard press (click count 0) moves focus: focus() scrolls, and Chrome also focuses a button on a click or a tap (UA307-1).
  const leaveCard = ({ currentTarget, detail }: { currentTarget: HTMLElement; detail: number }, run: () => void) => {
    if (detail === 0 && document.activeElement === currentTarget) currentTarget.closest(".semester-column")?.querySelector<HTMLElement>(".add-term-course")?.focus();
    run();
  };

  return <article ref={setNodeRef} style={style} id={planCourseDomId(item.code)} className={`plan-course ${isDragging ? "dragging" : ""} ${issue ? "has-issue" : ""} ${selected ? "selected" : ""}`}>
    <button className="drag-handle" aria-label={`Drag ${item.code} to another ${words.term}`} {...attributes} {...listeners}><GripVertical size={17} /></button>
    {/* The pill goes below the title when the code and the pill do not fit on one line, so the code does not break (#388). */}
    <div className="plan-course-head">
      <button className="plan-course-title" onClick={() => { setWorkspaceSelection({ selectedCode: item.code, focusCode: item.code }); openCourse(item.code); }}><strong>{item.code}</strong><span>{course?.title ?? "Course not found in current catalog"}</span></button>
      {/* An unverified rule is not unmet. It gets the "Needs review" status that the rest of the app uses (#166). */}
      <span className={`status-pill ${!issue ? "planned" : issue.severity === "warning" ? "review" : "locked"}`}>{!issue ? "Planned" : issue.severity === "warning" ? "Needs review" : issue.kind === "prerequisite" ? "Prereq unmet" : "Needs fix"}</span>
    </div>
    <div className="plan-course-chips">{badge && <span className={badge.className}>{badge.label}</span>}{topic && <span className="topic-chip">{topic}</span>}</div>
    {/* The planned credits of a variable course, so not creditLabel (a range). The words match it: "Unknown credits" (#330 UA330-1). */}
    <span className="plan-course-credits">{`${course && !isPlaceholderCourse(course) ? item.credits ?? course.credits : "Unknown"} ${words.credits}`}</span>
    {course && course.maxCredits !== undefined && course.maxCredits > course.credits && <CreditSelect course={course} value={item.credits ?? course.credits} onChange={onCredits} id={`credits-${semester.id}-${item.code.replace(/\s/g, "-")}`} />}
    {issue && <div className="plan-course-warning" role="status">
      <p>{issue.severity === "warning" ? <Info size={14} /> : <TriangleAlert size={14} />} {course ? requirementIssueSummary(issue, course) : requirementIssueHeadline(issue)}.{step ? ` Suggested: ${step}.` : ""}</p>
      <div className="button-row">
        {fix ? <button type="button" className="button button-small button-primary" onClick={() => applyFix(fix)}>Apply</button> : null}
        {fix ? <button type="button" className="text-button" onClick={() => viewDependency(fix)}>View dependency</button> : <ViewCourseButtons codes={issue.relatedCourses} />}
      </div>
    </div>}
    <div className="plan-course-actions">
      <label className="compact-select"><span className="sr-only">Move {item.code}</span><select value={semester.id} onChange={(event) => onMove(event.target.value)}>{terms.map((term) => <option key={term.id} value={term.id}>Move to {term.name}</option>)}</select></label>
      <button className="icon-button" title="Mark completed" aria-label={`Mark ${item.code} completed`} onClick={(event) => leaveCard(event, () => setCourseStatus(item.code, "completed", item.credits ?? course?.credits))}><Check size={15} /></button>
      <button className="icon-button" title="Mark waived" aria-label={`Mark ${item.code} waived`} onClick={(event) => leaveCard(event, () => setCourseStatus(item.code, "waived"))}><ShieldCheck size={15} /></button>
      <button className="icon-button danger" title="Remove" aria-label={`Remove ${item.code} from ${semester.name}`} onClick={(event) => leaveCard(event, onRemove)}><X size={15} /></button>
    </div>
  </article>;
}

function SemesterName({ name, label, onCommit }: { name: string; label: string; onCommit: (name: string) => void }) {
  const [value, setValue] = useState(name);
  useEffect(() => setValue(name), [name]);
  const commit = () => {
    const next = value.trim();
    // The same name is no plan change. A commit would still make a new plan, and that withdraws every live Undo (#285).
    if (next && next !== name) onCommit(next);
    else setValue(name);
  };
  return <input className="semester-name" aria-label={label} value={value} maxLength={100} onChange={(event) => setValue(event.target.value)} onBlur={commit} onKeyDown={(event) => {
    if (event.key === "Enter") event.currentTarget.blur();
    // Escape cancels, and focus stays on the field. A blur here would save the draft: commit reads it until the next render (#298).
    if (event.key === "Escape") setValue(name);
  }} />;
}

function SemesterColumn({
  semester,
  index,
  terms,
  courseMap,
  onRename,
  onType,
  onMoveTerm,
  onMoveCourse,
  onRemoveCourse,
  onCredits,
  onRemoveTerm,
}: {
  semester: Semester;
  index: number;
  terms: Semester[];
  courseMap: Map<string, Course>;
  onRename: (name: string) => void;
  onType: (type: Semester["type"]) => void;
  onMoveTerm: (direction: -1 | 1) => void;
  onMoveCourse: (code: string, targetId: string) => void;
  onRemoveCourse: (code: string) => void;
  onCredits: (code: string, credits: number) => void;
  onRemoveTerm: () => void;
}) {
  const { catalog, openPicker } = useApp();
  const words = catalogWords(catalog);
  const { setNodeRef, isOver } = useDroppable({ id: `semester:${semester.id}`, data: termDropData(semester) });
  // A card that says "Unknown" adds nothing to the sum, and the total says that it holds an unknown value (#330 TL326-5).
  const known = (code: string) => { const course = courseMap.get(code); return !!course && !isPlaceholderCourse(course); };
  const credits = semester.courses.reduce((sum, item) => sum + (known(item.code) ? item.credits ?? courseMap.get(item.code)!.credits : 0), 0);
  const unknown = semester.courses.some((item) => !known(item.code));
  return <section ref={setNodeRef} className={`semester-column ${semester.type === "coop" ? "coop-term" : ""} ${isOver ? "drop-target" : ""}`} aria-label={semester.name}>
    <header className="semester-header">
      <div className="semester-order"><span>{String(index + 1).padStart(2, "0")}</span><button className="icon-button" disabled={index === 0} aria-label={`Move ${semester.name} earlier`} onClick={() => onMoveTerm(-1)}><ArrowUp size={14} /></button><button className="icon-button" disabled={index === terms.length - 1} aria-label={`Move ${semester.name} later`} onClick={() => onMoveTerm(1)}><ArrowDown size={14} /></button></div>
      <SemesterName name={semester.name} label={`${words.Term} name`} onCommit={onRename} />
      <div className="semester-meta"><label><span className="sr-only">{words.Term} type</span><select value={semester.type} onChange={(event) => onType(event.target.value as Semester["type"])}><option value="academic">Academic term</option><option value="coop">Internship / co-op</option></select></label><span>{semester.type === "coop" ? "Experience term" : `${credits} planned ${words.credits}${unknown ? " + unknown" : ""}`}</span></div>
      <button className="icon-button danger semester-remove" aria-label={`Remove ${semester.name}`} onClick={onRemoveTerm}><Trash2 size={15} /></button>
    </header>
    {semester.type === "coop" ? <div className="coop-card"><BriefcaseBusiness size={28} /><strong>Internship / co-op</strong><p>Experience term. Courses remain optional and count only when the catalog marks them eligible.</p></div> : null}
    <div className="semester-courses">
      {semester.courses.map((item) => <PlanCourseCard key={item.code} item={item} semester={semester} terms={terms} course={courseMap.get(item.code)} onMove={(targetId) => onMoveCourse(item.code, targetId)} onRemove={() => onRemoveCourse(item.code)} onCredits={(value) => onCredits(item.code, value)} />)}
      {!semester.courses.length && semester.type === "academic" && <div className="term-empty"><span>Drop courses here</span><small>or use Add course</small></div>}
    </div>
    <button className="add-term-course" onClick={() => openPicker(semester.id)}><Plus size={15} /> Add course</button>
  </section>;
}

// "Review plan checks" and "Review audit" go to the rail heading (#336). Focus on the whole rail centered it, and at 390 px the rail is taller than the screen.
// Center the heading: block "start" puts it under the sticky top bar, and a plain focus() does not scroll when only the issues below it are off the screen.
function showPlanIssues() {
  const heading = document.getElementById("plan-issue-heading");
  heading?.focus({ preventScroll: true });
  // The count line goes to the top, 8 px below the sticky top bar. A centered heading hid the count at 844x390
  // and cut a long first issue on a small phone (#330 TP337-2, UA337-1, UA337-2).
  const count = document.querySelector<HTMLElement>(".audit-heading");
  if (!count) return;
  count.style.scrollMarginTop = `${(document.querySelector(".topbar")?.getBoundingClientRect().bottom ?? 0) + 8}px`;
  count.scrollIntoView({ block: "start" });
}

function AuditPanel({ onApplyFix, onViewDependency }: { onApplyFix: (fix: PrerequisiteFix) => void; onViewDependency: (fix: PrerequisiteFix) => void }) {
  const { catalog, progress, plan } = useApp();
  if (!catalog || !progress) return null;
  const addable = addableProgramCodes(catalog.courses);
  // A plan with unmet and unverified issues gets a heading that fits both (#330 PM326-1).
  const reviews = progress.issues.filter((issue) => issue.severity === "warning").length;
  const mixed = reviews > 0 && reviews < progress.issues.length;
  const kicker = !reviews ? "Why is this blocked?" : mixed ? "What needs attention?" : "What needs review?";
  // The mixed kicker already says "attention", so the h2 under it names the two kinds of issue (#330 UA330-2).
  const title = mixed ? "Plan checks to resolve or review." : "Plan checks that need attention.";
  const count = `${progress.issues.length} issue${progress.issues.length === 1 ? "" : "s"}`;
  return <aside className="audit-panel" id="plan-issue-rail">
    <div className="audit-heading"><span className="section-kicker"><CircleAlert size={15} /> {kicker}</span><span className={`audit-status ${progress.issues.length ? "incomplete" : "complete"}`}>{progress.issues.length ? <Clock3 size={16} /> : <CheckCircle2 size={16} />}{progress.issues.length ? count : "No blocking issues"}</span></div>
    {/* Focus goes to the heading, so it also gives the count to a screen reader (#330 UA337-3). */}
    <h2 id="plan-issue-heading" tabIndex={-1}>{progress.issues.length ? <>{title}<span className="sr-only">{` ${count}.`}</span></> : "No plan check issues found."}</h2>
    <section className="audit-issues">{progress.issues.length ? progress.issues.map((issue, index) => {
      const fix = suggestedPrerequisiteFix(issue, plan, addable);
      const step = nextStep(issue, fix);
      return <div className={`audit-issue ${issue.severity}`} key={`${issue.semesterId}-${issue.courseCode}-${issue.kind}-${index}`}>{issue.severity === "error" ? <TriangleAlert size={17} /> : <Info size={17} />}<div><strong>{issue.courseCode}: {PLAN_ISSUE_LABELS[issue.kind]}</strong><p>{issue.message}</p>{step ? <p className="muted">Suggested: {step}.</p> : null}{(fix || issue.relatedCourses.length > 0) && <div className="button-row">{fix ? <><button type="button" className="button button-small button-primary" onClick={() => onApplyFix(fix)}>Apply</button><button type="button" className="text-button" onClick={() => onViewDependency(fix)}>View dependency</button></> : <ViewCourseButtons codes={issue.relatedCourses} />}</div>}</div></div>;
    }) : <div className="audit-clear"><CheckCircle2 size={18} /><span>Checked: {PLAN_CHECK_LIST}. Offerings are still unverified.</span></div>}</section>
    <details className="audit-notes"><summary>{progress.tier === "audit" ? "What this audit cannot verify" : "What the plan checks cannot verify"}</summary><ul>{progress.notes.map((note) => <li key={note}>{note}</li>)}</ul></details>
    <NextCourses />
  </aside>;
}

function NextCourses() {
  const { catalog, plan, openCourse, openPicker } = useApp();
  const [semesterId, setSemesterId] = useState(plan.semesters[0]?.id ?? "");
  const [query, setQuery] = useState("");
  if (!catalog) return null;
  const effectiveSemesterId = plan.semesters.some((semester) => semester.id === semesterId) ? semesterId : plan.semesters[0]?.id ?? "";
  const targetIndex = plan.semesters.findIndex((semester) => semester.id === effectiveSemesterId);
  const prior = new Set([...plan.completedCourses, ...plan.waivedCourses, ...plan.semesters.slice(0, Math.max(0, targetIndex)).flatMap((semester) => semester.courses.map((course) => course.code))]);
  const concurrent = new Set(plan.semesters[targetIndex]?.courses.map((course) => course.code) ?? []);
  const recorded = new Set([...plan.completedCourses, ...plan.waivedCourses, ...plan.semesters.flatMap((semester) => semester.courses.map((course) => course.code))]);
  const candidates = catalog.courses.filter((course) => course.requirementType !== "external" && !recorded.has(course.code) && (!query || `${course.code} ${course.title}`.toLowerCase().includes(query.toLowerCase())));
  const rows = candidates.map((course) => ({ course, eligibility: getEligibility(course, prior, concurrent) }));
  const eligible = rows.filter((row) => row.eligibility.status === "eligible").slice(0, 8);
  const locked = rows.filter((row) => row.eligibility.status !== "eligible").slice(0, 8);
  const term = plan.semesters[targetIndex];
  return <section className="next-courses">
    <div className="section-heading"><div><span className="section-kicker"><Sparkles size={15} /> Recommended next courses</span><h2>Prerequisite eligible</h2><p>Eligibility only. Actual offerings are not verified.</p></div><div className="next-controls"><label>Target term<select value={effectiveSemesterId} onChange={(event) => setSemesterId(event.target.value)}>{plan.semesters.map((semester) => <option value={semester.id} key={semester.id}>{semester.name}</option>)}</select></label><div className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} type="search" placeholder="Filter courses…" aria-label="Filter next courses" /></div></div></div>
    {!term ? <EmptyState title="Add an academic term">Create a {catalogWords(catalog).term} to calculate next-course eligibility.</EmptyState> : <div className="next-grid"><div><h3><CheckCircle2 size={17} /> Prerequisite eligible <span>{rows.filter((row) => row.eligibility.status === "eligible").length}</span></h3>{eligible.length ? eligible.map(({ course }) => <article className="next-course-row" key={course.code}><button onClick={() => openCourse(course.code)}><strong>{course.code}</strong><span>{course.title}</span></button><span>{creditLabel(course)} {catalogWords(catalog).cr}</span><button className="button button-small button-add" onClick={() => openPicker(effectiveSemesterId, course.code)}><Plus size={14} /> Plan</button></article>) : <p className="muted">No eligible matches. Complete more prerequisites or clear the search.</p>}</div><div><h3><TriangleAlert size={17} /> Locked or uncertain <span>{rows.filter((row) => row.eligibility.status !== "eligible").length}</span></h3>{locked.length ? locked.map(({ course, eligibility }) => <article className="next-course-row locked" key={course.code}><button onClick={() => openCourse(course.code)}><strong>{course.code}</strong><span>{course.title}</span><small>{eligibility.status === "uncertain" ? "Needs review" : `Requires ${eligibility.missing.join(" or ") || "prerequisite review"}`}</small></button><button className="text-button" onClick={() => openCourse(course.code)}>Details</button></article>) : <p className="muted">No locked matches.</p>}</div></div>}
  </section>;
}

export default function PlannerBoard() {
  const { catalog, catalogBusy, plan, setPlan, hydrated, persistence, resetPlan, openPicker, announce, progress, workspaceSelection, setWorkspaceSelection } = useApp();
  const routes = useRoutes();
  const router = useRouter();
  const [activeCourse, setActiveCourse] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, keyboardSensorOptions));
  const courseMap = useMemo(() => new Map(catalog?.courses.map((course) => [course.code, course]) ?? []), [catalog]);
  useEffect(() => {
    document.getElementById(planCourseDomId(workspaceSelection.selectedCode))?.scrollIntoView({ block: "nearest" });
  }, [workspaceSelection.selectedCode]);
  const ruleGroups = progress ? topLevelGroups(progress.root) : [];
  // When the board lands, the backup panel moves into the heading, so React removes the old panel and mounts a new one.
  // Read focus during render, before the commit removes the old panel, so that the new panel keeps it (#147).
  const waiting = useRef<HTMLDivElement>(null);
  const backupHadFocus = Boolean(catalog && waiting.current?.contains(document.activeElement));
  // When the board lands after a slow load, a screen reader hears it once (#153). A board that mounts with the catalog says nothing.
  // It says so only after the loading state said its text: with no loading state, the message is noise (#212).
  // Both returns render the region at the same place, so it is in the page, silent, before its text changes (#140).
  const load = useSlowLoad(!catalog);
  // Once the loading box shows, the board keeps it at least 500 ms, also when the catalog or the failure came first (#249).
  const held = useBoxHold(load);
  const busy = catalogBusy || held;
  const loadedStatus = <p className="sr-only" role="status">{catalog && !held && load.shown && "Course map loaded."}</p>;
  if (!catalog || held) return <>
    <PageHeading title="Build your plan" description={busy ? <ScriptText noScript="Your local plan stays in this browser. Turn on JavaScript to see it or download a backup.">Your local plan remains available for backup while the catalog loads.</ScriptText> : "Your local plan remains available. You can download a backup below."} actions={<div className="heading-actions"><span className={`save-status ${persistence}`}><span />{!hydrated ? "Local plan" : persistence === "saved" ? "Saved on this device" : persistence === "blocked" ? "Saving blocked" : persistence === "error" ? "Save failed" : "Preparing"}</span></div>} />
    {loadedStatus}
    {/* Not quiet: the board is the main content of this page, so it shows the loading state (#140). */}
    {/* While it loads, the placeholder holds one screen, so the page text below stays out of view when the board lands (#144). */}
    {/* The loading state, then the failure card in its place, comes before the backup panel: Try again is in the first screen on a phone (#145). */}
    {/* The card has the height of the loading state (globals.css), so the backup panel does not move when the load fails (#145). */}
    {/* shortcut: the two descriptions above wrap to the same line count only at 360-1280 px; re-measure the failure layout shift when either text changes. */}
    <div ref={waiting} className={busy ? "board-placeholder" : "board-failed"}><SlowLoadContext.Provider value={load}><CatalogState held={held} /></SlowLoadContext.Provider><PlanBackup held={held} /></div>
  </>;

  const words = catalogWords(catalog);
  const updateTerms = (change: (terms: Semester[]) => Semester[]) => setPlan((current) => ({ ...current, semesters: change(current.semesters) }));
  const moveCourse = (code: string, fromId: string, targetId: string) => {
    let result: ReturnType<typeof moveCourseToSemester> | undefined;
    let targetName: string | undefined;
    setPlan((current) => {
      result = moveCourseToSemester(current, code, fromId, targetId);
      targetName = current.semesters.find((semester) => semester.id === targetId)?.name;
      return result.ok ? result.plan : current;
    });
    if (!result) return;
    if (!result.ok) {
      if (result.reason === "same-term") return;
      if (result.reason === "missing-term") announce("Choose an existing term before moving a course.", { tone: "warning" });
      else if (result.reason === "capacity") announce(`${targetName ?? "That term"} supports up to 32 planned courses.`, { tone: "warning" });
      return;
    }
  };
  const applyFix = (fix: PrerequisiteFix) => {
    let applied: ReturnType<typeof applyPrerequisiteFix> | undefined;
    setPlan((current) => {
      applied = applyPrerequisiteFix(current, fix, catalog.courses);
      return applied.ok ? applied.plan : current;
    });
    if (!applied) return;
    if (!applied.ok) {
      announce(applied.reason === "capacity" ? "That term is full. Move a course out of it, then try again." : "Could not apply that fix. Use the Move menu on the course instead.", { tone: "warning" });
      return;
    }
    announce(applied.message);
  };
  const viewDependency = (fix: PrerequisiteFix) => {
    setWorkspaceSelection({ selectedCode: fix.relatedCode, focusCode: fix.issueCourseCode });
    router.push(routes.explore);
  };
  const dragStart = (event: DragStartEvent) => setActiveCourse(String(event.active.data.current?.code ?? ""));
  const dragEnd = (event: DragEndEvent) => {
    const data = event.active.data.current;
    const target = event.over?.data.current;
    if (data?.kind === "course" && target?.kind === "semester") moveCourse(String(data.code), String(data.semesterId), String(target.semesterId));
    setActiveCourse(null);
  };
  const addTerm = (type: Semester["type"] = "academic") => {
    if (plan.semesters.length >= 32) {
      announce("This local plan supports up to 32 terms. Remove a term to add another.", { tone: "warning" });
      return;
    }
    updateTerms((terms) => [...terms, { id: crypto.randomUUID(), name: type === "coop" ? "Internship / Co-op" : `${words.Term} ${terms.length + 1}`, type, courses: [] }]);
  };

  return <>
    <PageHeading title="Build your plan" description={progress?.tier === "audit" ? `Arrange ${words.terms}, test prerequisites, and see every degree requirement update as you go.` : `Arrange ${words.terms}. Plan checks run as you go.`} actions={<div className="heading-actions"><span className={`save-status ${persistence}`}><span />{!hydrated ? "Local plan" : persistence === "saved" ? "Saved on this device" : persistence === "blocked" ? "Saving blocked" : persistence === "error" ? "Save failed" : "Preparing"}</span><PlanBackup keepFocus={backupHadFocus} /><Link className="button button-secondary" href={routes.explore}>View on map</Link><button className="button button-secondary" onClick={showPlanIssues}>{progress?.tier === "audit" ? "Review audit" : "Review plan checks"}</button><button className="button button-secondary" onClick={() => openPicker()}><Plus size={16} /> Add course</button></div>} />
    {loadedStatus}
    <TargetPathCard />
    <CriticalPathCard />
    {progress && <section className="status-card-row four" aria-label="Plan status">
      <article className="status-card"><span className="status-kicker">Total {words.credits} in plan</span><strong>{progress.totalCredits}{progress.requiredCredits !== null && ` / ${progress.requiredCredits}`}</strong>{progress.requiredCredits !== null && <Meter value={progress.totalCredits} max={progress.requiredCredits} label={`Total ${words.credits} in plan`} />}</article>
      {progress.tier === "audit"
        ? <article className="status-card"><span className="status-kicker">Requirement groups met</span><strong>{ruleGroups.filter((group) => group.satisfied).length} / {ruleGroups.length}</strong><p className="muted">Modeled from the official degree rules</p></article>
        : <article className="status-card"><span className="status-kicker">Requirements (map tier)</span><strong>No degree audit</strong><p className="muted">The model does not cover every catalog rule. Plan checks: {PLAN_CHECK_LIST}.</p></article>}
      <article className={`status-card ${progress.issues.length === 0 ? "success" : ""}`}><span className="status-kicker">Plan validity</span><strong>{progress.issues.length === 0 ? "No blocking issues" : `${progress.issues.length} issue${progress.issues.length === 1 ? "" : "s"}`}</strong><p className="muted">{progress.satisfied ? "Modeled requirements are satisfied." : progress.issues.length > 0 ? "Resolve the plan check issues." : progress.tier === "audit" ? "No plan check issues found. Some degree requirements are not met yet." : "No plan check issues found."}</p></article>
      <article className="status-card"><span className="status-kicker">Plan timeline</span><strong>{plan.semesters[plan.semesters.length - 1]?.name ?? "No terms"}</strong><p className="muted">Last term in this local plan — not a graduation date</p></article>
    </section>}
    <div className="planner-layout"><div className="planner-main">
      <div className="planner-actions"><div><button className="button button-secondary" disabled={plan.semesters.length >= 32} onClick={() => addTerm("academic")}><CalendarPlus size={15} /> Add {words.term}</button><button className="button button-secondary" disabled={plan.semesters.length >= 32} onClick={() => addTerm("coop")}><BriefcaseBusiness size={15} /> Add internship / co-op</button></div><ConfirmButton confirmLabel="Reset the plan" onConfirm={resetPlan}><RotateCcw size={14} aria-hidden="true" /> Reset local plan</ConfirmButton></div>
      <p className="drag-note"><GripVertical size={15} /> Drag courses between terms. Keyboard users can focus a drag handle, press Space, press the Left or Right arrow key to move one term, then press Space again. Every course also has a Move menu.</p>
      <DndContext sensors={sensors} collisionDetection={termCollision} accessibility={{ announcements: dragAnnouncements(plan), screenReaderInstructions: dragInstructions }} onDragStart={dragStart} onDragCancel={() => setActiveCourse(null)} onDragEnd={dragEnd}>
        <div className="semester-board">{plan.semesters.map((semester, index) => <SemesterColumn key={semester.id} semester={semester} index={index} terms={plan.semesters} courseMap={courseMap} onRename={(name) => updateTerms((terms) => terms.map((term) => term.id === semester.id ? { ...term, name } : term))} onType={(type) => updateTerms((terms) => terms.map((term) => term.id === semester.id ? { ...term, type } : term))} onMoveTerm={(direction) => updateTerms((terms) => { const next = [...terms]; const target = index + direction; if (target < 0 || target >= next.length) return terms; [next[index], next[target]] = [next[target], next[index]]; return next; })} onMoveCourse={(code, targetId) => moveCourse(code, semester.id, targetId)} onRemoveCourse={(code) => { const before = plan; updateTerms((terms) => terms.map((term) => term.id === semester.id ? { ...term, courses: term.courses.filter((course) => course.code !== code) } : term)); announce(`${code} removed from ${semester.name}.`, { undoesPlanChange: true, action: { label: "Undo", run: () => { setPlan(before); announce(`${code} is back in ${semester.name}.`); } } }); }} onCredits={(code, credits) => updateTerms((terms) => terms.map((term) => term.id === semester.id ? { ...term, courses: term.courses.map((course) => course.code === code ? { ...course, credits } : course) } : term))} onRemoveTerm={() => { const before = plan; const count = semester.courses.length; updateTerms((terms) => terms.filter((term) => term.id !== semester.id)); announce(`${semester.name} removed${count ? ` with its ${count} planned course${count === 1 ? "" : "s"}` : ""}. Course history is unchanged.`, { undoesPlanChange: true, action: { label: "Undo", run: () => { setPlan(before); announce(`${semester.name} is back.`); } } }); }} />)}</div>
        <DragOverlay>{activeCourse && <div className="drag-overlay"><GripVertical size={16} /><strong>{activeCourse}</strong><span>{courseMap.get(activeCourse)?.title}</span></div>}</DragOverlay>
      </DndContext>
      {!plan.semesters.length && <EmptyState icon={<CalendarPlus size={25} />} title={`Start with your first ${words.term}`} action={<button className="button button-primary" onClick={() => addTerm()}><Plus size={15} /> Add {words.term}</button>}>Create a term, then add courses from the catalog.</EmptyState>}
    </div><AuditPanel onApplyFix={applyFix} onViewDependency={viewDependency} /></div>
    {progress?.tier === "audit" && <section className="suggestion-strip" aria-label="Degree requirements">
      {ruleGroups.map((group) => <article className={`suggestion-card ${group.satisfied ? "ok" : groupTone[group.kind] ?? ""}`} key={group.id}>
        <strong>{group.label}: {group.satisfied ? "met" : "not met yet"}</strong>
        <p>{group.summary}{group.courses.length ? `: ${group.courses.join(", ")}` : ""}{group.waived.length ? `. Waived: ${group.waived.join(", ")}` : ""}</p>
        <p className="muted">Catalog rule: {group.rawText || progress.root.rawText || "The catalog gives no separate wording for this rule."}</p>
      </article>)}
    </section>}
  </>;
}
