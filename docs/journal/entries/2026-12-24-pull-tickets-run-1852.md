# Pull-tickets run 2026-12-24 18:52 UTC

Routine `pull-tickets (all repos)`, round AI. Harness source `johnyuencm/harness` at `812bad46` (private clone, `origin/HEAD`). Workspace `f7d4ea0`. Limit 2 tickets. No carry-over. The boot hook gave no FAILED repo. It kept CoursesPlanner, token-usage-widget, Hourbridge and LLMBoardOfDirectors as they were (local work).

| Rank | Repo | Ticket | Signals | Result | PR |
|------|------|--------|---------|--------|----|
| 1 | SImpleFP | #250 Rivian net income wrong or missing | ready-for-agent, bug | TL+PM PASS-WITH-NITS, UA PASS at `0da02a4` | SImpleFP#271 (head `9435b80`) |
| 2 | CoursesPlanner | #328 low review items of PR #329 (audit record) | ready-for-agent, small, docs and test | TL+PM and UA PASS-WITH-NITS at `d58f7de` (UA328-1 medium); RCA; fix round 1 `688ba99`; re-check PASS-WITH-NITS | this PR |

Claims: SImpleFP#250 comment 8043268684, CoursesPlanner#328 comment 8043269412. PR link on #250: comment 8044338238.

```mermaid
flowchart LR
  A[SImpleFP #250] -->|code 0da02a4| B[TL+PM PASS-WITH-NITS]
  B --> C[UA PASS]
  C --> D[SImpleFP PR #271]
  D -.-> E[#270, #272]
  F[CP #328] -->|code d58f7de| G[TL+PM PASS-WITH-NITS]
  G --> H[UA PASS-WITH-NITS, UA328-1 medium]
  H --> R[RCA: lifecycle table]
  R -->|fix round 1| J[688ba99]
  J -->|re-check PASS-WITH-NITS| I[this PR]
  I -.-> K[#321 body notes]
```

## SImpleFP#250

- Fix: `metric-policy.ts` adds the opt-in flag `laterConceptsAreFallbacks`, set only on `net_income`. `normalize-metric.ts` `pickLatestCompatible` makes the earlier concept win at any filed date. So `NetIncomeLoss` beats `ProfitLoss`.
- Verify: tsc 0, lint 0, `audit:next` 0, build 0. `npm test` 851 tests, 828 pass, 0 fail, 23 skipped (DB). Mutants 5/5 killed. Snapshot diff: 19 keys, all Rivian net income. Walk at 390 px: 26 checks PASS.
- Rivian now shows 5 of 5 quarterly and 2 of 2 annual values, all `NetIncomeLoss`.
- Only Rivian has `ProfitLoss` among the fixtures (TL+PM L1). The PR body says so.
- Follow-ups: SImpleFP#270 (growth across concepts, other mixed lists, cross-unit edge, UA U1), SImpleFP#272 (Report tab growth dash has no reason). Flake note on SImpleFP#204 (comment 8044201933).

## CoursesPlanner#328

- The fixes from #325 kept making new lows. The CLAUDE.md fix-loop rule applied. RCA: `docs/reviews/2026-12-24-rca-audit-record-loop.md`.
- Fix round 1: one "Issue states" table in `docs/security/audit-decisions.md`, where every state has an actor and an exit. Test 16 checks the table. Four table mutants fail test 16. L1, L3, L5, UA328-2 and UA328-4 are fixed.
- Decisions in the table: `ready-for-human` stays on #324 until the merge routine closes it. A stop opens one stop issue and comments on it on a re-run. A local cause gets one retry.
- Verify at `688ba99`: typecheck 0, `npm test` 613/613, `mutants.mjs` 31/31, the #242 runner 10/10. Node 22 and Node 24.
- The re-check found 4 new lows. With L2, L4, UA328-6 and 2 implementer notes, they are 9 items in `artifacts/issue-328/recheck-notes-321.md`. That text is now in the #321 body. No new follow-up issue, by the RCA plan.
- After the merge, post `artifacts/issue-328/comment-324.md` on #324. Its links go to `master`.

## Merge note

- CoursesPlanner (this PR) and SImpleFP#271: `git merge-tree --write-tree` against the default branch gives no conflict.
- Do not merge before you read the reviews. The merge routine owns merges.

## Skipped candidates

- CoursesPlanner#353: another pull-tickets cycle claimed it at 18:44.
- harness#454 (mirror wiki catch-up): `decide`. The catch-up removes public features. The claimant unassigned.
- CoursesPlanner#324: the owner comment was already posted (comment 8015549532).
- Other eligible items: limit 2.
- GitHub Projects: no REST form (GraphQL blocked). Actions blocked by billing; all checks ran locally.

## Environment facts

- tsx makes a Unix socket at `$TMPDIR/tsx-0/<pid>.pipe`. A long `TMPDIR` passes the 107-byte limit and fails with `EADDRINUSE`. Use a short `TMPDIR`.
- `review-commit-check.mjs` fails on any non-review path after the reviewed head, also logs. Put seat logs under `artifacts/reviews/`.
