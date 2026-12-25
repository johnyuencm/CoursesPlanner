---
reviewers: tech_lead + project_manager (one seat), user_advocate (last seat, ran the merge); no seat wrote the PR
reviewed_head_sha: 0f1529acdcb36f34fcd4ff3659df0503ff47c032
base_master: fc1c0ea8
verdict: PASS (TL and PM PASS, 2 LOW; UA PASS, 2 LOW; fix-now list empty)
date: 2026-12-25
---

# Review of PR #366 at `0f1529a`

PR #366 fixes the findings F1 and F2 of the past-commit review in #365. It changes the audit record and two tests. It does not change the app.

No seat wrote a commit on the PR branch. Scratch logs are not committed.

```text
0f1529a --TL and PM PASS (2 LOW)--> --UA PASS (2 LOW)--> merge 2765f40a
```

No high or medium finding exists, so no fix round ran.

| Findings | Where they go |
|---|---|
| UA366-1 | [A comment on #361](https://github.com/johnyuencm/CoursesPlanner/issues/361#issuecomment-8069214115) |
| TP366-1, UA366-2 | [A comment on #362](https://github.com/johnyuencm/CoursesPlanner/issues/362#issuecomment-8069214367) |
| TP366-2 | The `docs/JOURNAL.md` line is in the records commit of this merge |

## Review: CoursesPlanner PR #366 (tech lead and project manager in one seat)

- Pinned head: `0f1529acdcb36f34fcd4ff3659df0503ff47c032`
- Base: `master` at `fc1c0ea842415555e69fcfb86d43a675e5574e0d` (it holds PR #365)
- Verdict: **PASS**. No high or medium finding.
- Merge check: `git merge-tree` exit 0. No text conflict and no semantic conflict. No other open PR.

### Checks on the merged tree (Node 22.23.5)

| Check | Result |
|---|---|
| `npm ci` | exit 0 |
| Two changed test files | exit 0, 5 pass |
| `npm test` | exit 0, 621 pass, 0 fail, 0 skipped |
| `npm run typecheck` | exit 0 |
| `node artifacts/issue-325/mutants.mjs` | exit 0 |
| `node docs/reviews/2026-12-23-issue242-mutants.mjs` | exit 0 |

The repo has no lint script. No build was run.

### Mutations

| Mutation | New test |
|---|---|
| `collisionDetection` absent | fails (good) |
| `collisionDetection={undefined}` | fails (good) |
| `collisionDetection={closestCenter}` | fails (good) |
| Other function name | fails (good) |
| `import { closestCenter as termCollision }` | passes (TP366-1) |
| Same wiring, props on separate lines | fails (TP366-1) |
| A `USES` line with only `textContent` from `domutils` | the loop string test fails (good) |

### Audit record text

The text is true. A probe build with only `textContent` from `domutils` has `domutils` code and no `samplingrate`. A build with `load` from `cheerio` has both. No other current document keeps the old claim.

### Findings

| Id | Severity | Location | Reason | Fix now |
|---|---|---|---|---|
| TP366-1 | LOW | `tests/drag-collision.test.ts:46` | The test reads the source text of one line. A legal multi-line format fails it. An import with the alias `termCollision` passes it. The first case is loud, and the second case is not likely. | no |
| TP366-2 | LOW | `docs/journal/entries/2026-12-25-review-fixes-1354.md` | `docs/JOURNAL.md` has no line for this entry. The merge run normally adds it. Add it in the merge step. | no |

### Project manager part

- The body is honest. The test count, the exit codes and the `undefined` result agree with this run. The build result was not checked.
- F1 and F2 of the record in #365 each have one matching fix. There is no other change.

## Review: CoursesPlanner PR #366, user_advocate seat

- Head: `0f1529acdcb36f34fcd4ff3659df0503ff47c032`. Base: `master` at `fc1c0ea8`.
- Host: Linux, Node 22.23.5. CI uses Node 24, and its check passed on this head. Date: 2026-12-25.
- User: the next maintainer, who reads the audit record or a failing test.

**Verdict: PASS.** No high or medium finding. Two lows, none fix-now.

### Is the audit record clear and true?

| Statement | Result |
|---|---|
| The test builds the uses in its `USES` list. | True. The list has 6 uses. |
| Each of these builds keeps the string of each package that it has code of. | True. The test passes. |
| A direct import of one function can keep package code without the string (`textContent` from `domutils`). | True. I added this use to `USES`. The test failed with `has code of the package, but not "samplingrate"`. |

The old text promised more than the test does. The new text states the limit in plain words. The new test name says the same thing as the record.
The code imports only `cheerio`, never `domutils`. So the "bundle 0" result of the record stays valid.

### Does a failing test help the maintainer?

I removed `collisionDetection={termCollision}` from the board and ran the test.

- The failing line is `not ok 4 - the planner board gives termCollision to its DndContext`. This name says what is wrong.
- The three other drag tests still pass. So before this PR, this error had no signal.
- The message below the name is a regular expression and a dump of the board file (UA366-2).

### Findings

| Id | Severity | Place | Reason | Fix now |
|---|---|---|---|---|
| UA366-1 | low | `docs/security/audit-decisions.md:119` | The record gives the limit, but not the next step. A maintainer who adds a direct import does not read that the import must go into `USES`. | no |
| UA366-2 | low | `tests/drag-collision.test.ts:46` | The failure shows the pattern and the file text, but it does not name the file. The test name is enough to start. | no |

I agree with TP366-1 and its severity. I ran the multi-line case: the test fails, although the wiring is correct. The merge adds the missing `docs/JOURNAL.md` line (TP366-2).

### Interaction design

The PR changes no page. The surface is one record and two test names. They use the same words as the code, and no color carries information. No browser check and no stress walk ran, because no screen changes.

Not checked: a drag in a browser, and the positive control of the audit loop.
