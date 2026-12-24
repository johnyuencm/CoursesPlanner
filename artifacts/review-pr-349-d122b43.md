---
reviewed_head_sha: d122b43fea96731972fa8c0cc9ec5fb63901f1ad
---

# Review: PR #349 at `d122b43f` (fixes #77, T13 plan export and import per program, with an old-edition warning)

- Head: `d122b43fea96731972fa8c0cc9ec5fb63901f1ad` (last code commit `2b3c155f`)
- Base: `master` `323f9a0e`
- Panel: tech_lead, project_manager, user_advocate, all at `d122b43f`. Full panel, because the backup file format changes and the app parses an uploaded file. No fix round (the fix-now list is empty).
- Follow-up issues (children of #60, label `ready-for-agent`):
  - #350 "One shared rule for the catalog key and catalog year in backups and catalog checks" (issue A: TL349-1, TL349-3).
  - #351 "Rename the snapshot manifest edition to snapshotDate" (issue B: TL349-2).
  - #352 "Restore backup panel: link the refusal to that program, and plain words for format errors" (PM349-2, UA349-2, UA349-3).

## Panel result

```mermaid
flowchart LR
  TL["tech_lead d122b43<br/>PASS, 3 low"] --> PM["project_manager d122b43<br/>PASS, 2 low"]
  PM --> UA["user_advocate d122b43<br/>PASS, 4 low"]
  UA --> M["merge to master"]
```

| Seat | Head | Verdict | Open items |
|------|------|---------|------------|
| tech_lead | `d122b43f` | PASS | TL349-1, TL349-3 low: #350. TL349-2 low: #351. |
| project_manager | `d122b43f` | PASS | PM349-1 low: the merge records add the `docs/JOURNAL.md` index line. PM349-2 low: #352. |
| user_advocate (final gate) | `d122b43f` | PASS | UA349-1 low: lesson in the merge journal entry. UA349-2, UA349-3 low: #352. UA349-4 low (existing): #299 item 3. |

## 1. Tech lead review (`d122b43f`)


- PR: johnyuencm/CoursesPlanner #349, "Plan backup names its program and catalog edition (#77)".
- Head: `d122b43fea96731972fa8c0cc9ec5fb63901f1ad`. Last code commit: `2b3c155f`. The two later commits change `docs/` only.
- Base: `master` at `323f9a0e`. The base is the merge base, so the branch is up to date. `git merge-tree` gives a clean tree.
- PR state at review time: open, not merged.
- Seat: tech_lead, round 1 (independent first pass).

### Verdict

**PASS.** No high finding. No medium finding. Three low findings, none fix-now.

### What I inspected

- The full diff of `lib/plan.ts`, `components/app-provider.tsx`, `components/plan-backup.tsx`, `tests/plan.test.ts`, `tests/plan-backup-restore.test.ts`, `docs/plan-backup.md`, `GLOSSARY.md`.
- The callers and helpers around the diff: `parsePlan`, `isRecord`, `fail`, `migratePlan`, `restorePlan`, `loadPlan`, `canRestorePlanBackup` (`lib/plan.ts`), `catalogCodeGrammar` (`lib/course-code.ts`), `CATALOGS` and `canonicalCatalogKey` (`lib/catalog-key.ts`), `SAFE_ID` and the `catalogYear` check (`lib/catalog.ts`), `catalogYearOf` (`lib/program-catalog.ts`), the snapshot manifest (`lib/snapshot-manifest.ts`), the program layout (`app/[universityId]/[programId]/layout.tsx`), the `announce` tone logic (`components/app-provider.tsx`).
- Issue #77 and its comment, the PRD #60 (user stories 6, 29, 30 and the manifest note), the PR body, the PR comment.
- `AGENTS.md`, `CLAUDE.md`, `GLOSSARY.md`, `.github/workflows/ci.yml`, the records under `docs/reviews/2026-12-24-issue77-*` and the journal entry.

### Re-runs (worktree, read-only)

| Step | Command | Exit | Result |
|---|---|---|---|
| Typecheck | `npm run typecheck` | 0 | no errors |
| Changed tests | `npx tsx --test tests/plan.test.ts tests/plan-backup-restore.test.ts` | 0 | 46 tests, 46 pass, 0 fail |
| Clean tree | `git status --porcelain` | n/a | empty before and after |

I did not run the full suite or the build (the brief says so).

### Own mutants (scratch copy, not the worktree)

Each mutant changes one line of `lib/plan.ts` in a copy. The copy uses the worktree `node_modules` by a link.

| Id | Mutation | Result |
|---|---|---|
| MA | `if (backupKey !== undefined)` becomes `if (typeof backupKey === "string")`. A `catalogKey` of `null` or `42` then reads as an old file. | caught: 1 fail ("restore checks the catalog key and the edition ...") |
| MB | `!catalog.edition \|\|` removed. The edition compare then runs while the catalog is not loaded. | caught: 2 fail (older edition test, no-edition test) |
| MC | `edition.length > MAX_TEXT_LENGTH` removed. | caught: 1 fail ("restore checks the catalog key and the edition ...") |

The tests pin behavior, not only call shape. They assert the exact messages, the toast region, the plan object identity on refusal, and the plan after Undo.

### Schema

```mermaid
flowchart LR
  subgraph "file, version 1"
    V[version: 1] --- K["catalogKey (new, optional on read)"] --- E["edition (new, optional)"] --- P[plan fields]
  end
  New[this app] -- reads --> Old["old file: no catalogKey"] --> W1["restore + warning"]
  OldApp[app before #77] -- reads --> NewFile["new file"] --> I["parsePlan ignores extra keys: restore, no warning"]
```

- Backward compatible: a file with no `catalogKey` restores with a warning. Proof: `tests/plan.test.ts` "a backup file from before #77 ...", `tests/plan-backup-restore.test.ts` test 3.
- Forward safe: `parsePlan` (`lib/plan.ts:651-686`) reads only known fields and does not reject extra keys. An app from before #77 restores a new file as before. The version stays `1`, so no older app refuses it.
- Export always writes `catalogKey`. It writes `edition` only when the catalog is loaded (`lib/plan.ts:727-729`). This is documented.
- One place documents the format: `docs/plan-backup.md`, section "Program and catalog edition (#77)". `GLOSSARY.md` defines the term.
- Browser storage does not change. `restorePlan` stores `parsePlan(candidate)`, which has no `catalogKey` or `edition`.
- Export and restore now use the grammar of the program (`catalogCodeGrammar(null, catalog.key)`), like `savePlan`, `restorePlan` and `loadPlan` (`lib/plan.ts:840,844,864`). Before, the backup used the default grammar. Today all five programs use the same adapter, so the result is the same.

### Trust boundary (security call)

The uploaded file is untrusted. I checked each step.

- Size: `components/plan-backup.tsx:113` refuses `file.size > MAX_PLAN_BACKUP_BYTES` before `file.text()`. `parsePlanBackup` checks the UTF-8 size again before `JSON.parse`.
- `catalogKey`: must be a string that matches `CATALOG_KEY` (`lib/plan.ts:28`), else `fail("plan.catalogKey", ...)`. It is compared by exact string with the provider key. The provider key comes from static params and is canonical (`app/[universityId]/[programId]/layout.tsx`).
- `edition`: must be trimmed text of 1 to 100 characters, else `fail("plan.edition", ...)`. It is used only in the toast text.
- Prototype keys: `JSON.parse` makes `__proto__` an own key, not a prototype. The destructure reads own keys of a plain record. Every `completedCredits` key must pass the course-code grammar before it is assigned. No prototype write is possible.
- Other programs: the restore writes only `planStorageKey(catalogKey)` of the current provider. A file cannot name a storage key. A file of another program is refused before `parsePlan`.
- Markup: the toast and the panel render the message as React text. `components/` has no `dangerouslySetInnerHTML`. The key in the refusal passed the regex.

**Security call: no security finding.** The only free text from the file is `edition` (at most 100 characters). It shows as plain text in the student's own toast. Bidi or control characters can change how that line looks, but only for the student who chose the file.

### Correctness of each branch

| Branch | Code | Test |
|---|---|---|
| bad `catalogKey` | `lib/plan.ts:817-818` | `tests/plan.test.ts` "restore checks the catalog key ..." (14 bad values, longest valid key) |
| another program, plan unchanged | `lib/plan.ts:819` | unit test, UI test 4 (`assert.equal` same object, no toast) |
| no `catalogKey` (old file) | `lib/plan.ts:825-826` | unit test (3 programs), UI test 3 |
| bad `edition` | `lib/plan.ts:821-823` | unit test (9 bad values, 100-character edge) |
| same edition | `lib/plan.ts:827` | unit test, UI test 1 (download then restore) |
| catalog not loaded | `lib/plan.ts:827` | unit tests (older file, no-edition file) |
| other edition | `lib/plan.ts:829` | unit test, UI test 2 |
| no edition | `lib/plan.ts:828` | unit test |
| Undo | `components/app-provider.tsx:449`, `restoreSnapshot` unchanged | UI test 2 (`deepEqual` with the plan before) |

- The "catalog not loaded" path is reachable only in an outage, after the student acknowledges it (`canRestorePlanBackup`, `lib/plan.ts:791-800`). The program check still runs there.
- The provider is keyed by catalog key (`layout.tsx`), so `catalog` and `catalogKey` cannot belong to two programs in one render.
- `restorePlanBackup` reads `snapshotRef.current` when it runs, after the file read. Undo gives back the plan that the restore replaced.
- Normalization: none, by design. The key must be exact lowercase. A key with spaces or capitals gets the format error. The edition compare is exact. A different spelling only gives a warning, never a refusal.
- The warning shows for any other edition, older or newer. The text is neutral ("This backup was made for the X catalog"). This meets the criterion "a plan from an older edition shows the warning".
- All five keys in `CATALOGS` match `CATALOG_KEY` (checked by script). So each program can restore its own download.

### Findings

#### TL349-1 (low): a bad catalog year makes a backup that this app refuses

- Where: `lib/plan.ts:724` (export takes `requirements.catalogYear` as it is), `lib/plan.ts:821-823` (restore requires trimmed text of 1 to 100 characters), `lib/catalog.ts:241` (the catalog check only requires a string).
- Reason: a catalog year with outer spaces or over 100 characters gives a download that the same program refuses with "Invalid saved plan at plan.edition". No producer writes that today (`data/catalog.json` has `2026-2027`, `catalogYearOf` writes `YYYY-YYYY`). The PR body names it as a known limit.
- Fix-now: no. Follow-up: a new issue, to make the export and the catalog check use one rule for the catalog year.

#### TL349-2 (low): the word "edition" has two meanings in the code

- Where: `lib/snapshot-manifest.ts:18,50,68` (manifest `edition` = snapshot `lastUpdated`), `docs/deploy.md:93`, and the new backup `edition` (catalog year).
- Reason: the same word names two different values. `GLOSSARY.md` records the difference, so this is a code health cost, not a bug.
- Fix-now: no. Follow-up: a new issue, to rename the manifest field (for example `snapshotDate`).

#### TL349-3 (low): the catalog key rule is a copy of SAFE_ID

- Where: `lib/plan.ts:27-28` copies `SAFE_ID` from `lib/catalog.ts:23`.
- Reason: if `SAFE_ID` changes, export can write a key that restore refuses. No test ties each `CATALOGS` key to `CATALOG_KEY`. Today all five keys match. The copy avoids an import of `lib/catalog.ts` into client code, so it is a fair trade.
- Fix-now: no. Follow-up: optional, in the TL349-1 issue.

### Operations

- Rollback: a revert is safe. Files from this PR restore in the old code (extra keys ignored). Storage did not change.
- Performance: one regex and one compare per restore. No change.
- Observability: errors show in the panel; warnings show in the toast. No new logs needed.

### Records and rules

- No scratch path, home path, secret or email in the committed records (`grep` of the record files). The live walk script defaults to `/opt/node-tools/node_modules/playwright`, like 4 earlier `docs/reviews/*.cjs` scripts, and takes `PLAYWRIGHT` from the environment.
- The record names follow the earlier `docs/reviews/2026-12-2x-issueNNN-*` style.
- The PR does not touch generated files or `docs/tickets/**`.
- `AGENTS.md` "Verify on the production runtime": met by the live walk on `vite preview` (workerd), per the record.
- No rule break found.

## 2. Project manager review (`d122b43f`)


- PR: johnyuencm/CoursesPlanner #349, "Plan backup names its program and catalog edition (#77)".
- Head: `d122b43fea96731972fa8c0cc9ec5fb63901f1ad`. Last code commit: `2b3c155f`. Later commits change `docs/` only.
- Base: `master` at `323f9a0e`. `git merge-tree --write-tree origin/master HEAD`: clean (re-checked).
- PR state at review time: open, not merged (`gh api repos/johnyuencm/CoursesPlanner/pulls/349`).
- Seat: project_manager. Debate turn with tech_lead: this file.

### Verdict

**PASS.** No high finding. No medium finding. No fix-now item.

```mermaid
flowchart LR
  AC1["AC1 export key+edition, refuse other key"] --> M1[met]
  AC2["AC2 older edition warning"] --> M2[met]
  AC3["AC3 tests: round trip, wrong key"] --> M3[met]
  M1 & M2 & M3 --> C["'Fixes #77' is honest"]
```

### My re-runs (worktree, read-only)

| Step | Command | Exit | Result |
|---|---|---|---|
| Full suite | `npm test` | 0 | 607 tests, 607 pass, 0 fail (matches the PR body) |
| Walk log | `grep -c '^PASS' docs/reviews/2026-12-24-issue77-live-walk.log` | 0 | 36 (matches 36 of 36) |
| Mutant log | headers `M1`..`M5` in `docs/reviews/2026-12-24-issue77-mutant.log` | n/a | 5 mutants, each with at least 1 fail (matches) |
| Private paths | `grep -E '/home/\|/tmp/\|/root/'` on the #77 records and journal entry | 1 | no hit |
| Clean tree | `git status --porcelain` | n/a | empty before and after |

### Per-criterion map (issue #77)

| # | Criterion (quoted) | Status | Evidence |
|---|---|---|---|
| 1a | "Export includes catalog key and edition" | met | `lib/plan.ts` `serializePlanBackup` writes `catalogKey` and `edition` (diff hunk at `:727-729`); `components/app-provider.tsx:435` passes `backupCatalog(catalogKey, catalog)`; test `tests/plan.test.ts` "a plan backup names its catalog key and catalog edition ..."; UI test 1 in `tests/plan-backup-restore.test.ts:68`; walk log step 1 (`edition 2026-2027`). |
| 1b | "import refuses a plan for another catalog key" | met | `lib/plan.ts:819` throws before `parsePlan`; unit test "restore refuses a backup of another program ..."; UI test `tests/plan-backup-restore.test.ts:109` (plan object unchanged, no toast); walk log step 4. A file with no key restores with a warning (call (b) below). That is not "a plan for another catalog key", because the file names no key. |
| 2 | "A plan from an older edition shows the warning." | met | `lib/plan.ts:827-829`; unit test "a backup of an older catalog edition ..."; UI test `tests/plan-backup-restore.test.ts:87` (warning tone, Undo kept, Undo restores); walk log step 2 at both sizes. The warning also shows for a newer edition. The text is neutral, so this is a superset, not a fork. |
| 3 | "Tests for round trip and the wrong-key case." | met | Round trip: `tests/plan.test.ts:190` (now with key and edition) and UI test 1 (real Download, then restore, no warning). Wrong key: unit test plus UI test 4. No test was deleted; the old calls only gained the `BACKUP` argument. |

PRD #60 links: user story 29 (export and import per program) and story 30 (warning for an older edition). Both are covered. Story 6 ties "catalog year" to "edition", which supports call (a).

### Stance on each tech_lead finding

| Id | Stance | Reason |
|---|---|---|
| TL349-1 (low) | agree, low, not fix-now | Real gap between `lib/plan.ts:724` (export copies the year) and `:821-823` (restore requires trimmed text, 1 to 100). No producer writes a bad year today (`YYYY-YYYY` only). The PR body names it as a known limit. |
| TL349-2 (low) | agree, low, not fix-now | Two meanings of "edition" is a naming cost, not a bug. `GLOSSARY.md` records the difference with an `_Avoid_` line. A rename touches the build manifest and the Worker, which is outside #77. |
| TL349-3 (low) | agree, low, not fix-now | All five `CATALOGS` keys match `CATALOG_KEY` today. The copy avoids a `lib/catalog.ts` import into client code. A test that ties each `CATALOGS` key to the rule is cheap and belongs with TL349-1. |

Follow-up split: **two new issues**, not one.

- Issue A, "One shared rule for the catalog key and catalog year in backups and catalog checks": TL349-1 (export and `lib/catalog.ts:241` use the same year rule as restore) and TL349-3 (a test that each `CATALOGS` key passes `CATALOG_KEY`, or one shared constant). Both are validation in `lib/`, one small PR.
- Issue B, "Rename the snapshot manifest `edition` to `snapshotDate`": TL349-2 (`lib/snapshot-manifest.ts:18,50,68`, `docs/deploy.md:93`, `GLOSSARY.md` `_Avoid_` line). It changes a build output that the Worker reads, so it needs its own rollout check. Keeping it apart stops issue A from growing a deploy risk.

### Implementer calls (panel decision)

- **(a) edition = `requirements.catalogYear`, not the snapshot date: accept.** Story 30 says "older catalog edition ... some rules may have changed". Rules change per catalog year. The snapshot date changes on each crawl, so it would warn on every re-crawl with no rule change. That noise teaches students to ignore the warning. The cost: a rule change inside one catalog year gives no warning. That is rare, and the page already shows the catalog year.
- **(b) a file with no `catalogKey` restores with a warning, not a refusal: accept.** Every backup made before this PR has no key. A refusal would lock students out of their own files, which is data loss from their view. The warning tells them to check the program, and the toast keeps Undo. Since #69, the old file can be from any program, so the warning text is correct.

### Known limit: refusal names the key, not the program name

**Acceptable; not fix-now inside #77.** The key reads as `northeastern/cybersecurity-ms-429a5fa183`. A student can see the university and "cybersecurity-ms" in it, and the plan stays unchanged. The display name needs the other catalog loaded (`programName` in `lib/program-page.ts:19` reads a loaded `Catalog`), so a name fix is not a one-line change. No acceptance criterion asks for the name. See PM349-2 for a cheap later improvement.

### Own findings

| Id | Severity | Where | Finding | Fix-now |
|---|---|---|---|---|
| PM349-1 | low | `docs/JOURNAL.md` (not in diff); `docs/journal/entries/2026-12-24-issue77-plan-backup-program.md` | The new journal entry is not listed in the index `docs/JOURNAL.md`. This matches precedent: for #331, `841646a7` added only the entry, and the run-records commit `a0f3da3c` added the index line later. | no. The run-records or merge-records commit adds the index line, as for #331. |
| PM349-2 | low | `lib/plan.ts:819` | The refusal text says "Open that program" but gives no route. The catalog key is the route prefix (`/<key>/planner`), so a link or a route in the text is cheap and needs no catalog load. | no. Optional follow-up for the user_advocate seat to accept or drop: new issue "Restore refusal of another program links to that program". |

### Scope honesty and records

- No TODO, no mock in product code, no deleted test, no gold-plating. The docs edit in `docs/plan-backup.md` also corrects an old sentence about a confirm step that no longer exists. That is in scope: it is the same paragraph and it was wrong.
- PR body vs records: accurate. 607/607 (re-run by me), 5 mutants, walk 36/36, red-first per slice. Known limits in the body match the verification record.
- Records location: **not a problem.** `artifacts/` holds panel reviews (for example `artifacts/review-pr-343-bfe942f.md`). `docs/reviews/2026-12-2x-issueNNN-*` holds implementer verification, mutant and walk records (precedent: #258, #303, #304, #316, #331). This PR follows the second pattern. The panel reviews for #349 go to `artifacts/` at merge time.
- Journal entry: **allowed.** This repo's `AGENTS.md` has no rule against fragments in `docs/journal/entries/`. `docs/README.md:15-17` names that folder, and 88 entries exist. The "do not hand-edit generated docs" rule belongs to another repository (TravelBuddy-Pro), not this one.
- Generated files and `docs/tickets/**`: not touched.

### Trade-offs and risk

| Deferred item | Named where |
|---|---|
| Bad catalog year gives a backup that restore refuses | PR body "Known limits"; issue A |
| "edition" has two meanings | `GLOSSARY.md`; issue B |
| Program name not in the refusal | PR body "Known limits"; PM349-2 |
| No edition compare while the catalog is not loaded | PR body "Decisions"; `docs/plan-backup.md` |

- Rollback: safe. An older app ignores the extra keys, and browser storage did not change.
- Risk of a wrong-program restore from an old file: mitigated by the warning tone and Undo.

### Fix-now list

None.

### Follow-ups

1. New issue A: "One shared rule for the catalog key and catalog year in backups and catalog checks" (TL349-1, TL349-3).
2. New issue B: "Rename the snapshot manifest `edition` to `snapshotDate`" (TL349-2).
3. Optional, user_advocate decides: "Restore refusal of another program links to that program" (PM349-2).
4. Merge or run records: add the #77 line to `docs/JOURNAL.md` (PM349-1).

## 3. User advocate review and final gate (`d122b43f`)


- PR: johnyuencm/CoursesPlanner #349, "Plan backup names its program and catalog edition (#77)".
- Head: `d122b43fea96731972fa8c0cc9ec5fb63901f1ad`. Last code commit: `2b3c155f`.
- Base: `master` at `323f9a0e`. PR state at review time: open, not merged, mergeable.
- Seat: user_advocate (last seat). Earlier seats: tech_lead PASS, project_manager PASS, empty fix-now lists.

### Verdict

**PASS.** No high finding. No medium finding. Four low findings, none fix-now.

The change does the job for the student. A backup restores on its own program with the plain toast. A backup of another program is refused, and the plan stays. An old file and another catalog year restore with a warning in the alert region, and Undo puts the exact earlier plan back.

```mermaid
flowchart LR
  F[Student picks a file] --> P{parsePlanBackup}
  P -- broken / bad field --> E["panel: could not be restored ... plan is unchanged"]
  P -- other catalogKey --> R["panel: another program (key). Open that program ..."]
  P -- no catalogKey --> W1["alert toast: does not name its program ... + Undo"]
  P -- other edition --> W2["alert toast: made for the X catalog ... + Undo"]
  P -- same key + edition --> OK["status toast: Backup restored ... + Undo"]
  W1 & W2 & OK -- Undo --> U["status toast: Restore undone. Your earlier plan is back."]
```

### Live check (production runtime)

Setup: scratch copy of the head (`git archive d122b43`), `npm ci` exit 0, `npm run build` exit 0, `npx vite preview --port 4391 --strictPort` (workerd). Chromium 158.0.8127.88, headless. The server ran in its own process group. I stopped the group after the walks. The port was free after.

#### Repo walk (`docs/reviews/2026-12-24-issue77-live-walk.cjs`)

| Run | Exit | Result |
|---|---|---|
| As committed, run 1 | 2 | 22 PASS, then `page.waitForEvent: Timeout 30000ms exceeded while waiting for event "filechooser"` (wide, step 2) |
| As committed, run 2 | 2 | 4 PASS, same timeout (narrow, step 2) |
| Copy with `page.on('filechooser', () => {})` after `newPage()`, run 1 | 0 | 36 PASS, 0 FAIL |
| Same copy, run 2 | 0 | 36 PASS, 0 FAIL |

Cause: a script race, not a product bug (UA349-1). Playwright turns on file chooser interception only when a listener exists. The keyboard press is fast, so the click can come first. My probe 2 proves that the product works: with interception on before the press, Enter and Space on Restore backup open the file chooser 16 of 16 times (390 and 1280 px). The input click had user activation each time.

#### Own probe (Playwright, 390 x 844 touch and 1280 x 800)

| Case | 390 px | 1280 px | Evidence |
|---|---|---|---|
| Download, then restore on the same program | PASS | PASS | repo walk copy: plain status toast, no warning style |
| Old file, no `catalogKey` | PASS | PASS | alert region, text "Backup restored and saved on this device. This backup does not name its program or catalog edition. Check that the plan is for this program.", Undo present, toast in viewport |
| Other catalog year | PASS | PASS | repo walk copy: alert region, warning style, Undo |
| Undo restores the exact earlier plan (keyboard Enter on Undo) | PASS | PASS | stored plan deep-equals the seeded plan; toast "Restore undone. Your earlier plan is back." (status region) |
| Focus after keyboard Undo | PASS | PASS | `BUTTON "Dismiss notification"`, not BODY |
| Focus after restore by pointer | PASS | PASS | `BUTTON "Restore backup"` (also 1.5 s after refused files) |
| Another program | PASS | PASS | panel: "Backup could not be restored: This backup is for another program (northeastern/cybersecurity-ms-429a5fa183). Open that program, then restore the backup there. Your current plan is unchanged." Plan unchanged, no toast |
| Follow the refusal: restore the same file on that program | PASS | PASS | plain status toast on `/northeastern/cybersecurity-ms-429a5fa183/planner` |
| Broken JSON | PASS | PASS | "Backup could not be restored: Plan backup must be valid JSON. Your current plan is unchanged." |
| Bad `catalogKey` format, bad `edition`, not a plan, unknown program key | PASS (plan unchanged, no toast) | PASS | texts quoted under UA349-2 and UA349-3 |
| Warning toast contrast | 6.93:1 | 6.93:1 | `rgb(116, 73, 13)` on `rgb(251, 241, 221)`; icon plus text, not color alone |
| Panel message contrast | 4.79:1 | 4.79:1 | `rgb(100, 109, 123)` on `rgb(244, 245, 247)`, 12 px |
| Page errors and console errors | none | none | probe 1 |
| Dark mode | n/a | n/a | the app sets `color-scheme: light` only (`app/globals.css`); no dark theme to test |

Scratch logs are not committed.

### Stress walk (`designing-ux-mechanics/stress-walk.mjs`)

Config: home `/northeastern/computer-science-mscs-sea-8b0d00dbda` (ready: `main h1` "Overview"); screen: the planner by the Plan link (ready `.planner-backup`); list: the planner catalog load (`/api/catalog`, 2.5 s delay). The "empty" selector is an enabled Restore backup button, because a Restore that is on before the catalog loads is the false state for this panel. Restore and Download send no request, so the script has no send to drive. A1 and A2 are manual below.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Planner backup panel | PASS | 1 press(es) |
| D1 | No empty state before the first answer | Planner catalog load (Restore must not be on before the catalog) | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Planner catalog load (Restore must not be on before the catalog) | PASS | CLS 0.004 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

4 PASS, 0 FAIL. Exit 0.

### Checklist (manual items)

| # | Result | Reason |
|---|---|---|
| N1 | NOT TESTED | the change adds no screen; the planner route did not change |
| N3 | PASS | a restore adds no history entry (stress walk N2: 1 press from the planner to home) |
| N4 | NOT TESTED | no deep link in the change |
| N5 | NOT TESTED | no navigation in the change |
| N6 | PASS | the refusal route `/<key>/planner` opens the other program directly (probe 1) |
| L2 | PASS | the toast closes by Escape and by Dismiss; no new layer |
| L3 | PASS | no layer opens; focus stays on Restore backup after the file chooser, and on Dismiss after Undo |
| L4 | PASS | no confirm dialog; Undo replaces it (`components/plan-backup.tsx:123`) |
| D2 | NOT TESTED | no cached list in the change |
| D3 | PASS | M1 CLS 0.004 |
| D4 | PASS | every refused file gives an in-place panel message that says the plan is unchanged; wording of two messages is UA349-2 |
| D5 | NOT TESTED | offline restore is the outage path of #149, not changed here |
| A1 | PASS | the toast shows inside 600 ms after the file is chosen; the button shows "Reading backup…" while it reads |
| A2 | PASS | single-flight: `reading.current` guard (`components/plan-backup.tsx:113-118`), not changed here |
| A3 | PASS | a refused file keeps the plan (stored plan deep-equal, all refused cases) |
| A4 | n/a | no optimistic step |
| A5 | NOT TESTED | the `mounted.current` guard exists; I did not leave mid-read |
| A6 | PASS | restore is reversible by Undo, so a plain press is right |
| M2-M5 | NOT TESTED | no live data or motion in the change |

### Shneiderman rules

| Rule | Note |
|---|---|
| Consistency | The warning uses the existing warning toast (icon, amber, alert region). The refusal uses the existing panel message. Same words as the rest: "Backup could not be restored ... Your current plan is unchanged." |
| Shortcuts | No new shortcut needed. Undo needs 15 to 18 Shift+Tab presses from Restore backup (UA349-4, existing). |
| Informative feedback | Each outcome has its own text, and the warning names both catalog years. |
| Closure | Each restore ends in a toast or a panel message. |
| Simple error handling | A refusal changes nothing and says so. Two format errors use code words (UA349-2). |
| Easy reversal | Undo on every restore toast, plain or warning; Undo gives back the exact plan. |
| Internal locus of control | No confirm dialog, no automatic switch to the other program. The student decides. |
| Short-term memory load | The refusal names the key, which the student must find in the program picker (UA349-3). |
| Clarity and hierarchy | The warning stands out. The refusal is small muted text (12 px, 4.79:1), the same style as every panel message. |
| Accessibility | Warning in `role="alert"`, plain result in `role="status" aria-live="polite"`, icon plus text, contrast passes, keyboard path works (probe 2). |

### Findings

#### UA349-1 (low): the committed live walk script fails by a race

- Evidence: `docs/reviews/2026-12-24-issue77-live-walk.cjs:75` waits for `filechooser` and presses Enter in one `Promise.all`. Two runs on the head: exit 2, timeout at step 2. With one `page.on('filechooser', () => {})` after `newPage()`: 36/36 twice.
- Impact: none on students. The product keyboard path works 16/16. A future re-run of this record can fail for no product reason.
- Fix-now: no. It is a record script, not product code. The merge journal entry notes the lesson for later walk scripts.

#### UA349-2 (low): two format errors use code words

- Evidence (live text):
  - `Backup could not be restored: Invalid saved plan at plan.catalogKey: expected a catalog key such as "northeastern/computer-science-mscs-sea-8b0d00dbda" Your current plan is unchanged.`
  - `Backup could not be restored: Invalid saved plan at plan.edition: expected trimmed text from 1 to 100 characters Your current plan is unchanged.`
- Impact: a student sees "plan.catalogKey" and no step to recover (for example "download a new backup"). The sentence also has no period before "Your current plan is unchanged." Only a hand-edited or damaged file gets these. The existing `plan.version` error has the same style, so this is consistent with the app.
- Fix-now: no. Follow-up #352.

#### UA349-3 (low): the refusal gives no direct way to the other program

- Evidence: `lib/plan.ts:819`. The panel text has no link (probe 1: `refusal has a link: false`). The key is the route `/<key>/planner`, and that route works (probe 1). A key with no program (`nowhere/none`) gets the same "Open that program" text, which the student cannot do.
- Impact: the student must map `northeastern/cybersecurity-ms-429a5fa183` to a name in "Change college or program". The plan is safe in all cases.
- Fix-now: no. I accept PM349-2 as a follow-up in #352.

#### UA349-4 (low, existing): Undo is far away for keyboard users

- Evidence: probe 2. From Restore backup, Tab does not reach Undo in 60 presses (99 to 102 controls on the page). Shift+Tab reaches it in 15 (390 px) and 18 (1280 px).
- Impact: Undo is the only way back from a restore of the wrong program's old file. A screen reader user hears the alert, but must search for Undo. This is the toast design of #162, not new in #77.
- Fix-now: no. Out of #77 scope. Noted in #352.

### Problem solved?

Yes. The job was: back up, restore later on the same program, never load another program's plan by mistake, and understand an old or other-year file. The live run shows each step. The one open risk is an old file of another program: it restores with a warning, by the accepted panel call (b), and Undo takes it back.
