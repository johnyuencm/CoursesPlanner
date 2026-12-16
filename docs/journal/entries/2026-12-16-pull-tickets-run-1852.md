# Pull-tickets run 2026-12-16 18:52 UTC

Routine `pull-tickets (all repos)`, round V. Harness source `johnyuencm/harness` at `3861882b` (private clone, `origin/HEAD`). Limit 2 tickets. Round U PRs (#248, #250) are open and not merged, and no round U item was in progress, so there was no carry-over. The boot hook gave no FAILED repo.

| Rank | Repo | Ticket | Score | Result | PR |
|------|------|--------|-------|--------|----|
| 1 | johnyc-infra | #83 red CI on PR #80: three YouTube sheets break the chapter test | 120 (fix-pr, bug, small) | TL+PM PASS-WITH-NITS, PR body fix, UA PASS-WITH-NITS, UA fix `2409d45` | johnyc-infra#80 |
| 2 | CoursesPlanner | #233 Explore map: zoom, find and full screen status speak at mount | 70 (ready-for-agent, small) | TL+PM PASS-WITH-NITS, fix round `cdba888`, UA PASS-WITH-NITS | this PR (#254) |

Claims: johnyc-infra#83 comment 7782102251, CoursesPlanner#233 comment 7782180680.

```mermaid
flowchart LR
  A[#83 fix 0ade9c6] -->|TL+PM PASS-WITH-NITS| B[PR #80 body]
  B -->|UA PASS-WITH-NITS| C[UA fix 2409d45]
  C -.-> D[johnyc-infra#85]
  E[#233 at 0eaf6cd] -->|TL+PM PASS-WITH-NITS| F[fix cdba888]
  F -->|UA PASS-WITH-NITS| G[this PR]
  E -.-> H[#253]
  G -.-> I[#255]
```

## Merge note

- This PR changes `components/course-graph.tsx`, `app/globals.css` and `tests/explore-loaded-status.test.ts`. Open PRs #248, #250 and #251 do not change `components/course-graph.tsx`.
- `git merge-tree` with `master` (`3420ed9`) and with #248 (`8374feb`): no conflict.
- `git merge-tree` with #250 (`c588269`): three conflicts. Keep both sides in each.
  - `tests/explore-loaded-status.test.ts`: #250 adds `LOADING_SAID` next to the `regions()` line, which this PR changes to count `aria-live` too.
  - `docs/knowledge/wiki/index.md` (top) and `docs/knowledge/wiki/log.md` (end): both PRs add lines. Newest first in the index.
  - After the merge, run `npm test`.
- johnyc-infra#80: the fix is on the PR branch. The merge routine merges it. Issue #83 closes with that merge.

## New issues

- johnyc-infra#85: YouTube sheets need one header form and one title per line (#83 UA lows 3 and 4).
- CoursesPlanner#253: the #218 browser proof fails its two "Course map loaded." checks on a fast local server (base and head).
- CoursesPlanner#255: the find count speaks each keystroke; the roadmap selector status speaks at mount (#233 UA U1, U2; older than #233).

## Skipped candidates

- harness#386 (red CI on harness PR #383): another session is working on that branch (update at 18:37 UTC today), and an owner decision is pending (harness#389, RCA recommends a redesign).
- TravelBuddy-Pro#751: implementation is paused by the 2026-12-05 Tech Review Circle ("Implementation remains paused until resumed").
- CoursesPlanner#249: claimed, then released (comment 7782179886). Item 1 needs a design decision, and the code is on PR #250, which is not merged.
- CoursesPlanner#236: changes the same lines in `components/roadmap-selector.tsx` as open PR #251. Do it after #251 merges.
- CoursesPlanner#247, #246: build on PR #248, which is not merged.
- CoursesPlanner#214: lower score.
- CoursesPlanner#242: dated recheck on 2027-01-05.
- OpenApps#214 (security), CoursesPlanner#110, harness#262 and the old owner decisions: same reasons as round U.
- GitHub Projects: no REST form (GraphQL blocked).
- Default-branch CI: not checked (Actions blocked by billing). Local runs: blog `npm test`, CoursesPlanner typecheck, test and build.

## Notes

- Records were written only after the last review record.
- #233 review L1 (a window keydown listener runs before the user-event listener) is a latent trap. A window-listener fix failed 5 tests, because the fake DOM does not send events through `window`. It is a `shortcut:` comment now.
- johnyc-infra has no journal or wiki, so its records are in this run record and in `docs/reviews/2026-12-16-issue83-*.md` on `feat/video-pairs`.
- The real .mp4 lengths were not measured (renders are not in git). The sheet lengths come from `artifacts/video-pairs/reserve-story-run.md`.
- No real screen reader, Firefox or Safari was used for #233.
