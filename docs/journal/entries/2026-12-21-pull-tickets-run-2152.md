# Pull-tickets run 2026-12-21 21:52 UTC

Routine `pull-tickets (all repos)`, round AD. Harness source `johnyuencm/harness` at `7ef95e71` (private clone, `origin/HEAD`); the pull-tickets and work-lite skills did not change since round AC. Limit 2 tickets. Carry-over: CoursesPlanner#162 from round AC. The boot hook gave no FAILED repo. Bases: CoursesPlanner `master` at `34d6a6e` (merged into the branch), SImpleFP `master` at `5f9a7078`.

| Rank | Repo | Ticket | Score | Result | PR |
|------|------|--------|-------|--------|----|
| 1 | CoursesPlanner | #162 Catalog refresh banner hides under the top bar; load CLS above 0.1 (carry-over) | 90 | PM and TL PASS-WITH-NITS at `78f0629`; fix round 2 `5766394`; TL re-check PASS and UA PASS-WITH-NITS at `5766394`; fix round 3 `33309f8`; UA re-check PASS | this PR |
| 2 | SImpleFP | #206 next-audit floor test reads only node_modules/next | 40 (bug, small, test-only; tie, lower number after skips) | TL+PM PASS-WITH-NITS at `876d309`; fix `23358e6`; UA PASS-WITH-NITS; fix `bb8dd24`; UA re-check PASS | SImpleFP#212 (head `798024c`) |

Claims: CoursesPlanner#162 (round AC, comment 7923113651), SImpleFP#206 comment 7927871931. PR link on SImpleFP#206: comment 7928559069.

```mermaid
flowchart LR
  A[#162 at 78f0629] -->|fix round 2 + merge master 34d6a6e| B[5766394]
  B -->|TL re-check PASS, UA PASS-WITH-NITS| C[fix round 3: 33309f8]
  C -->|UA re-check PASS| D[this PR]
  D -.-> E[#290, #291]
  F[SImpleFP #206] -->|TL+PM PASS-WITH-NITS| G[23358e6]
  G -->|UA PASS-WITH-NITS| H[bb8dd24]
  H -->|UA re-check PASS| I[SImpleFP PR #212]
```

## Merge note

- This PR already holds `origin/master` `34d6a6e` (with #286, `keepUndo`). The refresh outcome uses `announce(message, { keepUndo })`. It adds no second mechanism.
- Run `git merge-tree --write-tree` against `master` and the open PRs before the merge. The final-heads file has the results.
- SImpleFP#212: `git merge-tree` with `master` `5f9a7078` gives no conflict.
- Do not merge before you read the reviews. The merge routine owns merges.

## New issues

- CoursesPlanner#290: `announce` `keepUndo` merges into any live action toast, not only an Undo (TL L5, from #286).
- CoursesPlanner#291: Escape does not dismiss the toast; Dismiss sends focus to `<body>` (UA, older than #162).
- SImpleFP#211: closed as a duplicate of #140 (npm 10 drops lockfile `libc` fields; UA L2 of #206).

## Skipped candidates

- TravelBuddy-Pro#751: a standing Tech Review Circle decision pauses implementation on the quick-add seam.
- TravelBuddy-Pro#410: needs a human to count legacy hashes in production.
- zscore#1, SImpleFP#204, #147: owner decisions.
- CoursesPlanner#110: needs a Cloudflare deploy; no credentials in this session.
- OpenApps#176, CoursesPlanner#151, #160, #166: open linked PRs.
- harness#228 (large audit), CoursesPlanner#278, #285, #229, harness#427, TravelBuddy-Pro#822, #823: limit 2.
- GitHub Projects: no REST form (GraphQL blocked). Default-branch CI: Actions blocked by billing; all checks ran locally.

## Notes

- #286 merged during round AC (21:08 UTC). The #162 fix round then merged `master` and used `keepUndo`.
- Accepted low items: UA L2 (an empty gap while a scrolled page loads on Courses), TL N2 (every warning toast is now an assertive alert; all are failed user actions).
- Safari does no scroll anchoring, so the Overview `overflow-anchor: none` fix does not help there. The Overview box heights stay a `shortcut:` estimate.
- No real screen reader was used. Only Chromium was used.
