"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { Catalog, DegreeProgressV2, StudentPlan } from "@/lib/types";
import {
  DEFAULT_WORKSPACE_SELECTION,
  parseWorkspaceSelection,
  sameWorkspaceSelection,
  type WorkspaceSelection,
} from "@/lib/graph";
import {
  addableLineCourses,
  addableProgramCodes,
  appendCoursesToSemester,
  applyRemainingPathToPlan,
  backupCatalog,
  createPlanBackupDownload,
  emptyPlan,
  loadPlan,
  planForCalendar,
  planStorageKey,
  previewChainInsert,
  recordedCourseCodes,
  restorePlan,
  savePlan,
  suggestedPrerequisiteFix,
  type PlanBackupDownload,
} from "@/lib/plan";
import { catalogWords } from "@/lib/catalog-words";
import { planAfterStorageEvent } from "@/lib/cross-tab-plan";
import {
  CATALOG_KEY_PREFERENCE,
  DEFAULT_CATALOG_KEY,
  readCatalogValue,
  writeCatalogValue,
} from "@/lib/catalog-key";
import { programPathways } from "@/lib/pathways";
import { programRoutes } from "@/lib/routes";
import { requirementTier, validatePlan } from "@/lib/requirements-v2";
import { courseRequirementIssue, PLAN_CHECKS, requirementIssueHeadline } from "@/lib/validation";

type PickerState = { semesterId?: string; courseCode?: string } | null;
type CourseStatus = "completed" | "waived" | "none";
type PersistenceStatus = "loading" | "saved" | "blocked" | "error";

interface AppContextValue {
  /** `<universityId>/<programId>` of the catalog that this tab shows. Per-program storage uses it. */
  catalogKey: string;
  catalog: Catalog | null;
  catalogBusy: boolean;
  catalogError: string | null;
  refreshAvailable: boolean;
  refreshCatalog: () => Promise<void>;
  /** Load the catalog again after a failed load (no cache rebuild). */
  reloadCatalog: () => Promise<void>;
  plan: StudentPlan;
  setPlan: Dispatch<SetStateAction<StudentPlan>>;
  progress: DegreeProgressV2 | null;
  hydrated: boolean;
  persistence: PersistenceStatus;
  storageError: string | null;
  retrySave: () => void;
  resetPlan: () => void;
  exportPlanBackup: () => PlanBackupDownload;
  /** `warning`: a note from parsePlanBackup (#77). The restore toast then shows it as a warning. */
  restorePlanBackup: (candidate: StudentPlan, warning?: string | null) => boolean;
  detailCode: string | null;
  openCourse: (code: string | null) => void;
  picker: PickerState;
  openPicker: (semesterId?: string, courseCode?: string) => void;
  closePicker: () => void;
  setCourseStatus: (code: string, status: CourseStatus, credits?: number) => void;
  addCourse: (code: string, semesterId: string, credits: number, includeCorequisite?: boolean) => void;
  addCourses: (codes: Iterable<string>, semesterId: string) => void;
  careerTargetId: string | null;
  setCareerTargetId: (id: string | null) => void;
  courseTargetCode: string | null;
  setCourseTargetCode: (code: string | null) => void;
  addTargetChain: () => void;
  addPrerequisiteChain: (code: string) => void;
  workspaceSelection: WorkspaceSelection;
  setWorkspaceSelection: (next: WorkspaceSelection) => void;
  /** The one toast. A new notice replaces the old one, but a keepUndo notice keeps a live Undo; an empty message clears it. */
  notice: Notice | null;
  /** Shows the toast and returns its id. */
  announce: (message: string, options?: NoticeOptions) => number;
}

