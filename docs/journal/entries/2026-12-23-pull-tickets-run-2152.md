# Pull-tickets run 2026-12-23 21:52 UTC

Routine `pull-tickets (all repos)`, round AH. Harness source `johnyuencm/harness` at `342ca520` (private clone, `origin/HEAD`). Workspace `f7d4ea0`. Limit 2 tickets. Carry-over: TravelBuddy-Pro#828 from round AG. The boot hook gave no FAILED repo. It kept CoursesPlanner, token-usage-widget, Hourbridge and LLMBoardOfDirectors as they were (local work).

| Rank | Repo | Ticket | Signals | Result | PR |
|------|------|--------|---------|--------|----|
| 1 | TravelBuddy-Pro | #828 quick-add amount error stays after the amount changes (carry-over) | carry-over, bug, small UI | TL+PM PASS-WITH-NITS at `1ae2d4c`; UA PASS-WITH-NITS at `6391ad6` | TravelBuddy-Pro#842 (head `02f4c3b`) |
| 2 | CoursesPlanner | #325 low review items of PR #323 (audit record) | ready-for-agent, small, docs and test | TL+PM and UA PASS-WITH-NITS at `579bf82` (9 lows, 1 medium); fix round 1 `3c7eee5`; re-check PASS-WITH-NITS (3 lows and nits to #328) | this PR |

Claims: TravelBuddy-Pro#828 (round AG, comment 8004858320), CoursesPlanner#325 comment 8010341165. PR link on #828: comment 8010821500.

```mermaid
flowchart LR
  A[TB-Pro #828] -->|code 1ae2d4c| B[TL+PM PASS-WITH-NITS]
  B --> C[UA PASS-WITH-NITS]
  C --> D[TB-Pro PR #842]
  D -.-> E[TB-Pro #841]
  F[CP #325] -->|code 579bf82| G[TL+PM PASS-WITH-NITS]
  G --> H[UA PASS-WITH-NITS]
  H -->|fix round 1| J[3c7eee5]
  J -->|re-check PASS-WITH-NITS| I[this PR]
  I -.-> K[CP #328]
```

## TravelBuddy-Pro#828

- Fix: `expense-form.tsx` keeps the body that the server refused. The refusal shows only while the body is the same (`shownRefusal`). The focus effect returns early when the error element is missing.
- Verify: the CI chain steps 01-09 exit 0. `npm test` 258 files, 5222 passed, 1 skipped. Mutants: 5/5 (implementer) and 3/3 (TL+PM) killed. Live walk on `next dev --webpack` with a seeded Postgres DB: head 5/5, base 2/5. The UA stress walk gave 10 PASS.
- Follow-up: TravelBuddy-Pro#841 (UA F1 44px sheet jump, F2 re-announce, TL lows).

## CoursesPlanner#325

- Tests: test 4 checks every chain package of a "No" row; only an Evidence bullet frees one. Test 7: an accepted row must say No for the Worker bundle (any letter case).
- Record: Owner steps for #324; Recheck step 1 names Node 24 and the npm 10 fix hints; a reject or a "yes" to an optional override starts a fix issue.
- Verify at `3c7eee5`: typecheck 0, `npm test` 522/522, `mutants.mjs` 6/6 mutants fail, the #242 runner 9/9 fail. Node 22 and Node 24.
- UA325-1 (medium) is fixed: a comment on #321 does not start the recheck. The owner edits the #321 body instead.
- After the merge, post `artifacts/issue-325/comment-324.md` on #324. Its links go to `master`.
- Follow-up: CoursesPlanner#328 (N1 to N3). Fix round 2 was not run, to stop a fix loop.

## Merge note

- CoursesPlanner (this PR): `git merge-tree --write-tree` with `master` `3f613c0` gives no conflict.

- TravelBuddy-Pro#842: `git merge-tree --write-tree` with `main` gives no conflict.
- Do not merge before you read the reviews. The merge routine owns merges.

## Skipped candidates

- CoursesPlanner#306: needs the owner decision on the focus architecture.
- CoursesPlanner#324: `ready-for-human` (owner answers).
- Other eligible items: limit 2.
- GitHub Projects: no REST form (GraphQL blocked). Default-branch CI: Actions blocked by billing; all checks ran locally.

## Environment facts

- TravelBuddy-Pro vitest needs the four throwaway CI env values from `ci.yml`.
- TravelBuddy-Pro `next dev` rewrites `AGENTS.md`. Restore it after the run.
- Turbopack refuses a symlinked `node_modules`. Use `next dev --webpack` in a light seat copy.
- One DB per worktree. Drop the DB and the role after the run.
