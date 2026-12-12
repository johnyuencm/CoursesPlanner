# Pull-tickets run 2026-12-12 21:52 UTC

Routine `pull-tickets (all repos)`, round O. Harness source `johnyuencm/harness` at `c847d8cb` (private clone, `origin/HEAD`). Limit 2 tickets. No carry-over was in progress, so the run claimed 2 new tickets. Both scored 50 (`ready-for-agent`, small, no linked PR).

| Repo | Ticket | Result | PR |
|------|--------|--------|----|
| CoursesPlanner | #153 the board says when the course map loaded | TL+PM PASS-WITH-NITS, UA PASS-WITH-NITS | CoursesPlanner#213 |
| CoursesPlanner | #141 one name and one list for the plan checks | TL+PM FAIL (B1), one fix round, UA PASS-WITH-NITS | this PR |

```mermaid
flowchart LR
  A[#141 at 3a8f5c7] -->|TL+PM FAIL B1| B[fix round a5b436f..81584d1]
  B -->|UA PASS-WITH-NITS| C[this PR]
  D[#153 at 0962024] -->|TL+PM and UA PASS-WITH-NITS| E[#213]
  C -.->|conflict: PageHeading line| E
```

## Merge note

#213 and this PR conflict in `components/planner-board.tsx`, on the main `PageHeading` line only. To resolve: keep the #141 `PageHeading` line, then add the #153 `{loadedStatus}` line. Taking the #153 side brings back `MAP_TIER_CHECKS`, and `tsc` fails. A trial merge with that resolution passed typecheck, `npm test` (424 pass, 0 fail) and build.

## New issues

- CoursesPlanner#211: the Explore page has the same "loaded" gap as #153.
- CoursesPlanner#212: on a fast load the loading state and "Course map loaded." both speak (UA-L3).
- CoursesPlanner#214: plan check wording follow-ups (Audit card "open", rail kind ids, long Map heading).

## Skipped candidates

- CoursesPlanner#110: Cloudflare credentials (owner).
- OpenApps#176: fixed in the default branch by #178.
- Issues whose stacked PR is already in the default branch: CoursesPlanner#151, #160, #166; SImpleFP#130, #137. The owner closes them; the list is on OpenApps#211 (comment 7660708831).
- SImpleFP#147 and TravelBuddy-Pro#714: owner decisions.
- TravelBuddy-Pro#410: a human runs a script on production.
- fanyou#26: blocked.
- harness#228: parent issue.
- Large items: OpenApps#157, SImpleFP#79 (UI wiring), RwaArb#19 (the only review-eligible PR), the CoursesPlanner and OpenApps T-series.

## Notes

- Lesson: the implementer deferred the Plan validity card text as "out of the Expected list". The TL+PM seat found that it was the same false text the issue removes. Ask implementers to search for every sibling string of the text they change.
- 23 stacked PRs are open but already in their default branch (OpenApps#211 comment). They need the owner to close them.
- Merges wait for the merge routine.
