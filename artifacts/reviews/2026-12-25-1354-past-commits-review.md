# Past-commit review: CoursesPlanner, 2026-12-25 13:54 UTC

- Base: `f5c7c5c36ff19f257f674e3624114d76f334b6ca` (head of the 2026-12-25 0131 report)
- Head: `3c535885b56dd0ef7499af46bc2b0ba39608e38d` (`master`)
- Range: 16 commits, 31 files, +1871 / -94. One pass. Most lines are records and logs.
- Verdict: **PASS.** The highest severity is LOW (2 findings).
- Method: harness skill `review-past-commits`. Line-level pass: `ocr delegate preview` plus `ocr delegate rule`, and `/code-review` per PR. `/simplify` ran as one pass. This host has no Agent tool, so no separate verifier agent ran. The `/code-review` forks gave the independent pass, and this agent graded their candidates.
- Intent sources: PR bodies #357, #363, #364; issues #321, #359; `docs/security/audit-decisions.md`.

```mermaid
flowchart LR
  B["f5c7c5c"] --> P357["#357 (R1 fix)"] --> P363["#363 issue 359<br/>drag drop target"] --> P364["#364 issue 321<br/>audit recheck"] --> H["3c53588"]
```

## Findings

| Id | Severity | Grade | Question | Location | Disposition |
|---|---|---|---|---|---|
| F1 | LOW | CONFIRMED | 1 Intent, 8 Input | `docs/security/audit-decisions.md` line 119, `tests/audit-loop-strings.test.ts` | Fixed in the review-fixes PR |
| F2 | LOW | CONFIRMED | 4 Weakened proof | `tests/drag-collision.test.ts`, `components/planner-board.tsx` line 369 | Fixed in the review-fixes PR |

**F1.** The record said that the test checks "that its string stays wherever code of the package stays". The test builds only the uses in `USES`. A build that imports only `textContent` from `domutils` has `domutils` code and no `samplingrate` string. A probe build showed this. The app does not import `domutils` directly, so the `bundle 0` result is correct today. Fix: the record now states the limit.

**F2.** No test failed when the board did not use `termCollision`. Fix: one test reads the wiring. It fails with `collisionDetection={undefined}`.

## Candidates with no new fix

| Candidate (from `/code-review`) | Result |
|---|---|
| #363: a release over the right rail can drop into a term that is scrolled out of view | Covered by #362 (release outside the board). `artifacts/review-tech_lead_pm-359.md` finding 2 has the detail. |
| #363: a release above or below a column uses the card centre | Covered by #362 |
| #363: a release far outside the board moves the course; internal ids in speech | Covered by #362 and #360 |
| #364: the test builds with Node conditions, not Worker conditions | Rejected. A real Worker build found 13 of 13 strings (`artifacts/issue-321/positive-control.log`). |
| #364: the "Open owner items" line has no removal rule | Rejected. Recheck step 7 says to update the line from the answers. |
| #364: no row for a package bump while the PR is open | Covered by the #361 notes (TL364-1) |
| #364: "Close each issue that the recheck opened" also closes a fix issue | Rejected. The next recheck reads the answers again (step 7). |
| #357: 4 items on Owner steps and test 17 | Closed by #364, which replaced that text and that test |

## The review questions

| # | Question | Answer and what was looked at |
|---|---|---|
| 1 | Intent | F1. #359 is met by the code: the pointer term wins, and the keyboard drag keeps `closestCenter`. #321: the recheck gives the same 14 findings, and `npm audit` here gives 6 moderate and 8 high. |
| 2 | Authority | None. No guard, route or permission changed. |
| 3 | Dependents | None. `termCollision` has one caller. The changed test and record text have `artifacts/issue-325/mutants.mjs` as a dependent; it exits 0. |
| 4 | Weakened proof | F2. Tests went from 614 to 620. #364 rewrote assertions to match the one-table record. |
| 5 | One-way doors | None. Each change reverts. |
| 6 | Order and repetition | None new. The bump-while-open case is on #361. |
| 7 | Boundaries | None. A token and private-key search of the changed files found nothing. |
| 8 | Input | F1. `pointerWithin` returns nothing with no pointer, so the fallback runs. |
| 9 | Weight added | The loop parsing is in 2 test files (see `/simplify`). |
| 10 | Worth copying | `tests/audit-loop-strings.test.ts`: it builds the packages to prove that a grep string survives. |

## Intent drift and records

- #363, #364 and #357: the merge commits have an empty `--remerge-diff`.
- Merge records of #357 and #364: #321 is closed, #324 is open, and #361 has the low notes comment. These agree with GitHub.

## Checks

On a detached worktree at the head, Node 22.24.0:

| Command | Exit |
|---|---|
| `npm ci` | 0 |
| `npm run typecheck` | 0 |
| `npm test` (620 tests, 620 pass, 0 fail, 0 skipped) | 0 |
| `npm run build` | 0 |
| `npm audit --omit=dev` | 1 (14 findings: 6 moderate, 8 high, as recorded) |

GitHub check runs: success on `3c53588`, `0ef3961` and `c97a4e3`. `1a357fa` and `eb65158` have no check run.

## Other passes

- `/code-review`: #357 no important finding; #363 no important finding; #364 3 items marked important, graded above. The first #363 run reviewed the PR of another repository. It was discarded, and the run was repeated with the repository named.
- `/simplify`: in a throwaway worktree. Suggestion, not applied to any branch: move `loopLines` from `tests/audit-decisions.test.ts:45` to a helper, and use it in `tests/audit-loop-strings.test.ts:42`. Typecheck and 20 audit tests passed with it.
- `/open-code-review:review`: skipped on a cloud host.
- Architecture: [report](2026-12-25-1354-architecture-review.html). Top: one planner drag module. It is `Worth exploring`, and #360 and #362 cover it. No arch PR and no new issue.
- Open work first: no open PR at the start.

## Not checked

- A real drag in a browser (mouse, touch, keyboard). Only unit tests and the #359 review files cover it.
- The Worker bundle loop of the audit record.
- The GitHub advisory page of `vinext`.
