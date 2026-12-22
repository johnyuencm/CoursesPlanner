# Review: PR #295 at `f1d5d590b34f969f53b551f93fb30f257c2762ec`

- PR: #295 `fix(review): past-commit findings (2026-12-22 1654)`
- Branch: `claude/review-fixes-2026-12-22-1654` → `master`
- Merge base: `536136c6d9d9909c4420ac7009d9786267de58d5`. `master` is now `464bb194` (PR #297).
- Kind: UI fix (F1 MEDIUM) and record correction (F2 LOW)
- Reviewer: merge-run group agent (usage loop, group D, run 1810). It wrote no commit on this PR, so the review is independent.

## Verdict

PASS. No finding.

## Scope

4 files, +34/-1: `components/catalog-state.tsx`, `tests/catalog-placeholder.test.ts`, `artifacts/review-pr-292-9819bb0f.md`, `docs/journal/entries/2026-12-22-review-fixes-1654.md`.

## Correctness

- F1: the failure card now sits in the same box as the loading state. `quiet` gives `board-placeholder quiet-placeholder`. `placeholder` gives `board-placeholder` (the same box as `LoadingPlaceholder`). With no prop, the card stays bare.
- Callers of `CatalogState` (`git grep`): `courses-explorer.tsx` (quiet, 2 places), `overview.tsx` (quiet), `pathways-workspace.tsx` (quiet), `course-graph.tsx` (placeholder), `planner-board.tsx` (no prop). The planner board keeps its own `board-placeholder` / `board-failed` wrapper, so it does not change. The PR body says so.
- CSS: `.board-placeholder > .empty-state` already sets `min-height: 15rem`. The `quiet-placeholder` box hides with no JS. With no JS the catalog never loads, so the failure card cannot show there.
- The `role="alert"` card keeps its retry action and focus rule (#145, #149).
- Test: the new case renders both states for `quiet` and `placeholder` and compares the outer box. It also checks that the alert shows.

## Overlap with PR #297

#297 changed `components/planner-board.tsx` (SemesterName Undo). #295 does not touch that file. The two PRs change no common file. No conflict.

## Claims checked

| Claim | Check | Result |
|-------|-------|--------|
| #292 has 43 commits, not 45 | `gh api repos/johnyuencm/CoursesPlanner/pulls/292` gives `commits: 43` | TRUE |
| Fix is in `catalog-state.tsx` only | diff | TRUE |
| New test case in `tests/catalog-placeholder.test.ts` | diff | TRUE |
| CLS numbers from the live probe | not run again here | NOT RE-RUN (logs in the PR body) |

## Safety

No generated file, secret, personal path, dependency or workflow change.

## Checks on the merged tree (`464bb194` + #295 + #296)

| Command | Exit | Result |
|---------|------|--------|
| `npm ci` | 0 | |
| `npm run typecheck` | 0 | |
| `npm test` | 0 | 495 tests, 495 pass |
| `npm run build` (`vite build`, no deploy) | 0 | output deleted after |
