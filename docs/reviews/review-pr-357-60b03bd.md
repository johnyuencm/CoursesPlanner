---
reviewers: tech_lead + project_manager (one combined seat), user_advocate (last seat, ran the merge); no seat wrote the PR
reviewed_head_sha: 60b03bde52c33c70a90b503bcb0e496ccdc5e758
base_master: 572d2c6b
verdict: PASS (TL+PM PASS, 4 LOW; UA PASS, 1 LOW; fix-now list empty)
date: 2026-12-25
---

# Review of PR #357 at `60b03bd`

PR #357 fixes R1 of the past-commit review 2026-12-25 0131. The Stopped row of "Issue states" gave the owner a label change that "Owner steps" did not give. The PR adds one bullet to `docs/security/audit-decisions.md` and test 17 to `tests/audit-decisions.test.ts`.

A 2-seat panel reviewed it, because the PR changes only docs and a test. No seat wrote a commit on the PR branch. Scratch logs are not committed.

```text
60b03bd --TL+PM PASS (4 LOW)--> --UA PASS (1 LOW)--> merge eb65158e
```

No high or medium finding exists, so no fix round ran. TPC357-1, TPC357-2, TPC357-3 and UA357-1 go to one comment on #321. The merge records fix TPC357-4.

## 1. Tech lead and project manager review

- Head: `60b03bde52c33c70a90b503bcb0e496ccdc5e758`. The PR is open and the head is unchanged.
- Base: `master` at `572d2c6b`. The branch is 1 commit ahead and 2 behind. The 2 commits are the merge of records PR #358. The merge state is clean.
- Scope: 3 files, +17.

### Verdict: PASS (4 lows, no fix now)

The bullet is correct. Test 17 fails when the bullet goes away. R1 is fixed.

### Findings

| Id | Severity | Location | Fix now |
|---|---|---|---|
| TPC357-1 | low | `tests/audit-decisions.test.ts:289` | no |
| TPC357-2 | low | `tests/audit-decisions.test.ts:291` | no |
| TPC357-3 | low | `docs/security/audit-decisions.md:165` | no |
| TPC357-4 | low | `docs/JOURNAL.md` (not in the diff) | no |

**TPC357-1 (low). Test 17 sees only sentences that start with "Replace the label".**
- An Owner row that says "Set the label `ready-for-human` on the recheck issue." passes the test with no Owner step.
- This case is planned. Note 7 in the body of #321 says "set `ready-for-human` on #321" when the owner closes the pull request.
- So the PR body claim "the next owner action in the table must also be in Owner steps" is too wide. The test name ("each label change") is also too wide.
- The present table has one owner label change, and the test covers it.

**TPC357-2 (low). The test compares exact words.**
- Two harmless edits fail it: a sentence that starts with a capital "Replace", and "the recheck issue (now #321)".
- The error message gives the sentence to write, so the repair is quick.
- A negated step ("do not replace the label ...") passes. A reviewer would see that.

**TPC357-3 (low). The bullet leaves out 2 facts.**
- The Stopped row also says "Keep the stop issue open until a recheck passes." The bullet does not. If the owner closes it early, the next stop opens a new one. Nothing is lost.
- A bump can start a recheck before its date, as PR #354 did for #321. After a stop, the state is Waiting, and the #321 body can still give 2027-01-23. The label change alone then does not ask for an immediate start. The bullet above it gives the "Start now." step.

**TPC357-4 (low). The new journal fragment has no line in `docs/JOURNAL.md`.** `docs/README.md:17` says that the index lists every entry. In this repo the merge records add the line (PM349-1, TP348-3).

### Round 5 and the RCA

**Call: the RCA covers this round. A new RCA is not necessary. The next medium finding on this record must make the record smaller.**

- The RCA is `docs/reviews/2026-12-24-rca-audit-record-loop.md`. Its cause is "a state machine written as prose".
- R1 is not a missing exit in the table. The table had the correct action, and Owner steps had a link to the table. The prose copy was not complete.
- The fix follows the RCA. It adds a structural check, it opens no new issue, and it does not add a state.
- The limit: the fix keeps 2 copies of one rule and tests that they agree. This is Why 2 of the RCA in a smaller form.
- If a review finds one more difference between the prose and the table, do not add a bullet or a test. Remove the lifecycle actions from Owner steps, and point to the rows with the actor Owner.

### The bullet against its sources

