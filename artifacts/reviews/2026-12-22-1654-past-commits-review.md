# CoursesPlanner commit review: `34d6a6e238f6e09d7e68d20d07ca3e388e5bcb0a..536136c6d9d9909c4420ac7009d9786267de58d5`, 2026-12-22 16:54

- Base: `34d6a6e238f6e09d7e68d20d07ca3e388e5bcb0a`
- Head: `536136c6d9d9909c4420ac7009d9786267de58d5`

Scope: 46 commits, 43 files, +2662/-83. I read the range in 3 slices, one for each merge: PR #292 (`34d6a6e..0fc8fbb`, 43 commits), PR #294 (`0fc8fbb..425e967`), records (`425e967..536136c`). Most added lines are proof logs, screenshots and review records. The code part of #292 is about 150 lines.
Method: detached worktree from `origin/master`. Line-level pass: `ocr delegate preview` and `ocr delegate rule` (this agent did the review). Host command `/code-review` on PR #292. `/simplify` ran in a throwaway worktree and made no change. `/open-code-review:review`: skipped on a cloud host. This host has no subagent tool. So the verifier step was the forked `/code-review` run plus a live probe by this agent.
Intent sources: PR #292 body (issue 162), PR #294 body, merge-run record `2026-12-22-1645-merge-open-prs.md`, `../review-pr-292-9819bb0f.md`, `../review-pr-294-c39b0c8a.md`.

```mermaid
flowchart LR
  B["34d6a6e"] --> M1["0fc8fbb merge #292 (new code)"]
  M1 --> M2["425e967 merge #294 (record)"]
  M2 --> R["536136c merge-run records"]
```

## Verdict

Ship, with PR #295. The highest severity is MEDIUM (F1, CONFIRMED). On four pages, a failed catalog load moved the page text up by about one screen.

## Findings

### F1 MEDIUM (CONFIRMED, host `/code-review`): a failed catalog load moved the page text up

- `components/catalog-state.tsx` (failure branch). Callers: `components/courses-explorer.tsx`, `components/course-graph.tsx`, `components/overview.tsx`, `components/pathways-workspace.tsx`.
- Failure: #292 holds the place of a view with a one-screen box (`.board-placeholder`, 100vh). On a failed load, `CatalogState` returned a bare card of about 15rem. The box shrank, and the page text moved up into view.
- Evidence: a Playwright probe on `vite preview`. The catalog GET fails with 503 after 2.5 s. At 1280x800, Explore CLS went from 0.0128 (base) to 0.1044. Courses and Paths went from about 0.093 to 0.1307. At 390x844, Explore went from 0.0030 to 0.1698.
- Status: Fixed in PR #295. The card stays in the same box. CLS is 0 on all four pages at both sizes. The red test came first, in `tests/catalog-placeholder.test.ts`.

### F2 LOW (CONFIRMED, first pass): the #292 review file gave a wrong commit count

- `artifacts/review-pr-292-9819bb0f.md`, the **Kind** line.
- Failure: the file says 45 commits. `gh api .../pulls/292` gives `commits: 43`, and `git rev-list --count 34d6a6e..9819bb0f` gives 43. The file and line counts are true.
- Status: Fixed in PR #295 (a correction section at the end of the file).

### Rejected candidates

