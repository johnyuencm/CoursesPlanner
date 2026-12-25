# work-lite 2026-12-25: #321 audit recheck, a test for the loop strings, and the issue actions in one table

- **Goal:** do the npm audit recheck of johnyuencm/CoursesPlanner#321 before its date, because Dependabot PR #354 bumped `wrangler` to 4.176.2. Also settle the low notes of #321: items 1 to 9 of its body, TL323-3, and TPC357-1 to TPC357-3.
- **Recheck result** (`artifacts/issue-321/recheck.log`): 14 findings, 6 moderate and 8 high. The packages and the advisories are the same as on 2026-12-23.
  - `npm audit fix` changes nothing. The loop gives bundle 0 for all 13 packages.
  - The npm bulk endpoint has no advisory for `vinext` or `@vinext/cloudflare`.
  - No decision changes, and no new owner item exists. The next recheck is #361, on 2027-01-25.
- **Shipped:** branch `claude/321-audit-recheck` from `c97a4e3`. No change to app code, `package.json` or the lockfile.
  - `docs/security/audit-decisions.md`: the recheck, and the notes below. It has 228 lines and 4350 words (231 and 4338 before).
  - `tests/audit-loop-strings.test.ts`: new, 1 test.
  - `tests/audit-decisions.test.ts`: 19 tests (17 before).
  - `artifacts/issue-325/mutants.mjs`: 49 cases (31 before).

| Note of #321 | Result | Commit |
|---|---|---|
| TL323-3 | The new test builds each package of the loop with vite. It fails when the bundler keeps code of a package but drops its loop string. | `e9d8812` |
| 3, 5 | The `STOP` line says where to look, and allows one retry. Recheck step 4 gives the fix for a new bundle folder. Test 8 compares the retry with step 6. | `acbdb6a` |
| 1 | The pull request asks in words for the actions of the Merged row. The table forbids a close keyword before the owner issue number. | `a4edcd4` |
| 2 | See [Commits that fail the typecheck](#commits-that-fail-the-typecheck). | this file |
| 4 | The run assigns the recheck issue, and comments the pull request link on it. | `a4edcd4` |
| 6 | New row: the review asks for changes. The state stays "Answers PR open". | `a4edcd4` |
| 7 | When the owner closes the pull request, the recheck stops with `ready-for-human`. So no run takes the issue again at once. | `a4edcd4` |
| 8 | New owner items get a new owner issue when none is open. The owner issue closes only when no owner item is left. | `a4edcd4` |
| 9 | Test 17 wants `ready-for-human` in the state Stopped, and in no other state. | `a4edcd4` |
| TPC357-1 to TPC357-3 | Owner steps has no copy of the table. It points to the rows with the actor Owner. | `a4edcd4` |

```mermaid
stateDiagram-v2
  state "Recheck running" as RR
  state "Answers PR open" as PR
  [*] --> Waiting
  Waiting --> Waiting: owner writes "Start now." in the issue body
  Waiting --> RR: start date, "Start now." or a bump
  RR --> RR: local cause, one retry
  RR --> Stopped: step 4 or step 5 fails
  RR --> PR: step 4 and step 5 pass
  PR --> PR: review asks for changes
  PR --> Stopped: owner closes the pull request
  PR --> Merged: review passes
  Stopped --> Waiting: owner writes a fix or a decision
  Merged --> Waiting: merge routine closes the issues
```

- **The state "Owner answered" is gone.** An answer changes no label and starts nothing. The state had the same exits as Waiting.
- **TL323-3 needs no new string.** The note asks to replace each string that the probe drops.
  - A build with `cheerio.load()` drops all code of `parse5-parser-stream`, and the string goes with it. So bundle 0 is correct there.
  - A real Worker build that uses all the packages has 13 of the 13 strings (`artifacts/issue-321/positive-control.log`).
- **Verify** (`artifacts/issue-321/verify-head.log`, HEAD `71a7ea9`, Node 24.22.3): `npm ci` 0, `npm run typecheck` 0, `npm test` 617/617 (614 at the base), `npm run build` 0, the loop 0. On Node 22.23.5 the 2 test files of the record pass, 20 of 20. The merge result of this HEAD and `master` at `0ef3961` passes the typecheck and `npm test` (620/620).
- **Red first** (logs in `artifacts/issue-321/`):
  - `slice1-loop-strings.log`: the new test fails on a string that the bundler drops, and on a package that no build uses. The old tests pass on both.
  - `slice2-stop-line.log`: test 8 fails on the record of `e9d8812`.
  - `slice3-issue-states.log`: tests 14, 15, 17, 18 and 19 fail on the record of `acbdb6a`.
- **Mutants at the head**: the #325 runner exits 0 with 49 of 49 PASS (`mutants-head.log`). The #242 runner exits 0 with 10 of 10 PASS (`runner-242.log`).
- **Skipped:**
  - No test compares the versions of the **Base** line with `package.json`. Such a test would fail each Dependabot pull request that bumps them.
  - The notes stay in the #321 body until the merge, because `master` does not have the fixes before that.
- **Architecture:** no change. This run changes the record, its tests, one mutant runner and run notes.
- **Leftovers:**
  - #324 has no owner answer. So its items stay open.
  - The GitHub advisory page of `vinext` gives HTTP 403 in a cloud session. The bulk endpoint was the only advisory check. This is an owner item of #324.

## Commits that fail the typecheck

Commits `f443c09`, `83ead42`, `59a001c` and `73dc3ab` are on `master` through the merge commit `5e40dd8` (PR #356). They fail `npm run typecheck` with TS7022 and TS7006 in test 8. Commit `fdc3545` passes. In a bisect that uses the typecheck, skip them after `git bisect start`:

```bash
git bisect skip f443c09 83ead42 59a001c 73dc3ab
```
