---
reviewed_head_sha: 79e79b53e1493965e7401c2640ac7c42401b90e2
---

# Review: PR #348 at `79e79b53` (review fix L2: take map code that lands before the effect)

- Head: `79e79b53e1493965e7401c2640ac7c42401b90e2` (last code commit `dd9e2d5c`)
- Base: `master` `41acba80` (merge base `323f9a0e`)
- Panel: 2 seats. Seat 1: tech_lead + project_manager. Seat 2: user_advocate (final gate). Both at `79e79b53`.
- Source finding: L2 of `artifacts/reviews/2026-12-24-1340-past-commits-review.md` (PR #347, stays open). PR #348 closes no issue.
- One fix round, by the loop lead, on the PR body only (TP348-1). No fix commit.
- Follow-ups:
  - TP348-2 (low): comment 8042307631 on open issue #340 (Explore map tests).
  - TP348-3 (low): the merge records add the `docs/JOURNAL.md` index lines for the two entries of this PR and the merge run. Older missing lines stay with #353.
  - TP348-4 (low): the merge-run record corrects the CI line. The PR log is not edited.

## Panel result

```mermaid
flowchart LR
  TP["tech_lead + project_manager 79e79b5<br/>PASS, 1 medium, 3 low"] --> FX["fix round: PR body only"]
  FX --> UA["user_advocate 79e79b5<br/>PASS, no finding"]
  UA --> M["merge to master"]
```

| Seat | Head | Verdict | Open items |
|------|------|---------|------------|
| tech_lead + project_manager | `79e79b53` | PASS | TP348-1 medium: closed by the PR body fix (user_advocate strict check: met). TP348-2 low: #340. TP348-3 low: merge records, #353. TP348-4 low: merge-run record. |
| user_advocate (final gate) | `79e79b53` | PASS | None. |

## 1 and 2. Tech lead and project manager review (`79e79b53`)


- PR: johnyuencm/CoursesPlanner #348, "fix(review): past-commit findings (2026-12-24 1340)". State: open, not merged.
- Pinned head: `79e79b53e1493965e7401c2640ac7c42401b90e2`. Worktree HEAD matches. Base: `master` at `41acba80`.
- Merge base: `323f9a0e`. `git merge-tree --write-tree origin/master HEAD`: exit 0, tree `f928e85f`, no conflict.
- Seat: 2-seat panel, seat 1 of 2 (tech_lead + project_manager). Round 1.

### Verdict

**PASS.** The product change is correct for every load order that I checked. No high finding.
One medium finding (TP348-1) is a stale PR body. Fix it before the merge.

### What I checked

```
order of events                         initializer   effect                      result
code lands before first render          {view}        prev ?? -> same object      map, 1 commit
code lands between render and effect    null          setLoaded({view})           map (L2 fix)
code lands after effect, view mounted   null          import -> setLoaded         map
code lands after unmount                null          mounted=false, mapView set  remount: map in 1st render
Activity hide during import, then show  null (kept)   re-run: mapView set -> set  map (L2 fix)
StrictMode double effect                null          2 imports, 2nd sets state   map
```

- `components/explore-workspace.tsx:22-43` (whole hook, at head).
- Stale view: `mapView` is set once per tab to the same module export. A non-null `previous` can only be
  `{ view }` with the same identity, or `{ error }`. So `previous ?? { view }` cannot keep a stale view.
- `{ error }` with `mapView` set: the component already threw to the error boundary. Behavior is the same as before the PR.
- Unmounted component: the new branch runs inside the effect, so the view is mounted. The import branch keeps its `mounted` guard.
- Render-once claim: the functional update returns the same object, so React bails out. The `Profiler` assertion proves it.
- Test timing: `useSlowLoad` starts its 300 ms timer in a layout effect inside the `flushSync` commit (`components/ui.tsx:81-85`).
  The 100 ms test timer starts later and expires first. Microtasks run between timer callbacks. So the `["mount"]` assertion does not flake on load.
- Tests pin behavior: they count map text in the DOM and the commit phases, not only shapes.

### My own mutations (scratch copy, relevant test files only)

| Mutant | Change | Result |
|---|---|---|
| M5 | `mapView = graph.FocusedCourseGraph` moved inside `if (mounted)` (line 31) | **Survived**: late-effect test pass, `tests/explore-*.test.ts` 22/22 pass |
| M6 | `return;` removed after the functional `setLoaded` (line 27) | Killed: `a later view renders once`, actual has `'update'` |

- Merged tree (`f928e85f`, PR + current master): `tests/explore-map-late-effect.test.ts` pass, `tests/explore-*.test.ts` 22/22 pass. Node v22.23.5.
- I did not run the full suite or the build (brief rule).

### Findings

| ID | Severity | File:line | Reason | Fix now |
|---|---|---|---|---|
| TP348-1 | medium | PR #348 body | The body says only "`useMapView` sets the view in the effect" and "598 pass". It does not say that cycle commit `dd9e2d5c` changes product code (`setLoaded((previous) => previous ?? { view })`, renders once). It does not name the `flushSync` and `Profiler` test parts or the `docs/reviews/2026-12-24-pr348-*` records. Comment 8042151099 has this, but the body is the record of what merges. | yes |
| TP348-2 | low | `components/explore-workspace.tsx:30-32`, `tests/explore-map-late-effect.test.ts` | Mutant M5 survives all Explore tests. No test covers "the importing view left before the code landed, then a later view shows the map in its first render". The live walk run "before the return" logs `boxes added on the return 0` but does not assert it (`docs/reviews/2026-12-24-pr348-live-walk.cjs:173`). The code is correct and is not changed by this PR. It is a test gap next to L2. | no (track in an issue) |
| TP348-3 | low | `docs/journal/entries/2026-12-24-pr348-verify.md`, `docs/journal/entries/2026-12-24-review-fixes-1340.md`; `docs/JOURNAL.md` | `docs/README.md:17` says the index lists every entry. The PR adds two entries and no index lines. Earlier review-fix entries (`2026-12-23-review-fixes-0131`, `2026-12-22-review-fixes-1654`) also have none. Issue #353 tracks the gap. A hand edit in this PR can conflict with #353 and with merge-run records. | no (merge run or #353) |
| TP348-4 | low | `docs/reviews/2026-12-24-pr348-verify-head.log:2` | The log says "CI does not run on this org (billing)". The check run "Typecheck, test, and build" completed with success on `79e79b53`. The record is wrong on that point. | no |

### Fix-now list

1. TP348-1: update the PR #348 body. Name `dd9e2d5c` as a product change (the effect keeps the first-render state, so a later view renders once). Name the extended test (`flushSync` first commit, `Profiler` one commit) and the `docs/reviews/2026-12-24-pr348-*` records.

### Project manager part

- L2 fix: full. The effect now takes code that landed before it (`components/explore-workspace.tsx:27`). M0 and M1 prove the test catches the old code and a wrong fix.
- Records style: matches earlier `docs/reviews/*-verification.md`, `*-verify-head.log`, `*-live-walk.cjs/.log`. ASD-STE style is close.
- Machine paths, scratch paths, emails, secrets: none in added lines. The walk default `/opt/node-tools/node_modules/playwright` matches three earlier walk scripts and has a `PLAYWRIGHT` override.
- Merge order: #347 changes only `artifacts/reviews/2026-12-24-1340-*`. No file overlap with #348.
  If #348 merges first, the journal link to `artifacts/reviews/2026-12-24-1340-past-commits-review.md` dangles until #347 merges. That is acceptable.

### Live walk script (static check only)

- Not run: it needs `npm run build` and `vite preview`, and the brief forbids the build.
- No `waitForEvent` started at the same time as an action (the #353 race pattern). Each wait follows its action or uses a state the action cannot skip.
- The step 1 release timer reads the global `hold` at fire time. `hold` is cleared only after the map shows, which needs the release. So no race.

### Worktree

- `git status --porcelain` in `/home/user/workspace/CoursesPlanner/.worktrees/tp-348`: empty at the end.
- Scratch: `merged/` and `mut/` copies (scratch logs are not committed).

## 3. User advocate review and final gate (`79e79b53`)


- PR: johnyuencm/CoursesPlanner #348. State at 18:18 UTC: open, not merged. Head `79e79b53e1493965e7401c2640ac7c42401b90e2`.
- Seat: 2-seat panel, seat 2 of 2 (user_advocate). Round 1. Read first: the TL+PM review (PASS, TP348-1 to TP348-4).
- User: a student who opens the Explore course map on a phone or a laptop, leaves it, and comes back.
- Job: the map shows with no stuck loading box, on the first visit and on each later visit. No flash, no double draw. The status says "Course map loaded." once, and stays empty on later visits.

### Verdict

**PASS.** No high, no medium, no low finding. The live behavior matches the PR body and the records.

### TP348-1 strict check (PR body)

| Requirement | PR body text | Result |
|---|---|---|
| `dd9e2d5c` named as a product code change, view renders once | "`dd9e2d5c` (product code): ... `setLoaded((previous) => previous ?? { view })` ... Now the view renders once." | met |
| `flushSync` test part (`42ab334b`) | "`42ab334b` (test only): the late-effect test also mounts a later view with `flushSync`." | met |
| `Profiler` test part (`dd9e2d5c`) | "A `Profiler` test expects `[\"mount\"]`; it failed first with `[ 'mount', 'update' ]`." | met |
| `docs/reviews/2026-12-24-pr348-*` records | All five files named, plus the journal entry. | met |
| Matches the records | 598 pass, 5 of 5 mutants, 34 of 34 walk checks, M3 "passed all 598 tests", `[ 'mount', 'update' ]`: all equal `docs/reviews/2026-12-24-pr348-verification.md` and `-verify-head.log`. | met |
| Extra | Links #340 for the TP348-2 gap. Says CI passed on `79e79b53` (true; see TP348-4). | ok |

TP348-1 is closed.

### Live check (production build of the head)

Setup: `git archive 79e79b53` into a scratch copy (not the worktree). Node v22.23.5.
`npm ci` exit 0. `npm run build` exit 0, no SecurityFatalError. `vite preview --port 4348 --strictPort` in its own process group.
After the checks I stopped the process group. `curl` then got exit 7 (connection refused), so the port is free.

```
first visit (code held)           later visit                       code lands while away
+------------------+  code lands  +-------------+  Plan, then back  +-------------+
| heading + loading| -----------> | map, status | ----------------> | map at once |
| box              |              | "Course map |  no box, 1 draw,  | no box,     |
+------------------+              |  loaded."   |  status empty     | 1 draw      |
                                  +-------------+                   +-------------+
```

#### 1. Committed walk, unchanged

`node docs/reviews/2026-12-24-pr348-live-walk.cjs 4348`: exit 0, 34 of 34 PASS, `RESULT PASS`.
I ran it 3 times. Each run: exit 0, 34 PASS. I saw no race of the #353 kind.

#### 2. Own Playwright probe (Chromium, not committed)

Sizes: 390 x 844 touch (light), 1280 x 800 mouse (light), 390 x 844 touch with `colorScheme: dark`.
A MutationObserver from document start counts map panels added and removed, loading boxes added and status texts.
Result: 30 checks, 30 PASS (3 sizes x 10), exit 0.

| Step | What I did | Result at all 3 sizes |
|---|---|---|
| A | First visit, map code held 1.5 s | Box shows, then the map. Map panel added 1 time, removed 0 times. Status texts: `["Course map loaded."]` (once). No box stays. |
| B | Pointer (tap or click) on Plan, then the browser Back button | Map in its first render: 0 boxes added, 1 map draw, 0 removed. Status stays empty. 0 new map code loads. |
| C | Plan / Explore 4 times fast (60 ms gaps), stay on Explore | 1 map, 0 boxes. |
| D | Reload on Explore | URL stays on Explore. Map shows. No box. |
| E | New tab: code held, open Explore, leave to Plan, code lands while away, Enter on Explore | 0 boxes added, 1 map draw. This is the live form of the TP348-2 order. Focus stays on the Explore link, with a visible focus ring. |
| all | Page errors and console errors | none |

#### 3. `designing-ux-mechanics` stress walk (`stress-walk.mjs`)

Config: home is the program Overview. Screens: Explore, Plan, Explore then Plan. List: Explore map, `/api/catalog` held 2.5 s.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Explore | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Plan | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Explore then Plan | PASS | 2 press(es) |
| D1 | No empty state before the first answer | Explore map | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Explore map | PASS | CLS 0.000 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

6 PASS, 0 FAIL.
Note: my first config used `.empty-state` as the empty selector. D1 then failed. The match was the loading box, which has the classes `empty-state loading-state`. That is a wrong selector, not an app fault. With `.empty-state:not(.loading-state)` the check passes.

#### 4. Manual checklist items

| # | Result | Reason |
|---|---|---|
| N1 | PASS | Browser Back from Explore and from Plan lands on the screen before (probe B, stress walk). |
| N3 | NOT TESTED | No send flow in this change. |
| N4 | NOT TESTED | A direct link to `/explore` opens the map (probe A). Back from a direct link is not changed by this PR, and I did not test it. |
| N5 | NOT TESTED | No scroll list in the changed path. |
| N6 | PASS | Reload on Explore keeps Explore and the map (probe D). |
| L2-L4 | NOT TESTED | The change opens no layer. |
| D2 | PASS | A later visit shows the map at once, with no load (probe B). The map is code, not data with an age. |
| D3 | PASS | No box flash on a later visit. CLS 0.000. One map draw. |
| D4 | NOT TESTED | The error path is not changed by this PR (the TL+PM table: same as before). |
| D5 | NOT TESTED | Offline is out of scope. |
| A1-A6 | NOT TESTED | No send action in this change. |
| M1 | PASS | CLS 0.000. |
| M2-M5 | NOT TESTED | No count, list or transition in this change. |

No FAIL on N2, N3, L1, D1 or A2.

### Interaction design (Shneiderman)

- Consistency: the later visit, browser Back and the nav link all give the same result. PASS.
- Shortcuts: keyboard Enter on the nav link works. The map keeps its Ctrl+F find. PASS.
- Informative feedback: the loading box shows on a slow first load. The status speaks once. PASS.
- Closure: the box goes away when the map lands. No box stays in any order. PASS.
- Simple error handling: not changed (error boundary, as before).
- Easy reversal: browser Back works and costs no new load. PASS.
- Internal locus of control: fast toggles do not trap the user on a box. PASS.
- Short-term memory: the map shows at once on return, so the user does not wait again. PASS.
- Clarity and hierarchy: no visual change. Accessibility: the status is in the page before its text; the focus ring is visible on return. The app sets `color-scheme: light` only, so a dark preference shows the same light page (not in scope).

### Findings

None.

ack_zero_findings_reason: the live production build passed the committed walk 3 times (34 of 34), my own 30 checks at 390 and 1280 px and in dark preference, and the stress walk (6 of 6). The PR body meets TP348-1. The TL+PM lows TP348-2 to TP348-4 are already tracked or go to the merge records.

### Cleanup

- Server process group stopped; port 4348 refused after.
- Scratch app copy and build output are deleted at the end of the run.
- The PR worktree `tp-348` was not changed.
