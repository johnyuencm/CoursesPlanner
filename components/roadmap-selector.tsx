"use client";

import { isValidElement, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { BookOpen, RotateCcw } from "lucide-react";
import type { DiscoveredProgram, ProgramDirectoryResponse, ProgramRoadmap } from "@/lib/types";
import type { UniversityRoadmapSummary } from "@/lib/source-types";
import {
  groupUniversities,
  isProgramSelectable,
  isUniversitySelectable,
  programDisplayName,
  programStatusText,
  sortPrograms,
  universityStatusText,
} from "@/lib/roadmaps";
import { useQuietStatus } from "./ui";

type RoadmapListResponse = { universities: UniversityRoadmapSummary[] };
type PendingRequest = { token: number; controller: AbortController };
type RequestRef = { current: PendingRequest | null };

const jsonError = (data: unknown, fallback: string): string =>
  typeof data === "object" && data !== null && "error" in data && typeof (data as { error: unknown }).error === "string"
    ? (data as { error: string }).error
    : fallback;

const isAbortError = (error: unknown): boolean => error instanceof Error && error.name === "AbortError";

// fetch rejects with a TypeError when the request does not reach the server. Its text, such as "Failed to fetch", tells the student nothing (#220).
// Only that rejection gets the network text: a TypeError after fetch resolves, such as from a 200 with body null, comes after the server answered (#224).
const unreachable = (error: unknown): never => {
  throw error instanceof TypeError ? new Error("Could not reach the server. Check your connection and retry.") : error;
};
// An answer that is not JSON, such as a Cloudflare error page, makes response.json() throw a SyntaxError with parser text (#220).
// An answer with the wrong shape, such as a 200 with body null or {}, fails its shape check with a TypeError (#224, review 2026-12-16 0131).
const loadErrorText = (error: unknown, fallback: string): string =>
  error instanceof SyntaxError || error instanceof TypeError ? "The server sent an answer that could not be read. Wait a minute, then retry."
    : error instanceof Error ? error.message : fallback;

type Answer<T> = T & { error?: string };
/** One read for each roadmap request (review 2026-12-16 0131), so each load gets the same error texts.
 *  A connection that drops while the body downloads makes response.json() reject with a TypeError: it gets the network text too (F1).
 *  A 200 answer that fails `valid`, such as null or {}, throws before the selector stores it (F2). */
async function getJson<T>(url: string, signal: AbortSignal, fallback: string, valid: (data: Answer<T>) => boolean): Promise<T> {
  const response = await fetch(url, { cache: "no-store", signal }).catch(unreachable);
  const data = (await response.json().catch(unreachable)) as Answer<T> | null;
  if (!response.ok) throw new Error(jsonError(data, fallback));
  if (!data || !valid(data)) throw new TypeError("The answer has the wrong shape.");
  return data;
}

export type RoadmapSelectorViewProps = {
  universities: UniversityRoadmapSummary[];
  loading: boolean;
  error: string | null;
  universityId: string;
  programs: DiscoveredProgram[];
  programsLoading: boolean;
  programsError: string | null;
  programId: string;
  roadmapLoading: boolean;
  roadmapError: string | null;
  onUniversityChange: (id: string) => void;
  onProgramChange: (id: string) => void;
  onReset: () => void;
  onRetryUniversities: () => void;
  onRetryPrograms: () => void;
  onRetryRoadmap: () => void;
};

/** The status line shows the text. Its status region is the focus target of a retry, so focus is on the live region itself (#220).
 *  The region is in the page, empty, so the load at mount does not speak. From the first change that the person causes, the text is in the region (#255).
 *  An error also goes into the region with no user event, as on base: the person must know that a load failed (user advocate review M1). */
function StatusLine({ text, ref }: { text: ReactNode; ref: Ref<HTMLDivElement> }) {
  // Each error text of the line, and only an error text, is a span with this class.
  const failed = isValidElement<{ className?: string }>(text) && text.props.className === "roadmap-selector-error";
  const [plain, spoken] = useQuietStatus(text, failed);
  return <div className="roadmap-selector-status">{plain}<div ref={ref} tabIndex={-1} role="status">{spoken}</div></div>;
}

export function RoadmapSelectorView({
  universities,
  loading,
  error,
  universityId,
  programs,
  programsLoading,
  programsError,
  programId,
  roadmapLoading,
  roadmapError,
  onUniversityChange,
  onProgramChange,
  onReset,
  onRetryUniversities,
  onRetryPrograms,
  onRetryRoadmap,
}: RoadmapSelectorViewProps) {
  const { us, world } = useMemo(() => groupUniversities(universities), [universities]);
  const orderedPrograms = useMemo(() => sortPrograms(programs), [programs]);
  const readyPrograms = useMemo(() => orderedPrograms.filter(isProgramSelectable), [orderedPrograms]);
  const otherPrograms = useMemo(() => orderedPrograms.filter((program) => !isProgramSelectable(program)), [orderedPrograms]);
  const readyCount = readyPrograms.length;
  // The program list of these universities did not load. The reader gives discoveryStatus "error" and the cause (#186).
  const listErrors = universities.filter((entry) => entry.status.discoveryStatus === "error");
  // Only a retry reloads the list: for the universities before the list first lands, for a lost program list after. Its texts use that noun (#220).
  // shortcut: the noun comes from the list, not from the pressed button; keep the pressed noun in state if another control reloads the list.
  const listNoun = universities.length ? "programs" : "universities";
  // The person opens and closes the panel. It also opens by itself when a roadmap is chosen or a load fails.
  const [open, setOpen] = useState(Boolean(universityId) || Boolean(error) || listErrors.length > 0);
  useEffect(() => { if (universityId || error || listErrors.length) setOpen(true); }, [universityId, error, listErrors.length]);
  const busy = loading || programsLoading || roadmapLoading;
  // A retry button goes away while its load runs, so a retry first moves focus to the status line (tabindex -1, #156).
  const statusLine = useRef<HTMLDivElement>(null);
  const errorText = useRef<HTMLSpanElement>(null);
  const universitySelect = useRef<HTMLSelectElement>(null);
  const programSelect = useRef<HTMLSelectElement>(null);
  // Set only by a retry, so a click that focuses the status line (tabindex -1) does not move focus later (review 2026-12-14 0131).
  const retrying = useRef(false);
  // "Loading…" can show too briefly to see, so a retry that fails again changes the text: the press shows (#236 U1).
  // It also gives the next step, for example on a server bug that a wait does not fix (#236 U2).
  // The flag names the load that the retry was for. Another failure, such as a list that loads with a lost program file, says "Unable":
  // its cause is new (review 2026-12-16 2152, L1). A new choice in a select is a new request, not a retry, so it clears the flag.
  const [retried, setRetried] = useState<string | null>(null);
  // One list retry reloads the program list of every university. Only a university that failed before the retry "still" fails after it,
  // and the next step shows only when one does (#258).
  const [failedBefore, setFailedBefore] = useState<string[]>([]);
  const unable = (load: string) => retried === load ? "Still unable" : "Unable";
  const later = (load: string) => retried === load ? " If this continues, try again later." : "";
  const retry = (load: string, run: () => void) => () => { retrying.current = true; setRetried(load); statusLine.current?.focus(); run(); };
  const retryList = (load: string) => retry(load, () => { setFailedBefore(listErrors.map((entry) => entry.id)); onRetryUniversities(); });
  const listLoad = `list ${listNoun}`;
  // Back goes away when it resets the selector, so it first moves focus to the University select (#156).
  const back = () => { universitySelect.current?.focus(); onReset(); };
  // When the load lands, focus moves on to the select. Not if the person moved focus.
  // When the retry fails, focus stays on the status line: its live region reads the error once, and Tab reaches the Retry button (#220).
  useLayoutEffect(() => {
    if (busy || !retrying.current) return;
    retrying.current = false;
    if (errorText.current || document.activeElement !== statusLine.current) return;
    (programSelect.current ?? universitySelect.current)?.focus();
  }, [busy]);
  // The selector is only useful when at least one university can be opened.
  // Production has no ready roadmaps (D1), so hide a control that leads nowhere.
  const hasSelectableUniversity = universities.some(isUniversitySelectable);
  const renderProgram = (program: DiscoveredProgram) => (
    <option key={program.id} value={program.id} disabled={!isProgramSelectable(program)}>
      {programDisplayName(program)} ({programStatusText(program)})
    </option>
  );

  // Keep the selector visible while loading or after a load error so the retry
  // control stays reachable; hide only once a successful load shows nothing usable.
  // shortcut: focus falls to <body> if a retry leaves no university and no error; current data cannot do this, add a focus target if it can.
  if (!loading && !error && !hasSelectableUniversity && !listErrors.length) return null;

  return (
    // A closed disclosure by default: the map stays the first thing on the page, also on a phone.
    // It opens by itself when another roadmap is open or when loading failed, so the retry stays in view.
    <details className="roadmap-selector" open={open} onToggle={(event) => setOpen(event.currentTarget.open)} aria-label="University and program prerequisite roadmaps" aria-busy={busy}>
      <summary className="roadmap-selector-heading">
        <span>
          <h2 className="roadmap-selector-title"><BookOpen size={18} aria-hidden="true" /> Other university roadmaps</h2>
          <span className="muted small-text">Look at a ready program from another university. Your plan does not change.</span>
        </span>
      </summary>
      {universityId && <p><button type="button" className="button button-secondary button-small" onClick={back}><RotateCcw size={14} aria-hidden="true" /> Back to the current program</button></p>}
      <p id="roadmap-selector-guide" className="roadmap-selector-guide">Ready programs appear first. Other discovered programs stay visible with their status but cannot open until ready.</p>
      {/* The guide explains option labels. With no university list (loading or failed), no option has one (#151). */}
      {universities.length > 0 && <div className="roadmap-status-guide" role="note" aria-label="Roadmap status guide">
        <strong>Status guide</strong>
        <span><b>Ready</b> can open</span>
        <span><b>Queued</b> waiting for crawl</span>
        <span><b>Unverified</b> needs review</span>
        <span><b>Unsupported</b> has no supported roadmap</span>
        <span><b>Unavailable</b> failed to load</span>
      </div>}
      <div className="roadmap-selector-fields">
        <label className="field-label" htmlFor="roadmap-university">University
          <select ref={universitySelect} id="roadmap-university" aria-describedby="roadmap-selector-guide" value={universityId} disabled={loading} onChange={(event) => { setRetried(null); onUniversityChange(event.target.value); }}>
            <option value="">Current program (default)</option>
            <optgroup label="United States">
              {us.map((entry) => (
                <option key={entry.id} value={entry.id} disabled={!isUniversitySelectable(entry)}>
                  {entry.university} ({universityStatusText(entry)})
                </option>
              ))}
            </optgroup>
            <optgroup label="World">
              {world.map((entry) => (
                <option key={entry.id} value={entry.id} disabled={!isUniversitySelectable(entry)}>
                  {entry.university} ({universityStatusText(entry)})
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        {universityId && (
          <label className="field-label" htmlFor="roadmap-program">Program
            <select ref={programSelect} id="roadmap-program" aria-describedby="roadmap-selector-guide" value={programId} disabled={programsLoading} onChange={(event) => { setRetried(null); onProgramChange(event.target.value); }}>
              <option value="">Choose a ready program</option>
              {readyPrograms.length ? <optgroup label={`Ready programs (${readyPrograms.length})`}>{readyPrograms.map(renderProgram)}</optgroup> : null}
              {otherPrograms.length ? <optgroup label="Other discovered programs (not ready)">{otherPrograms.map(renderProgram)}</optgroup> : null}
            </select>
          </label>
        )}
      </div>
      <StatusLine ref={statusLine} text={loading ? <span>{`Loading ${listNoun}…`}</span>
          : error ? <span ref={errorText} className="roadmap-selector-error">{`${unable(listLoad)} to load ${listNoun}: ${error}${later(listLoad)}`} <button type="button" className="text-button" onClick={retryList(listLoad)}>{`Retry loading ${listNoun}`}</button></span>
          : !universityId && listErrors.length ? <span ref={errorText} className="roadmap-selector-error">{listErrors.map((entry) => `${failedBefore.includes(entry.id) ? unable("list programs") : "Unable"} to load programs for ${entry.university}: ${entry.status.reason}`).join(" ") + (listErrors.some((entry) => failedBefore.includes(entry.id)) ? later("list programs") : "")} <button type="button" className="text-button" onClick={retryList("list programs")}>Retry loading programs</button></span>
          : !universityId ? <span className="muted">Select a university to browse its ready programs.</span>
          : programsLoading ? <span>Loading programs…</span>
          : programsError ? <span ref={errorText} className="roadmap-selector-error">{unable("programs")} to load programs: {programsError}{later("programs")} <button type="button" className="text-button" onClick={retry("programs", onRetryPrograms)}>Retry loading programs</button></span>
          : !programs.length ? <span className="muted">No programs discovered for this university yet.</span>
          : roadmapLoading ? <span>Loading roadmap…</span>
          : roadmapError ? <span ref={errorText} className="roadmap-selector-error">{unable("roadmap")} to load roadmap: {roadmapError}{later("roadmap")} <button type="button" className="text-button" onClick={retry("roadmap", onRetryRoadmap)}>Retry loading roadmap</button></span>
          : programId ? <span>Showing the selected roadmap.</span>
          : <span className="muted">{readyCount} ready program{readyCount === 1 ? "" : "s"}. Other programs are still being crawled.</span>} />
    </details>
  );
}

export function RoadmapSelector({ onRoadmapChange }: { onRoadmapChange: (roadmap: ProgramRoadmap | null) => void }) {
  const [universities, setUniversities] = useState<UniversityRoadmapSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [universityId, setUniversityId] = useState("");
  const [programs, setPrograms] = useState<DiscoveredProgram[]>([]);
  const [programsLoading, setProgramsLoading] = useState(false);
  const [programsError, setProgramsError] = useState<string | null>(null);
  const [programId, setProgramId] = useState("");
  const [roadmapLoading, setRoadmapLoading] = useState(false);
  const [roadmapError, setRoadmapError] = useState<string | null>(null);
  const requestSequence = useRef(0);
  const universityRequest = useRef<PendingRequest | null>(null);
  const programsRequest = useRef<PendingRequest | null>(null);
  const roadmapRequest = useRef<PendingRequest | null>(null);

  const beginRequest = (request: RequestRef): PendingRequest => {
    request.current?.controller.abort();
    const pending = { token: ++requestSequence.current, controller: new AbortController() };
    request.current = pending;
    return pending;
  };
  const isCurrent = (request: RequestRef, pending: PendingRequest): boolean =>
    request.current?.token === pending.token && !pending.controller.signal.aborted;
  const cancelRequest = (request: RequestRef) => {
    request.current?.controller.abort();
    request.current = null;
  };
  const cancelAll = () => {
    cancelRequest(universityRequest);
    cancelRequest(programsRequest);
    cancelRequest(roadmapRequest);
  };

  const loadUniversities = async () => {
    const pending = beginRequest(universityRequest);
    setLoading(true);
    setError(null);
    try {
      const data = await getJson<RoadmapListResponse>("/api/roadmaps", pending.controller.signal, "Universities could not be loaded.", (answer) => Array.isArray(answer.universities));
      if (!isCurrent(universityRequest, pending)) return;
      setUniversities(data.universities);
    } catch (err) {
      if (!isCurrent(universityRequest, pending) || isAbortError(err)) return;
      setError(loadErrorText(err, "Universities could not be loaded."));
    } finally {
      if (isCurrent(universityRequest, pending)) {
        universityRequest.current = null;
        setLoading(false);
      }
    }
  };

  const loadPrograms = async (id: string) => {
    const pending = beginRequest(programsRequest);
    setProgramsLoading(true);
    setProgramsError(null);
    try {
      const data = await getJson<ProgramDirectoryResponse>(`/api/roadmaps?university=${encodeURIComponent(id)}`, pending.controller.signal, "Programs could not be loaded.", (answer) => Array.isArray(answer.programs));
      if (!isCurrent(programsRequest, pending)) return;
      setPrograms(data.programs);
    } catch (err) {
      if (!isCurrent(programsRequest, pending) || isAbortError(err)) return;
      setProgramsError(loadErrorText(err, "Programs could not be loaded."));
    } finally {
      if (isCurrent(programsRequest, pending)) {
        programsRequest.current = null;
        setProgramsLoading(false);
      }
    }
  };

  const loadRoadmap = async (selectedUniversityId: string, selectedProgramId: string) => {
    const pending = beginRequest(roadmapRequest);
    setRoadmapLoading(true);
    setRoadmapError(null);
    let roadmap: ProgramRoadmap | null = null;
    try {
      const data = await getJson<ProgramRoadmap>(
        `/api/roadmaps?university=${encodeURIComponent(selectedUniversityId)}&program=${encodeURIComponent(selectedProgramId)}`,
        pending.controller.signal,
        "Roadmap could not be loaded.",
        // The map reads these lists of the whole answer (lib/roadmaps.ts).
        (answer) => Array.isArray(answer.courses) && Array.isArray(answer.programCourseCodes),
      );
      if (!isCurrent(roadmapRequest, pending)) return;
      roadmap = data;
    } catch (err) {
      if (!isCurrent(roadmapRequest, pending) || isAbortError(err)) return;
      setRoadmapError(loadErrorText(err, "Roadmap could not be loaded."));
    } finally {
      if (isCurrent(roadmapRequest, pending)) {
        roadmapRequest.current = null;
        setRoadmapLoading(false);
      }
    }
    // After the try block: an error of the parent is not a load error, so it does not get the unreadable-answer text.
    // It stays uncaught, so the browser reports it (#236 F1).
    if (roadmap) onRoadmapChange(roadmap);
  };

  useEffect(() => {
    void loadUniversities();
    return cancelAll;
  }, []);

  const selectUniversity = (id: string) => {
    cancelRequest(programsRequest);
    cancelRequest(roadmapRequest);
    setProgramsLoading(false);
    setRoadmapLoading(false);
    setUniversityId(id);
    setProgramId("");
    setPrograms([]);
    setProgramsError(null);
    setRoadmapError(null);
    onRoadmapChange(null);
    if (id) void loadPrograms(id);
  };

  const selectProgram = (id: string) => {
    const selectedUniversityId = universityId;
    cancelRequest(roadmapRequest);
    setRoadmapLoading(false);
    setProgramId(id);
    setRoadmapError(null);
    onRoadmapChange(null);
    if (id && selectedUniversityId) void loadRoadmap(selectedUniversityId, id);
  };

  const reset = () => {
    cancelRequest(programsRequest);
    cancelRequest(roadmapRequest);
    setUniversityId("");
    setProgramId("");
    setPrograms([]);
    setProgramsLoading(false);
    setProgramsError(null);
    setRoadmapLoading(false);
    setRoadmapError(null);
    onRoadmapChange(null);
  };

  return <RoadmapSelectorView
    universities={universities}
    loading={loading}
    error={error}
    universityId={universityId}
    programs={programs}
    programsLoading={programsLoading}
    programsError={programsError}
    programId={programId}
    roadmapLoading={roadmapLoading}
    roadmapError={roadmapError}
    onUniversityChange={selectUniversity}
    onProgramChange={selectProgram}
    onReset={reset}
    onRetryUniversities={() => void loadUniversities()}
    onRetryPrograms={() => { if (universityId) void loadPrograms(universityId); }}
    onRetryRoadmap={() => { if (universityId && programId) void loadRoadmap(universityId, programId); }}
  />;
}
