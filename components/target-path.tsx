"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { CalendarPlus, CircleAlert, Lock, Route, Target, TriangleAlert } from "lucide-react";
import { analyzeCriticalPath, analyzeResolvedCriticalPath, type CriticalPathAnalysis } from "@/lib/critical-path";
import { previewChainInsert, type ChainInsertPreview } from "@/lib/plan";
import { catalogWords, type CatalogWords } from "@/lib/catalog-words";
import { catalogCodeGrammar } from "@/lib/course-code";
import { programPathways } from "@/lib/pathways";
import { matchCourseTarget, targetPathSnapshot } from "@/lib/target-path";
import { REVIEW_NEXT_STEP } from "@/lib/validation";
import { useApp, useRoutes } from "./app-provider";

// The hint of each Current target button (#247). The My Target field holds it, outside the card footers, so each footer keeps only its controls (#243 live proof).
const TARGET_HINT_ID = "course-target-hint";

const roleLabel = (role: ChainInsertPreview["nodes"][number]["role"]) =>
  role === "target" ? "Target" : role === "completed" ? "Completed" : role === "waived" ? "Waived" : role === "planned" ? "Planned" : "Remaining";

export function CourseTargetControl() {
  const { catalog, courseTargetCode, setCourseTargetCode } = useApp();
  const routes = useRoutes();
  const [draft, setDraft] = useState(courseTargetCode ?? "");
  useEffect(() => {
    setDraft(courseTargetCode ?? "");
  }, [courseTargetCode]);
  const options = catalog?.courses.filter((course) => course.requirementType !== "external") ?? [];
  const grammar = catalogCodeGrammar(catalog);
  const commit = (value: string) => {
    const match = matchCourseTarget(value, catalog?.courses ?? [], grammar);
    setCourseTargetCode(match);
    setDraft(match ?? "");
  };
  return (
    <div className="target-control">
      <Target size={16} aria-hidden="true" />
      <label>
        My Target
        <input
          list="course-target-options"
          value={draft}
          placeholder="CS 6510"
          aria-label="Target course"
          autoComplete="off"
          onChange={(event) => {
            const value = event.target.value;
            setDraft(value);
            const match = matchCourseTarget(value, catalog?.courses ?? [], grammar);
            if (match && match.replace(/\s/g, "") === value.toUpperCase().replace(/\s/g, "")) {
              setCourseTargetCode(match);
            }
          }}
          onBlur={() => commit(draft)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit(draft);
            }
          }}
        />
      </label>
      <datalist id="course-target-options">
        {options.map((course) => (
          <option key={course.code} value={course.code} label={`${course.code}: ${course.title}`} />
        ))}
      </datalist>
      {/* Hidden: a screen reader reads it only as the description of a Current target button, not as page text. */}
      <span id={TARGET_HINT_ID} hidden>Change it in My Target at the top.</span>
      <Link href={courseTargetCode ? routes.explore : routes.paths}>{courseTargetCode ? "Path" : "Paths"}</Link>
    </div>
  );
}

