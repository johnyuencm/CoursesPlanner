# Past-commit review 2026-12-17 01:31 UTC

- Base: `3420ed924d08681c44dc41ff9bb2f1d559bbbece` (head of the 2026-12-16 0131 review).
- Head: `7589da54de7cacfde90fa33db2a84d51f6815c7c` (`origin/master` at the start of this run, "merge run 2026-12-16 2100").
- Size: 43 commits, 49 files, +3373/-57. 6 first-parent commits: 5 merges and 1 direct push (the merge-run records).
- Verdict: **ship**. Highest severity: LOW. Two LOW findings. 1217-F2 is fixed in PR #261. 1217-F1 is fixed on GitHub: this run reopened issue 249. No CRITICAL, HIGH or MEDIUM finding.

## Scope and slices

The range is one merge run. Each merge is a slice. The range fits one pass. 13 files are code, tests or proof scripts. The other files are records.

```mermaid
flowchart LR
  B["3420ed9"] --> M1["3941a52 #248 target focus (#243) NEW"]
  M1 --> M2["e025675 #250 loading heading (#238) NEW"]
  M2 --> M3["a833912 #254 quiet status (#233) NEW<br/>conflict"]
  M3 --> M4["4aec357 #251 0131 fixes"]
  M4 --> M5["79ed76e #252 0131 review"]
  M5 --> R["7589da5 records (direct push)"]
```

## Method

- Skill: `review-past-commits` (harness `ca89465`). Brief: run 2026-12-17 0131.
- Checks ran in a detached worktree at `7589da54` after `npm ci` (exit 0).
- Line-level pass: `ocr delegate preview --format json --from 3420ed92 --to 7589da54` (exit 0, 13 reviewable files of 49). `ocr delegate rule` for the 6 code files. This agent did the review with those rules.
- `/code-review` for each new PR: #248, #250, #254. The first #248 run reviewed the wrong diff (it named `ci.yml`). The second run got the merge diff and found nothing.
- `/code-review` not run for #251 and #252. The 0131 run of 2026-12-16 reviewed #251. #252 adds review records only. This run checked only their merge trees. The direct push `7589da5` adds records only.
- `/simplify`: one pass in a throwaway worktree (`git reset --soft 3420ed92`). The Agent tool was not available, so it ran as one inline pass, not the 4-agent fan-out. It applied no change. The worktree is removed.
- `/open-code-review:review`: skipped on a cloud host.
- Architecture pass: ran. Report: [`2026-12-17-0131-architecture-review.html`](2026-12-17-0131-architecture-review.html). Checked in Chromium at 1200 px and 390 px: `scrollWidth` equals the viewport, and no request leaves `file:`.
- Step 6 (second agent): no subagent tool in this run. The `/code-review` forks were the independent pass for the 3 new PRs. This agent graded their candidates.
- Open work checked first: no open `fix(review)` PR. Open `refactor(arch)` PRs #176 and #193 do not touch these files.

## Merge checks

| Merge | PR | Result |
|-------|----|--------|
| `3941a52` | #248 | Merge delta equals the PR delta. |
| `e025675` | #250 | Merge delta equals the PR delta. |
| `a833912` | #254 | Conflict in `tests/explore-loaded-status.test.ts`, `docs/knowledge/wiki/index.md` and `log.md`. The resolution keeps `LOADING_SAID` (#250) and the new `regions()` (#254), and all 4 wiki lines in the right order. Correct. |
| `4aec357` | #251 | Merge delta equals the PR delta. |
| `79ed76e` | #252 | Merge delta equals the PR delta. |

## Claims of the merge-run records

- `7589da5` (`../reviews/2026-12-16-2100-merge-open-prs.md`): the 5 pinned heads, the merged states and the merge order are true. The test count is true: 458 pass at `7589da54` on Node 22.
- The heads of #157, #167, #171, #176 and #193 are ancestors of `master`, as the record says. These PRs are still open, with branch bases.
- **False claim:** "Follow-ups that the PRs name stay open: … #249 …". Issue 249 was closed at the merge. See 1217-F1.

## Checks at the head

| Step | Exit |
|------|------|
| `npm ci` | 0 |
| `npm run typecheck` | 0 |
| `npm test` (458 pass, 0 fail) | 0 |
| `npm run build` | 0 |

The repo has no lint script. CI uses Node 24; this container has Node 22.

## Findings