| Source | Result |
|---|---|
| Issue states, row Stopped | Agrees: the same label change, and the stop issue comes first. |
| Issue #321 now | Open, `ready-for-agent`. No stop has occurred, so the bullet is not needed yet. |
| Issue #324 now | Open, `ready-for-human`. Its correction comment says "Answer the stop issue first", with no label step. |
| pull-tickets skill, `SKILL.md:61` | Agrees: it drops `ready-for-human`. It also drops an issue that is "assigned to someone else". The record rejects that as R2, because runs claim with the owner login. |

### Checks (scratch copy, Node 22.23.5)

| Check | Result |
|---|---|
| `npm ci`, `npm run typecheck` | exit 0, exit 0 |
| `npm test` | 614 tests, 614 pass (as the PR says) |
| `node artifacts/issue-325/mutants.mjs`, `node docs/reviews/2026-12-23-issue242-mutants.mjs` | exit 0, exit 0 |
| CI "Typecheck, test, and build" on the head | success |
| Mutation 1: remove the bullet | test 17 fails (good) |
| Mutation 2: new Owner action "Replace the label `ready-for-agent` with `ready-for-human` ..." in the table | test 17 fails (good) |
| Mutation 3: the same action with "Set the label ..." | 17 pass (gap, TPC357-1) |
| Mutations 4 and 5: capital "Replace"; "(now #321)" | test 17 fails (strict, TPC357-2) |
| Mutation 6: "do not replace the label ..." | 17 pass (TPC357-2) |

- The build was not run here, by the brief. CI ran it.
- Repo rules: no break. No scratch path, machine path, secret or e-mail is in the changed files. The commit and the PR body have no closing keyword.
- Review record (`artifacts/reviews/2026-12-25-0131-past-commits-review.md`, on `master`): R1 is this PR. R2 and R3 are rejected with a reason. S1 is open issue #350.

### Fix-now list

Empty.

### Follow-up

- TPC357-1, TPC357-2 and TPC357-3: add one note to the "Notes for this recheck" section of #321. The RCA says that this record opens no new issue. For note 7, use the words "Replace the label ...", so that test 17 sees the row.
- TPC357-4: the merge records add the index line.
- #324: the merge routine adds the one-line note that the PR body names.

## 2. User advocate review

- Head: `60b03bde52c33c70a90b503bcb0e496ccdc5e758`. The PR is open and the head is unchanged.
- Reader: the owner, who follows "Owner steps" in `docs/security/audit-decisions.md`.
- **Verdict: PASS (1 low, no fix now).**

### Can the owner do the step?

| Question | Result |
|---|---|
| Can the owner do it without other text? | Yes. The bullet gives the trigger, the order, the 2 exact label names, the issue and the reason. |
| Is the order correct? | Yes. The owner answers the stop issue first, then changes the label. The Stopped row and the correction comment on #324 give the same order. |
| How does the owner learn of a stop? | The recheck agent comments on #324 with a link to the stop issue. The stop issue also has the label `ready-for-human`. |
| Does it agree with #321 now? | Yes. #321 is open with `ready-for-agent`. No stop has occurred, so the owner has nothing to do now. |
| Does it agree with #324 now? | Yes. #324 is open with `ready-for-human`. The bullet is about the recheck issue, so the owner does not change the label of #324. |
| Can the owner undo a mistake? | Yes. A label change is reversible. |

### Finding

**UA357-1 (low). The bullet says "the recheck issue" and gives no number.**
- The bullets before and after it say "#321". An owner who reads only this bullet must find the number.
- The link in the bullet goes to "Issue states", which says "the recheck issue, now #321".
- The general words are correct, because each recheck opens a new issue. The words "the recheck issue (now #321)" would help, but test 17 compares exact words (TPC357-2). Change both together.

### Interaction design

| Rule | Note |
|---|---|
| Consistency | The bullet has the same words as the Stopped row. |
| Shortcuts | Not applicable. This is a manual step that occurs rarely. |
| Feedback | The label shows on the issue at once. |
| Closure | The next bullet says what the pull-tickets run does then. |
| Error handling | The bullet says what occurs without the step: no run takes the issue. |
| Reversal | The owner can put the label back. |
| Control | The owner starts the step. No automation does it. |
| Memory load | Low. UA357-1 is the one item to look up. |

The PR has no app screen. So the stress walk does not apply.
