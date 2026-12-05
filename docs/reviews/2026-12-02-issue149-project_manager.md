---
reviewed_head_sha: a7a8910004972c7d871618bc59c525ce0b7b1dbb
base: 5feabe7
branch: fix/149-catalog-failure-focus
seat: project_manager
round: 1
verdict: PASS
---

# Issue #149 review: project_manager, round 1

Source: issue #149 and `docs/reviews/2026-11-20-145-project_manager.md` (M2 and follow-ups).

## Verdict

PASS. All four acceptance criteria are met in code and tests. One medium finding (M1) is a missing verification record. Fix M1 before merge.

```
criterion 1 focus      -> met   (unit: fail-retry; browser: good retry, not in repo)
criterion 2 banner     -> met
criterion 3 Restore    -> met   (all 4 disabled states enumerated)
criterion 4 tests+CI   -> met   (5 new tests red on base, reproduced)
```

## What I ran (own worktree, detached at a7a8910)

| Command | Result |
|---|---|
| `npx tsx --test tests/app-provider.test.ts tests/planner-page.test.ts tests/catalog-retry-focus.test.ts tests/explore-page.test.ts` on head | 19 pass, 0 fail |
| Same tests with `components/` and `app/` from `5feabe7` | 14 pass, 5 fail: banner (#3), Courses focus (#5), Explore focus (#6), Explore fallback (#9), Restore reasons (#18) |
| `npm test` on head | 377 pass, 0 fail |
| `npx tsc --noEmit` on head | exit 0 |
| `npm run build` | not run by me; orchestrator reports exit 0 |

The red-on-base claim is reproduced for all five tests, including the banner and the Restore tests.

## Per-criterion map

| # | Criterion | State | Evidence |
|---|---|---|---|
| 1 | After Try again on Courses and Explore, focus moves to a sensible heading or status | met | `components/courses-explorer.tsx:176-181` puts `PageHeading` outside `Suspense`, so the h1 exists in every catalog state. `components/course-graph.tsx:688` renders `<ExploreHeading />` before `CatalogState`. `components/catalog-state.tsx:16-21` focuses `main h1` with `tabIndex = -1`. Test: `tests/catalog-retry-focus.test.ts` loops over all five pages that render `CatalogState` (grep confirms: course-graph, courses-explorer, overview, pathways-workspace, planner-board). The unit test covers Try again then a second failure. Focus after a good retry is in the browser script only (see M1). |
| 2 | Refresh-failure banner shows a plain sentence; raw error goes to console | met | `components/app-shell.tsx:108` shows "The catalog did not refresh. The last loaded catalog is still in use." `components/app-provider.tsx:213` logs the raw error. Test: `tests/app-provider.test.ts` "after a refresh fails..." runs the real provider with a 503 HTML body, checks the alert text, checks "Unexpected token" is not in the HTML, and checks the `SyntaxError` in `console.error`. |
| 3 | A disabled Restore always shows its reason | met | See the state table below. `components/plan-backup.tsx:427-433`. Test: `tests/planner-page.test.ts` "a disabled Restore backup always shows its reason..." checks all 8 combinations of `hydrated` x catalog loaded/loading/failed. |
| 4 | Tests cover all three; `npm test`, `npm run typecheck`, `npm run build` pass | met | 5 new or extended tests, all red on base. `npm test` 377/377 and typecheck 0 reproduced. Build from orchestrator. |

### Disabled states of Restore (`components/plan-backup.tsx`)

`restoreEnabled = !isReading && canRestorePlanBackup(...)` (`lib/plan.ts:755-765`).

| Disabled because | Shown reason | Covered by test |
|---|---|---|
| `isReading` | Button text "Reading backup…" (`plan-backup.tsx:504`) | no; reachable only after Restore was on, so the cause is the user's own action |
| `!hydrated`, catalog loading, no catalog | "Wait for the catalog to finish loading before restoring." | yes (server render) |
| `!hydrated`, any other catalog state | "Wait for your saved plan to finish loading before restoring." | yes (3 rows) |
| `hydrated`, no catalog, catalog loading | "Wait for the catalog to finish loading before restoring." | yes |
| `hydrated`, no catalog, not loading, not acknowledged | "Review the current plan and confirm before restoring." | yes |

Every path where `canRestorePlanBackup` returns false gets a reason. The `!hydrated` plus catalog-loading row shows the catalog reason, not the plan reason. This is acceptable: one true reason is shown. `persistence === "blocked"` does not disable Restore, so it needs no reason. The claim "always" is true.

## Design alignment

The change follows the #145 pattern: keep the `main h1` in every state, focus it with `tabIndex = -1`. It removes the #145 `shortcut:` comment in `catalog-state.tsx` and replaces it with a true statement backed by a test. No silent fork.

## Scope

| Added item | Asked? | Judgment |
|---|---|---|
| Paths and overview rows in `catalog-retry-focus.test.ts` | no | Justified. They are 2 table rows. They back the new comment "Every page that shows this card keeps its `main h1`". Cheap regression guard. |
| `CoursesExplorer` heading moved outside `Suspense`; `program` prop from the server page | needed | Required for criterion 1. The prop uses the server snapshot, which is the same catalog key. |
| `ExploreHeading` in the `next/dynamic` loading fallback, and `tests/explore-page.test.ts` | no | Justified. Without it, the new heading would push the page down when the map code lands before the catalog. This prevents a layout shift that the fix itself would cause. |
| Test file rename `planner-retry-focus` -> `catalog-retry-focus` | no | Justified. The file now covers five pages. |

No gold-plating found. No TODOs, no deleted tests, no mocked product behavior (only `fetch` and DOM stubs at the boundary).

## Findings

### M1 (medium): no committed verification record for the browser and layout-shift claims

The branch commits `docs/reviews/2026-12-02-issue149-browser-proof.cjs` and `docs/reviews/2026-12-02-issue149-load-shifts.cjs`. It does not commit their output. Precedent: `2026-11-08-issue78-offline-proof.mts` has `2026-11-08-issue78-verification.md` with method, command and results. Issues #144 and #145 also have `-verification.md` files. The claims "34/34 at 1280 and 390 px", "focus after a good retry" and "CLS improvement" exist only in the hand-off text. A reader of the repo cannot verify them. Focus after a good retry is part of criterion 1 and has no unit test. So its only proof is this unrecorded run.

Fix: add `docs/reviews/2026-12-02-issue149-verification.md` with the commands, the head SHA, the 34 PASS lines, the before/after layout-shift numbers, and the "not done" list (screen reader, real phone).

### L1 (low): old test name in dated review docs

`docs/reviews/2026-11-20-145-tech_lead.md:18`, `docs/reviews/2026-11-20-145-project_manager.md:37` and `docs/reviews/2026-11-20-issue145-verification.md:84` cite `tests/planner-retry-focus.test.ts`. These are dated records of an older head. Do not edit them. The new verification record (M1) can note the rename in one line. No live code, config or doc refers to the old name.

### L2 (low): Explore h1 is not in server HTML

`ExploreWorkspace` loads the map with `ssr: false`. The heading appears only after hydration. The implementer names this risk. It does not affect criterion 1, because Try again runs after hydration.

### L3 (low): `catalogError` keeps the raw message but the UI uses it only as a flag

`components/app-provider.tsx:214` still stores `error.message`. No component renders it now. Not a defect. A later change could store a boolean.

## Not done (named by implementer, accepted)

- Screen reader test.
- Real phone test.

These are outside the acceptance list. Name them in the verification record (M1).
