# CoursesPlanner commit review: `5ee43da5a188b51dafb63a3af3108ce5c3ced3a8..323f9a0e147d3d91d89a194cafe0dc8b84864be7`, 2026-12-24 13:40

- Base: `5ee43da5a188b51dafb63a3af3108ce5c3ced3a8`
- Head: `323f9a0e147d3d91d89a194cafe0dc8b84864be7`

Scope: 60 commits, 121 files, +17191/-268. Product and test code is 46 files under `app/`, `components/`, `lib/` and `tests/`, about 1,800 changed lines. The range is over 50 commits, so the review used three slices on merge boundaries.

| Slice | Commits | Merged PRs with code |
|---|---|---|
| `5ee43da5..9a561b7` | 20 | #335, #337, #333 (and record PR #334) |
| `9a561b7..6b4b8c2` | 14 | #339, #338 |
| `6b4b8c2..323f9a0` | 26 | #342, #343 |

An earlier run reviewed `5ee43da5..34ec0f2e`. Its report was not published (issue #341). This run reviewed the full range again. PR #338, the fix PR of that run, is merged.

## Verdict

Ship. The highest severity is LOW. Both findings need conditions that are narrow or do not exist yet.

## Findings

### L1 LOW (CONFIRMED, first pass and `/code-review`): a quarter plan gets its removed Winter terms back

- `lib/plan.ts` `planForCalendar`, `components/app-provider.tsx` calendar effect.
- Failure: a student removes both empty Winter terms. The plan then equals the semester default. The next load, or Refresh catalog, adds them again.
- Evidence: a probe on `planForCalendar(parsePlan(...), "quarter")` returned Winter 2027 and Winter 2028 again.
- No published snapshot is a quarter catalog, so no user can reach this today.
- Issue #345. Not fixed: the fix needs a plan schema change or a new swap rule.

### L2 LOW (CONFIRMED, `/code-review`): the Explore map can stay on the loading box

- `components/explore-workspace.tsx` `useMapView`.
- Failure: the map code lands after the first render of a view and before its effect. The effect returns and does not set the state.
- Evidence: `tests/explore-map-late-effect.test.ts` failed before the fix. It uses a hidden `Activity` view to make the order. The app has no such view, so in the app the window is very narrow.
- Fixed in the review-fixes PR of this run (branch `claude/review-fixes-2026-12-24-1340`).

### Already covered

- Saved pathway edits from before #73 show again when a program gets a pathway file: issue #344.
- Two test gaps of the map reveal: issue #340.
- The journal of #338 names a report that is not in the repository: issue #341.

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|---|---|---|---|
| 1 | Intent | diff | none | #214, #336, #331, #76, #73 claims against the product diff |
| 2 | Authority | read | none | No new route, endpoint or permission. Path pages: 404 for a program with no file, on `vite preview` |
| 3 | Dependents | read | none | Callers of the calendar functions, `creditsLabel`, the removed `pathwaysFitCatalog`, `programPathways`. Producers do not set the new snapshot fields yet (#80, #84) |
| 4 | Weakened proof | diff | none | Removed `noindex` tests have replacements in `tests/program-pathways.test.ts`. Changed catalog keys in three tests follow #73 |
| 5 | One-way doors | diff | none | No migration. Saved pathway edits stay in storage (#344) |
| 6 | Order and repetition | read | L1, L2 | Calendar swap with Reset, Undo, cross-tab and refresh. Map code load order |
| 7 | Boundaries | read | none | Added lines searched for keys, email addresses and model ids: no match |
| 8 | Assumptions about input | read | L1 | New snapshot fields are validated. A stale career target is filtered |
| 9 | Weight added | diff | none | `lib/catalog-words.ts` and `lib/pathways.ts` have callers |
| 10 | Worth copying | diff | see below | |

## Intent drift

#335, #336, #333 and #338: met. #331: met, apart from L2. #76: met for the shipped semester catalogs. The quarter path has L1 and no live data. #73: met. #344 tracks what must occur before a second pathway file.

## Worth copying

1. `lib/pathways.ts`: a registry by catalog key that returns an empty list, never the data of a different program.
2. `tests/explore-map-code-fails.test.ts`: it fails the module load at the loader, then checks the error boundary.

## Suggestions from `/simplify`

One cleanup, not a defect: in `components/planner-board.tsx`, `NextCourses` (about line 265) calls `catalogWords(catalog)` two times. Hold it in one `words` constant.

## Method

- Detached worktree at head for the checks.
- Line-level pass: `ocr delegate preview` on the range (43 reviewable files of 121). This agent read the `app/`, `components/` and `lib/` diff.
- `/code-review` (low) for #335, #337, #333, #339, #338, #342 and #343. Candidates: #342 gave L1. #343 gave L2 (the code is from #339). #333 gave two items that #338 already fixed (the stop rule and the rejected row in `docs/security/audit-decisions.md`). #335, #337, #338 and #339 gave none.
- `/simplify`: one inline pass in a throwaway worktree, because the host had no Agent tool.
- `/open-code-review:review`: skipped on a cloud host.
- Architecture pass: [2026-12-24-1340-architecture-review.html](2026-12-24-1340-architecture-review.html). It ran inline, because the host had no Agent tool. Top: the term calendar argument, "Worth exploring", issue #346.

## Verification

- `npm ci`: exit 0. `npm run typecheck`: exit 0. `npm test`: exit 0, 597 pass. `npm run build`: exit 0. Node 22, at head.
- The repository has no `lint` or `format` script and no generated-docs check.
- Continuous integration at `323f9a0`: "Typecheck, test, and build" succeeded.
- `git diff --check` on product and test paths: exit 0.
- `vite preview`: the default program served Paths and a path page (200), and `nope` gave 404. A program with no file showed the empty state with `noindex, follow`, and its path page gave 404.
- Independent reviewer: not available (no Agent tool). The `/code-review` forks were the fresh-context reviewers. This agent graded their candidates. No second agent reviewed the grades.

## Not checked

- Records, logs, screenshots and walk scripts under `artifacts/` and `docs/`: not read line by line.
- Test files: only the changed assertions of existing tests were read. The new test files were run, not read in full.
- A real browser: layout, focus position (#336) and screen reader speech.
- A quarter catalog with real data: none is published.
