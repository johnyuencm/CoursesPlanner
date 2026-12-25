# Pull-tickets run 2026-12-25 09:39 UTC

Routine `pull-tickets (all repos)`, one cycle for one ticket. This run did the pick, the claim, the fix and the pull request. The review panel runs after it.

| Rank | Repo | Ticket | Score | Result | PR |
|---|---|---|---|---|---|
| 1 | CoursesPlanner | #321 recheck of the npm audit decisions | 170 | Done at `71a7ea9`, no review yet | this PR |

Claim: #321 comment 8062521184. The score has npm advisory (+80), `ready-for-agent` (+50) and a fix word (+40).

```mermaid
flowchart LR
  D["PR #354 bumps wrangler"] --> S["#321 can start before 2027-01-23"]
  S --> R["Recheck steps 1 to 8: the same 14 findings"]
  S --> N["Low notes: string test, STOP line, Issue states table"]
  R --> P["this PR"]
  N --> P
  P --> V["Review panel"]
  R --> X["Next recheck: #361 on 2027-01-25"]
```

## CoursesPlanner#321

- The audit gives the same 14 findings as on 2026-12-23. No decision changes. The next recheck is #361.
- The low notes of #321 are done. The review of PR #357 asked for a smaller record: Owner steps now points to the Issue states table and does not repeat it.
- Run record: [work-lite-2026-12-25-321-audit-recheck](../../knowledge/wiki/work-lite-2026-12-25-321-audit-recheck.md).
- Verify at `71a7ea9`, Node 24.22.3: typecheck 0, `npm test` 617/617, build 0, the #325 runner 49/49, the #242 runner 10/10.

## Merge note

- `git merge-tree --write-tree` with `master` at `0ef3961` gives no conflict. The merge result passes the typecheck and `npm test` (620/620).
- Do not merge before you read the reviews. The merge routine owns merges.
- After the merge, do the actions of the row Merged in [Issue states](../../security/audit-decisions.md#issue-states). The pull request body gives the issue numbers.

## Skipped candidates

- CoursesPlanner#330 and #360 have score 110. This cycle takes one ticket.
- CoursesPlanner#359: another cycle did it (PR #363).
- Tickets of private repos are not in this public file.

## Environment facts

- https://github.com/cloudflare/vinext/security/advisories gives HTTP 403 in a cloud session. Use the npm bulk endpoint.
- GitHub GraphQL and Projects give HTTP 403. Use `gh api` with REST.
