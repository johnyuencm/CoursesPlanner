---
reviewed_head_sha: d58f7dea8573810b6cadde9454f1e8d4d2213aed
---

# #328 review: user_advocate (last seat)

- **Issue:** johnyuencm/CoursesPlanner#328. Context: #321, #324 and their comments.
- **Range:** `2fcb2e0..d58f7de`. The light copy is at `0e21ac0`, which adds only the TL+PM review.
- **Verdict: PASS-WITH-NITS.** No high finding. 1 medium finding (UA328-1) needs a follow-up ticket before #321 runs. 4 low findings and 1 nit follow. None blocks the merge of #328.
- I do not repeat TL+PM findings L1 to L5 (`docs/reviews/2026-12-24-328-tech_lead-project_manager.md`).

## Commands and exit codes

All commands ran in the light copy, Node 22.23.5.

| Command | Exit | Result |
|---|---|---|
| `npm test` | 0 | 612 tests, 612 pass, 0 fail |
| `node artifacts/issue-325/mutants.mjs` | 0 | 22 of 22 PASS. "none" and the right record pass. 20 mutants fail. I read each failure message (UA328-4). |
| Guard and loop of Evidence, extracted with `awk` to the scratchpad, run with `bash` and no `.cloudflare/output` | 1 | One `STOP` line, no count line. Live behavior agrees with Recheck step 4. |
| `gh api repos/johnyuencm/CoursesPlanner/issues/{321,324,328}` and `/comments` | 0 | #321 open, label `ready-for-agent`. #324 open, label `ready-for-human`. |

I did not run `npm run build`. The guard ran on a missing folder only. Test 8 covers the empty and full folders.

## Walk of each user path

```mermaid
flowchart LR
  subgraph A["(a) owner on #324"]
    A1["read comment 01:07 UTC"] --> A2["read correction comment-324.md"] --> A3["answer on #324"]
    A2 -.-> Q2["which old sentence is wrong? UA328-2"]
    A3 -.-> Q3["who closes #324? UA328-3"]
  end
  subgraph B["(b) recheck agent on #321"]
    B1["steps 1 to 5"] --> B2{"step 4 or 5 fails?"}
    B2 -->|yes| B3["step 6: stop, open owner issue"] --> B4["skip steps 7 and 8"]
    B4 -.-> Q1["#321 and #324? UA328-1"]
    B1 -.-> B5["STOP line: check npm run build"] -.-> Q5["retry or stop? UA328-5"]
  end
  subgraph C["(c) future editor"]
    C1["break a rule"] --> C2["npm test"] --> C3["read error text"] -.-> Q4["can fix? UA328-4"]
  end
```

## Findings

### UA328-1 (medium): after a stop, the record does not say what to do with #321 and #324

- `docs/security/audit-decisions.md:202` says: stop, open an owner issue, "A stop skips steps 7 and 8."
- Step 8 (`:207-208`) is the only step that opens the next recheck issue and moves the date. No step says to close, relabel or comment on #321 after a stop.
- #321 stays open with the label `ready-for-agent`. The pull-tickets routine reads open issues and their bodies (`:165`). So the next run can take #321 again, hit the same stop, and open a second owner issue for the same failure.
- #324 also gets no word. Step 7 is skipped, so the owner answers on #324 are not applied. The owner sees no reply on #324 and no link to the new owner issue. The owner has 2 open owner issues and no rule says which one to answer first.
- The issue prompt asks: "After a stop, does the recheck agent know what to do with #321 and #324?" A literal reader does not know.
- TL+PM and the wiki leftover call this out of scope for #328. I agree that it does not block #328. But the stop path is new in this change, and #321 can start before 2027-01-23 ("Start now."). Open a follow-up ticket before #321 runs.

### UA328-2 (low): the correction comment does not name the old #324 wording that is now wrong

- `artifacts/issue-328/comment-324.md:3-5`. The bullet titles do not match the bullet titles of the #324 comment of 2026-12-24 01:07 UTC:
  - "When this issue closes" corrects "Who updates the record".
  - "If an advisory lists ..." corrects "Pass result of the vinext advisory page".
  - Only "To start the recheck before 2027-01-23" keeps its title.
- The correction does not quote the 2 sentences that are now wrong: "When each item has an answer, the recheck closes this issue." and "or to the date of today".
- The option "or to the date of today" goes away with no word. An owner who skims can still use it. Then the #321 body reads "Start on 2026-12-25, or earlier at the next bump ...", which is the N2 problem again.
- Line 8, "The other steps in the comment above stay the same", needs the reader to compare both comments line by line.
- TL+PM L3 covers only the count "two steps". This finding is about the mapping.

