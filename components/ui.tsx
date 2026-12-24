"use client";

import { createContext, isValidElement, useContext, useEffect, useId, useLayoutEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, LoaderCircle, X } from "lucide-react";
import { catalogWords } from "@/lib/catalog-words";
import { isPlaceholderCourse } from "@/lib/course-pages";
import type { Course } from "@/lib/types";
import { useApp, useRoutes } from "./app-provider";

export function PageHeading({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description: ReactNode; actions?: ReactNode }) {
  return <header className="page-heading"><div>{eyebrow && <p className="eyebrow"><span />{eyebrow}</p>}<h1>{title}</h1><p className="page-description">{description}</p></div>{actions && <div className="heading-actions">{actions}</div>}</header>;
}

const OVERLAY_KEY = "courseMapOverlay";
const overlayToken = () => (typeof window === "undefined" ? undefined : (window.history.state as Record<string, unknown> | null)?.[OVERLAY_KEY]);

/**
 * Back closes an open dialog before it leaves the page. The dialog adds one history entry.
 * A dialog that replaces another dialog (course detail -> add course) reuses that entry,
 * so Back never walks through closed dialogs. Closing with Escape, the X or the backdrop removes the entry.
 */
function useBackCloses(onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const token = `${Date.now()}-${Math.random()}`;
    const state = { ...(window.history.state as Record<string, unknown> | null), [OVERLAY_KEY]: token };
    if (overlayToken()) window.history.replaceState(state, "");
    else window.history.pushState(state, "");
    const onPop = () => { if (overlayToken() !== token) close.current(); };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // Wait one task: a dialog that opens in the same commit takes over the entry instead.
      window.setTimeout(() => { if (overlayToken() === token) window.history.back(); }, 0);
    };
  }, []);
}

export function Modal({ title, eyebrow, children, onClose, drawer = false }: { title: string; eyebrow?: string; children: ReactNode; onClose: () => void; drawer?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useBackCloses(onClose);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    dialog?.showModal();
    return () => { dialog?.close(); if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={ref} role="dialog" aria-labelledby={titleId} className={drawer ? "modal drawer" : "modal"} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className="modal-inner"><header className="modal-header"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2 id={titleId}>{title}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={20} /></button></header>{children}</div></dialog>;
}

export function Meter({ value, max, label, detail }: { value: number; max: number; label: string; detail?: string }) {
  const percent = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return <div className="meter-block"><div className="meter-caption"><span>{label}</span><strong>{value} <span>/ {max}{detail ? ` ${detail}` : ""}</span></strong></div><div className="meter-track" role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={Math.max(value, max)} aria-valuetext={`${value} of ${max}${detail ? ` ${detail}` : ""}`}><div style={{ width: `${percent}%` }} /></div></div>;
}

// The one source of the loading delay (#226): the status clock waits this long, and LoadingState gives it to the fade-in of its box.
const LOADING_DELAY = 300;
// Once the box shows, it stays at least this long, so it does not flash (#249). House rule: show after 300 ms, then keep it at least 500 ms.
const MIN_SHOW = 500;

/**
 * The clock for one wait. A load that ends first shows and says nothing (#212). The server render and the hydration read false.
 * `slow`: `waiting` stayed true for LOADING_DELAY ms, so the status of a loading state says its text. Then it stays true.
 * `shown`: the status of a loading state said its text. Only then does the view say that its content loaded.
 * One wait per mount: `slow` and `shown` never go back to false, so a second wait says its text at once.
 * `fade`: the start time of the fade-in animation of the first loading box of the wait. The box shows LOADING_DELAY ms after it.
 *   A new box of the wait uses the same start time, so it does not replay the fade-in (#238).
 * `onScreen`: the fade-in animation of the loading box on screen. `again`: the time of the last Try again, when a box shows at once (useBoxHold).
 */
export function useSlowLoad(waiting: boolean) {
  const [slow, setSlow] = useState(false);
  const [shown, setShown] = useState(false);
  // shortcut: the start time stays for the whole mount. No view waits twice in one mount now. A view that can must clear it after a wait that ended within the delay.
  const fade = useRef<CSSNumberish | null>(null);
  const onScreen = useRef<Animation | null>(null);
  const again = useRef(0);
  // The cleanup stops the timer in the commit that ends the wait, or on unmount.
  // The timer can still fire just before that commit. Then the `shown` gate keeps the status correct.
  useLayoutEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => setSlow(true), LOADING_DELAY);
    return () => window.clearTimeout(timer);
  }, [waiting]);
  return { slow, setSlow, shown, setShown, fade, onScreen, again };
}

