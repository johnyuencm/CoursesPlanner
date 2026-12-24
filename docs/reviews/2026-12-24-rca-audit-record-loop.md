# RCA: the audit record review loop (#242, #323, #325, #328)

Date: 2026-12-24. Round AI of the pull-tickets routine. Trigger: the third review round of `docs/security/audit-decisions.md` found a new medium finding. The rule "when a fix loop repeats, stop patching" applies.

## Problem

- Impact: each fix round of the audit record opens a new follow-up ticket. The chain uses 2 implementers and 3 to 4 review seats per round, and the record never settles.
- Metric: new findings of medium or higher per review round. Now 1 (UA328-1). Target: 0, and no new follow-up issue from this record.

## Evidence

| Round | Change | Review result | New follow-up |
|---|---|---|---|
| #242 / PR #323 | recheck, owner issue #324 | lows UA323-1..3 | #325 |
| #325 / PR #329 | owner steps, start early, close #324 | 1 medium (UA325-1: a comment does not start #321), 8 lows; re-check 3 nits | #328 |
| PR #333 (past-commit fixes) | recheck stop on a missing bundle | lows TP333-2..4, UA333-1, UA333-3 | added to #328 |
| #328 (this PR) | stop skips steps 7 and 8; close after merge | 1 medium (UA328-1: no step for #321 and #324 after a stop), 10 lows | would be the 4th |

- Each medium finding is a lifecycle branch with no rule: "how does the recheck start early" (UA325-1), "what happens after a stop" (UA328-1).
- Each fix added a new branch in prose (start early, close, stop). Each new branch then had its own missing exits.
- The merge of PR #329 closed #324 by mistake, from the phrase "closes #324" in a commit subject that the record text suggested.
- Tests 13 to 15 check that a phrase is present. They do not check that every branch has an exit.

## 3 Whys

- **Why 1:** why does each round find a new medium? A reviewer walks one more path literally and finds a branch with no next step.
- **Why 2:** why do branches have no next step? The owner and recheck lifecycle exists only as prose spread over Owner steps, Recheck steps 6 to 8 and the #324 comments. Each fix adds sentences for one path. Nobody lists all states and exits at once.
- **Why 3:** why is there no list? The record started as a decision table for npm findings. The process around it (owner issue, recheck issue, stop, close) grew one finding at a time, and the review rule sends every low to a new follow-up issue. So the chain has no end condition.

Dominant mechanism: a state machine written as prose, plus a rule that turns every low into a new ticket.

## Solution plan

1. Add one lifecycle table to the record: each state of #321 and #324 (waiting, owner answered, recheck running, stopped, answers PR open, merged), and for each state the event, the actor and the issue action. Every state must have an exit. UA328-1, UA328-3 and UA328-5 become rows.
2. Add one test: each state in the table has at least one exit row, and each exit names an actor.
3. Fix only the trivial lows in the same fix round: L1, L3, L5, UA328-2, UA328-4. Put the rest (L2, L4, UA328-6) as notes in the #321 body for the next recheck, not in a new issue.
4. The re-check seat checks the table for complete exits only. Lows from the re-check go into the #321 notes. This record opens no new follow-up issue.

## How the plan solves it

- Plan step 1 attacks Why 2: all branches are in one place, so a missing exit is visible as an empty cell, not found by a new literal walk.
- Plan step 2 keeps it so: a future edit that adds a state with no exit fails a test.
- Plan steps 3 and 4 attack Why 3: the chain gets an end condition. Lows ride with the scheduled recheck (#321), which already reads this record.
- Guardrails: tests 1 to 15 and both mutant runners stay green; the record text keeps no closing keyword phrase; #324 stays open until the answers PR merges.

## Alternatives considered

- Patch UA328-1 with one more sentence: rejected. It repeats the mechanism.
- Move the process to a harness skill: rejected for now. It is larger and the record is the only user.
- Stop reviewing lows: rejected. The lows are real; they only need a bounded place.

## Verification

- Metric after the fix round: the re-check finds 0 medium findings, and every table state has an exit.
- No new follow-up issue is opened from this record in round AI.