- R1 (host `/code-review`): "a refresh failure takes focus when focus was on `<body>`". REJECTED. A refresh starts with focus on `<body>` only after a mouse press on Try again, in a browser that does not focus a button on click. In that case, focus on the new Try again is the intended result (`tests/app-provider.test.ts`, second failure case). The `Toast` effect also moves focus when focus is lost.
- R2 (OCR rule "nested ternary"): REJECTED as a finding. The repo has no such rule. The code follows the house style.
- R3 (OCR rule "render side effects"): `Toast` reads `document.activeElement` during render. REJECTED: it reads the DOM and does not change it, and its comment gives the reason.

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | F2 | #292 claims (toast, alert region, Try again guard, focus, CLS, Explore h1): met. Record claims: see "Record check". |
| 2 | Authority | read | none | Refresh catalog stays behind `refreshAvailable` (server token). No new route or storage. |
| 3 | Dependents | read | F1 | Callers of `CatalogState`, `LoadingState(title)`, `LoadingPlaceholder` and `FocusedCourseGraph`. The removed `catalogMessage` has no reader left (`git grep` is empty). |
| 4 | Weakened proof | diff | none | `tests/explore-loaded-status.test.ts` changed 1 line (a selector). The #149 browser proof checks the toast in place of the removed banner. 491 tests, all pass. |
| 5 | One-way doors | diff | none | No schema, storage key, migration or deploy. |
| 6 | Order and repetition | read | none | The `refreshing` ref blocks a second refresh. `refreshNotice` replaces the last refresh toast. A StrictMode double render of `Toast` keeps `movedFocus`. Issue 290 covers the merge into any action toast. |
| 7 | Boundaries | read | none | The toast shows plain words. The raw error goes to the console only. No secret or personal path in the records. |
| 8 | Assumptions about input | read | F1 | A failed load (503 with an HTML body) after a slow wait. |
| 9 | Weight added | diff | none | `undoTone` and `movedFocus` each serve a tested case. |
| 10 | Worth copying | diff | see below | |

## Record check (merge run 2026-12-22 16:45 and PR review files)

| Claim | Result |
|---|---|
| #292 head `9819bb0f` merged as `0fc8fbb` | True. `git diff 9819bb0 0fc8fbb` is empty, and `--remerge-diff` is empty. |
| #294 head `c39b0c8a` merged as `425e967` | True. `--remerge-diff` is empty. |
| #157, #167, #171, #176, #193 heads are in `master` and stay open | True. The heads match `gh api`, and `merge-base --is-ancestor` exits 0. |
| #162 closes at the merge | True. Closed at 2026-12-22T16:46:23Z. |
| #290, #291, #284, #293 stay open | True. |
| 491 tests pass; typecheck and build exit 0 | True. Run again here: 491/491, exit 0 each. |
| CI success at `9819bb0f` | True (check-runs). Also success at `536136c`. |
| #292 has 45 commits | False: 43 (F2). |
| #292 has no high or medium finding | False: F1. |
| Closing-keyword trap | None. The only closing keyword is "Fixes #162" in the #292 body, and that one is intended. |

## Checks that passed

- Typecheck, tests and build at `536136c`: exit 0 (Node 22.23.5; CI uses Node 24).
- `git diff --check 34d6a6e..536136c`: exit 0.
- On PR #295: the #162 live proof gives 96 PASS, 0 FAIL. The #149 browser proof exits 0.

## Worth copying

1. `docs/reviews/2026-12-21-issue162-live-proof.cjs`: it measures CLS against a recorded base value for each size. So a fix cannot get worse at a size that nobody looked at.
2. The `refreshing` ref in `components/app-provider.tsx`: a re-entry guard. Try again stays on screen and sends nothing while its refresh runs.

## Architecture

Page: [2026-12-22-1654-architecture-review.html](2026-12-22-1654-architecture-review.html).

- Top: C1, one toast module with toast kinds. "Worth exploring". Issue #293 (comment with new evidence).
- C2: one view slot module for the loading box and the failure card. "Worth exploring". Comment on issue #228.

## Verification

- `npm ci`: exit 0. `npm run typecheck`: exit 0. `npm test`: exit 0 (491/491). `npm run build`: exit 0.
- PR #295: typecheck 0, tests 0 (492/492), build 0, #162 proof 0, #149 proof 0.
- CI at `536136c`: "Typecheck, test, and build" success.
- Independent reviewer: this host has no subagent tool. The forked `/code-review` run gave 3 items. F1 joins two of them (one root cause). R1 is rejected above.

## Not checked

- Safari and a real screen reader: not available here.
- On failure, the planner board also shrinks from `board-placeholder` to `board-failed`. That code predates #292. Related: issue 228.
