---
reviewer: this agent, which did not write the PR
reviewed_head_sha: 52f0a4ee10bc265055a108f20b48f7f0004b84f5
base_master: 417d34aa
verdict: PASS (one LOW)
date: 2026-12-23
---

# Review of PR #309 at `52f0a4ee`

The merge agent reviewed the pinned diff itself, read-only. It cannot spawn reviewer subagents. It wrote no commit on the PR branch.

## Kind

Code fix (CR305-1) plus a record fix (RC1). 4 files, +40/-1.

## Verdict

PASS. One LOW finding (test gap). No high or medium finding.

## Checked

- CR305-1 is true. The failure path in `artifacts/reviews/2026-12-23-0131-past-commits-review.md` matches the code at `417d34aa`: `onBlur` did not clear `cameFrom`.
- The fix is minimal: one `onBlur` line in `components/app-shell.tsx`. It clears `cameFrom` only when focus goes to an element outside the toast.
- The new test in `tests/app-provider.test.ts` proves the fix. No assertion was removed or weakened. Test count goes from 508 to 509.
- RC1 is true. `git diff --numstat 2f5bfca f78fa7b` gives +25/-2 (`app-shell.tsx`) and +120/-1 (`app-provider.test.ts`). The PR adds a correction section and keeps the old text.

## Mutations (this agent, at the PR head)

| Mutation | Result |
|----------|--------|
| A: remove the new `cameFrom` clear in `onBlur` | The CR305-1 test fails (`not ok 16`). Killed. |
| B: drop the `event.relatedTarget &&` guard, so a blur to nothing also clears `cameFrom` | All 509 tests pass. Survived. |

## Findings

| ID | Severity | Finding |
|----|----------|---------|
| MR309-1 | LOW | The "null `relatedTarget` keeps `cameFrom`" branch has no test. Mutation B survives in the full suite. The PR body says a window switch keeps the old place; no test proves it. The main fix (mutation A) is proven. |

MR309-1 does not block the merge. A later toast change can add the test (issue #293 tracks the toast module).