| Id | Severity | Grade | Question | Finding | Evidence | Status |
|----|----------|-------|----------|---------|----------|--------|
| 1217-F1 | LOW | CONFIRMED | 3 Dependents | The PR #250 body says "The faint flash at 4x CPU is not fixed: #249 tracks it." GitHub reads "fixed: #249" as a closing keyword. It closed issue 249 at 21:12:39 UTC, 5 s after the merge. The work in issue 249 is not done. The merge record says issue 249 stays open. | Issue 249 timeline: `closed` at 21:12:39, no commit. Keyword scan of the 5 PR bodies: only `fixed: #249` is a mistake. | Fixed: issue 249 reopened with a comment. |
| 1217-F2 | LOW | CONFIRMED | 1 Intent | PR #248 says "Current target" has "no border, hover or press effect". A keyboard Space press makes the button `:active` with no `:hover`. Then `.button:active:not(:disabled)` (0,3,0) beats the 0,2,0 reset and scales it to 0.97. Hover keeps `opacity: 0.96`. Keyboard users are the users of issue 243. | Chromium probe: `matrix(0.97, 0, 0, 0.97, 0, 0)` before, `none` after. New test failed first. | Fixed in PR #261. |

### Rejected candidates

| Source | Candidate | Why rejected |
|--------|-----------|--------------|
| `/code-review` #250 | A box that goes before its first frame stores a null fade start, so the next box waits 300 ms again. | The first box never showed (its delay is 300 ms). The extra wait is less than one frame. No visible replay. |
| `/code-review` #250 | The fade start is never cleared, so a second wait in one mount shows at once. | The code has a `shortcut:` comment for this. `catalog` never goes back to `null` in `components/app-provider.tsx`, and `landed` never goes back to false. No view waits twice today. Issue #228 now names it. |
| `/code-review` #250 | `LoadingState` throws outside `AppProvider` because of `useRoutes()`. | Both callers (`components/catalog-state.tsx`, the Explore fallback) render under the program layout, which has `AppProvider`. `CatalogState` itself calls `useApp()`. |
| Own pass #254 | The find status margin rule hides a visible find count. | `search` changes only on a user event, so the count is in the region when it shows. |

## Review questions

| # | Question | Answer |
|---|----------|--------|
| 1 | Intent | #248 met, except 1217-F2. #250 met; the flash at 4x CPU is deferred to issue 249. #254 met. #251 and #252 met. |
| 2 | Authority | None. No route, API or permission changed. |
| 3 | Dependents | `SetAsTargetButton` has 3 callers (`course-card`, `course-dialogs`, `course-graph`); all get the new button. `MapSummary` became `QuietStatus`; no other caller. `LoadingState` has 2 callers under `AppProvider`. Issue dependents: 1217-F1. |
| 4 | Weakened proof | None. Tests went from 451 to 458. #250 changed `includes(...)` asserts to exact `equal` asserts (stronger). The `regions()` helper in #254 now also counts `aria-live` regions (stronger). |
| 5 | One-way doors | None. No migration, data or published artifact. |
| 6 | Order and repetition | Fade start reuse across waits: see rejected candidates. A second press on "Current target" does nothing (test in `tests/set-target-focus.test.ts`). |
| 7 | Boundaries | None. Searched the code diff for keys, emails and private paths: no hit. |
| 8 | Assumptions about input | `getAnimations` is optional-chained for the test DOM. `findStatus` is empty for an empty search. |
| 9 | Weight added | None in code. The proof scripts in `docs/reviews/` are records of the PR runs. |
| 10 | Worth copying | `QuietStatus` in `components/course-graph.tsx`: one rule for regions that stay silent at mount. Exact `assert.equal` on the spoken text in `tests/explore-loaded-status.test.ts`. |

## Architecture

- Top: C1, one loading clock module. "Worth exploring". Covered by #228. This run added a comment with new evidence (the `fade` ref of PR #250). No refactor PR.
- C2: move `QuietStatus` to `components/ui.tsx` when #255 adds its second caller. "Worth exploring". Covered by #255.

## Not checked

- A real screen reader (NVDA, VoiceOver) on the 3 new PRs. Issue #223 tracks the human check.
- The 4x CPU flash of issue 249. Only a throttled real browser can show it.
- CI on Node 24: GitHub Actions is blocked by billing for this org.

## Next action

Merge PR #261, then this review PR.
