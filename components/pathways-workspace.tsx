"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Compass,
  Edit3,
  Info,
  Plus,
  RotateCcw,
  Save,
  TriangleAlert,
} from "lucide-react";
import type { Course, Pathway } from "@/lib/types";
import { analyzeResolvedCriticalPath } from "@/lib/critical-path";
import { requirementView } from "@/lib/requirements-v2";
import { catalogCodeGrammar } from "@/lib/course-code";
import { creditLabel } from "@/lib/course-pages";
import { readCatalogValue, writeCatalogValue } from "@/lib/catalog-key";
import { catalogWords } from "@/lib/catalog-words";
import { PERSONA_PROMPT, buildPathwayOverlay, overlayNodeCopy } from "@/lib/pathway-overlay";
import { programPathways } from "@/lib/pathways";
import { getEligibility } from "@/lib/validation";
import { useApp, useRoutes } from "@/components/app-provider";
import { CatalogState } from "@/components/catalog-state";
import { requirementBadge } from "@/components/course-card";
import { EmptyState, PageHeading } from "@/components/ui";

function validPathways(value: unknown, catalogKey: string): value is Pathway[] {
  const codePattern = catalogCodeGrammar(null, catalogKey).pattern;
  if (!Array.isArray(value) || value.length === 0 || value.length > 20) return false;
  const ids = new Set<string>();
  return value.every((pathway) => {
    if (!pathway || typeof pathway !== "object") return false;
    const item = pathway as Record<string, unknown>;
    if (typeof item.id !== "string" || item.id.length === 0 || item.id.length > 80 || ids.has(item.id)) return false;
    ids.add(item.id);
    return typeof item.name === "string" && item.name.length > 0 && item.name.length <= 100 && item.name.trim() === item.name &&
      typeof item.description === "string" && item.description.length <= 300 && item.description.trim() === item.description &&
      Array.isArray(item.groups) && item.groups.length > 0 && item.groups.length <= 12 && item.groups.every((group) => {
        if (!group || typeof group !== "object") return false;
        const record = group as Record<string, unknown>;
        return typeof record.label === "string" && record.label.length > 0 && record.label.length <= 100 && record.label.trim() === record.label &&
          Array.isArray(record.courses) && record.courses.length <= 30 && new Set(record.courses).size === record.courses.length &&
          record.courses.every((code) => typeof code === "string" && codePattern.test(code));
      });
  });
}

const HEADING_COPY = "Pick a persona. Core, recommended and dependency-critical ★ courses overlay the Explore map; everything else fades. These never change official degree rules.";

/** The paths of this program. A program with no pathway file gets an empty state, never the paths of another program (#73). */
export function PathwaysWorkspace() {
  const defaults = programPathways(useApp().catalogKey);
  return defaults.length ? <PersonaWorkspace defaults={defaults} /> : <NoPathways />;
}

/** It needs no catalog, so it shows at once. Edits saved under this key stay in storage, but they are copies of the paths of another program. */
function NoPathways() {
  const routes = useRoutes();
  return <>
    <PageHeading title="Paths" description="A path is a suggested set of courses for one career goal. It never changes the degree requirements." />
    <EmptyState icon={<Compass size={25} />} title="No suggested paths for this program yet" action={<Link className="button button-primary" href={routes.explore}>Open the course map</Link>}>
      The course map shows what each course unlocks, so you can plan without a path.
    </EmptyState>
  </>;
}