type SlowLoad = ReturnType<typeof useSlowLoad>;

/**
 * True while the loading box of this clock has shown for less than MIN_SHOW ms (#249). The view then keeps the box, also when its content or the failure card is ready.
 * The box shows when its fade-in starts, or at once after Try again. A box that did not show yet holds nothing, so a fast load still shows nothing (#212).
 * It reads the animation, not the status clock: on a slow phone the page hydrates after the fade-in of the server HTML started.
 * A box that holds shows, so it also sets `slow`: the status then says its text, also when the status clock did not end (#331).
 */
export function useBoxHold({ onScreen, again, setSlow }: Partial<SlowLoad>) {
  const [, wake] = useReducer((count: number) => count + 1, 0);
  const start = onScreen?.current?.startTime;
  const until = typeof start === "number" ? Math.max(start + LOADING_DELAY, again?.current ?? 0) + MIN_SHOW : 0;
  const left = until - performance.now();
  // shortcut: a render that starts before the box shows cannot hold it, so the box can fade in until a long render commits ("straddle").
  // On vinext at 4x CPU, a planner straddle lasts 16-38 ms (at most 17% opacity). Upgrade if a walk shows a longer one: see docs/reviews/2026-12-23-issue249-verification.md.
  const held = left > 0 && left <= MIN_SHOW;
  // No deps: this render reads the clock and refs. React can render the view, see no state change, and drop the render.
  // It then keeps the deps of that render but runs no effect, so deps [held, until] could leave the box held with no timer (live walk, #249).
  useEffect(() => {
    if (!held) return;
    setSlow?.(true);
    // A browser drops the fraction of the delay. Round it up, or the timer can wake the view while the box is still held.
    const timer = window.setTimeout(wake, Math.ceil(until - performance.now()));
    return () => window.clearTimeout(timer);
  });
  return held;
}

/**
 * The view that waits sets this, so its loading state and its "Course map loaded." status use one clock.
 * With no view clock (a test can render the map alone), the status of the loading state stays empty, as in the server render,
 * and each loading box fades in on its own.
 */
export const SlowLoadContext = createContext<Pick<SlowLoad, "slow" | "shown" | "setShown"> & Partial<SlowLoad>>({ slow: false, shown: false, setShown: () => {} });

/**
 * `children` with JS. With no JS the catalog never loads, so a text about the load is false: `noScript` takes its place (#249).
 * The server HTML has both. A browser with JS does not show noscript content, and with no JS globals.css hides `children`.
 */
export function ScriptText({ children, noScript }: { children: ReactNode; noScript: string }) {
  return <><span className="script-only">{children}</span><noscript><span>{noScript}</span></noscript></>;
}

const LOADING_TITLE = "Loading the course map";
const LOADING_DETAIL = "Reading the official catalog and the plan saved in this browser.";