### UA328-3 (low): no named actor closes #324 after the merge

- `docs/security/audit-decisions.md:205-206` tells the recheck agent to ask in the PR body for the close, and to close only after the merge. The recheck session usually ends when it opens the PR. So the agent that reads step 7 is not there at the merge.
- `artifacts/issue-328/comment-324.md:3` tells the owner: "It closes this issue only after the pull request ... merges". "It" is the recheck. In practice the person who merges must close #324.
- Result: the owner can wait for a close that does not come, or close #324 without the link comment that `:206` asks for.
- TL+PM L2 covers the close keyword in the PR body. This finding is about who does the close.

### UA328-4 (low): 2 test messages read as a statement of fact, not as a rule to fix

- `tests/audit-decisions.test.ts:233-234` (test 14). The failure prints `error: 'the owner answers step closes the owner issue only after the merge'`. To a future editor, this reads as a true sentence, not as a missing rule. It does not quote the required phrase, which is only in the regex at `:231`.
- If an editor renames the step so that `/owner answers/` finds no step (`:232`, `?? ""`), the same message shows. The real cause, "no owner answers step", is hidden.
- `tests/audit-decisions.test.ts:166` (test 8) prints `error: 'the STOP line tells the reader to check npm run build'`. Same form.
- Compare test 13 and test 15. They print the exact text to write: `step 8 must say "Skip this step when step 6 stopped the recheck."`. That form is easy to act on.

### UA328-5 (low): the STOP hint and step 6 give different next steps

- The `STOP` line (`docs/security/audit-decisions.md:81`) says "Check that npm run build exited 0". This tells the agent to fix the build and run step 4 again.
- Step 4 (`:194-195`) says that a `STOP` fails the step. Step 6 (`:202`) says that a failed step 4 stops the recheck and opens an owner issue.
- The record does not say if the agent can fix a local cause (for example, no `npm ci`, or a network error in the build) and run step 4 again before the stop. One agent can open an owner issue for a fault it can fix. Another agent can retry without a limit.

### UA328-6 (nit): the STOP pointer to `docs/deploy.md` has no section and no fix

- `docs/deploy.md:39` ("How it works") gives the same path as `B`. When the build exits 0 but writes to a new path, both the record and `docs/deploy.md` are out of date. The `STOP` line does not say "set `B` to the folder that the build wrote".

## Interaction design (docs, shell text and test messages; no GUI)

There is no app screen in this change. Item 7 of the seat prompt (`designing-ux-mechanics` stress walk) does not apply.

| Rule | Note |
|---|---|
| Consistency | Good. "owner issue", "Start now." and the skip clause use the same words in Owner steps, Recheck and the tests. The correction comment breaks this with new bullet titles (UA328-2). |
| Shortcuts for frequent users | Good. The guard and the loop are one copy-paste block. The mutant runner is one command. |
| Informative feedback | Better. `STOP` now ends the loop, and exit 1 shows the fail (live run). Test 14 and test 8 messages are weak (UA328-4). |
| Closure | Partial. A pass path ends at step 8. A stop path has no end state for #321 and #324 (UA328-1). |
| Simple error handling | Partial. `STOP` gives a recovery hint. It conflicts with step 6 (UA328-5). |
| Easy reversal | Good. The owner answers by comment and edits no file. Close only after the merge prevents an early close. |
| Internal locus of control | Partial. The owner cannot see who closes #324 (UA328-3). |
| Reduced short-term memory load | Partial. The owner must compare 2 #324 comments line by line (UA328-2). |
| Clarity and hierarchy | Good. Numbered steps, one rule for each bullet. |
| Accessibility (TTY, no color) | Good. All output is plain text. No information is in color only. |

## What works

- N1: the early close is gone, in step 7 and in Owner steps.
- N2: "replace the whole sentence ... with "Start now."" matches the real #321 body ("Start on 2027-01-23, or earlier at the next bump of ..."). The edit leaves no tail.
- N3: `section()` skips fenced code. The right record in the runner proves it.
- UA333-1: live run with no bundle prints one `STOP` line and exits 1. No "bundle 0" line follows.
- UA333-3: the runner removes its temp folder on exit.
- TP333-3: steps 6, 7 and 8 agree that a stop skips steps 7 and 8.
