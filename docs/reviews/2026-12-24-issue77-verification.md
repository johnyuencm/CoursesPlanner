# Issue 77 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/tp-77`.
The branch is `claude/77-plan-export-import`. The base is `323f9a0e` (`origin/master`).
The code head is `2b3c155f`. The commit that adds this record changes only `docs/`.
This record is not an independent review.

## What changed

```mermaid
flowchart LR
  subgraph Download
    P[plan] --> S["serializePlanBackup(plan, backupCatalog(catalogKey, catalog))"]
    S --> F["file: version, catalogKey, edition, plan fields"]
  end
  subgraph Restore
    F2[file] --> R["parsePlanBackup(text, backupCatalog(catalogKey, catalog))"]
    R -- "another program, bad value, bad plan" --> X["panel: Backup could not be restored ..."]
    R -- "plan, warning" --> T["restorePlanBackup(plan, warning)"]
    T -- "warning" --> W["warning toast with Undo"]
    T -- "no warning" --> OK["plain toast with Undo"]
  end
```

- `lib/plan.ts`: `BackupCatalog`, `backupCatalog`. A backup names `catalogKey` and `edition`. `parsePlanBackup` checks both, refuses another program, and returns a warning.
- `components/app-provider.tsx`: Download passes the loaded catalog. `restorePlanBackup` takes the warning and shows it in the toast, with the warning style.
- `components/plan-backup.tsx`: Restore backup passes the program, and gives the warning to the provider.
- `docs/plan-backup.md` and `GLOSSARY.md`: the rules and the term "Catalog edition".

## Acceptance criteria

| Criterion | Proof |
|---|---|
| Export includes catalog key and edition | `tests/plan.test.ts` "a plan backup names its catalog key and catalog edition ..."; `tests/plan-backup-restore.test.ts` test 1 (Download backup); live walk step 1 |
| Import refuses a plan for another catalog key | `tests/plan.test.ts` "restore refuses a backup of another program ..."; `tests/plan-backup-restore.test.ts` test 4; live walk step 4 |
| A plan from an older edition shows the warning | `tests/plan.test.ts` "a backup of an older catalog edition ..."; `tests/plan-backup-restore.test.ts` test 2; live walk step 2 |
| Tests for round trip and the wrong-key case | `tests/plan.test.ts`: the round-trip tests now carry the key and the edition; the wrong-key test above |

## Decisions

- **Edition = catalog year.** The edition is `requirements.catalogYear`, for example `2026-2027`. The spec ties the catalog year to the edition (user story 6). The scraper and `docs/catalog-inspection.md` call `2026-2027` the catalog edition. The page shows "2026-2027 catalog".
- **The snapshot manifest stays as it is.** Its `edition` is the snapshot date (`lastUpdated`). A new crawl in the same catalog year gives no warning. `GLOSSARY.md` now says this.
- **Files from before #77 restore, with a warning.** Students can have old files. Since #69, such a file can be the plan of any program, so the toast asks the student to check it. A refusal would lock out old files.
- **No edition compare while the catalog is not loaded.** The edition of this program is then not known. The program compare still runs, also during a catalog outage.
- **The program comes first.** The plan of another program can have codes that this program does not accept, so the refusal is the useful message.
- **Trust boundary.** `catalogKey` must be two catalog ids (`SAFE_ID` in `lib/catalog.ts`) with a slash between them. `edition` must be trimmed text from 1 to 100 characters, the rule of a term name. A bad value gives "Invalid saved plan at plan.catalogKey" or "plan.edition". A refusal never shows a bad value.
- **Browser storage does not change.** The plan in `localStorage` has no key or edition. The storage key already names the program.
- **Warning style.** The toast with a warning uses the warning tone (amber, triangle icon, alert region), as the issue calls it a warning. It keeps Undo, so the student can undo at once.

## Exit codes (code head)

| Command | Exit |
|---|---|
| `npm ci` | 0 |
| `npm run typecheck` (and `npx tsc --noEmit --incremental false`) | 0 |
| `npm test` (607 tests, 607 pass; base 597) | 0 |
| `npm run build` (no SecurityFatalError) | 0 |

These are all the steps of `.github/workflows/ci.yml`. Log: `docs/reviews/2026-12-24-issue77-verify-head.log`.

## Red first

Each slice had a failing test first. See the verify log for the failure of each slice.

| Slice | Commit | Result without the code change |
|---|---|---|
| 1. A backup names its key and edition | `e2e302ff` | fail: `catalogKey` was undefined |
| 2. Refuse another program | `d9949cfa` | fail: "Missing expected exception." |
| 3. Older edition warning | `7dd45da7` | fail: the warning was null |
| 4. Old file, file with no edition | `00f18da8` | 2 fail: the note was null |
| 5. Bad key and edition values | `2ec78262` | fail: the key 42 got the refusal |
| 6. Warning toast | `5f4fa0ec` | 2 of 4 fail: no toast in the alert region |

## Mutants

Log: `docs/reviews/2026-12-24-issue77-mutant.log`. 5 of 5 mutants fail at least one test.

| Mutant | Tests that fail |
|---|---|
| M1: the program check is gone | 3 |
| M2: warn only when the edition is missing | 3 |
| M3: the toast has no warning style | 2 |
| M4: no format check of the key | 1 |
| M5: Download does not pass the catalog | 1 |

## Production runtime (`npm run build`, then `vite preview`)

Walk: `docs/reviews/2026-12-24-issue77-live-walk.cjs`. Log: `docs/reviews/2026-12-24-issue77-live-walk.log`.
Chromium 158, at 390 x 844 (touch) and 1280 x 800. 36 of 36 checks pass.

| Step | Input | Result at both sizes |
|---|---|---|
| 1 | Keyboard: Enter on Download backup | The file has the key, edition `2026-2027` and the plan |
| 2 | Keyboard: Tab, Enter on Restore backup, older edition | Warning toast, warning style, inside the viewport; plan saved |
| 3 | Pointer: tap or click Undo | The earlier plan is back |
| 4 | Pointer: backup of another program | The panel refuses it and names it; plan unchanged; no warning toast |
| 5 | Pointer: the downloaded file | Plain polite toast; no warning style |

No page errors or console errors. The server ran in its own process group and was stopped after the walk.

## Known limits

- The refusal names the catalog key of the other program, not its name. The name of another program is not loaded on this page.
- A catalog year longer than 100 characters, or with spaces at its ends, fails the edition check. All producers now write `YYYY-YYYY` (the scraper pattern and `catalogYearOf`).
- A backup can name a valid catalog key that this site does not publish, for example after a program is removed. Restore refuses it with the same message, which tells the student to open that program. Download cannot make such a file today: a program page exists only for a key in `CATALOGS` (`readProgram` in `lib/program-page.ts`).