/** `title`: the heading of the box. The default names the course map, for the map and the planner board. */
export function LoadingState({ title = LOADING_TITLE }: { title?: string }) {
  const { slow, setShown, fade, onScreen } = useContext(SlowLoadContext);
  const routes = useRoutes();
  const box = useRef<HTMLDivElement>(null);
  // A box that replaces a box of the same wait continues its fade-in. It does not wait for the delay again (#238).
  // This occurs when the Explore map code replaces the box of its fallback, and after Try again.
  // The first box of the wait keeps the start that the browser gives it. Its fade-in can start only in the next frame, so read the start when the box goes.
  // The cleanup runs before React removes the box, so its animation is still there. The test DOM has no animations unless a test gives them.
  // The view reads the animation of the box on screen to keep the box at least MIN_SHOW ms (useBoxHold, #249).
  useLayoutEffect(() => {
    const [animation] = box.current?.getAnimations?.() ?? [];
    if (!animation || !fade || !onScreen) return;
    if (fade.current !== null) animation.startTime = fade.current;
    onScreen.current = animation;
    return () => {
      fade.current ??= animation.startTime;
      if (onScreen.current === animation) onScreen.current = null;
    };
  }, [fade, onScreen]);
  // The delay can end in the render that puts the content in place of this state. Then the status never says the text, and the view says nothing.
  useEffect(() => { if (slow) setShown(true); }, [slow, setShown]);
  // The text is in the server HTML, so with slow or no JS the box is not empty (#226). It shows when the fade-in starts (globals.css).
  // A load that ends first removes the box before then, so it shows nothing (#212).
  // The heading stays readable, so heading navigation finds it while the box shows (#238, WCAG 1.3.1).
  // The status says only the detail. Then the visible detail is hidden, so a screen reader reads each text once.
  const said = slow || undefined;
  // The status region is in the page, empty and silent, before its text comes, so a screen reader hears the text (#140).
  return <div ref={box} className="empty-state loading-state" style={{ animationDelay: `${LOADING_DELAY}ms` }}>
    <LoaderCircle className="spin" size={28} aria-hidden="true" />
    <h2>{title}</h2>
    <p aria-hidden={said}>{LOADING_DETAIL}</p>
    {/* With no JS the catalog never loads. This line tells why. The course index is plain HTML, so it works with no JS (#238). */}
    <noscript><p>The course map needs JavaScript. Turn on JavaScript, or use the <a className="text-link" href={routes.courses}>course index</a>.</p></noscript>
    <p className="sr-only" role="status">{slow && LOADING_DETAIL}</p>
  </div>;
}

/** The words in a node, so useQuietStatus sees when its text changes.
 *  shortcut: it reads only the children of elements, so words that a component renders by itself are not seen; give useQuietStatus plain elements. */
const wordsOf = (node: ReactNode): string =>
  typeof node === "string" || typeof node === "number" ? String(node)
    : Array.isArray(node) ? node.map(wordsOf).join("")
    : isValidElement<{ children?: ReactNode }>(node) ? wordsOf(node.props.children) : "";

/** Some screen readers read a status region that mounts with text, so the map summary spoke with "Course map loaded." (#218).
 *  The first text is plain. From its first change, the text is in a status region that was in the page, empty, so each change speaks.
 *  A Find result keeps focus in the find field, so the summary region is what names the selected course.
 *  The map changes the text in its own effects just after it lands (career target, issue 74 first course). Until the user acts, the text stays plain (review 2026-12-15 0131).
 *  The zoom readout, the find status and the full screen status use the same rule (#233).
 *  So does the status line of the roadmap selector: it mounted with "Loading universities…" (#255). Its text has elements, such as a Retry button. */
export function QuietStatus({ text, className }: { text: ReactNode; className?: string }) {
  const [plain, spoken] = useQuietStatus(text);
  return <span className={className}>{plain}<span role="status">{spoken}</span></span>;
}

/** The rule of QuietStatus, for a status with its own markup: [plain, spoken]. Show plain as text, and put spoken in a status region that is always in the page.
 *  The roadmap selector uses it, because its status region is also the focus target of a retry (#220).
 *  With `failed`, a change speaks also before the user acts: an error is news, not a quiet status (#255, user advocate review M1). */
export function useQuietStatus(text: ReactNode, failed = false): [plain: ReactNode, spoken: ReactNode] {
  const words = wordsOf(text);
  const [first, setFirst] = useState(words);
  const [userActed, setUserActed] = useState(false);
  const [changed, setChanged] = useState(false);
  // Capture on the document runs before React's own listeners, so the change that the event causes already speaks.
  // shortcut: a window capture keydown listener runs before this one, so its change as the first user event is silent; listen on window when a window shortcut changes a region (review 233 L1).
  useEffect(() => {
    if (userActed) return;
    const acted = () => setUserActed(true);
    const types = ["pointerdown", "keydown", "click", "input", "change"];
    for (const type of types) document.addEventListener(type, acted, true);
    return () => { for (const type of types) document.removeEventListener(type, acted, true); };
  }, [userActed]);
  if (!userActed && words !== first) setFirst(words);
  if ((userActed || failed) && !changed && words !== first) setChanged(true);
  // shortcut: the move into the region mounts new nodes, so focus on the old Retry button would go to body. No path does that now (a retry focuses the region first); keep the nodes in place when a change keeps the button (review 255 L2).
  return changed ? [null, text] : [text, null];
}

