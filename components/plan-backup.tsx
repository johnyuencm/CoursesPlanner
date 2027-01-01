"use client";

import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Download, Upload } from "lucide-react";
import { backupCatalog, canRestorePlanBackup, isCatalogOutage, MAX_PLAN_BACKUP_BYTES, OtherProgramBackupError, parsePlanBackup, summarizePlan } from "@/lib/plan";
import { programRoutes } from "@/lib/routes";
import type { StudentPlan } from "@/lib/types";
import { useApp } from "./app-provider";
import { ScriptText } from "./ui";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The backup could not be read.";
}

function CurrentPlanSummary({ plan }: { plan: StudentPlan }) {
  const summary = summarizePlan(plan);
  return (
    <div className="plan-backup-summary" aria-label="Current plan summary">
      <p>
        <strong>Current plan on this device.</strong>{" "}
        {summary.termCount} term{summary.termCount === 1 ? "" : "s"},{" "}
        {summary.plannedCourseCount} planned course{summary.plannedCourseCount === 1 ? "" : "s"},{" "}
        {summary.completedCount} completed, {summary.waivedCount} waived.
      </p>
      {summary.terms.length > 0 && (
        <ul>
          {summary.terms.map((term) => (
            <li key={term.id}>
              <strong>{term.name}</strong>
              {term.courseCodes.length ? `: ${term.courseCodes.join(", ")}` : " (empty)"}
            </li>
          ))}
        </ul>
      )}
      {summary.completedCourses.length > 0 && (
        <p>Completed: {summary.completedCourses.join(", ")}</p>
      )}
      {summary.waivedCourses.length > 0 && (
        <p>Waived: {summary.waivedCourses.join(", ")}</p>
      )}
    </div>
  );
}

/**
 * `keepFocus`: the panel before this one had focus, so Download backup takes it (#147).
 * `held`: the planner keeps its loading box after the load (useBoxHold, #249). The panel then says what the box says: the catalog loads (#331).
 */
export function PlanBackup({ keepFocus = false, held = false }: { keepFocus?: boolean; held?: boolean }) {
  const { catalogKey, catalog, catalogBusy: loadBusy, exportPlanBackup, restorePlanBackup, hydrated, persistence, plan } = useApp();
  const downloadButton = useRef<HTMLButtonElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const reading = useRef(false);
  const mounted = useRef(true);
  const [isReading, setIsReading] = useState(false);
  const [message, setMessage] = useState<ReactNode>("");
  const [acknowledgedOutageRestore, setAcknowledgedOutageRestore] = useState(false);
  const catalogAvailable = !held && catalog !== null;
  const catalogBusy = held || loadBusy;
  const catalogOutage = isCatalogOutage({ hydrated, catalogAvailable, catalogBusy });
  const storageBlocked = persistence === "blocked";
  const restoreEnabled = !isReading && canRestorePlanBackup({
    hydrated,
    catalogAvailable,
    catalogBusy,
    acknowledgedOutageRestore,
  });
  // Visible text, not a title tooltip: touch and keyboard users cannot open the tooltip of a disabled button (#145).
  // One reason for each check of canRestorePlanBackup, so a disabled Restore always says why (#149). While a backup is read, the button text says so.
  const restoreReason = catalogOutage && !acknowledgedOutageRestore
    ? "Review the current plan and confirm before restoring."
    : !catalogAvailable && catalogBusy
      ? "Wait for the catalog to finish loading before restoring."
      : !hydrated
        ? "Wait for your saved plan to finish loading before restoring."
        : null;
  const restoreReasonId = useId();

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!catalogOutage) setAcknowledgedOutageRestore(false);
  }, [catalogOutage]);

  // No scroll: the student keeps the place they scrolled to, as if the old button had moved (#147).
  // A layout effect runs in the commit that removes the old panel, so no frame paints with focus on the body.
  useLayoutEffect(() => {
    if (keepFocus) downloadButton.current?.focus({ preventScroll: true });
  }, [keepFocus]);

  const exportBackup = () => {
    try {
      const download = exportPlanBackup();
      const blob = new Blob([download.body], { type: download.mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = download.filename;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setMessage(download.message);
    } catch (error) {
      // The raw error is for developers. The panel shows plain words (#352).
      console.error("The backup was not created.", error);
      setMessage(`Backup could not be created: ${errorMessage(error)}`);
    }
  };

  const importBackup = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || reading.current || !restoreEnabled) return;
    if (file.size > MAX_PLAN_BACKUP_BYTES) {
      setMessage("Backup could not be restored: the file is larger than 1 MB. Your current plan is unchanged.");
      return;
    }

    reading.current = true;
    setIsReading(true);
    try {
      const { plan: candidate, warning } = parsePlanBackup(await file.text(), backupCatalog(catalogKey, catalog));
      if (!mounted.current) return;
      // No confirm dialog: the restore toast has Undo, which puts the earlier plan back.
      if (restorePlanBackup(candidate, warning)) setMessage("");
      else setMessage("Backup could not be restored because this browser could not save it. Your current plan is unchanged.");
    } catch (error) {
      // The raw error is for developers. The panel shows plain words (#145, #352).
      console.error("The backup was not restored.", error);
      // The route of the other program needs no catalog load, so the refusal links to it (#352).
      // The link text names the program, so the link is clear also in a list of links.
      const program = error instanceof OtherProgramBackupError ? error.catalogKey : null;
      if (mounted.current) setMessage(program
        ? <>Backup could not be restored: {errorMessage(error)} <Link className="text-link" href={programRoutes(program).plan}>Open the planner of {program}</Link>, then restore the backup there. Your current plan is unchanged.</>
        : `Backup could not be restored: ${errorMessage(error)} Your current plan is unchanged.`);
    } finally {
      reading.current = false;
      if (mounted.current) setIsReading(false);
    }
  };

  return <div className={`planner-backup${catalogOutage ? " planner-backup-outage" : ""}`} aria-label="Plan backup">
    {storageBlocked && <p className="plan-backup-banner" role="status">Saving is blocked. Download saves a recovery copy of the unreadable browser data, not the empty on-screen plan.</p>}
    {catalogOutage && <>
      <CurrentPlanSummary plan={plan} />
      <label className="plan-backup-ack">
        <input type="checkbox" checked={acknowledgedOutageRestore} onChange={(event) => setAcknowledgedOutageRestore(event.target.checked)} />
        I have reviewed the current plan above and want to restore a backup over it.
      </label>
    </>}
    <div className="planner-backup-actions">
      <button ref={downloadButton} className="button button-secondary" type="button" disabled={!hydrated || isReading} onClick={exportBackup}><Download size={16} /> {storageBlocked ? "Download recovery copy" : "Download backup"}</button>
      <button
        className="button button-secondary"
        type="button"
        disabled={!restoreEnabled}
        aria-describedby={restoreReason ? restoreReasonId : undefined}
        onClick={() => fileInput.current?.click()}
      >
        <Upload size={16} /> {isReading ? "Reading backup…" : "Restore backup"}
      </button>
    </div>
    {/* key: each reason is its own line, so a new reason does not count as a moved line (layout shift, #145). */}
    {restoreReason && <p key={restoreReason} id={restoreReasonId} className="muted"><ScriptText noScript="Turn on JavaScript to download or restore a backup.">{restoreReason}</ScriptText></p>}
    <input ref={fileInput} hidden aria-label="Choose a plan backup JSON file" type="file" accept="application/json,.json" onChange={importBackup} />
    {/* Empty until Download or Restore sets a message. A live region must exist before its text changes, or screen readers can miss the text. */}
    <p className="muted" role="status">{message}</p>
  </div>;
}