function PersonaWorkspace({ defaults }: { defaults: Pathway[] }) {
  const { catalogKey, catalog, progress, openCourse, openPicker, plan, announce, notice, careerTargetId, setCareerTargetId, hydrated } = useApp();
  // The reset Undo belongs to this page: leaving Paths withdraws it, so it can never act on a page that is gone.
  const resetNotice = useRef<number | null>(null);
  const noticeRef = useRef(notice);
  noticeRef.current = notice;
  useEffect(() => () => { if (resetNotice.current !== null && noticeRef.current?.id === resetNotice.current) announce(""); }, [announce]);
  const routes = useRoutes();
  const [pathways, setPathways] = useState<Pathway[]>(defaults);
  const [selectedId, setSelectedId] = useState(careerTargetId && defaults.some((pathway) => pathway.id === careerTargetId) ? careerTargetId : defaults[0].id);
  const [editing, setEditing] = useState(false);
  // Undo of a reset is valid only while the defaults are still on screen.
  const pathwaysRef = useRef(pathways);
  pathwaysRef.current = pathways;
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated) return; // catalogKey comes from storage during hydration.
    try {
      const saved = readCatalogValue(window.localStorage, "pathways", catalogKey);
      if (!saved) return;
      const parsed: unknown = JSON.parse(saved);
      if (!validPathways(parsed, catalogKey)) throw new Error("saved pathway format is invalid");
      setPathways(parsed);
      setSelectedId((current) => parsed.some((pathway) => pathway.id === current) ? current : parsed[0].id);
    } catch (error) {
      setLoadError(`Custom pathway recommendations were not loaded: ${error instanceof Error ? error.message : "unknown browser storage error"}. Defaults remain available.`);
    }
  }, [hydrated, catalogKey]);

  useEffect(() => {
    if (careerTargetId && pathways.some((pathway) => pathway.id === careerTargetId)) setSelectedId(careerTargetId);
  }, [careerTargetId]);

  const selected = pathways.find((pathway) => pathway.id === selectedId) ?? pathways[0];
  const courseMap = useMemo(() => new Map(catalog?.courses.map((course) => [course.code, course]) ?? []), [catalog]);
  const recorded = useMemo(() => new Set([...plan.completedCourses, ...plan.waivedCourses, ...plan.semesters.flatMap((semester) => semester.courses.map((course) => course.code))]), [plan]);
  const prior = useMemo(() => new Set([...plan.completedCourses, ...plan.waivedCourses]), [plan.completedCourses, plan.waivedCourses]);
  const overlay = useMemo(() => {
    if (!catalog) return null;
    const analysis = analyzeResolvedCriticalPath(null, selected.id, pathways, catalog.courses, plan, catalog.termCalendar);
    return buildPathwayOverlay({
      persona: selected,
      coreCourses: requirementView(catalog.requirements).core,
      bottleneck: analysis.status === "ok" ? analysis.bottleneck : [],
    });
  }, [catalog, selected, pathways, plan]);
  if (!catalog) return <><PageHeading title={PERSONA_PROMPT} description={HEADING_COPY} /><CatalogState quiet /></>;
  const words = catalogWords(catalog);

  const replaceSelected = (change: (pathway: Pathway) => Pathway) => setPathways((current) => current.map((pathway) => pathway.id === selected.id ? change(pathway) : pathway));
  const save = () => {
    try {
      if (!validPathways(pathways, catalogKey)) throw new Error("recommendations contain an invalid course code or empty group");
      writeCatalogValue(window.localStorage, "pathways", catalogKey, JSON.stringify(pathways));
      setLoadError(null);
      setEditing(false);
      announce("Suggestions saved on this device. Degree requirements did not change.");
    } catch (error) {
      setLoadError(`Suggestions were not saved: ${error instanceof Error ? error.message : "browser storage is unavailable"}.`);
    }
  };
  const reset = () => {
    // Undo replaces the confirm dialog: keep what is on screen and what is saved, then restore both on Undo.
    const before = { pathways, selectedId, editing, saved: (() => { try { return readCatalogValue(window.localStorage, "pathways", catalogKey); } catch { return null; } })() };
    setPathways(defaults);
    setSelectedId(defaults[0].id);
    setEditing(false);
    try {
      writeCatalogValue(window.localStorage, "pathways", catalogKey, null);
      setLoadError(null);
      resetNotice.current = announce("Default suggestions restored. Your degree plan did not change.", { action: { label: "Undo", run: () => {
        if (pathwaysRef.current !== defaults) {
          announce("The suggestions changed after the reset, so Undo is off.", { tone: "warning" });
          return;
        }
        setPathways(before.pathways);
        setSelectedId(before.selectedId);
        setEditing(before.editing);
        try { writeCatalogValue(window.localStorage, "pathways", catalogKey, before.saved); } catch { /* The tab still shows the earlier suggestions. */ }
        announce("Your earlier suggestions are back.");
      } } });
    } catch (error) {
      setLoadError(`Defaults are restored in this tab, but browser storage could not be updated: ${error instanceof Error ? error.message : "browser storage is unavailable"}.`);
    }
  };
  const recommended = selected.groups.flatMap((group) => group.courses);
  const inPlan = recommended.filter((code) => recorded.has(code)).length;
  const eligibleNext = recommended.filter((code) => !recorded.has(code)).map((code) => courseMap.get(code)).filter((course): course is Course => course !== undefined && getEligibility(course, prior).status === "eligible");
  // Only an Audit-tier program has a degree audit. The text of a Map-tier program must not claim one (#138).
  const audit = progress?.tier === "audit";

  return <>
    <PageHeading title={PERSONA_PROMPT} description={HEADING_COPY} actions={<div className="heading-actions"><Link className="button button-primary" href={routes.explore}>Show on map</Link><button className="button button-secondary" onClick={() => setEditing((value) => !value)}><Edit3 size={15} /> {editing ? "Stop editing" : "Edit suggestions"}</button>{editing && <button className="button button-primary" onClick={save}><Save size={15} /> Save on this device</button>}</div>} />
    <div className="recommendation-banner"><Info size={18} /><div><strong>Suggested persona — not a degree requirement.</strong><p>{audit ? "Recommendations never change your official core, breadth, elective, or credit audit." : "Recommendations never change your official degree requirements."} Confirm course fit and availability with your advisor.</p></div></div>
    {loadError && <div className="global-banner warning inline-banner" role="alert"><TriangleAlert size={16} aria-hidden="true" /><span>{loadError}</span></div>}
    <section className="persona-picker" aria-label={PERSONA_PROMPT}>{pathways.map((pathway) => <button key={pathway.id} type="button" className={selected.id === pathway.id ? "selected" : ""} aria-pressed={selected.id === pathway.id} onClick={() => { setSelectedId(pathway.id); setCareerTargetId(pathway.id); }}><strong>{pathway.name}</strong><span>{pathway.description}</span>{careerTargetId === pathway.id ? <small>On the map</small> : null}</button>)}</section>
    <div className="pathway-layout">
      <section className="pathway-detail">
        <header>{editing ? <div>{<><label className="field-label" htmlFor="pathway-name">Pathway name</label><input id="pathway-name" value={selected.name} maxLength={100} onChange={(event) => replaceSelected((pathway) => ({ ...pathway, name: event.target.value }))} /><label className="field-label" htmlFor="pathway-description">Description</label><textarea id="pathway-description" value={selected.description} maxLength={300} rows={3} onChange={(event) => replaceSelected((pathway) => ({ ...pathway, description: event.target.value }))} /></>}</div> : <div><p>{selected.description}</p></div>}</header>
        <div className="pathway-groups">{selected.groups.map((group, groupIndex) => <section key={`${selected.id}-${groupIndex}`} className="pathway-group"><div className="pathway-group-heading">{editing ? <input aria-label={`Group ${groupIndex + 1} label`} value={group.label} maxLength={100} onChange={(event) => replaceSelected((pathway) => ({ ...pathway, groups: pathway.groups.map((item, index) => index === groupIndex ? { ...item, label: event.target.value } : item) }))} /> : <h3>{group.label}</h3>}<span>{group.courses.length} courses</span></div>
          {editing ? <label className="pathway-code-editor"><span>Course codes, separated by commas</span><textarea rows={3} value={group.courses.join(", ")} onChange={(event) => { const courses = [...new Set(event.target.value.toUpperCase().split(",").map((code) => code.trim()).filter(Boolean))]; replaceSelected((pathway) => ({ ...pathway, groups: pathway.groups.map((item, index) => index === groupIndex ? { ...item, courses } : item) })); }} /></label> : <div className="pathway-course-list">{group.courses.map((code) => {
            const course = courseMap.get(code);
            const badge = course ? requirementBadge(course) : null;
            const overlayMark = overlayNodeCopy(code, overlay);
            return <article className={`pathway-course ${!course ? "missing" : ""}`} key={code}><button className="pathway-course-main" onClick={() => openCourse(code)}><strong>{code}{overlayMark.starred ? <span className="graph-critical-mark" aria-label="Dependency-critical">★</span> : null}</strong><span>{course?.title ?? "Not found in current catalog"}</span><small>{course ? `${creditLabel(course)} ${words.credits}` : "Recommendation retained, details unverified"}</small></button><div>{overlayMark.label ? <span className="graph-overlay-role">{overlayMark.label}</span> : null}{badge && <span className={badge.className}>{badge.label}</span>}{recorded.has(code) ? <span className="status-label"><Check size={14} /> Recorded</span> : course ? <button className="button button-small button-add" onClick={() => openPicker(undefined, code)}><Plus size={14} /> Plan</button> : <button className="text-button" onClick={() => openCourse(code)}>Review</button>}</div></article>;
          })}</div>}
        </section>)}</div>
        {editing && <div className="pathway-edit-actions"><button className="button button-secondary" onClick={() => replaceSelected((pathway) => ({ ...pathway, groups: [...pathway.groups, { label: "New group", courses: [] }] }))}><Plus size={15} /> Add recommendation group</button><button className="text-button" onClick={reset}><RotateCcw size={14} /> Restore all defaults</button></div>}
      </section>
      <aside className="page-rail">
        <section className="rail-card">
          <h2>Readiness</h2>
          <p>{inPlan} of {recommended.length} recommended courses are in your plan or history.</p>
        </section>
        <section className="rail-card">
          <h3>Map overlay</h3>
          <p>Explore keeps core, recommended and dependency-critical ★ courses for {selected.name} readable and fades the rest. Plan is unchanged.</p>
        </section>
        <section className="rail-card">
          <h3>{audit ? "Validation" : "Degree rules"}</h3>
          <p>These recommendations do not change degree rules. {audit ? "Graduation status still comes only from the modeled catalog audit." : "The planner gives no degree audit for this program, so graduation status comes only from your official university audit. Ask your advisor how to get it."}</p>
        </section>
        <section className="rail-card">
          <h3>Next recommended courses</h3>
          <p>Prerequisite eligible from completed and waived history. Offerings are not verified.</p>
          {eligibleNext.length ? eligibleNext.map((course) => <article className="next-course-row" key={course.code}><button onClick={() => openCourse(course.code)}><strong>{course.code}</strong><span>{course.title}</span></button><span>{creditLabel(course)} {words.cr}</span><button className="button button-small button-add" onClick={() => openPicker(undefined, course.code)}><Plus size={14} /></button></article>) : <p className="muted">No remaining recommended courses are prerequisite eligible yet.</p>}
        </section>
      </aside>
    </div>
    <section className="pathway-closing"><div><Compass size={24} /><h2>Your direction can change.</h2><p>Use these ideas as a starting point. {audit ? "Degree validation stays grounded in official catalog rules." : "Check degree rules in the official catalog."}</p></div><button className="button button-primary" onClick={() => openPicker()}><Plus size={15} /> Add a course to my plan</button></section>
  </>;
}