export function EmptyState({ icon, title, children, action, role }: { icon?: ReactNode; title: string; children: ReactNode; action?: ReactNode; role?: "alert" }) {
  return <div className="empty-state" role={role}>{icon && <div className="empty-icon">{icon}</div>}<h3>{title}</h3><p>{children}</p>{action}</div>;
}

export function creditLabel(course: Pick<Course, "credits" | "maxCredits" | "description">) {
  if (isPlaceholderCourse(course)) return "Unknown"; // the scraper gives a placeholder 0 credits, but the real value is unknown (#173)
  return course.maxCredits !== undefined && course.maxCredits !== course.credits ? `${course.credits}–${course.maxCredits}` : String(course.credits);
}

export function CreditSelect({ course, value, onChange, id }: { course: Course; value: number; onChange: (value: number) => void; id?: string }) {
  const { credits: unit, Credits } = catalogWords(useApp().catalog);
  if (course.maxCredits === undefined || course.maxCredits === course.credits) return <span className="credit-value">{creditLabel(course)} {unit}</span>;
  return <label className="credit-select" htmlFor={id}>{`${Credits} `}<select id={id} aria-label={`${Credits} for ${course.code}`} value={value} onChange={(event) => onChange(Number(event.target.value))}>{Array.from({ length: course.maxCredits - course.credits + 1 }, (_, index) => course.credits + index).map((credits) => <option key={credits} value={credits}>{credits}</option>)}</select></label>;
}

/** A link to an official page. The host must be a host of the catalog's own sources, else the text says it is unavailable. */
export function OfficialLink({ href, sources, children = "Official catalog" }: { href: string; sources?: string[]; children?: ReactNode }) {
  let safe = false;
  try {
    const url = new URL(href);
    safe = url.protocol === "https:" && (sources ?? []).some((source) => {
      try { return new URL(source).protocol === "https:" && new URL(source).hostname === url.hostname; } catch { return false; }
    });
  } catch { /* A missing source is displayed as text, never an unsafe link. */ }
  return safe ? <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">{children}<ArrowUpRight size={14} /></a> : <span className="muted">Official source unavailable</span>;
}

export function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date);
}

/**
 * A two-step button for an action that replaces the whole plan. The first press asks in place
 * (no dialog); the second press runs it. Escape or Cancel steps back. The action still gives Undo.
 */
export function ConfirmButton({ children, confirmLabel, onConfirm, className = "text-button danger-text" }: { children: ReactNode; confirmLabel: string; onConfirm: () => void; className?: string }) {
  const [armed, setArmed] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const armRef = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (armed) confirmRef.current?.focus();
    else if (refocus.current) armRef.current?.focus();
    refocus.current = false;
  }, [armed]);
  // Escape and Cancel return focus to the first button. A press or Tab outside the group only disarms.
  // (Pointer, not blur: Safari does not focus a pressed button, so a blur check would drop the confirm press.)
  const groupRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!armed) return;
    const outside = (event: PointerEvent) => { if (!groupRef.current?.contains(event.target as Node)) setArmed(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [armed]);
  const stepBack = () => { refocus.current = true; setArmed(false); };
  if (!armed) return <button ref={armRef} type="button" className={className} data-keep-open onClick={() => setArmed(true)}>{children}</button>;
  return <span ref={groupRef} className="confirm-step" role="group" aria-label={confirmLabel}
    onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); stepBack(); } }}
    onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) setArmed(false); }}>
    {/* The action's toast takes focus (focusAction), so focus is not lost when a menu closes. */}
    <button ref={confirmRef} type="button" className="button button-primary button-small" onClick={() => { setArmed(false); onConfirm(); }}>{confirmLabel}</button>
    <button type="button" className="button button-secondary button-small" data-keep-open onClick={stepBack}>Cancel</button>
  </span>;
}
