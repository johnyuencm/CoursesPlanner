"use client";

import { Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Handle, MarkerType, Position, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { ArrowLeft, ArrowRight, CalendarPlus, ChevronDown, ChevronUp, Crosshair, Info, List, Maximize2, Minimize2, Network, Plus, RotateCcw, Search, X, ZoomIn, ZoomOut } from "lucide-react";
import {
  clampGraphZoom,
  compactGraphStatusLabel,
  earliestTakeTerm,
  GRAPH_FOCUS_STATUS_LEGEND,
  graphCourseZIndex,
  graphFocusStatus,
  graphInspectorLinkAction,
  graphZoomPercent,
  GRAPH_MAX_ZOOM,
  GRAPH_MIN_ZOOM,
  GRAPH_READABLE_ZOOM,
  GRAPH_SELECTED_EDGE_Z,
  initialGraphNavigation,
  isFocusNeighborhoodEdge,
  mapFind,
  mapScene,
  pathwayRelevance,
  plannedOnlyKeep,
  PROGRAM_COL,
  prerequisiteBusMeta,
  prerequisiteChecks,
  recordGraphNavigation,
  relationshipControlGroups,
  relationshipExplanationCopy,
  relationshipGroupButtonLabel,
  relationshipSelection,
  restoreGraphNavigation,
  busGroupKey,
  graphJoinStrokeDasharray,
  enterCourseConnectionsView,
  popGraphView,
  shouldClearLineFocusOnEscape,
  shouldRestoreGraphViewOnEscape,
  type GraphNavigationEntry,
  type GraphScope,
  type GraphViewSnapshot,
  type RelationshipSelection,
} from "@/lib/graph";
import type { Course, ProgramRoadmap, StudentPlan } from "@/lib/types";
import { consumeExploreFocus } from "@/lib/catalog-view";
import { catalogWords } from "@/lib/catalog-words";
import { catalogCodeGrammar } from "@/lib/course-code";
import { programPathways } from "@/lib/pathways";
import { parseExploreFocus } from "@/lib/routes";
import { creditLabel } from "@/lib/course-pages";
import { isPlaceholderCourse } from "@/lib/placeholder-course";
import { expressionLabel, getEligibility } from "@/lib/validation";
import { addableLineCourses, emptyPlan } from "@/lib/plan";
import { prerequisitePathToTarget } from "@/lib/target-path";
import { analyzeResolvedCriticalPath, isBottleneckEdge } from "@/lib/critical-path";
import {
  PERSONA_PROMPT,
  OVERLAY_ROLE_LABEL,
  buildPathwayOverlay,
  graphPersonaEmphasis,
  overlayKeepsEdge,
  overlayNodeCopy,
  type OverlayRole,
} from "@/lib/pathway-overlay";
import { simplifyRequirement } from "@/lib/requirement-logic";
import { resolveGraphCourses, resolveProgramScope, roadmapFocusCourse, roadmapProgramLabel } from "@/lib/roadmaps";
import { requirementView } from "@/lib/requirements-v2";
import { useApp, useRoutes } from "./app-provider";
import { CodeLinks, requirementBadge } from "./course-card";
import { CatalogState } from "./catalog-state";
import { ExploreHeading } from "./explore-heading";
import { TargetPathCard, SetAsTargetButton, WhyBlockedCard, CriticalPathCard } from "./target-path";
import { RequirementTree } from "./requirement-tree";
import { QuietStatus, SlowLoadContext, useBoxHold } from "./ui";
import { GraphCanvas } from "./graph-canvas";

type GraphData = {
  code: string;
  title: string;
  badgeLabel: string;
  badgeClass: string;
  statusLabel: string;
  statusClass: string;
  credits: string;
  prerequisites: string;
  corequisites: string;
  core: boolean;
  locked: boolean;
  emphasized: boolean;
  dimmed: boolean;
  focused: boolean;
  compact: boolean;
  overlayRole: OverlayRole | null;
  overlayLabel: string;
  critical: boolean;
  hasIncoming: boolean;
  hasOutgoing: boolean;
  hasCorequisite: boolean;
  selectCourse: (code: string) => void;
  enterConnections: (code: string) => void;
};
type BandData = { label: string };
type GraphNode = Node<GraphData, "course">;
type BandNode = Node<BandData, "band">;
type FlowNode = GraphNode | BandNode;
const GRAPH_ZOOM_STEP = 0.25;
/** The find status speaks a result only when it stays the same for this time, so a burst of keys does not speak a count for each key (#255). */
const FIND_SETTLE_MS = 500;
const tableRowId = (code: string) => `graph-row-${code.replaceAll(" ", "-")}`;

function CourseNode({ data }: NodeProps<GraphNode>) {
  return <div className={`graph-course-node ${data.core ? "core-course" : ""} ${data.locked ? "graph-locked" : ""} ${data.emphasized ? "graph-emphasized" : ""} ${data.dimmed ? "graph-dimmed" : ""} ${data.focused ? "graph-focused" : ""} ${data.compact ? "graph-compact" : ""} ${data.overlayRole ? `graph-overlay-${data.overlayRole}` : ""} ${data.hasCorequisite ? "graph-coreq" : ""}`}>
    <Handle type="target" position={Position.Left} className={data.hasIncoming ? undefined : "graph-handle-hidden"} />
    <button type="button" className="graph-node-main nodrag" onClick={() => data.selectCourse(data.code)} onDoubleClick={(event) => { event.preventDefault(); data.enterConnections(data.code); }} aria-label={`Select ${data.code}${data.critical ? " ★" : ""}, ${data.title}. ${data.overlayLabel ? `${data.overlayLabel}. ` : ""}${data.badgeLabel}. ${data.statusLabel}. Double-click to show this course's connections.`}>
      <span className="graph-node-meta">
        <span className={data.badgeClass}>{data.badgeLabel}</span>
        <span className={`status-pill ${data.statusClass}`}>{data.compact ? compactGraphStatusLabel(data.statusLabel) : data.statusLabel}</span>
      </span>
      <strong className="course-code">{data.code}{data.critical ? <span className="graph-critical-mark" aria-hidden="true">★</span> : null}</strong>
      <span className="graph-node-title">{data.title}</span>
      <span className="credits">{data.overlayLabel ? <span className="graph-overlay-role">{data.overlayLabel}</span> : null}{data.credits}</span>
    </button>
    <Handle type="source" position={Position.Right} className={data.hasOutgoing ? undefined : "graph-handle-hidden"} />
  </div>;
}

function BandLabelNode({ data }: NodeProps<BandNode>) {
  return <div className="graph-band-label">{data.label}</div>;
}

const nodeTypes = { course: CourseNode, band: BandLabelNode };

export function nodeRequirementCopy(course: { requirementType: string; description: string; unlocks: string[]; prerequisites: Parameters<typeof expressionLabel>[0]; corequisites: Parameters<typeof expressionLabel>[0] } | undefined, kind: "prerequisites" | "corequisites") {
  if (!course) return "Unknown";
  // Only a placeholder lacks the rule. An external course with catalog text shows its rule, as the planner and drawer do (#166).
  if (course.requirementType === "external" && isPlaceholderCourse(course)) {
    if (kind === "corequisites") return "Not listed in this catalog.";
    if (course.unlocks.length) return `Not in this catalog. Named as a prerequisite by ${course.unlocks.join(", ")}.`;
    return "Not in this catalog. No course here lists this code.";
  }
  // The same flat label as the plan issues: "(A OR B) OR C" reads as one list (#160).
  return expressionLabel(simplifyRequirement(kind === "prerequisites" ? course.prerequisites : course.corequisites));
}

export function graphStudentFacts(overrideActive: boolean, plan: StudentPlan) {
  if (overrideActive) {
    return {
      completed: new Set<string>(),
      waived: new Set<string>(),
      planned: new Set<string>(),
      history: new Set<string>(),
      recorded: new Set<string>(),
      plannedByCode: new Map<string, { id: string; name: string }>(),
      currentTermId: null as string | null,
      firstAcademicTermName: null as string | null,
    };
  }
  const completed = new Set(plan.completedCourses);
  const waived = new Set(plan.waivedCourses);
  const history = new Set([...completed, ...waived]);
  const planned = new Set<string>();
  const plannedByCode = new Map<string, { id: string; name: string }>();
  for (const semester of plan.semesters) {
    for (const course of semester.courses) {
      planned.add(course.code);
      if (!plannedByCode.has(course.code)) plannedByCode.set(course.code, { id: semester.id, name: semester.name });
    }
  }
  const currentTerm = plan.semesters.find((semester) => semester.type === "academic") ?? plan.semesters[0];
  return {
    completed,
    waived,
    planned,
    history,
    recorded: new Set([...history, ...planned]),
    plannedByCode,
    currentTermId: currentTerm?.id ?? null,
    firstAcademicTermName: currentTerm?.name ?? null,
  };
}

export function graphStatus(
  course: Course | undefined,
  code: string,
  facts: ReturnType<typeof graphStudentFacts>,
) {
  if (!course) return graphFocusStatus({ completed: false, waived: false, eligibility: "locked" });
  return graphFocusStatus({
    completed: facts.completed.has(code),
    waived: facts.waived.has(code),
    plannedTermId: facts.plannedByCode.get(code)?.id ?? null,
    currentTermId: facts.currentTermId,
    eligibility: getEligibility(course, facts.history).status,
  });
}

export type GraphInspectorActionsProps = {
  overrideActive: boolean;
  selected: Course | undefined;
  recorded: boolean;
  onAddToPlan: () => void;
  onOpenCourse: () => void;
};

export function GraphInspectorActions({
  overrideActive,
  selected,
  recorded,
  onAddToPlan,
  onOpenCourse,
}: GraphInspectorActionsProps) {
  if (overrideActive) return null;
  return <div className="inspector-actions">
    {!recorded && selected && selected.requirementType !== "external" && <button className="button button-primary" onClick={onAddToPlan}><Plus size={15} /> Add to Plan</button>}
    <button className="button button-secondary" onClick={onOpenCourse}>Full course details <ArrowRight size={14} /></button>
  </div>;
}

function GraphWorkspace({ roadmap, requestedFocus = null, held = false }: { roadmap: ProgramRoadmap | null; requestedFocus?: string | null; held?: boolean }) {
  const { catalogKey, catalog: appCatalog, openCourse, openPicker, plan, addCourses, hydrated, careerTargetId, courseTargetCode, workspaceSelection, setWorkspaceSelection, announce } = useApp();
  const pathways = programPathways(catalogKey);
  // While the loading box holds (useBoxHold, #249), the map acts as if the catalog did not come yet. Its effects then run when it lands, as before.
  const catalog = held ? null : appCatalog;
  const routes = useRoutes();
  const overrideActive = roadmap !== null;
  const courses = useMemo(() => resolveGraphCourses(catalog, roadmap), [catalog, roadmap]);
  const programCodes = useMemo(() => resolveProgramScope(catalog, roadmap), [catalog, roadmap]);
  const programLabel = roadmapProgramLabel(roadmap, catalog);
  // The map shows the roadmap's courses when it has one, so their numbers are in the roadmap's unit (#76).
  const words = catalogWords(roadmap ?? catalog);
  const urlFocus = overrideActive ? null : requestedFocus;
  const initialFocusCode = roadmap ? (roadmapFocusCourse(roadmap) || "CS 5010") : (urlFocus ?? workspaceSelection.focusCode);
  const initialSelectedCode = roadmap ? initialFocusCode : (urlFocus ?? workspaceSelection.selectedCode);
  const [focusCode, setFocusCode] = useState(initialFocusCode);
  const [selectedCode, setSelectedCode] = useState(initialSelectedCode);
  const [selectedRelationship, setSelectedRelationship] = useState<RelationshipSelection | null>(null);
  const [search, setSearch] = useState("");
  const [findIndex, setFindIndex] = useState(-1);
  const [depth, setDepth] = useState<GraphScope>("course");
  const [plannedOnly, setPlannedOnly] = useState(false);
  const [criticalPathOn, setCriticalPathOn] = useState(false);
  const [overlayOn, setOverlayOn] = useState(true);
  const [view, setView] = useState<"graph" | "table">("graph");
  const [zoom, setZoom] = useState(GRAPH_READABLE_ZOOM);
  const [fitRequest, setFitRequest] = useState(0);
  const acknowledgedFitRequest = useRef(0);
  const [fullscreenBusy, setFullscreenBusy] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenSupported, setFullscreenSupported] = useState(false);
  const [fullscreenMessage, setFullscreenMessage] = useState("");
  const [navigation, setNavigation] = useState(() => initialGraphNavigation(initialSelectedCode, initialFocusCode));
  const [viewStack, setViewStack] = useState<GraphViewSnapshot[]>([]);
  const graphLayoutRef = useRef<HTMLDivElement>(null);
  const fullscreenButtonRef = useRef<HTMLButtonElement>(null);
  const wasFullscreenRef = useRef(false);
  const findInputRef = useRef<HTMLInputElement>(null);
  const appliedExploreFocus = useRef<string | null>(urlFocus ?? null);
  const searchRef = useRef(search);
  searchRef.current = search;
  const [lineSemesterId, setLineSemesterId] = useState("");
  const locateRef = useRef<(code: string, keepFind?: boolean) => void>(() => {});
  const inspectRef = useRef<(code: string) => void>(() => {});
  const enterConnectionsRef = useRef<(code: string) => void>(() => {});
  const cycleRef = useRef<(step: number) => void>(() => {});
  const matchesRef = useRef<{ code: string; title: string }[]>([]);
  const courseMap = useMemo(() => new Map(courses.map((course) => [course.code, course])), [courses]);
  const facts = useMemo(() => graphStudentFacts(overrideActive, plan), [overrideActive, plan.completedCourses, plan.waivedCourses, plan.semesters]);
  const { completed, waived, planned, history, recorded, plannedByCode, firstAcademicTermName } = facts;
  const criticalPath = useMemo(
    () =>
      catalog && !overrideActive
        ? analyzeResolvedCriticalPath(courseTargetCode, careerTargetId, pathways, catalog.courses, plan, catalog.termCalendar)
        : null,
    [catalog, overrideActive, courseTargetCode, careerTargetId, pathways, plan],
  );
  const bottleneckCodes = criticalPathOn && criticalPath?.status === "ok" ? criticalPath.bottleneck : null;
  const overlay = useMemo(() => {
    if (overrideActive || !catalog || !overlayOn || !careerTargetId) return null;
    const persona = pathways.find((item) => item.id === careerTargetId);
    return buildPathwayOverlay({
      persona,
      coreCourses: requirementView(catalog.requirements).core,
      bottleneck: criticalPath?.status === "ok" ? criticalPath.bottleneck : [],
    });
  }, [overrideActive, catalog, overlayOn, careerTargetId, pathways, criticalPath]);
  useEffect(() => {
    if (overrideActive || !careerTargetId) return;
    setOverlayOn(true);
    setDepth("program");
  }, [careerTargetId, overrideActive]);
  const scene = useMemo(() => {
    if (!catalog) {
      return {
        visible: new Map<string, number>(),
        positions: new Map<string, { x: number; y: number }>(),
        bands: [],
        arrows: [],
        corequisites: [],
        chain: new Set<string>(),
        neighborhood: new Set<string>(),
        focusPrerequisites: [] as string[],
        focusUnlocks: [] as string[],
        focusCorequisites: [] as string[],
      };
    }
    return mapScene({
      courses,
      requirements: catalog.requirements,
      scope: depth,
      focusCode,
      selectedCode,
      programCodes,
      keep: overrideActive || !plannedOnly ? undefined : plannedOnlyKeep(recorded, [selectedCode, focusCode]),
    });
  }, [catalog, courses, programCodes, depth, focusCode, selectedCode, plannedOnly, recorded, overrideActive]);
  const visible = scene.visible;
  const neighborhood = scene.neighborhood;
  const graph = useMemo(() => {
    const bottleneck = bottleneckCodes ? new Set(bottleneckCodes) : null;
    const bottleneckChain = bottleneckCodes ?? [];
    const incoming = new Set([
      ...scene.arrows.map((edge) => edge.target),
      ...scene.corequisites.flatMap((edge) => [edge.source, edge.target]),
    ]);
    const outgoing = new Set([
      ...scene.arrows.map((edge) => edge.source),
      ...scene.corequisites.flatMap((edge) => [edge.source, edge.target]),
    ]);
    const makeNode = (code: string, x: number, y: number): GraphNode => {
      const course = courseMap.get(code);
      const overlayMark = overlayNodeCopy(code, overlay);
      const emphasized = graphPersonaEmphasis({
        code,
        lineCodes: selectedRelationship?.codes ?? null,
        bottleneck,
        overlayKeep: overlay?.keep ?? null,
        neighborhood,
      });
      const focused = code === selectedCode;
      const badge = requirementBadge(course);
      const status = graphStatus(course, code, facts);
      const locked = status.id === "blocked";
      return {
        id: code,
        type: "course",
        position: { x, y },
        zIndex: graphCourseZIndex({ focused, emphasized }),
        data: {
          code,
          title: course?.title ?? "Metadata not in this catalog",
          badgeLabel: badge.label,
          badgeClass: badge.className,
          statusLabel: status.label,
          statusClass: status.className,
          core: course?.requirementType === "core",
          locked,
          credits: course ? `${creditLabel(course)} ${words.cr}` : `Unknown ${words.credits}`,
          prerequisites: nodeRequirementCopy(course, "prerequisites"),
          corequisites: nodeRequirementCopy(course, "corequisites"),
          emphasized,
          dimmed: !focused && !emphasized,
          focused,
          compact: true,
          overlayRole: overlayMark.role,
          overlayLabel: overlayMark.label,
          critical: overlayMark.starred,
          hasIncoming: incoming.has(code),
          hasOutgoing: outgoing.has(code),
          hasCorequisite: Boolean(course?.corequisiteCodes.length),
          selectCourse: (code) => inspectRef.current(code),
          enterConnections: (code) => enterConnectionsRef.current(code),
        },
        ariaLabel: `${code}: ${course?.title ?? "External reference"}`,
      };
    };
    const nodes: FlowNode[] = [];
    for (const [code, point] of scene.positions) nodes.push(makeNode(code, point.x, point.y));
    for (const band of scene.bands) {
      nodes.push({
        id: `band:${band.id}`,
        type: "band",
        position: { x: band.x, y: band.y },
        data: { label: band.label },
        selectable: false,
        draggable: false,
        connectable: false,
        focusable: false,
        zIndex: 0,
        style: { width: Math.max(PROGRAM_COL * 3, 420) },
      });
    }
    const targetTracks = new Map<string, number>();
    const columnTracks = new Map<number, number>();
    const trackKeys = [...new Set(scene.arrows.map((edge) => busGroupKey(edge.target, edge.groupId)))];
    trackKeys.sort((left, right) => {
      const leftTarget = left.split("::")[0] ?? left;
      const rightTarget = right.split("::")[0] ?? right;
      return (scene.positions.get(leftTarget)?.y ?? 0) - (scene.positions.get(rightTarget)?.y ?? 0)
        || left.localeCompare(right);
    });
    for (const key of trackKeys) {
      const target = key.split("::")[0] ?? key;
      const x = scene.positions.get(target)?.x ?? 0;
      const track = columnTracks.get(x) ?? 0;
      targetTracks.set(key, 36 + track * 10);
      columnTracks.set(x, track + 1);
    }
    const busMeta = prerequisiteBusMeta(scene.arrows, scene.positions);
    const prerequisiteEdges: Edge[] = scene.arrows.map((edge, index) => {
      const stroke = edge.stroke;
      const selected = relationshipSelection.isSelected(selectedRelationship, edge.source, edge.target, edge.groupId);
      const neighborhoodEdge = isFocusNeighborhoodEdge(edge.source, edge.target, selectedCode, neighborhood);
      const chainEdge = bottleneck
        ? isBottleneckEdge(edge.source, edge.target, bottleneckChain)
        : overlay
          ? overlayKeepsEdge(edge.source, edge.target, overlay.keep)
          : neighborhoodEdge;
      const key = busGroupKey(edge.target, edge.groupId);
      const bus = busMeta.get(key);
      const joinLabel = edge.join === "any" ? `${edge.source} is an OR alternative of ${edge.target}` : edge.join === "all" ? `${edge.source} is an AND prerequisite of ${edge.target}` : `${edge.source} unlocks ${edge.target}`;
      return {
        id: `${edge.source}-${edge.target}-${index}`,
        source: edge.source,
        target: edge.target,
        type: "prerequisite",
        data: {
          busOffset: targetTracks.get(key) ?? 36,
          busStartY: bus?.busStartY,
          busEndY: bus?.busEndY,
          isBusOwner: bus?.busOwner === edge.source,
          selected,
          join: edge.join,
          onSelectBranch: () => setSelectedRelationship(relationshipSelection.branch(edge.source, edge.target, edge.join)),
          onSelectBus: () => setSelectedRelationship(relationshipSelection.bus(scene.arrows, edge.target, edge.groupId)),
        },
        markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18, color: stroke },
        style: {
          stroke,
          strokeWidth: selected || chainEdge ? 2.5 : 1.25,
          opacity: selectedRelationship ? (selected ? 1 : 0.18) : chainEdge ? 1 : 0.18,
          strokeDasharray: graphJoinStrokeDasharray(edge.join),
        },
        zIndex: selected || chainEdge ? GRAPH_SELECTED_EDGE_Z : 0,
        ariaLabel: joinLabel,
        focusable: false,
        selectable: true,
      };
    });
    const corequisiteEdges: Edge[] = scene.corequisites.map((edge, index) => {
      const selected = selectedRelationship?.codes.has(edge.source) && selectedRelationship.codes.has(edge.target);
      const neighborhoodEdge = neighborhood.has(edge.source) && neighborhood.has(edge.target);
      return {
        id: `coreq-${edge.source}-${edge.target}-${index}`,
        source: edge.source,
        target: edge.target,
        type: "corequisite",
        data: { corequisite: true },
        style: {
          stroke: "#8a4d74",
          strokeWidth: selected || neighborhoodEdge ? 2 : 1.25,
          opacity: selectedRelationship ? (selected ? 1 : 0.18) : neighborhoodEdge ? 1 : 0.18,
          strokeDasharray: graphJoinStrokeDasharray(undefined, true),
        },
        zIndex: selected || neighborhoodEdge ? GRAPH_SELECTED_EDGE_Z : 0,
        ariaLabel: `${edge.source} and ${edge.target} are corequisites`,
        focusable: false,
        selectable: false,
      };
    });
    const edges = [...prerequisiteEdges, ...corequisiteEdges];
    const courseNodes = nodes.filter((node): node is GraphNode => node.type === "course");
    return { nodes, edges, courseNodes };
  }, [scene, neighborhood, selectedCode, selectedRelationship, courseMap, facts, bottleneckCodes, overlay, words.cr, words.credits]);
  const found = useMemo(
    () => mapFind.query(courses, search, programCodes),
    [courses, search, programCodes],
  );
  const matches = found.matches;
  matchesRef.current = matches;
  useEffect(() => {
    if (!matches.length) {
      setFindIndex(-1);
      return;
    }
    if (!found.autoLocate) return;
    setFindIndex(0);
    locateRef.current(matches[0]!.code, true);
  }, [search, matches, found.autoLocate]);
  useEffect(() => {
    if (findIndex < 0) return;
    document.getElementById(`graph-find-hit-${findIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [findIndex]);
  // "0 of 141" on the screen means 141 matches and no current match. Spoken, "0" can sound like no result, so the spoken text names the matches (#255).
  const findSaid = !search.trim() ? "" : !matches.length ? `No match in ${courses.length} courses`
    : findIndex < 0 ? `${matches.length} match${matches.length === 1 ? "" : "es"}` : `${findIndex + 1} of ${matches.length}`;
  // The search settles when its text stays the same for FIND_SETTLE_MS. The spoken text follows only a settled search, so a burst of keys speaks once.
  // Enter and the find buttons change only the position, so it speaks at once. A cleared search settles at once, so the next search speaks when its typing stops (#255).
  const [settledSearch, setSettledSearch] = useState("");
  if (!findSaid && settledSearch !== search) setSettledSearch(search);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettledSearch(search), FIND_SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [search]);
  const [settledFind, setSettledFind] = useState("");
  if (search === settledSearch && findSaid !== settledFind) setSettledFind(findSaid);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const intent = mapFind.intent(event, searchRef.current);
      if (intent.type === "skip" || intent.type === "none") return;
      if (intent.type === "focus") {
        event.preventDefault();
        const input = findInputRef.current;
        input?.focus();
        input?.select();
        return;
      }
      if (intent.type === "clear") {
        event.preventDefault();
        setSearch("");
        setFindIndex(-1);
        return;
      }
      if (intent.type === "cycle" && matchesRef.current.length) {
        event.preventDefault();
        cycleRef.current(intent.step);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  useEffect(() => {
    const syncFullscreen = () => {
      const active = document.fullscreenElement === graphLayoutRef.current;
      setIsFullscreen(active);
      if (!active && wasFullscreenRef.current) fullscreenButtonRef.current?.focus();
      wasFullscreenRef.current = active;
    };
    setFullscreenSupported(typeof document.documentElement.requestFullscreen === "function" && typeof document.exitFullscreen === "function");
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (shouldClearLineFocusOnEscape(event, { active: Boolean(selectedRelationship), findQuery: searchRef.current, fullscreen: isFullscreen })) {
        event.preventDefault();
        setSelectedRelationship(null);
        return;
      }
      if (!shouldRestoreGraphViewOnEscape(event, { canRestore: viewStack.length > 0, lineFocus: Boolean(selectedRelationship), findQuery: searchRef.current, fullscreen: isFullscreen })) return;
      event.preventDefault();
      const restored = popGraphView(viewStack);
      if (!restored.view) return;
      setViewStack(restored.rest);
      setSelectedRelationship(null);
      setDepth(restored.view.depth);
      setFocusCode(restored.view.focusCode);
      setZoom(restored.view.zoom);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [selectedRelationship, isFullscreen, viewStack]);
  useEffect(() => {
    if (overrideActive) return;
    if (urlFocus && appliedExploreFocus.current === urlFocus) return;
    setSelectedCode(workspaceSelection.selectedCode);
    setFocusCode(workspaceSelection.focusCode);
  }, [overrideActive, urlFocus, workspaceSelection.selectedCode, workspaceSelection.focusCode]);
  const rememberSelection = (nextSelected: string, nextFocus: string) => {
    if (overrideActive) return;
    setWorkspaceSelection({ selectedCode: nextSelected, focusCode: nextFocus });
  };
  useEffect(() => {
    if (overrideActive || !urlFocus) return;
    rememberSelection(urlFocus, urlFocus);
  }, [overrideActive, urlFocus]);
  // A program without the default focus course (CS 5010) starts at its first program course (#74).
  useEffect(() => {
    if (overrideActive || urlFocus || !courses.length || courses.some((course) => course.code === focusCode)) return;
    const listed = courses.filter((course) => course.requirementType === "program").map((course) => course.code);
    const first = [...(listed.length ? listed : programCodes)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))[0];
    if (first) rememberSelection(first, first);
  }, [overrideActive, urlFocus, courses, programCodes, focusCode]);
  const liveNavigation = (): GraphNavigationEntry => ({ selectedCode, focusCode, depth });
  const applyNavigation = (entry: GraphNavigationEntry) => {
    setSelectedCode(entry.selectedCode);
    setFocusCode(entry.focusCode);
    rememberSelection(entry.selectedCode, entry.focusCode);
    setDepth(entry.depth);
    setSelectedRelationship(null);
    if (view === "table") {
      requestAnimationFrame(() => document.getElementById(tableRowId(entry.selectedCode))?.scrollIntoView({ block: "nearest" }));
    }
    requestAnimationFrame(() => document.getElementById("graph-inspector")?.focus({ preventScroll: true }));
  };
  const locate = (code: string, keepFind = false) => {
    const next: GraphNavigationEntry = { selectedCode: code, focusCode: code, depth: "course" };
    setNavigation((previous) => recordGraphNavigation(previous, liveNavigation(), next));
    setViewStack([]);
    setFocusCode(code);
    setSelectedCode(code);
    rememberSelection(code, code);
    setSelectedRelationship(null);
    setDepth("course");
    if (view === "table") {
      requestAnimationFrame(() => document.getElementById(tableRowId(code))?.scrollIntoView({ block: "nearest" }));
    }
    if (!keepFind) {
      setSearch("");
      setFindIndex(-1);
      requestAnimationFrame(() => {
        document.getElementById("graph-inspector")?.focus({ preventScroll: true });
      });
      return;
    }
    requestAnimationFrame(() => findInputRef.current?.focus());
  };
  const inspectCourse = (code: string) => {
    const next: GraphNavigationEntry = { selectedCode: code, focusCode, depth };
    setNavigation((previous) => recordGraphNavigation(previous, liveNavigation(), next));
    setSelectedCode(code);
    rememberSelection(code, focusCode);
    setSelectedRelationship(null);
    requestAnimationFrame(() => document.getElementById("graph-inspector")?.focus({ preventScroll: true }));
  };
  const applyFocusScope = (scope: GraphScope) => {
    setViewStack([]);
    setSelectedRelationship(null);
    if (scope !== "program") {
      setFocusCode(selectedCode);
      rememberSelection(selectedCode, selectedCode);
    }
    setDepth(scope);
  };
  const goNavigation = (index: number) => {
    const restored = restoreGraphNavigation(navigation, liveNavigation(), index);
    if (!restored) return;
    setViewStack([]);
    setNavigation(restored.navigation);
    applyNavigation(restored.entry);
  };
  const enterConnections = (code: string) => {
    const entered = enterCourseConnectionsView({ depth, focusCode, zoom }, code, GRAPH_READABLE_ZOOM);
    const previousView = entered.previous;
    if (previousView) setViewStack((stack) => [...stack, previousView]);
    const next: GraphNavigationEntry = { selectedCode: code, focusCode: entered.next.focusCode, depth: entered.next.depth };
    setNavigation((previous) => recordGraphNavigation(previous, liveNavigation(), next));
    setSelectedCode(code);
    rememberSelection(code, entered.next.focusCode);
    setSelectedRelationship(null);
    setFocusCode(entered.next.focusCode);
    setDepth(entered.next.depth);
    setZoom(entered.next.zoom);
    requestAnimationFrame(() => document.getElementById("graph-inspector")?.focus({ preventScroll: true }));
  };
  const restorePreviousView = () => {
    const restored = popGraphView(viewStack);
    if (!restored.view) return;
    setViewStack(restored.rest);
    setSelectedRelationship(null);
    setDepth(restored.view.depth);
    setFocusCode(restored.view.focusCode);
    setZoom(restored.view.zoom);
  };
  const cycle = (step: number) => {
    if (!matches.length) return;
    const next = mapFind.cycleIndex(findIndex, matches.length, step);
    setFindIndex(next);
    // Enter or a find button ends the typing: the search settles now, so the new position speaks at once (#255).
    setSettledSearch(search);
    const course = matches[next];
    if (course) locate(course.code, true);
  };
  locateRef.current = locate;
  useEffect(() => {
    if (overrideActive) return;
    const next = consumeExploreFocus(urlFocus, courseMap.keys(), appliedExploreFocus);
    if (!next) return;
    locateRef.current(next);
  }, [overrideActive, urlFocus, courseMap]);
  inspectRef.current = inspectCourse;
  enterConnectionsRef.current = enterConnections;
  cycleRef.current = cycle;
  const focus = (code: string) => locate(code, false);
  const selectRelated = (code: string) => {
    if (graphInspectorLinkAction(code, visible) === "locate") focus(code);
    else inspectCourse(code);
  };
  const setManualZoom = useCallback((next: number) => setZoom(clampGraphZoom(next)), []);
  const setCanvasZoom = useCallback((next: number) => setZoom(clampGraphZoom(next, 0.05, GRAPH_MAX_ZOOM)), []);
  const changeZoom = (step: number) => setZoom((current) => clampGraphZoom(current + step));
  const toggleFullscreen = async () => {
    if (fullscreenBusy) return;
    if (!fullscreenSupported) {
      setFullscreenMessage("Full screen is not available in this browser.");
      return;
    }
    const element = graphLayoutRef.current;
    if (!element) return;
    setFullscreenBusy(true);
    try {
      setFullscreenMessage("");
      if (document.fullscreenElement === element) {
        await document.exitFullscreen();
      } else {
        setView("graph");
        await element.requestFullscreen();
      }
    } catch {
      setFullscreenMessage("Full screen was blocked. You can still zoom and scroll the map here.");
    } finally {
      setFullscreenBusy(false);
    }
  };
  // The heading is the first child in both returns, so React keeps its h1 (and focus) when the catalog lands (#149).
  if (!catalog) return <><ExploreHeading /><CatalogState placeholder held={held} /></>;
  const selected = courseMap.get(selectedCode);
  const relationshipTarget = selectedRelationship ? courseMap.get(selectedRelationship.target) : undefined;
  const badge = requirementBadge(selected);
  const selectedStatus = graphStatus(selected, selectedCode, facts);
  const selectedEligibility = selected ? getEligibility(selected, facts.history) : { status: "locked" as const, missing: [] as string[], reasons: [] as string[] };
  // The rule needs one course of each OR group, so the term waits only for the route of the path card (#173).
  const route = selectedEligibility.status === "locked" ? new Set(prerequisitePathToTarget(selectedCode, courses, overrideActive ? emptyPlan() : plan).nodes.map((node) => node.code)) : null;
  const takeTerm = earliestTakeTerm({
    completed: completed.has(selectedCode),
    waived: waived.has(selectedCode),
    plannedTermName: plannedByCode.get(selectedCode)?.name ?? null,
    eligibility: selectedEligibility.status,
    missing: route ? selectedEligibility.missing.filter((code) => route.has(code)) : selectedEligibility.missing,
    firstAcademicTermName,
    credits: words.credits,
  });
  const pathway = pathwayRelevance(selectedCode, pathways, careerTargetId);
  const selectedOverlay = overlayNodeCopy(selectedCode, overlay);
  const prereqItems = prerequisiteChecks(selected?.prerequisiteCodes ?? scene.focusPrerequisites, history);
  const unlockCodes = selected?.unlocks.length ? selected.unlocks : scene.focusUnlocks;
  const findStatus = !search.trim() ? "" : matches.length ? `${findIndex >= 0 ? findIndex + 1 : 0} of ${matches.length}` : "No matches";
  const showCorequisites = Boolean(selected?.corequisiteCodes.length || scene.focusCorequisites.length);
  const relationshipGroups = relationshipControlGroups(scene.arrows);
  const lineSemester = plan.semesters.some((semester) => semester.id === lineSemesterId) ? lineSemesterId : (plan.semesters[0]?.id ?? "");
  const lineItems = selectedRelationship && catalog ? addableLineCourses(selectedRelationship.codes, catalog.courses, recorded) : [];
  const relationshipCopy = selectedRelationship
    ? relationshipExplanationCopy({
        kind: selectedRelationship.kind,
        source: selectedRelationship.kind === "branch" ? selectedRelationship.source : undefined,
        target: selectedRelationship.target,
        sources: selectedRelationship.kind === "bus" ? selectedRelationship.sources : selectedRelationship.kind === "branch" ? [selectedRelationship.source] : [],
        join: selectedRelationship.join,
      })
    : null;
  const lineLabel = relationshipCopy?.title ?? "";
  const clearLineFocus = () => setSelectedRelationship(null);
  const toggleCriticalPath = () => {
    const next = !criticalPathOn;
    setCriticalPathOn(next);
    if (next && (!courseTargetCode && !careerTargetId)) {
      announce("Choose a target course or career direction to see the critical path.", { tone: "warning" });
    }
  };
  const toggleOverlay = () => {
    if (!careerTargetId) {
      announce(`${PERSONA_PROMPT} Choose a persona in Paths or the Become control.`, { tone: "warning" });
      return;
    }
    setOverlayOn((on) => {
      const next = !on;
      if (next) setDepth("program");
      return next;
    });
  };
  return <>
    <ExploreHeading />
    <div className="graph-legend" aria-label="Map legend">
      <span><i className="legend-node core" /> Core</span>
      <span><i className="legend-node breadth" /> Breadth</span>
      <span><i className="legend-node elective" /> Elective</span>
      {GRAPH_FOCUS_STATUS_LEGEND.map((status) => (
        <span key={status.id}><span className={`status-pill ${status.className}`}>{status.label}</span></span>
      ))}
      <span><i className="legend-arrow" aria-hidden="true" /> Unlocks after this course</span>
      <span><i className="legend-arrow legend-and" aria-hidden="true" /> AND</span>
      <span><i className="legend-arrow legend-or" aria-hidden="true" /> OR</span>
      <span><i className="legend-arrow legend-coreq" aria-hidden="true" /> Corequisites (take together)</span>
      {overlay ? <>
        <span><span className="graph-critical-mark">★</span> Dependency-critical</span>
        <span><i className="legend-node overlay-core" /> {OVERLAY_ROLE_LABEL.core}</span>
        <span><i className="legend-node overlay-recommended" /> {OVERLAY_ROLE_LABEL.recommended}</span>
        <span>Outside {overlay.personaName} fades</span>
      </> : null}
      {depth === "program" && <span><span className="legend-band">No prerequisite required</span> Startable, unlinked</span>}
    </div>
    <div className="graph-layout" ref={graphLayoutRef}>
      <section className="graph-panel" aria-label="Course prerequisite relationships">
        <a className="graph-skip" href="#graph-inspector">Skip map to selected course</a>
        <div className="graph-panel-heading">
          <div className="graph-search-wrap">
            <div className="search-field graph-find-field">
              <Search size={16} />
              <input
                id="graph-find"
                ref={findInputRef}
                type="search"
                autoComplete="off"
                aria-label="Find a course on the map"
                aria-keyshortcuts="Control+F Meta+F"
                aria-controls="graph-find-results"
                aria-describedby="graph-find-status"
                placeholder="Find a course (Ctrl+F)"
                value={search}
                onChange={(event) => { setSearch(event.target.value); setFindIndex(-1); }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    cycle(event.shiftKey ? -1 : 1);
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    setSearch("");
                    setFindIndex(-1);
                    event.currentTarget.blur();
                  } else if (event.key === "ArrowDown") {
                    event.preventDefault();
                    cycle(1);
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    cycle(-1);
                  }
                }}
              />
              {/* The find status is in the page, empty, before a search, so the first result of a search is a change, and it speaks (#233).
                  The count on the screen follows each key. A screen reader reads only the spoken text, which settles when the typing stops (#255). */}
              <span id="graph-find-status" className="graph-find-count">
                <span aria-hidden="true">{findStatus}</span>
                {/* The key gives each settled search a new node, so a result with the same words as the last search still speaks (review 2026-12-21 0131 F1). */}
                <QuietStatus className="sr-only" text={<span key={settledSearch}>{settledFind}</span>} />
              </span>
              {search.trim() ? null : <kbd className="graph-find-kbd" aria-hidden="true">Ctrl+F</kbd>}
              <div className="graph-find-nav">
                <button type="button" aria-label="Previous match" disabled={!matches.length} onClick={() => cycle(-1)}><ChevronUp size={14} /></button>
                <button type="button" aria-label="Next match" disabled={!matches.length} onClick={() => cycle(1)}><ChevronDown size={14} /></button>
              </div>
            </div>
            {search.trim() ? <div className="graph-search-results" id="graph-find-results">
              {matches.length ? matches.map((course, index) => (
                <button
                  key={course.code}
                  type="button"
                  id={`graph-find-hit-${index}`}
                  aria-current={index === findIndex ? "true" : undefined}
                  className={index === findIndex ? "graph-find-current" : undefined}
                  onClick={() => { setFindIndex(index); locate(course.code, true); }}
                >
                  <strong>{course.code}</strong>
                  <span>{course.title}{visible.has(course.code) ? "" : " (outside current view)"}</span>
                  <Crosshair size={14} />
                </button>
              )) : <p>No matching courses. Try another code or title.</p>}
            </div> : null}
          </div>
          <div className="graph-history" aria-label="Course navigation">
            <button type="button" className="button button-secondary button-small" aria-label="Previous course" disabled={navigation.index === 0} onClick={() => goNavigation(navigation.index - 1)}><ArrowLeft size={14} /> Back</button>
            <button type="button" className="button button-secondary button-small" aria-label="Next course in history" disabled={navigation.index === navigation.entries.length - 1} onClick={() => goNavigation(navigation.index + 1)}><ArrowRight size={14} /></button>
          </div>
          <span>{depth === "program" ? <>Entire <strong>{programLabel}</strong> program</> : depth === "1" ? <><Crosshair size={15} /> Connections for <strong>{focusCode}</strong></> : depth === "unlocks" ? <>Unlocks of <strong>{focusCode}</strong></> : depth === "prerequisites" ? <>Prerequisites of <strong>{focusCode}</strong></> : <><Crosshair size={15} /> Course chain for <strong>{focusCode}</strong></>}</span>
          <QuietStatus className="graph-summary" text={`${graph.courseNodes.length} courses. ${graph.edges.length} ${graph.edges.length === 1 ? "relationship" : "relationships"}. Selected ${selectedCode}, ${neighborhood.size} in focus${selectedRelationship ? `. ${relationshipCopy?.title ?? ""}` : criticalPathOn && bottleneckCodes?.length ? `. Critical path ${bottleneckCodes.join(" → ")}` : overlay ? `. ${overlay.personaName} overlay` : ""}.`} />
          <div className="segmented-control" aria-label="Map display">
            <button type="button" aria-pressed={view === "graph"} className={view === "graph" ? "selected" : ""} onClick={() => setView("graph")}><Network size={15} /> Map</button>
            <button type="button" aria-pressed={view === "table"} className={view === "table" ? "selected" : ""} onClick={() => setView("table")}><List size={15} /> Table</button>
          </div>
          <label className="graph-depth-label">Show
            <select value={depth} onChange={(event) => applyFocusScope(event.target.value as GraphScope)}>
              <option value="prerequisites">Show prerequisites</option>
              <option value="unlocks">Show unlocks</option>
              <option value="course">Full dependency tree</option>
              <option value="1">This course’s connections</option>
              <option value="2">Two connections away</option>
              <option value="program">Entire program</option>
              <option value="full">Full connected component</option>
            </select>
          </label>
          <div className="graph-focus-stubs" aria-label="Graph filters">
            {!overrideActive && <button type="button" className={`button button-secondary button-small ${plannedOnly ? "selected" : ""}`} aria-pressed={plannedOnly} onClick={() => setPlannedOnly((on) => !on)}>Only my planned</button>}
            {!overrideActive && Boolean(careerTargetId) && <button type="button" className={`button button-secondary button-small ${overlayOn ? "selected" : ""}`} aria-pressed={overlayOn} onClick={toggleOverlay}>Persona overlay</button>}
            {!overrideActive && <button type="button" className={`button button-secondary button-small ${criticalPathOn ? "selected" : ""}`} aria-pressed={criticalPathOn} onClick={toggleCriticalPath}>Critical path to target</button>}
          </div>
          <div className="graph-view-toolbar" aria-label="Map zoom and display controls">
            <button type="button" className="icon-button" aria-label="Zoom out" disabled={zoom <= GRAPH_MIN_ZOOM} onClick={() => changeZoom(-GRAPH_ZOOM_STEP)}><ZoomOut size={15} /></button>
            <QuietStatus className="graph-zoom-readout" text={`${graphZoomPercent(zoom)}%`} />
            <button type="button" className="icon-button" aria-label="Zoom in" disabled={zoom >= GRAPH_MAX_ZOOM} onClick={() => changeZoom(GRAPH_ZOOM_STEP)}><ZoomIn size={15} /></button>
            <button type="button" className="button button-secondary button-small" onClick={() => setManualZoom(GRAPH_READABLE_ZOOM)}><RotateCcw size={14} /> 100%</button>
            <button type="button" className="button button-secondary button-small" onClick={() => { setView("graph"); setFitRequest((request) => request + 1); }}><Crosshair size={14} /> Fit</button>
            <button
              type="button"
              ref={fullscreenButtonRef}
              className="button button-secondary button-small graph-fullscreen-toggle"
              aria-pressed={isFullscreen}
              aria-busy={fullscreenBusy}
              disabled={!fullscreenSupported || fullscreenBusy}
              title={fullscreenSupported ? undefined : "Full screen is not available in this browser"}
              onClick={toggleFullscreen}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />} {isFullscreen ? "Exit full screen" : "Full screen"}
            </button>
          </div>
          {/* In the page, empty, before a message, so the first message is a change, and it speaks (#233). */}
          <QuietStatus className="graph-fullscreen-status" text={fullscreenMessage} />
        </div>
        {view === "graph" ? <GraphCanvas nodes={graph.nodes} edges={graph.edges} nodeTypes={nodeTypes} selectedCode={selectedCode} zoom={zoom} fitRequest={fitRequest} acknowledgedFitRequest={acknowledgedFitRequest} onZoomChange={setCanvasZoom} onClearLineFocus={clearLineFocus} /> : <div className="relationship-table-wrap">
          <table className="relationship-table">
            <caption className="sr-only">All courses in the selected neighborhood and their complete prerequisite and corequisite rules</caption>
            <thead><tr><th scope="col">Course</th><th scope="col">Role</th><th scope="col">Prerequisite rule</th><th scope="col">Take together</th></tr></thead>
            <tbody>{graph.courseNodes.map((node) => {
              const course = courseMap.get(node.id);
              return <tr key={node.id} id={tableRowId(node.id)} className={node.id === selectedCode ? "graph-find-current" : undefined}>
                <th scope="row"><button className="text-button" onClick={() => inspectCourse(node.id)} onDoubleClick={(event) => { event.preventDefault(); enterConnections(node.id); }}>{node.id}</button><span>{course?.title ?? "External reference — unknown metadata"}</span></th>
                <td>{node.data.badgeLabel}, {node.data.statusLabel}{node.data.overlayLabel ? `, ${node.data.overlayLabel}` : ""}</td>
                <td><RequirementTree expression={course?.prerequisites ?? { type: "none" }} onSelect={overrideActive ? focus : selectRelated} /></td>
                <td><RequirementTree expression={course?.corequisites ?? { type: "none" }} onSelect={overrideActive ? focus : selectRelated} /></td>
              </tr>;
            })}</tbody>
          </table>
        </div>}
        {view === "graph" && <p className="graph-canvas-hint">Click a course to isolate its prerequisites and unlocks. The rest of the map stays visible but de-emphasized. Double-click a course to show its connections, then press Escape to return to the previous view. Select a colored branch for that exact relationship, or its AND/OR bus for the matching catalog group. Empty map / Exit line focus restores every relationship. Only my planned hides courses that are not completed, waived, or on your plan. Persona overlay keeps core, recommended and dependency-critical ★ courses readable and fades the rest. Critical path to target highlights the longest remaining chain and delay impact for My Target or your career direction.</p>}
      </section>
      <aside className="graph-inspector" id="graph-inspector" tabIndex={-1}>
        {overrideActive ? null : <TargetPathCard compact />}
        {overrideActive || !criticalPathOn ? null : <CriticalPathCard compact />}
        {selectedRelationship ? <div className="line-focus-banner">
          <div className="line-focus-banner-copy">
            <p><strong>Line focus</strong> {lineLabel}</p>
            <p className="muted small-text">The current map stays put. Exit to restore every visible relationship.</p>
          </div>
          <button type="button" className="button button-secondary" onClick={clearLineFocus}><X size={15} /> Exit line focus</button>
          {!overrideActive && (plan.semesters.length ? <div className="line-focus-plan">
            <label className="field-label" htmlFor="line-focus-semester">Add this line to a {words.term}</label>
            <div className="input-action-row">
              <select id="line-focus-semester" value={lineSemester} onChange={(event) => setLineSemesterId(event.target.value)}>
                {plan.semesters.map((term) => <option key={term.id} value={term.id}>{term.name}{term.type === "coop" ? " (co-op)" : ""}</option>)}
              </select>
              <button type="button" className="button button-primary" disabled={!hydrated || !lineItems.length || !lineSemester} onClick={() => { if (lineSemester) addCourses(selectedRelationship.codes, lineSemester); }}><CalendarPlus size={15} /> Add {lineItems.length === 1 ? "1 course" : `${lineItems.length} courses`}</button>
            </div>
            <p className="muted small-text">{lineItems.length ? `Will add ${lineItems.map((item) => item.code).join(", ")}.` : "Every course on this line is already in your plan or history, or is an external catalog reference."}</p>
          </div> : <p className="muted small-text">Create a {words.term} on Plan before you add this line.</p>)}
        </div> : null}
        <div className="inspector-heading-meta">
          <span className={badge.className}>{badge.label}</span>
          <span className={`status-pill ${selectedStatus.className}`}>{selectedStatus.label}</span>
          {waived.has(selectedCode) ? <span className="muted small-text">Waived</span> : null}
        </div>
        <h2>{selectedCode}{selectedOverlay.starred ? <span className="graph-critical-mark" aria-label="Dependency-critical">★</span> : null}</h2>
        <p className="inspector-course-title">{selected?.title ?? "External course reference"}</p>
        <p className="muted small-text">{selected ? `${creditLabel(selected)} ${words.credits}` : `${words.Credits} unknown`}</p>
        {selected?.description ? <p className="inspector-description">{selected.description}</p> : <p className="muted small-text">No catalog description is cached for this code.</p>}
        <dl className="inspector-facts">
          <div>
            <dt>Status</dt>
            <dd><span className={`status-pill ${selectedStatus.className}`}>{selectedStatus.label}</span></dd>
          </div>
          <div>
            <dt>Earliest take term</dt>
            <dd>{takeTerm.label}<span className="muted small-text">{takeTerm.detail}</span></dd>
          </div>
          {/* A program with no pathway file has no path to be relevant to (#73). */}
          {pathways.length > 0 && <div>
            <dt>Pathway relevance</dt>
            <dd>{pathway.summary}</dd>
          </div>}
          {overlay ? <div>
            <dt>Persona overlay</dt>
            <dd>{selectedOverlay.label || `Faded — outside ${overlay.personaName}`}</dd>
          </div> : null}
        </dl>
        {overrideActive || courseTargetCode === selectedCode ? null : <WhyBlockedCard code={selectedCode} compact />}
        <div className="graph-focus-controls" aria-label="Course focus controls">
          <button type="button" className="text-button inspector-focus" aria-pressed={depth === "prerequisites"} onClick={() => applyFocusScope("prerequisites")}><ArrowLeft size={14} /> Show prerequisites</button>
          <button type="button" className="text-button inspector-focus" aria-pressed={depth === "unlocks"} onClick={() => applyFocusScope("unlocks")}><ArrowRight size={14} /> Show unlocks</button>
          <button type="button" className="text-button inspector-focus" aria-pressed={depth === "course"} onClick={() => applyFocusScope("course")}><Network size={14} /> Full dependency tree</button>
          {depth !== "program" && <button type="button" className="text-button inspector-focus" onClick={() => applyFocusScope("program")}><Network size={14} /> Show entire program</button>}
          {depth !== "1" && <button type="button" className="text-button inspector-focus" onClick={() => enterConnections(selectedCode)}><Crosshair size={14} /> Show this course's connections</button>}
          {depth !== "program" && focusCode !== selectedCode && <button type="button" className="text-button inspector-focus" onClick={() => focus(selectedCode)}><Crosshair size={14} /> Focus map here</button>}
          {!overrideActive && <button type="button" className="text-button inspector-focus" aria-pressed={plannedOnly} onClick={() => setPlannedOnly((on) => !on)}>Only my planned</button>}
          {!overrideActive && Boolean(careerTargetId) && <button type="button" className="text-button inspector-focus" aria-pressed={overlayOn} onClick={toggleOverlay}>Persona overlay</button>}
          {!overrideActive && <button type="button" className="text-button inspector-focus" aria-pressed={criticalPathOn} onClick={toggleCriticalPath}>Critical path to target</button>}
          {viewStack.length ? <button type="button" className="text-button inspector-focus" aria-keyshortcuts="Escape" onClick={restorePreviousView}><ArrowLeft size={14} /> Return to previous view</button> : null}
        </div>
        <div className="inspector-relationships">
          {selectedRelationship && relationshipCopy ? <div className="graph-relationship-explanation"><h3>{relationshipCopy.title}</h3><p>{relationshipCopy.body}</p><p><strong>{selectedRelationship.target} catalog rule:</strong> {nodeRequirementCopy(relationshipTarget, "prerequisites")}</p><p className="muted small-text">{relationshipCopy.note}</p></div> : null}
          {scene.arrows.length ? <><h3>Visible map relationships</h3><div className="graph-relationship-buttons">{relationshipGroups.map((group) => <Fragment key={`${group.target}:${group.groupId ?? "default"}`}>
            {group.sources.length > 1 ? <button key={`${group.target}-${group.groupId ?? "bus"}-bus`} type="button" className="text-button" aria-pressed={selectedRelationship?.kind === "bus" && selectedRelationship.target === group.target && selectedRelationship.groupId === group.groupId} aria-label={group.join === "any" ? `Select OR alternatives of ${group.target}: ${group.sources.join(", ")}` : group.join === "all" ? `Select AND prerequisites of ${group.target}: ${group.sources.join(", ")}` : `Select every visible prerequisite of ${group.target}: ${group.sources.join(", ")}`} onClick={() => setSelectedRelationship(relationshipSelection.bus(scene.arrows, group.target, group.groupId))}>{relationshipGroupButtonLabel(group)}</button> : null}
            {group.branches.map((edge) => <button key={`${edge.source}-${edge.target}-${edge.groupId ?? ""}`} type="button" className="text-button" aria-pressed={selectedRelationship?.kind === "branch" && selectedRelationship.source === edge.source && selectedRelationship.target === edge.target} aria-label={edge.join === "any" ? `Select OR alternative ${edge.source} of ${edge.target}` : `Select exact relationship ${edge.source} unlocks ${edge.target}`} onClick={() => setSelectedRelationship(relationshipSelection.branch(edge.source, edge.target, edge.join))}>{edge.source} → {edge.target}{edge.join === "any" ? " (OR)" : edge.join === "all" ? " (AND)" : ""}</button>)}
          </Fragment>)}</div></> : <p className="muted small-text">This course has no prerequisite or unlock relationships in this catalog.</p>}
          <h3>Prerequisites <span>{prereqItems.length}</span></h3>
          {selected?.requirementType === "external" && isPlaceholderCourse(selected) ? <p>{nodeRequirementCopy(selected, "prerequisites")}</p> : <>
            <RequirementTree expression={selected?.prerequisites ?? { type: "none" }} satisfied={history} onSelect={selectRelated} />
          </>}
          <h3>Unlocks <span>{unlockCodes.length}</span></h3>
          {unlockCodes.length ? <div className="detail-code-links"><CodeLinks codes={unlockCodes} limit={1000} onSelect={selectRelated} /></div> : <span className="muted small-text">No linked downstream courses in this catalog.</span>}
          {showCorequisites ? <>
            <h3>Corequisites <span>{selected?.corequisiteCodes.length ?? 0}</span></h3>
            <RequirementTree expression={selected?.corequisites ?? { type: "none" }} satisfied={history} onSelect={selectRelated} />
          </> : null}
        </div>
        {overrideActive ? null : <div className="inspector-actions">
          <SetAsTargetButton code={selectedCode} />
          {!recorded.has(selectedCode) && selected && selected.requirementType !== "external" && plan.semesters.length ? <div className="inspector-add-plan">
            <label className="field-label" htmlFor="inspector-add-semester">Add to a {words.term}</label>
            <div className="input-action-row">
              <select id="inspector-add-semester" value={lineSemester} onChange={(event) => setLineSemesterId(event.target.value)}>
                {plan.semesters.map((term) => <option key={term.id} value={term.id}>{term.name}{term.type === "coop" ? " (co-op)" : ""}</option>)}
              </select>
              <button type="button" className="button button-primary" disabled={!hydrated || !lineSemester} onClick={() => { if (lineSemester) addCourses([selectedCode], lineSemester); }}><Plus size={15} /> Add to {plan.semesters.find((term) => term.id === lineSemester)?.name ?? "plan"}</button>
            </div>
            <button type="button" className="text-button" onClick={() => openPicker(lineSemester || undefined, selectedCode)}>Choose {words.credits} or a new term</button>
          </div> : !recorded.has(selectedCode) && selected && selected.requirementType !== "external" ? <button className="button button-primary" onClick={() => openPicker(undefined, selectedCode)}><Plus size={15} /> Add to plan</button> : recorded.has(selectedCode) ? <p className="muted small-text">{completed.has(selectedCode) ? "In your completed history." : waived.has(selectedCode) ? "Waived on this plan." : `Planned in ${plannedByCode.get(selectedCode)?.name ?? "your plan"}.`}{planned.has(selectedCode) ? <> <Link className="text-link" href={routes.plan}>View in Plan</Link></> : null}</p> : null}
          <button className="button button-secondary" onClick={() => openCourse(selectedCode)}>Full course details <ArrowRight size={14} /></button>
        </div>}
        <div className="inspector-tip"><Info size={16} /><p>Selected course, its prerequisites, and its unlocks stay readable; everything else is de-emphasized. A blocked course explains the remaining chain and earliest term, and can add that chain in one click after showing term overloads. Offerings are not listed because they are unknown. The path card above shows remaining prerequisites, earliest term, and delay impact for your target. Persona overlay fades courses that are not core, recommended or dependency-critical ★. Critical path to target highlights the bottleneck chain on the map.</p></div>
      </aside>
    </div>
    <p className="page-footnote">The default map follows the selected course through its cataloged prerequisites and unlocks; it does not add a downstream course’s other prerequisite branches. Choose Entire program to browse all listed {programLabel} courses and their cataloged external prerequisites. Solid lines are AND or single named prerequisites; dashed lines are OR alternatives. Corequisites (take together) sit in the same column with a dotted connector. A shared color still groups lines by destination. A connection does not verify course availability.</p>
  </>;
}

export default function CourseGraph({
  roadmap = null,
  requestedFocus = null,
  onLanded,
}: {
  roadmap?: ProgramRoadmap | null;
  requestedFocus?: string | null;
  /** Called when the map shows the catalog, so the page can tell a screen reader (#211).
   *  May be called more than once; keep it idempotent. */
  onLanded?: () => void;
}) {
  const { catalog } = useApp();
  // Once the loading box shows, the map keeps it at least 500 ms, also when the catalog or the map code came first (#249).
  const held = useBoxHold(useContext(SlowLoadContext));
  useEffect(() => { if (catalog && !held) onLanded?.(); }, [catalog, held, onLanded]);
  const graphKey = roadmap ? `${roadmap.universityId}:${roadmap.programId}` : "default";
  return <GraphWorkspace key={graphKey} roadmap={roadmap} requestedFocus={requestedFocus} held={held} />;
}

/**
 * The map with the course of `?focus=` selected. The Explore view loads it in the browser only, so only the browser reads the URL.
 * A component that reads the URL during the prerender renders in the browser only, so the server HTML had no Explore heading (#162).
 */
export function FocusedCourseGraph(props: Omit<Parameters<typeof CourseGraph>[0], "requestedFocus">) {
  const params = useSearchParams();
  const { catalog } = useApp();
  // The URL focus applies to the app catalog only (course-graph ignores it while a roadmap is open).
  return <CourseGraph {...props} requestedFocus={parseExploreFocus(params.get("focus"), catalogCodeGrammar(catalog))} />;
}
