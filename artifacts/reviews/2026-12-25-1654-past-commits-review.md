# CoursesPlanner commit review — `3c535885b56dd0ef7499af46bc2b0ba39608e38d..7e94cef07f0235abae77edb126bf565dda0a345f`, 2026-12-25 1654

- Base: `3c535885b56dd0ef7499af46bc2b0ba39608e38d` (head of the 1354 review by the other routine).
- Head: `7e94cef07f0235abae77edb126bf565dda0a345f` (`origin/master`, clone deepened with `git fetch --depth=1000`).

Scope: 6 commits, 10 files, 287 added and 2 removed lines. One pass, because the range is far under the read budget.
Method: read-only git commands, a detached worktree for the checks, `gh api` REST for GitHub claims.
Host review command: `/code-review` (medium) on PR #366, with the full PR URL. `/simplify` ran in a throwaway worktree. `/open-code-review:review`: skipped on a cloud host. OCR delegation pass: `ocr delegate preview` ran (exit 0). It kept 1 file (the 1354 HTML report) and excluded the 9 others; the test files were read by hand.
Intent sources: PR #365 and PR #366 bodies, the 1354 report (`artifacts/reviews/2026-12-25-1354-past-commits-review.md`), the merge record `artifacts/reviews/2026-12-25-merge-pr366.md`, issues #361 and #362.
Verifier: the host has no subagent tool in this run. The first pass re-ran the read questions itself, and `/code-review` acted as the second pass on PR #366.

```mermaid
flowchart LR
  B["3c53588 base"] --> M1["fc1c0ea merge #365 (review records)"] --> M2["2765f40 merge #366 (fix F1, F2: tests + record text)"] --> R["7e94cef merge-run records"]
```

## Verdict

Ship. The highest severity is LOW. The range changes only tests, docs and records. The app code does not change.

## Findings

| ID | Severity | Grade | Origin | Question | Location | Disposition |
|----|----------|-------|--------|----------|----------|-------------|
| CR366-1 | LOW | CONFIRMED | `/code-review` | 8 Input | `docs/security/audit-decisions.md` line 119 | Covered by #361 (comment UA366-1) |
| CR366-2 | LOW | CONFIRMED | `/code-review` | 4 Weakened proof | `tests/audit-loop-strings.test.ts` line 40 | Covered by #361 (comment UA366-1) |

**CR366-1.** The record now admits that a direct import of one function (for example `textContent` from `domutils`) can keep package code without the loop string. Then "bundle 0" does not prove that the package is absent. `/code-review` rated it "important". This run rates it LOW: `git grep` at the head finds that app code imports only `cheerio` (`catalog-service/adapters.ts`, `catalog-service/courseleaf.ts`). So the present "bundle 0" result stays true. The 1354 review (F1) confirmed the gap with a probe build. Issue #361 comment UA366-1 asks for the same fix: add each new direct import to `USES`.

**CR366-2.** The renamed test checks only the builds in `USES`. A new direct import keeps CI green. Same root cause as CR366-1, same issue.

No new fix PR: issue #361 covers both items (CHECK OPEN WORK FIRST).

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | None | PR #366 claims F1 (record states the limit) and F2 (wiring test). Both met. The wiring test fails with `collisionDetection={undefined}` (1354 mutant). |
| 2 | Authority | read | None | No route, guard or permission changed. |
| 3 | Dependents | read | None | The changed test name and record line have no other reader. `termCollision` has one caller (`components/planner-board.tsx`). |
| 4 | Weakened proof | diff | CR366-2 | Tests went from 620 to 621. No assertion was removed. |
| 5 | One-way doors | diff | None | Each change reverts. |
| 6 | Order and repetition | read | None | Tests read files only. |
| 7 | Boundaries | read | None | Records name no secret, token or email. |
| 8 | Input | read | CR366-1 | The regex `<DndContext [^\n]*collisionDetection=\{termCollision\}` needs the prop on the same line as the tag. That is fragile, and #362 comment TP366-1 has it. |
| 9 | Weight added | diff | None | 10 test lines. `/simplify` found nothing to change. |
| 10 | Worth copying | diff | — | `tests/drag-collision.test.ts`: a one-line source test for wiring that unit tests cannot see. |

## Merges and records

| Claim | Evidence | Result |
|-------|----------|--------|
| Merge `fc1c0ea` (#365) has no conflict edits | `git show --remerge-diff fc1c0ea` is empty | True |
| Merge `2765f40` (#366) has no conflict edits | `git show --remerge-diff 2765f40` is empty | True |
| #366 head `0f1529ac`, merge `2765f40a` | `gh api .../pulls/366`: merged, head `0f1529acdcb3…`, merge `2765f40a5044…` | True |
| CI "Typecheck, test, and build" passed on `0f1529ac` | check-runs API: success | True |
| 621 tests, 621 pass | this run: 621 pass, 0 fail | True |
| #361 and #362 stay open with comments UA366-1, TP366-1, UA366-2 | issues API: both open, comments at 14:54 | True |
| No closing-keyword trap | grep of PR #365 and #366 bodies and range commit messages: no match. Issues closed today: #359, #321, both before this range. | True |

## Not run by policy

- Architecture pass: ran on the 2 changed test files. Report: [2026-12-25-1654-architecture-review.html](2026-12-25-1654-architecture-review.html). Top: candidate 1 (one planner drag module), "Worth exploring", not Strong. Covered by #360 and #362. No arch PR, no new issue.
- `/simplify`: ran in `.worktrees/rpc-check` after `git reset --soft` to the base. Single pass, no Agent tool. Diff: empty. The worktree was removed.

## Verification

| Command (worktree at `7e94cef`) | Exit |
|---------------------------------|------|
| `npm ci` | 0 |
| `npm run typecheck` | 0 |
| `npm test` (621 pass, 0 fail) | 0 |
| `npm run build` | 0 |
| `ocr delegate preview --format json --from 3c53588… --to 7e94cef…` | 0 |
| HTML report at 1200 px and 390 px (Chromium): scrollWidth 1200 and 390, no request outside `file:` | 0 |

- CI at the head `7e94cef`: the records commit has no PR run. The last CI run is on `0f1529ac` (success).
- Open PRs before this run: none. #357 and #358 (0131 run) are merged.

## Not checked

- The production runtime (`npm start`, workerd): the range changes no app code.
