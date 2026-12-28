# CoursesPlanner commit review — merge of PR #370 plus records (`1ac2f0e488c232fc93fab88a37de761b9cb7586f..d549d250017049e7f6787558c3ab78bd02bb5b46`), 2026-12-28 0131

- Base: `1ac2f0e488c232fc93fab88a37de761b9cb7586f` (head of the review 2026-12-27 0131)
- Head: `d549d250017049e7f6787558c3ab78bd02bb5b46` (`origin/master`)
- Earlier report: [2026-12-27-0131-past-commits-review.md](2026-12-27-0131-past-commits-review.md)

Scope: 3 commits, 9 files, +4206 −0 lines. One pass. No code file changed. 4082 lines are verify logs of the merge run.
Method: read-only `git` and `gh api` checks. Line-level pass: `ocr delegate preview` (9 files, 0 reviewable, so `ocr delegate rule` had no input). `/code-review`: not run, PR #370 adds records only. `/simplify`: not run, no new code. `/open-code-review:review`: skipped on a cloud host. Architecture pass: not run, no new code. Local test chain: not re-run, no code changed. CI ran at the head.
Intent sources: the PR #370 body, the earlier report, the merge-run record `2026-12-27-2052-merge-open-prs.md`.

```mermaid
flowchart LR
  B[1ac2f0e base] --> M[815503c merge PR #370]
  P[fad4f14 PR #370 head] --> M
  M --> H[d549d25 merge-run records, direct push]
```

## Verdict

Ship. The highest severity is LOW. The merge tree equals the PR #370 head. One record claim is false: CI does run on this repo.

## Findings

### RPC-1228-CP1 LOW (CONFIRMED, first pass, intent question) — the records say CI does not start, but it runs

- `artifacts/reviews/2026-12-27-2052-merge-open-prs.md:14`, `artifacts/review-pr-370-fad4f14a.md:16`
- Failure: both records say "GitHub Actions jobs do not start (billing)". The repo is public. The check run "Typecheck, test, and build" ran with success on `fad4f14a` (01:36 UTC) and on `d549d250` (23:17 UTC). A reader of the record thinks no CI proof exists, and it does.
- Cause: the merge routine copies a global rule ("Actions blocked by billing"). That rule is true for private repos only. The review of PR #348 found the same fault (TP348-4), and it came back.
- Evidence: `gh api repos/johnyuencm/CoursesPlanner/commits/<sha>/check-runs`; `gh api repos/johnyuencm/CoursesPlanner` gives `visibility: public`.
- The fix is a change to the owner's global rule and the merge routine, so it is an owner decision. **Issue #371.**

## Earlier open findings

The 0131 report had no open finding.

## Merge and record checks

| Claim | Command | Result |
|-------|---------|--------|
| PR #370 merged, head `fad4f14a`, merge `815503c` | `gh api repos/johnyuencm/CoursesPlanner/pulls/370` | true |
| Merge `815503c` tree equals the PR #370 head | `git diff --quiet 815503c fad4f14` | exit 0, equal |
| "No merge had a conflict" | `git show --remerge-diff 815503c` | empty output, true |
| `npm test` 621 pass; four steps exit 0 | `npm-test.log`, `verify-summary.txt` | true |
| PR #369 merged as `40d1414`, head `727427b` (in review-pr-370) | `gh api .../pulls/369` | true |
| "GitHub Actions jobs do not start (billing)" | check runs at `fad4f14a` and `d549d250` | **false**: RPC-1228-CP1 |
| Closing keywords | grep of the PR #370 body, commit messages and added lines | no match. No issue closed since 2026-12-27. |

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | RPC-1228-CP1 | Each record claim, checked against `gh api` and git. |
| 2 | Authority | read | none | No code, workflow or permission file changed. |
| 3 | Dependents | read | none | No public thing changed. |
| 4 | Weakened proof | diff | none | No check file changed. |
| 5 | One-way doors | diff | none | No migration, deletion or external call. |
| 6 | Order and repetition | read | none | No new stateful code. |
| 7 | Boundaries | read | none | The records and logs hold no key, token or email. |
| 8 | Assumptions about input | read | none | No new input path. |
| 9 | Weight added | diff | none | Records only. The 3741-line test log is large but is the routine's normal record. |
| 10 | Worth copying | diff | omitted | — |

## Verification

- `ocr delegate preview`: exit 0. 9 files, 0 reviewable.
- Continuous integration at `d549d250`: "Typecheck, test, and build" success.
- Independent reviewer: not dispatched. This agent has no subagent tool. Substitution: each claim above was checked by a command, not by reading the record.

## Not checked

- The local test chain at `d549d250`: not re-run, because no code changed. CI passed at that commit.
- Open work: no open PR. No open issue covered RPC-1228-CP1 before issue #371.
