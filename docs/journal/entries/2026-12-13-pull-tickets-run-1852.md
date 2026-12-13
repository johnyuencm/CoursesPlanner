# Pull-tickets run 2026-12-13 18:52 UTC

Routine `pull-tickets (all repos)`, round P. Harness source `johnyuencm/harness` at `5434316f` (private clone, `origin/HEAD`). Limit 2 tickets. Round O PRs #213 and #215 are open and complete, so no carry-over was in progress. The run claimed 2 new tickets. Both scored 110 (`ready-for-agent` +50, `bug` +40, small +20). Default-branch CI was green on all 5 repos with Actions.

| Repo | Ticket | Result | PR |
|------|--------|--------|----|
| CoursesPlanner | #211 the Explore page says when the course map loaded | TL+PM PASS-WITH-NITS, one fix round, UA PASS-WITH-NITS | CoursesPlanner#219 |
| CoursesPlanner | #156 focus after Retry and Back; validator names the field | TL+PM PASS-WITH-NITS, one fix round (N1-N4), UA PASS-WITH-NITS | this PR |

```mermaid
flowchart LR
  A[#211 at dffc0aa] -->|TL+PM PASS-WITH-NITS| B[fix ac2b163..7e410ac]
  B -->|UA PASS-WITH-NITS| C[#219]
  D[#156 at c53c3fc] -->|TL+PM PASS-WITH-NITS| E[fix a37f981..3e87429]
  E -->|UA PASS-WITH-NITS| F[this PR]
```

## Merge note

- `git merge-tree` of this PR's code head `3e87429` with #219, #213 and #215: no conflict.
- #219 with #213: trial merge clean, 422 tests pass.
- #213 and #215 conflict on the planner `PageHeading` line. The resolution is in `2026-12-12-pull-tickets-run-2152.md`.
- This PR and #215 both add lines at the top of `docs/knowledge/wiki/index.md` and the end of `docs/knowledge/wiki/log.md`. Keep both sides, newest first in the index.

## New issues

- CoursesPlanner#218: #219 tests 2 and 3 depend on test order; the map summary `role="status"` speaks on mount.
- CoursesPlanner#220: roadmap selector retry feedback noun (U1), error span role and double read (U2), raw "Failed to fetch" text (U3).
- Comment on #162 (7679130314): Explore CLS 0.245 from `.static-page.course-index`. The #156 UA stress walk measured the same 0.245 on base and head.

## Skipped candidates

- CoursesPlanner#162: same score, not small (CLS and banner).
- CoursesPlanner#212, #214: wait on #213 and #215.
- CoursesPlanner#110: Cloudflare credentials (owner).
- SImpleFP#147 and TravelBuddy-Pro#714: owner decisions.
- TravelBuddy-Pro#410: a human runs a script on production.
- fanyou#26: blocked. harness#228: parent issue.
- Large items: SImpleFP#79, OpenApps#157, RwaArb#19, the CoursesPlanner and OpenApps T-series.
- Issues whose stacked PR is already in the default branch: CoursesPlanner#151, #160, #166; SImpleFP#130, #137 (list on OpenApps#211).
- Review-eligible PRs are the 12-13 past-commit fix PRs. The merge routine reviews them.
- GitHub Projects: skipped (no GraphQL in cloud sessions).

## Notes

- #156 keeps one `shortcut:` (focus falls to `<body>` if a retry leaves no university and no error). Current data cannot do this.
- #156 N4 test depends on an adapter quirk: `courseLeafProgramLinks` removes duplicates before it strips the query string. If that is fixed, the test needs a new bad input.
- Lesson: a light seat with a `node_modules` link to the main checkout fails the build when the main checkout has no `node_modules`. Link the seat to the item worktree's `node_modules` instead.
- Not checked: real screen-reader speech, Firefox and Safari, a real phone.
- Merges wait for the merge routine.