export type NoticeOptions = {
  tone?: "success" | "warning";
  action?: { label: string; run: () => void };
  /** The action undoes the plan change that came just before this notice. Any later plan change removes the action. */
  undoesPlanChange?: boolean;
  /** Move keyboard focus to the action (used after an in-place confirm step). */
  focusAction?: boolean;
  /** Keep a live Undo of a plan change (`undoesPlanChange`): this message goes in front of the message of that Undo, and Undo still reverses only its own change (#247, #290). */
  keepUndo?: boolean;
};
/** `undoMessage`, `undoTone`: after a keepUndo message, the message and the tone of the toast of the change that Undo reverses. */
export type Notice = NoticeOptions & { id: number; message: string; planVersion?: number; undoMessage?: string; undoTone?: NoticeOptions["tone"] };
const WARNING: NoticeOptions = { tone: "warning" };
let noticeId = 0;

/** What an undo needs to put back: the plan and, when saving was blocked, the unreadable saved text. */
type PlanSnapshot = { plan: StudentPlan; blocked: boolean; raw: string | null; error: string | null };
/** The default plans that the calendar swap made (#76). The swap is not an edit, so it keeps a live Undo, for example of a Reset before the catalog loads. */
const calendarSwaps = new WeakSet<StudentPlan>();

/** Exported for tests: AppProvider loads the catalog in an effect, which a server render never runs. */
export const AppContext = createContext<AppContextValue | null>(null);

// One loaded catalog per tab, for the catalog key of the URL.
let sessionCatalog: { key: string; catalog: Catalog } | null = null;
let sessionRefreshAvailable = true;
let catalogGetInflight: { key: string; load: Promise<CatalogLoad> } | null = null;

function isCatalogPayload(data: unknown): data is Catalog {
  if (!data || typeof data !== "object") return false;
  const value = data as Catalog;
  return (
    Array.isArray(value.courses) &&
    Boolean(value.requirements) &&
    value.requirements.version === 2 &&
    typeof value.requirements.root === "object" &&
    value.requirements.root !== null
  );
}

type CatalogLoad = { catalog: Catalog; refreshStatus: string | null; refreshAvailable: boolean };

async function loadCatalogFromNetwork(refresh: boolean, key: string): Promise<CatalogLoad> {
  const url = refresh ? "/api/catalog" : `/api/catalog?key=${encodeURIComponent(key)}`;
  const response = await fetch(url, { method: refresh ? "POST" : "GET", cache: "no-store" });
  const refreshStatus = response.headers.get("x-catalog-refresh");
  const data: unknown = await response.json();
  if (!response.ok) {
    throw new Error(
      typeof data === "object" && data !== null && "error" in data && typeof data.error === "string"
        ? data.error
        : "The catalog could not be loaded.",
    );
  }
  if (!isCatalogPayload(data)) throw new Error("The catalog response is incomplete. Your previous catalog has been retained.");
  const refreshAvailable = typeof (data as unknown as { refreshAvailable?: unknown }).refreshAvailable === "boolean"
    ? (data as unknown as { refreshAvailable: boolean }).refreshAvailable
    : true;
  sessionCatalog = { key, catalog: data };
  return { catalog: data, refreshStatus, refreshAvailable };
}

async function requestCatalog(refresh: boolean, key: string): Promise<CatalogLoad> {
  if (!refresh && sessionCatalog?.key === key) {
    return { catalog: sessionCatalog.catalog, refreshStatus: null, refreshAvailable: sessionRefreshAvailable };
  }
  if (!refresh) {
    if (catalogGetInflight?.key !== key) {
      const load = loadCatalogFromNetwork(false, key).finally(() => {
        if (catalogGetInflight?.load === load) catalogGetInflight = null;
      });
      catalogGetInflight = { key, load };
    }
    return catalogGetInflight.load;
  }
  return loadCatalogFromNetwork(true, key);
}