export function PrerequisiteChainView({
  preview,
  compact = false,
  kicker,
  onSelectCode,
  onApply,
  applyEnabled,
  extraHeading,
  extraFooter,
  words = catalogWords(),
}: {
  preview: ChainInsertPreview;
  compact?: boolean;
  kicker: ReactNode;
  onSelectCode: (code: string) => void;
  onApply: () => void;
  applyEnabled: boolean;
  extraHeading?: ReactNode;
  extraFooter?: ReactNode;
  /** The catalog's words for its unit (#76). */
  words?: CatalogWords;
}) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (applyEnabled && preview.canApply) onApply();
  };
  const errors = preview.conflicts.filter((item) => item.severity === "error");
  const warnings = preview.conflicts.filter((item) => item.severity === "warning");
  // An unverified rule is not unmet: the card asks for review, like the "Needs review" status (#173).
  const review = preview.blocked && preview.eligibility === "uncertain";
  return (
    <>
      <div className="target-path-heading">
        <span className="status-kicker">{kicker}</span>
        {review ? null : <p className="target-path-summary">{preview.summary}</p>}
        {extraHeading}
      </div>
      {preview.blocked ? (
        <div className="why-blocked-copy">
          <p className="why-blocked-title">{review ? "Why does this need review?" : <>Why can&apos;t I take this?</>}</p>
          <ul className="why-blocked-reasons">
            {preview.why.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          {review ? <p className="muted small-text">Suggested: {REVIEW_NEXT_STEP}.</p> : null}
        </div>
      ) : null}
      {preview.nodes.length ? (
        <ol className={`target-path-chain ${compact ? "compact" : ""}`}>
          {preview.nodes.map((node) => (
            <li key={`${node.role}-${node.code}`} className={`target-path-node ${node.role}`}>
              <button type="button" className="code-chip" onClick={() => onSelectCode(node.code)}>{node.code}</button>
              <span className="muted">{roleLabel(node.role)}</span>
            </li>
          ))}
        </ol>
      ) : errors.length ? (
        <p className="inline-warning"><CircleAlert size={15} /><span>{preview.summary}</span></p>
      ) : null}
      {preview.earliestTermName && !review ? (
        <p className="muted small-text">Earliest term for {preview.code}: <strong>{preview.earliestTermName}</strong>.</p>
      ) : null}
      {preview.reusedCodes.length ? (
        <p className="muted small-text">Keeps existing plan/history for {preview.reusedCodes.join(", ")}.</p>
      ) : null}
      {preview.termLoads.length ? (
        <ul className="chain-load-list" aria-label="Proposed term placements">
          {preview.termLoads.map((load) => (
            <li key={load.termName} className={load.overload ? "overload" : undefined}>
              <strong>{load.termName}</strong>
              <span>{load.addedCodes.join(", ")}</span>
              <span className="muted">{load.totalCredits} {words.cr}{load.created ? ", new term" : ""}{load.overload ? ", overload" : ""}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {warnings.length ? (
        <ul className="why-blocked-conflicts warning">
          {warnings.map((item) => (
            <li key={item.message}><TriangleAlert size={14} /> {item.message}</li>
          ))}
        </ul>
      ) : null}
      {errors.length ? (
        <ul className="why-blocked-conflicts error">
          {errors.map((item) => (
            <li key={item.message}><CircleAlert size={14} /> {item.message}</li>
          ))}
        </ul>
      ) : null}
      {preview.canApply ? (
        <form onSubmit={submit} className="target-path-cta">
          <button type="submit" className="button button-primary" disabled={!applyEnabled}>
            {/* A path with only the target adds one course, so the button names it, not a chain (#330 UA326-2). */}
            <CalendarPlus size={15} /> {preview.addedCodes.length === 1 && preview.addedCodes[0] === preview.code ? `Add ${preview.code} to plan` : "Add prerequisite chain to plan"}
          </button>
          {extraFooter}
        </form>
      ) : preview.applyBlockedReason && preview.summary !== preview.applyBlockedReason ? (
        <p className="muted small-text">{preview.applyBlockedReason}</p>
      ) : extraFooter ? (
        <div className="target-path-cta">{extraFooter}</div>
      ) : null}
    </>
  );
}

export function CriticalPathView({
  analysis,
  compact = false,
  onSelectCode,
}: {
  analysis: CriticalPathAnalysis;
  compact?: boolean;
  onSelectCode: (code: string) => void;
}) {
  if (analysis.status === "no-target") {
    return <p className="muted">Choose a target course or career direction to see the longest remaining chain and delay impact.</p>;
  }
  if (analysis.status !== "ok") {
    return (
      <p className="inline-warning">
        <CircleAlert size={15} />
        <span>{analysis.earliestSummary || "This target set cannot be scheduled yet."}</span>
      </p>
    );
  }
  const chainLabel = analysis.bottleneck.join(" → ");
  return (
    <>
      <p className="target-path-summary">
        Bottleneck to {analysis.controllingTarget}
        {analysis.earliestTermName ? `, earliest ${analysis.earliestTermName}` : ""}
      </p>
      <ol className={`target-path-chain ${compact ? "compact" : ""}`} aria-label="Bottleneck chain">
        {analysis.nodes.map((node) => (
          <li key={`${node.role}-${node.code}`} className={`target-path-node ${node.role}`}>
            <button type="button" className="code-chip" onClick={() => onSelectCode(node.code)}>
              {node.code}
            </button>
            <span className="muted">{roleLabel(node.role)}</span>
          </li>
        ))}
      </ol>
      {analysis.headline ? (
        <p className="delay-impact-copy">{analysis.headline}</p>
      ) : (
        <p className="muted small-text">No delay-sensitive prerequisite on this path.</p>
      )}
      {!compact && analysis.delayImpacts.length > 1 ? (
        <ul className="delay-impact-list" aria-label="Delay impacts">
          {analysis.delayImpacts.slice(1).map((item) => (
            <li key={item.delayedCode}>{item.copy}</li>
          ))}
        </ul>
      ) : null}
      <p className="muted small-text">
        {chainLabel}. Delaying a course on this chain is modeled as taking it one academic term later than its earliest placement.
      </p>
    </>
  );
}

export function CriticalPathCard({ compact = false }: { compact?: boolean }) {
  const { catalogKey, catalog, plan, courseTargetCode, careerTargetId, openCourse } = useApp();
  const routes = useRoutes();
  const pathways = programPathways(catalogKey);
  const analysis = useMemo(
    () =>
      catalog
        ? analyzeResolvedCriticalPath(courseTargetCode, careerTargetId, pathways, catalog.courses, plan, catalog.termCalendar)
        : null,
    [catalog, courseTargetCode, careerTargetId, pathways, plan],
  );
  if (!catalog || !analysis) {
    return (
      <section className="target-path-card critical-path-card" id="critical-path" aria-label="Critical path">
        <p className="muted">Catalog is still loading the critical path.</p>
      </section>
    );
  }
  return (
    <section className="target-path-card critical-path-card" id="critical-path" aria-label="Critical path">
      <div className="target-path-heading">
        <span className="status-kicker">
          <Route size={15} /> Critical path
          {analysis.label ? `: ${analysis.label}` : ""}
        </span>
      </div>
      <CriticalPathView analysis={analysis} compact={compact} onSelectCode={openCourse} />
      {compact ? <Link className="text-link" href={routes.criticalPath}>Open in Plan</Link> : null}
    </section>
  );
}

export function TargetPathCard({ compact = false }: { compact?: boolean }) {
  const { catalog, plan, courseTargetCode, setCourseTargetCode, addPrerequisiteChain, openCourse, hydrated, announce } = useApp();
  const routes = useRoutes();
  const snapshot = useMemo(
    () => (catalog && courseTargetCode ? targetPathSnapshot(courseTargetCode, catalog.courses, plan, catalog.termCalendar) : null),
    [catalog, courseTargetCode, plan],
  );
  const preview = useMemo(
    () => (catalog && courseTargetCode ? previewChainInsert(courseTargetCode, catalog.courses, plan, catalog) : null),
    [catalog, courseTargetCode, plan],
  );
  const delayCopy = useMemo(
    () =>
      catalog && courseTargetCode
        ? analyzeCriticalPath([courseTargetCode], catalog.courses, plan, undefined, catalog.termCalendar).headline
        : null,
    [catalog, courseTargetCode, plan],
  );
  if (!courseTargetCode) {
    return (
      <section className="target-path-card" id="target-path" aria-label="Path to target">
        <div className="target-path-heading">
          <span className="status-kicker"><Target size={15} /> Path to target</span>
        </div>
        <p className="muted">Choose a target course to see completed work, remaining prerequisites, and the earliest feasible term.</p>
      </section>
    );
  }
  if (!catalog || !snapshot || !preview) {
    return (
      <section className="target-path-card" id="target-path" aria-label="Path to target">
        <p className="muted">Catalog is still loading the path for {courseTargetCode}.</p>
      </section>
    );
  }
  const error = snapshot.path.status !== "ok" || (snapshot.earliest.reason !== "ok" && snapshot.earliest.reason !== "already-recorded");
  return (
    <section className={`target-path-card ${error || preview.blocked ? "has-error" : ""}`} id="target-path" aria-label="Path to target">
      <PrerequisiteChainView
        preview={preview}
        compact={compact}
        kicker={<><Target size={15} /> Path to {snapshot.path.target}</>}
        onSelectCode={openCourse}
        onApply={() => addPrerequisiteChain(courseTargetCode)}
        applyEnabled={hydrated}
        words={catalogWords(catalog)}
        extraHeading={<button type="button" className="text-button" onClick={() => { setCourseTargetCode(null); announce(`${courseTargetCode} is no longer your target.`, { keepUndo: true }); }}>Clear target</button>}
        extraFooter={<Link className="text-link" href={routes.targetPath}>Open in Plan</Link>}
      />
      {delayCopy ? <p className="delay-impact-copy">{delayCopy}</p> : null}
      <p className="muted small-text">
        {snapshot.earliest.usedOfferings
          ? "Earliest term uses catalog term offerings where they exist."
          : "Catalog term offerings are unknown. Earliest term packs remaining courses into your academic plan terms."}
      </p>
    </section>
  );
}

export function WhyBlockedCard({
  code,
  compact = false,
  id = "why-blocked",
}: {
  code: string;
  compact?: boolean;
  id?: string;
}) {
  const { catalog, plan, addPrerequisiteChain, openCourse, hydrated } = useApp();
  const preview = useMemo(
    () => (catalog ? previewChainInsert(code, catalog.courses, plan, catalog) : null),
    [catalog, code, plan],
  );
  if (!catalog || !preview || !preview.blocked) return null;
  const review = preview.eligibility === "uncertain";
  return (
    <section className={`target-path-card why-blocked-card ${preview.canApply ? "" : "has-error"}`} id={id} aria-label={`Why ${code} ${review ? "needs review" : "is blocked"}`}>
      <PrerequisiteChainView
        preview={preview}
        compact={compact}
        kicker={review ? <><CircleAlert size={15} /> {code} needs review</> : <><Lock size={15} /> {code} is blocked</>}
        onSelectCode={openCourse}
        onApply={() => addPrerequisiteChain(code)}
        applyEnabled={hydrated}
        words={catalogWords(catalog)}
      />
    </section>
  );
}

export function SetAsTargetButton({ code, compact = false }: { code: string; compact?: boolean }) {
  const { courseTargetCode, setCourseTargetCode, announce } = useApp();
  const current = courseTargetCode === code;
  // One button in both states, so keyboard focus stays on it after the press (#243).
  // aria-disabled, not disabled: a disabled button loses focus. A screen reader hears "Current target, unavailable".
  // "Unavailable" alone can sound like "not offered", so the description says where to change the target (#247).
  return (
    <button
      type="button"
      className={`target-button ${compact ? "text-button" : "button button-secondary button-small"}`}
      aria-disabled={current || undefined}
      aria-describedby={current ? TARGET_HINT_ID : undefined}
      onClick={current ? undefined : () => { setCourseTargetCode(code); announce(`${code} is your target.`, { keepUndo: true }); }}
    >
      <Target size={14} />
      {/* data-other: the label of the other state. CSS stacks it, hidden, under this label, so both states have one width (#243). */}
      <span className="target-button-label" data-other={current ? "Set as target" : "Current target"}>
        <span>{current ? "Current target" : "Set as target"}</span>
      </span>
    </button>
  );
}
