"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, Bookmark, Check, CircleHelp, ListChecks, RefreshCw, Search, Share2, ShieldCheck, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { primaryNav } from "@/lib/routes";
import { PERSONA_PROMPT } from "@/lib/pathway-overlay";
import { programPathways } from "@/lib/pathways";
import { useApp, useRoutes, type Notice } from "./app-provider";
import { CourseDetail, CoursePicker } from "./course-dialogs";
import { CourseTargetControl } from "./target-path";
import { ConfirmButton, OfficialLink, dateLabel } from "./ui";

const navIcons: Record<ReturnType<typeof primaryNav>[number]["label"], LucideIcon> = {
  Explore: Share2,
  Plan: ListChecks,
  Courses: BookOpen,
  Paths: Bookmark,
};

/** `university`, `program` and `shortName` come from the snapshot (server layout), so the first HTML names them. */
export function AppShell({ university, program, shortName, children }: { university: string; program: string; shortName: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const app = useApp();
  const routes = useRoutes();
  const [query, setQuery] = useState("");
  const menuRef = useRef<HTMLDetailsElement>(null);
  const { announce } = app;
  const dismissNotice = useCallback(() => announce(""), [announce]);
  // The plan menu closes on an outside click, like every other menu.
  useEffect(() => {
    const close = (event: PointerEvent) => { if (menuRef.current?.open && !menuRef.current.contains(event.target as Node)) menuRef.current.open = false; };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  const pathways = programPathways(app.catalogKey);
  const selectedTarget = pathways.find((pathway) => pathway.id === app.careerTargetId);
  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    const compact = trimmed.toUpperCase().replace(/\s+/g, "");
    const match = app.catalog?.courses.find((course) => course.code.replace(/\s/g, "") === compact);
    if (match) {
      app.openCourse(match.code);
      return;
    }
    // A new search on Courses replaces the entry, so Back does not walk through every search.
    const href = `${routes.courses}?q=${encodeURIComponent(trimmed)}`;
    if (pathname === routes.courses) router.replace(href);
    else router.push(href);
  };
  return <div className="app-shell">
    <a href="#main-content" className="skip-link">Skip to content</a>
    <aside className="sidebar">
      <Link className="brand" href={routes.explore} aria-label={`Course Map: ${university} ${program}`}><span className="brand-mark">Course Map</span><span className="brand-name">{university}</span><span className="brand-program">{program}</span></Link>
      <nav aria-label="Main navigation" className="main-nav">{primaryNav(routes).map(({ href, label }) => {
        const Icon = navIcons[label];
        return <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className={pathname === href ? "nav-link active" : "nav-link"}><Icon size={18} strokeWidth={1.8} /><span className="nav-full">{label}</span><span className="nav-short">{label}</span></Link>;
      })}</nav>
      <div className="sidebar-bottom">
        <p className="sidebar-tagline">Understand what every course unlocks.</p>
        <Link className="sidebar-status-link" href={routes.overview}>Status overview</Link>
        <Link className="sidebar-status-link" href="/">Change college or program</Link>
        <span className="sidebar-underline" aria-hidden="true" />
        <svg className="sidebar-mountains" viewBox="0 0 220 54" aria-hidden="true"><path d="M0 54 38 26 72 44 112 14 148 36 220 8v46Z" fill="currentColor" /></svg>
        <div className="local-note"><ShieldCheck size={13} /> Private by design. Saved on this device.</div>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        {/* The sidebar hides the names at 1180 px or less; this line shows them there. Phones get the short name, so it stays one line (#117). */}
        <p className="topbar-program"><span className="topbar-program-full">{[university, program].filter(Boolean).join(" · ")}</span><span className="topbar-program-short">{shortName}</span></p>
        <form className="top-search" onSubmit={submitSearch} role="search">
          <Search size={16} />
          <input aria-label="Search courses, topics, or keywords" type="search" placeholder="Search courses, topics, or keywords…" value={query} onChange={(event) => setQuery(event.target.value)} />
        </form>
        <div className="top-utilities">
          <CourseTargetControl />
          {/* A program with no pathway file has no persona to pick (#73). */}
          {pathways.length > 0 && <div className="target-control path-direction">
            <label>Become
              <select aria-label={PERSONA_PROMPT} value={app.careerTargetId ?? ""} onChange={(event) => app.setCareerTargetId(event.target.value || null)}>
                <option value="">Choose a persona</option>
                {pathways.map((pathway) => <option key={pathway.id} value={pathway.id}>{pathway.name}</option>)}
              </select>
            </label>
            <Link href={routes.paths}>{selectedTarget ? "View" : "Paths"}</Link>
          </div>}
          <details className="profile-menu" ref={menuRef} onKeyDown={(event) => { if (event.key === "Escape" && menuRef.current?.open) { menuRef.current.open = false; menuRef.current.querySelector("summary")?.focus(); } }} onClick={(event) => { if ((event.target as HTMLElement).closest(".profile-dropdown a, .profile-dropdown button:not([data-keep-open])") && menuRef.current) menuRef.current.open = false; }}>
            <summary aria-label="Local plan menu"><span className="avatar">LP</span><span>Local plan<small>This device</small></span></summary>
            <div className="profile-dropdown">
              {/* The menu closes around this button, so focus goes back to the menu button first, not to <body> (#162). */}
              {app.refreshAvailable && <button type="button" disabled={app.catalogBusy} onClick={() => { menuRef.current?.querySelector("summary")?.focus(); void app.refreshCatalog(); }}><RefreshCw size={14} className={app.catalogBusy ? "spin" : ""} />{app.catalogBusy ? "Loading…" : "Refresh catalog"}</button>}
              <Link href="/">Change college or program</Link>
              <ConfirmButton className="" confirmLabel="Reset the plan" onConfirm={app.resetPlan}>Reset local plan</ConfirmButton>
              {app.catalog && <OfficialLink href={app.catalog.requirements.officialUrl} sources={app.catalog.sources}>Official catalog</OfficialLink>}
              {app.catalog && <span className="muted">{app.catalog.requirements.catalogYear} catalog, refreshed {dateLabel(app.catalog.lastUpdated)}</span>}
            </div>
          </details>
        </div>
      </header>
      {app.storageError && <div className="global-banner warning" role="alert"><TriangleAlert size={17} /><span><strong>Changes are not being saved.</strong> {app.storageError} {app.persistence === "blocked" ? "The saved data is kept as it is. Reset the plan to replace it and turn saving back on. You can undo the reset." : "Your current work remains in this tab. Retry saving before closing it."}</span>{app.persistence === "blocked" ? <ConfirmButton className="text-button" confirmLabel="Replace the saved data" onConfirm={app.resetPlan}>Reset saved plan</ConfirmButton> : <button className="text-button" onClick={app.retrySave}>Retry save</button>}</div>}
      <main id="main-content" className="main-content"><div key={pathname} className="route-view">{children}</div></main>
      <footer className="workspace-footer"><span><CircleHelp size={14} /> Understand what every course unlocks. A planning companion, not an official degree audit.</span><span>Saved only on this device.</span></footer>
    </div>
    {app.detailCode && <CourseDetail key={app.detailCode} code={app.detailCode} />}
    {app.picker && <CoursePicker />}
    <Toast notice={app.notice} dismiss={dismissNotice} overlay={app.detailCode ?? (app.picker ? "picker" : null)} />
  </div>;
}

/**
 * The one toast. A new toast replaces the old one. A toast without an action hides after 6 s; a toast with
 * Undo stays until it is dismissed or replaced, so nobody loses Undo to a timer (WCAG 2.2.1).
 * While a modal dialog is open, everything outside it is inert, so the toast renders inside that dialog.
 */
function Toast({ notice, dismiss, overlay }: { notice: Notice | null; dismiss: () => void; overlay: string | null }) {
  const [host, setHost] = useState<Element | null>(null);
  const [paused, setPaused] = useState(false);
  const inside = useRef({ hover: false, focus: false });
  const focusNext = useRef(false);
  const dismissRef = useRef<HTMLButtonElement>(null);
  const actionRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  // Where focus was before it came into the toast. Escape and Dismiss put it back there, not on <body> (#291).
  // It is for the toasts on screen now. When no toast shows, an earlier place is out of date.
  const cameFrom = useRef<HTMLElement | null>(null);
  if (!notice) cameFrom.current = null;
  // Modal effects run before this effect, so the open dialog (also a dialog that replaced another) is in the top layer here.
  // Inside a dialog the toast sits in flow under the footer, so it never covers a dialog button.
  useEffect(() => {
    setHost(overlay ? document.querySelector("dialog.modal[open] .modal-inner") : null);
    // A move between page and dialog fires no blur or mouseleave; start from what is true now.
    inside.current = { hover: false, focus: false };
    setPaused(false);
  }, [overlay]);
  useEffect(() => {
    inside.current.focus = Boolean(rootRef.current?.contains(document.activeElement));
    setPaused(inside.current.hover || inside.current.focus);
    if (notice?.focusAction) actionRef.current?.focus();
  }, [notice?.id, notice?.focusAction]);
  useEffect(() => {
    if (!notice || notice.action || paused) return;
    const timer = window.setTimeout(dismiss, 6_000);
    return () => window.clearTimeout(timer);
  }, [notice, paused, dismiss]);
  useEffect(() => {
    // After Undo, the next toast confirms it; keep keyboard focus on that toast instead of losing it to <body>.
    // Only if focus is lost: a new Try again takes focus itself, and the user can be on other work while Try again runs (#162).
    if (focusNext.current && notice && document.activeElement === document.body) dismissRef.current?.focus();
    focusNext.current = false;
  }, [notice]);
  // When an Undo is withdrawn (a later plan change) while it has focus, keep focus in the toast.
  // Read focus during render, before the commit removes the button: Chromium fires blur on removal.
  const hasAction = Boolean(notice?.action);
  const actionHadFocus = useRef(false);
  if (!hasAction && typeof document !== "undefined" && actionRef.current && document.activeElement === actionRef.current) actionHadFocus.current = true;
  useEffect(() => {
    if (!hasAction && actionHadFocus.current) dismissRef.current?.focus();
    actionHadFocus.current = false;
  }, [hasAction]);
  // A kept toast can change its tone, and then it moves to the other live region as new buttons (#162).
  // Read focus during render, as above, and give it to the same button in the other region.
  const warning = notice?.tone === "warning";
  const shownTone = useRef({ id: notice?.id, warning });
  const movedFocus = useRef<"action" | "dismiss" | null>(null);
  if (shownTone.current.id === notice?.id && shownTone.current.warning !== warning && typeof document !== "undefined") {
    movedFocus.current = document.activeElement === actionRef.current ? "action" : document.activeElement === dismissRef.current ? "dismiss" : null;
  }
  shownTone.current = { id: notice?.id, warning };
  useEffect(() => {
    (movedFocus.current === "action" ? actionRef : movedFocus.current === "dismiss" ? dismissRef : null)?.current?.focus();
    movedFocus.current = null;
  }, [warning]);
  const sync = () => setPaused(inside.current.hover || inside.current.focus);
  // `pointer`: a click or a tap on Dismiss. It never puts focus on the heading, because that moves the user's place to the top of the page (#303).
  const close = (pointer = false) => {
    const root = rootRef.current;
    if (root?.contains(document.activeElement)) {
      const back = cameFrom.current;
      back?.focus({ preventScroll: true });
      // That place is gone, cannot take focus, or there is none: use the heading of the dialog or the page, as catalog-state does.
      // The heading scrolls into view, so its focus shows on a scrolled page (#303).
      if (!pointer && document.activeElement !== back) {
        const heading = root.closest("dialog")?.querySelector<HTMLElement>("h2") ?? document.querySelector<HTMLElement>("main h1");
        if (heading) {
          heading.tabIndex = -1;
          heading.focus();
        }
      }
    }
    dismiss();
  };
  const body = notice && <div key={notice.id} className={warning ? "toast toast-warning" : "toast"}>
    {warning ? <TriangleAlert size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
    <span>{notice.message}</span>
    {notice.action && <button ref={actionRef} type="button" className="toast-action" onClick={() => { focusNext.current = true; notice.action?.run(); }}>{notice.action.label}</button>}
    {/* A click or a tap has the click count 1 or more. A press of Enter or Space has 0, and a screen reader usually sends 0 too. */}
    <button ref={dismissRef} type="button" className="icon-button" aria-label="Dismiss notification" onClick={(event) => close(event.detail > 0)}><X size={15} /></button>
  </div>;
  // Both regions render with no notice too. A live region must exist before its text changes, or screen readers can miss the toast.
  // A warning says that something did not work, so it is an alert, as the removed refresh banner was (#162). Other toasts are polite.
  const toast = <div ref={rootRef} className="announcement"
    onMouseEnter={() => { inside.current.hover = true; sync(); }} onMouseLeave={() => { inside.current.hover = false; sync(); }}
    onFocus={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) cameFrom.current = event.relatedTarget as HTMLElement; inside.current.focus = true; sync(); }}
    // Focus left for the page, so that place is out of date. A null relatedTarget (window switch, removed control) keeps it (review 2026-12-23 0131).
    onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) cameFrom.current = null; inside.current.focus = false; sync(); }}
    // In a dialog, preventDefault keeps the dialog open: this Escape closes only the toast.
    onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); close(); } }}>
    <div role="status" aria-live="polite">{!warning && body}</div>
    <div role="alert">{warning && body}</div>
  </div>;
  return host?.isConnected ? createPortal(toast, host) : toast;
}