/** The toast after a prerequisite chain is added. Only an Audit-tier program has a live audit (#126). */
export function chainAddedNotice(catalog: Catalog, added: string[], code: string, createdTerms: string[]): string {
  const check = requirementTier(catalog.requirements, catalog.courses) === "audit" ? "Check the live audit" : "Review the plan checks";
  // A path with only the target is no path: "CY 5200 added to your plan", not "CY 5200 added along the path to CY 5200" (#330 UA326-2).
  const what = added.length === 1 && added[0] === code ? `${code} added to your plan` : `${added.join(", ")} added along the path to ${code}`;
  return `${what}${createdTerms.length ? `. Created ${createdTerms.join(", ")}` : ""}. ${check} for ${PLAN_CHECKS.prerequisite} and ${PLAN_CHECKS.corequisite}.`;
}

/** The toast after `added` go into a term. It names one prerequisite or corequisite issue of the added courses. An unmet rule comes before an unverified one. */
export function courseAddedNotice(catalog: Catalog | null, nextPlan: StudentPlan, added: string[], semesterName: string): string {
  const addedLabel = added.join(added.length === 2 ? " and " : ", ");
  if (!catalog) return `${addedLabel} added to ${semesterName}.`;
  const issue = courseRequirementIssue(validatePlan(nextPlan, catalog).issues, added);
  if (!issue) return `${addedLabel} added to ${semesterName}.`;
  const fix = suggestedPrerequisiteFix(issue, nextPlan, addableProgramCodes(catalog.courses));
  const kind = requirementIssueHeadline(issue);
  if (!fix) return `${addedLabel} added to ${semesterName}. ${kind}.`;
  return `${addedLabel} added to ${semesterName}. ${kind} — ${fix.suggestion}. Open Plan to apply a fix.`;
}

/**
 * The shared context value; exported so tests can check its identity across renders (CR8).
 * `catalogKey` comes from the URL (`/<universityId>/<programId>/...`) and is fixed for one provider.
 */
export function useAppContextValue(catalogKey: string = DEFAULT_CATALOG_KEY): AppContextValue {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogBusy, setCatalogBusy] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [refreshAvailable, setRefreshAvailable] = useState(false); // false until the server says so: no "Loading…" button in first paint
  const [plan, setPlan] = useState<StudentPlan>(() => emptyPlan());
  const [hydrated, setHydrated] = useState(false);
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [blockedRawStorage, setBlockedRawStorage] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [persistence, setPersistence] = useState<PersistenceStatus>("loading");
  const [detailCode, openCourse] = useState<string | null>(null);
  const [picker, setPicker] = useState<PickerState>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // Count plan changes during render, so an Undo for an old plan state can be withdrawn (StrictMode-safe: a second render sees the same plan).
  const planVersion = useRef({ plan, version: 0 });
  if (planVersion.current.plan !== plan) planVersion.current = { plan, version: planVersion.current.version + (calendarSwaps.has(plan) ? 0 : 1) };
  // An Undo that would roll back later edits is withdrawn; the message stays.
  const stale = notice?.action && notice.planVersion !== undefined && planVersion.current.version > notice.planVersion;
  const liveNotice = useMemo(() => stale && notice ? { ...notice, action: undefined, focusAction: false } : notice, [notice, stale]);
  // The toast as shown, for announce: a keepUndo message keeps only an Undo that is still live.
  const shown = useRef(liveNotice);
  shown.current = liveNotice;
  const announce = useCallback((message: string, options: NoticeOptions = {}) => {
    const kept = shown.current;
    // Only an Undo of a plan change stays. Try again, or the Undo of the Paths reset, is not about this message (#290).
    if (message && options.keepUndo && kept?.action && kept.undoesPlanChange) {
      // The kept id, Undo and plan version stay, so a later plan change still withdraws the Undo. Focus stays where it is.
      // A second keepUndo message replaces the first one: only the Undo message stays under it.
      const undoMessage = kept.undoMessage ?? kept.message;
      const undoTone = kept.undoMessage === undefined ? kept.tone : kept.undoTone;
      // A warning leads the text, so the toast takes its style, icon and alert region. Other messages keep the tone of the Undo toast (#162).
      setNotice({ ...kept, message: `${message} ${undoMessage}`, undoMessage, undoTone, tone: options.tone === "warning" ? "warning" : undoTone, focusAction: false });
      return kept.id;
    }
    // The plan change of the action itself has not rendered yet: it becomes version + 1.
    const id = ++noticeId;
    setNotice(message ? { ...options, id, message, planVersion: options.undoesPlanChange ? planVersion.current.version + 1 : undefined } : null);
    return id;
  }, []);
  const [careerTargetId, setCareerTargetIdState] = useState<string | null>(null);
  const [courseTargetCode, setCourseTargetCodeState] = useState<string | null>(null);
  // Graph/plan selection is independent of course-level My Target (`courseTargetCode`).
  const [workspaceSelection, setWorkspaceSelectionState] = useState<WorkspaceSelection>(DEFAULT_WORKSPACE_SELECTION);
  const refreshNotice = useRef(0); // The id of the last refresh toast. The next refresh toast replaces it.
  const refreshing = useRef(false); // Try again stays on screen while its refresh runs. A press then sends nothing.

  const fetchCatalog = useCallback(async (refresh: boolean): Promise<void> => {
    if (refresh) {
      if (refreshing.current) return;
      refreshing.current = true;
    }
    setCatalogBusy(true);
    setCatalogError(null);
    // A refresh can take seconds. Its failure toast takes focus only if focus is still where it was now (#162).
    const focused = typeof document === "undefined" ? null : document.activeElement;
    // A refresh can end while an Undo toast shows. Undo toasts have no timer, so keepUndo (#286) keeps that Undo (#162).
    // The last refresh toast is replaced, not kept: its Try again is not an Undo.
    const outcome = (message: string, options: NoticeOptions = {}) => {
      const shownId = shown.current?.id;
      const keepUndo = shownId !== refreshNotice.current;
      // Kept under an Undo, the failure loses its Try again, so its text names the other way to try again (#162).
      const text = options.action && keepUndo && shown.current?.action && shown.current.undoesPlanChange ? `${message} Use Refresh catalog in the Local plan menu to try again.` : message;
      const id = announce(text, { ...options, keepUndo, focusAction: Boolean(options.action) && focused !== null && document.activeElement === focused });
      if (id !== shownId) refreshNotice.current = id; // A kept Undo keeps its own id. That toast is not a refresh toast.
    };
    try {
      if (refresh) sessionCatalog = null;
      const { catalog: nextCatalog, refreshStatus, refreshAvailable: canRefresh } = await requestCatalog(refresh, catalogKey);
      sessionRefreshAvailable = canRefresh;
      setRefreshAvailable(canRefresh);
      setCatalog(nextCatalog);
      // The toast is fixed to the viewport. A banner in the page flow went under the sticky top bar when the page was scrolled (#162).
      if (refresh) {
        outcome(refreshStatus === "cooldown"
          ? "Refresh cooldown active. The current validated catalog remains loaded."
          : "Catalog cache rebuilt. Any stale-source fallbacks remain listed in catalog warnings.");
      }
    } catch (error) {
      // The raw error is for developers. The failure card and the toast show plain words (#145, #149).
      console.error("The catalog did not load.", error);
      setCatalogError(error instanceof Error ? error.message : "Unable to reach the catalog. Try again.");
      // Without a catalog, the page shows the failure in place (CatalogState). A failed refresh keeps the last catalog.
      if (refresh) {
        outcome("The catalog did not refresh. The last loaded catalog is still in use.", {
          tone: "warning",
          action: { label: "Try again", run: () => void fetchCatalog(true) },
        });
      }
    } finally {
      if (refresh) refreshing.current = false;
      setCatalogBusy(false);
    }
  }, [announce, catalogKey]);

  useEffect(() => { void fetchCatalog(false); }, [fetchCatalog]);
  useEffect(() => {
    const key = catalogKey;
    try {
      // The program of the URL becomes the remembered program.
      window.localStorage.setItem(CATALOG_KEY_PREFERENCE, key);
    } catch {
      /* The remembered program is optional. */
    }
    try {
      const loaded = loadPlan(window.localStorage, key);
      setPlan(loaded.plan);
      if (loaded.error) {
        setStorageBlocked(true);
        setBlockedRawStorage(loaded.raw);
        setStorageError(loaded.error);
        setPersistence("blocked");
      }
    } catch (error) {
      setStorageBlocked(true);
      setBlockedRawStorage(null);
      setStorageError(error instanceof Error ? error.message : "Browser storage is unavailable.");
      setPersistence("blocked");
    }
    setHydrated(true);
  }, [catalogKey]);
  // The default plan follows the catalog's term calendar once both are known (#76). A changed plan stays as it is.
  useEffect(() => {
    if (!catalog || !hydrated) return;
    setPlan((current) => {
      const next = planForCalendar(current, catalog.termCalendar);
      if (next !== current) calendarSwaps.add(next);
      return next;
    });
  }, [catalog, hydrated]);
  // Two tabs sharing this plan would otherwise overwrite each other silently
  // (CR2). Reload the plan this tab is showing when another tab writes it, but
  // never overwrite data that is currently unreadable.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (storageBlocked) return;
      let storage: Pick<Storage, "getItem">;
      try {
        storage = window.localStorage;
      } catch {
        return;
      }
      setPlan((current) => {
        const next = planAfterStorageEvent(event, current, storage, catalogKey);
        if (next === current) return current;
        setPersistence("saved");
        setStorageError(null);
        return next;
      });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [storageBlocked, catalogKey]);
  useEffect(() => {
    const key = catalogKey;
    try {
      const saved = readCatalogValue(window.localStorage, "career-target", key);
      // Before #73 every program offered the default program's paths, so a saved target can name a path this program does not have.
      if (saved && programPathways(key).some((pathway) => pathway.id === saved)) setCareerTargetIdState(saved);
    } catch {
      /* Career target is optional; plan persistence is separate. */
    }
    try {
      const saved = readCatalogValue(window.localStorage, "course-target", key);
      if (saved) setCourseTargetCodeState(saved);
    } catch {
      /* Course target is optional; plan persistence is separate. */
    }
    try {
      const saved = readCatalogValue(window.localStorage, "workspace-selection", key);
      if (saved) setWorkspaceSelectionState(parseWorkspaceSelection(JSON.parse(saved)));
    } catch {
      /* Graph/plan selection is optional; plan persistence is separate. */
    }
  }, [catalogKey]);
  const setCareerTargetId = useCallback((id: string | null) => {
    setCareerTargetIdState(id);
    try {
      writeCatalogValue(window.localStorage, "career-target", catalogKey, id || null);
    } catch {
      /* Ignore optional preference write failures. */
    }
  }, [catalogKey]);
  const setCourseTargetCode = useCallback((code: string | null) => {
    setCourseTargetCodeState(code);
    try {
      writeCatalogValue(window.localStorage, "course-target", catalogKey, code || null);
    } catch {
      /* Ignore optional preference write failures. */
    }
  }, [catalogKey]);
  const setWorkspaceSelection = useCallback((next: WorkspaceSelection) => {
    setWorkspaceSelectionState((current) => (sameWorkspaceSelection(current, next) ? current : next));
    try {
      writeCatalogValue(window.localStorage, "workspace-selection", catalogKey, JSON.stringify(next));
    } catch {
      /* Ignore optional preference write failures. */
    }
  }, [catalogKey]);

  const save = useCallback(() => {
    if (!hydrated || storageBlocked) return;
    try {
      savePlan(window.localStorage, plan, catalogKey);
      setPersistence("saved");
      setStorageError(null);
    } catch (error) {
      setPersistence("error");
      setStorageError(error instanceof Error ? error.message : "Your browser could not save this plan.");
    }
  }, [hydrated, storageBlocked, plan, catalogKey]);
  useEffect(save, [save]);

  const progress = useMemo(() => catalog ? validatePlan(plan, catalog) : null, [plan, catalog]);
  // Undo replaces confirm dialogs (#ux-review-2026-11-08). The snapshot reads state through a ref, so the
  // handlers keep a stable identity (CR8).
  const snapshotRef = useRef<PlanSnapshot>({ plan, blocked: storageBlocked, raw: blockedRawStorage, error: storageError });
  snapshotRef.current = { plan, blocked: storageBlocked, raw: blockedRawStorage, error: storageError };
  const restoreSnapshot = useCallback((snapshot: PlanSnapshot, message: string) => {
    if (snapshot.blocked) {
      try {
        // Put the unreadable saved text back exactly as it was, then block saving again.
        if (snapshot.raw !== null) window.localStorage.setItem(planStorageKey(catalogKey), snapshot.raw);
      } catch { /* Storage is unavailable: the in-tab plan is still restored. */ }
      setStorageBlocked(true);
      setBlockedRawStorage(snapshot.raw);
      setStorageError(snapshot.error);
      setPersistence("blocked");
    }
    setPlan(snapshot.plan);
    announce(message);
  }, [announce, catalogKey]);
  const resetPlan = useCallback(() => {
    const before = snapshotRef.current;
    setPlan(emptyPlan(catalog?.termCalendar));
    setStorageBlocked(false);
    setBlockedRawStorage(null);
    setPersistence("saved");
    setStorageError(null);
    announce("Plan reset. No courses are planned, completed or waived.", { undoesPlanChange: true, focusAction: true, action: { label: "Undo", run: () => restoreSnapshot(before, "Reset undone. Your plan is back.") } });
  }, [announce, restoreSnapshot, catalog]);
  const exportPlanBackup = useCallback(
    () => createPlanBackupDownload({
      blocked: storageBlocked,
      plan,
      rawStored: blockedRawStorage,
      catalog: backupCatalog(catalogKey, catalog),
    }),
    [blockedRawStorage, plan, storageBlocked, catalogKey, catalog],
  );
  const restorePlanBackup = useCallback((candidate: StudentPlan, warning: string | null = null) => {
    const before = snapshotRef.current;
    try {
      // Persist first: a failed write must never replace the plan the user is viewing.
      const restored = restorePlan(window.localStorage, candidate, catalogKey);
      setPlan(restored);
      setStorageBlocked(false);
      setBlockedRawStorage(null);
      setPersistence("saved");
      setStorageError(null);
      announce(`Backup restored and saved on this device.${warning ? ` ${warning}` : ""}`, { tone: warning ? "warning" : undefined, undoesPlanChange: true, action: { label: "Undo", run: () => restoreSnapshot(before, "Restore undone. Your earlier plan is back.") } });
      return true;
    } catch (error) {
      setPersistence("error");
      setStorageError(error instanceof Error ? error.message : "Your browser could not save this restored plan.");
      return false;
    }
  }, [announce, catalogKey, restoreSnapshot]);
  const additionNotice = useCallback(
    (nextPlan: StudentPlan, added: string[], semesterName: string) => courseAddedNotice(catalog, nextPlan, added, semesterName),
    [catalog],
  );
  const setCourseStatus = useCallback((code: string, status: CourseStatus, credits?: number) => {
    const before = snapshotRef.current;
    setPlan((current) => {
      const completedCredits = { ...current.completedCredits };
      delete completedCredits[code];
      if (status === "completed") completedCredits[code] = credits ?? current.completedCredits[code] ?? catalog?.courses.find((course) => course.code === code)?.credits ?? 0;
      return {
        ...current,
        completedCourses: [...current.completedCourses.filter((item) => item !== code), ...(status === "completed" ? [code] : [])],
        waivedCourses: [...current.waivedCourses.filter((item) => item !== code), ...(status === "waived" ? [code] : [])],
        completedCredits,
        semesters: current.semesters.map((semester) => ({ ...semester, courses: status === "none" ? semester.courses : semester.courses.filter((item) => item.code !== code) })),
      };
    });
    const words = catalogWords(catalog);
    if (status === "none") announce(`${code} is no longer marked completed or waived.`);
    else announce(`${code} marked ${status}. ${status === "waived" ? `Waivers do not earn ${words.credits}.` : `Removed from planned ${words.terms} to avoid double counting.`}`, { undoesPlanChange: true, action: { label: "Undo", run: () => restoreSnapshot({ ...before, blocked: false }, `${code} is back to its earlier status.`) } });
  }, [catalog, announce, restoreSnapshot]);
  const addCourse = useCallback((code: string, semesterId: string, credits: number, includeCorequisite = false) => {
    const selectedCourse = catalog?.courses.find((course) => course.code === code);
    const companionCode = selectedCourse?.corequisites.type === "course" ? selectedCourse.corequisites.code : null;
    const items = [{ code, credits }];
    const companionCourse = includeCorequisite && companionCode ? catalog?.courses.find((course) => course.code === companionCode) : null;
    if (companionCourse) items.push({ code: companionCourse.code, credits: companionCourse.credits });
    let result: ReturnType<typeof appendCoursesToSemester> | undefined;
    let semesterName: string | undefined;
    setPlan((current) => {
      result = appendCoursesToSemester(current, semesterId, items);
      semesterName = current.semesters.find((semester) => semester.id === semesterId)?.name;
      return result.ok ? result.plan : current;
    });
    if (!result) return;
    if (!result.ok) {
      if (result.reason === "missing-term") announce("Choose an existing term before adding a course.", WARNING);
      else if (result.reason === "capacity") announce(`${semesterName} supports up to 32 planned courses.`, WARNING);
      else announce(`${code} is already recorded in your plan or history.`, WARNING);
      return;
    }
    announce(additionNotice(result.plan, result.added, result.semesterName));
  }, [catalog, additionNotice]);
  const addCourses = useCallback((codes: Iterable<string>, semesterId: string) => {
    if (!catalog) {
      announce("Catalog is still loading. Try adding the line again in a moment.", WARNING);
      return;
    }
    let result: ReturnType<typeof appendCoursesToSemester> | undefined;
    let semesterName: string | undefined;
    setPlan((current) => {
      const items = addableLineCourses(codes, catalog.courses, recordedCourseCodes(current));
      result = appendCoursesToSemester(current, semesterId, items);
      semesterName = current.semesters.find((semester) => semester.id === semesterId)?.name;
      return result.ok ? result.plan : current;
    });
    if (!result) return;
    if (!result.ok) {
      if (result.reason === "missing-term") announce("Choose an existing term before adding a course.", WARNING);
      else if (result.reason === "capacity") announce(`${semesterName} supports up to 32 planned courses.`, WARNING);
      else announce("Every course on this line is already in your plan or history, or is an external catalog reference.", WARNING);
      return;
    }
    announce(additionNotice(result.plan, result.added, result.semesterName));
  }, [catalog, additionNotice]);
  const addPrerequisiteChain = useCallback((code: string) => {
    if (!catalog) {
      announce("Catalog is still loading. Try adding the path again in a moment.", WARNING);
      return;
    }
    if (!code) {
      announce("Choose a course before adding its prerequisite chain.", WARNING);
      return;
    }
    let added: string[] = [];
    let createdTerms: string[] = [];
    let capacityTerm: string | undefined;
    let failed: "capacity" | "missing-term" | "semester-limit" | undefined;
    let blockedReason: string | undefined;
    setPlan((current) => {
      const preview = previewChainInsert(code, catalog.courses, current, catalog);
      if (!preview.canApply) {
        blockedReason = preview.applyBlockedReason ?? preview.summary;
        return current;
      }
      const result = applyRemainingPathToPlan(current, catalog.courses, preview.placements);
      if (!result.ok) {
        failed = result.reason;
        capacityTerm = result.semesterName;
        return current;
      }
      added = result.added;
      createdTerms = result.createdTerms;
      return result.plan;
    });
    if (blockedReason) {
      announce(blockedReason, WARNING);
      return;
    }
    if (failed === "capacity") {
      announce(`${capacityTerm ?? "That term"} supports up to 32 planned courses. The missing chain was not added.`, WARNING);
      return;
    }
    if (failed === "missing-term") {
      announce("A planned term for this path is missing. The missing chain was not added.", WARNING);
      return;
    }
    if (failed === "semester-limit") {
      announce("This local plan supports up to 32 terms. The missing chain was not added.", WARNING);
      return;
    }
    if (!added.length) {
      announce("Every course on this path is already in your plan or history, or cannot be added.", WARNING);
      return;
    }
    announce(chainAddedNotice(catalog, added, code, createdTerms));
  }, [catalog]);
  const addTargetChain = useCallback(() => {
    if (!courseTargetCode) {
      announce("Choose a target course before adding its prerequisite chain.", WARNING);
      return;
    }
    addPrerequisiteChain(courseTargetCode);
  }, [courseTargetCode, addPrerequisiteChain]);

  // Stable identities so the single shared context value only changes when state
  // does (CR8). Every handler above is a useCallback whose deps are only state it
  // reads outside a functional updater (catalog, courseTargetCode); setters are
  // stable. tests/app-provider.test.ts checks the value keeps its identity.
  const refreshCatalog = useCallback(() => fetchCatalog(true), [fetchCatalog]);
  const reloadCatalog = useCallback(() => fetchCatalog(false), [fetchCatalog]);
  const openPicker = useCallback((semesterId?: string, courseCode?: string) => {
    openCourse(null);
    setPicker({ semesterId, courseCode });
  }, []);
  const closePicker = useCallback(() => setPicker(null), []);
  const contextValue = useMemo<AppContextValue>(() => ({
    catalogKey, catalog, catalogBusy, catalogError, refreshAvailable, refreshCatalog, reloadCatalog, plan, setPlan, progress,
    hydrated, persistence, storageError, retrySave: save, resetPlan, exportPlanBackup, restorePlanBackup, detailCode,
    openCourse, picker, openPicker, closePicker, setCourseStatus, addCourse, addCourses, careerTargetId,
    setCareerTargetId, courseTargetCode, setCourseTargetCode, addTargetChain, addPrerequisiteChain,
    workspaceSelection, setWorkspaceSelection, notice: liveNotice, announce,
  }), [
    catalogKey, catalog, catalogBusy, catalogError, refreshAvailable, refreshCatalog, reloadCatalog, plan, progress, hydrated,
    persistence, storageError, save, resetPlan, exportPlanBackup, restorePlanBackup, detailCode, openCourse, picker,
    openPicker, closePicker, setCourseStatus, addCourse, addCourses, careerTargetId, setCareerTargetId,
    courseTargetCode, setCourseTargetCode, addTargetChain, addPrerequisiteChain, workspaceSelection,
    setWorkspaceSelection, liveNotice, announce,
  ]);

  return contextValue;
}

export function AppProvider({ catalogKey, children }: { catalogKey: string; children: ReactNode }) {
  return <AppContext.Provider value={useAppContextValue(catalogKey)}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider.");
  return context;
}

/** Page paths of the program that this provider shows. */
export function useRoutes() {
  const { catalogKey } = useApp();
  return useMemo(() => programRoutes(catalogKey), [catalogKey]);
}
