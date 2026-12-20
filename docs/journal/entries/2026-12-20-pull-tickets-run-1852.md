# Pull-tickets run 2026-12-20 18:52 UTC

Routine `pull-tickets (all repos)`, round AA. Three firings arrived together at 2026-12-20 18:53 UTC: 2026-12-19 18:52, 2026-12-19 21:52 and 2026-12-20 18:52. The session was idle between them, so the two 12-19 rounds did not run. This one round covers all three firings. Harness source `johnyuencm/harness` at `814aa8d3` (private clone, `origin/HEAD`). Limit 2 tickets. No carry-over: round Z2 PRs (SImpleFP#207) and CoursesPlanner#271 and #274 wait for the merge routine. The boot hook gave no FAILED repo. Base: CoursesPlanner `master` at `1462b09`. `npm ci` passes on that base.

| Rank | Repo | Ticket | Score | Result | PR |
|------|------|--------|-------|--------|----|
| 1 | CoursesPlanner | #255 Explore find count speaks on each key; selector status speaks at mount | 110 (ready-for-agent, a11y bug, small) | TL+PM PASS-WITH-NITS, fix round `851e3d0..d96bc4e`, UA PASS-WITH-NITS (M1), fix round `e09ff84..2f71fde`, UA re-check PASS-WITH-NITS | this PR |
| 2 | CoursesPlanner | #256 /courses toolbar and grid are wider than `.page-main` | 110 (ready-for-agent, UI bug, small) | TL+PM PASS-WITH-NITS, fix round `e97edb6..e909441`, UA PASS-WITH-NITS | CoursesPlanner#282 (head `a3ca504`) |

Claims: CoursesPlanner#255 comment 7892557183, CoursesPlanner#256 comment 7892557747.

```mermaid
flowchart LR
  A[#255 at dc8c098] -->|TL+PM PASS-WITH-NITS| B[fix d96bc4e: Enter speaks at once]
  B -->|UA PASS-WITH-NITS, M1| C[fix 2f71fde: errors speak]
  C -->|UA re-check PASS-WITH-NITS| D[this PR]
  D -.-> E[#278, #279]
  F[#256 at f6407c1] -->|TL+PM PASS-WITH-NITS| G[fix e909441: 100cqi cap]
  G -->|UA PASS-WITH-NITS| H[PR #282 head a3ca504]
  H -.-> I[#280, #281, #162 comment]
```

## Merge note

- `git merge-tree --write-tree` of this PR, PR #282 and `master` (`1462b09`), and of each with open PRs #157, #167, #171, #176, #193, #271, #274, #276 and #277: no conflict (checked by pushed SHA before the records commit).
- This PR and #282 touch different files, apart from the wiki `index.md` and `log.md`, which only this PR changes.
- Do not merge before you read the reviews. The merge routine owns merges.

## New issues

- CoursesPlanner#278: the #156 proof is stale (10 FAIL since #220). Comment 7893609702 links #255 TL finding L3.
- CoursesPlanner#279: #255 UA L1–L3 (two spoken messages per step; screen and spoken words differ, an owner decision; Escape drops focus).
- CoursesPlanner#280: 17 px sideways scroll at 320–336 px; no select cap above 620 px (#256 review).
- CoursesPlanner#281: #256 UA L2 and L3 (filter label styles, an owner decision; the sort control has no visible label).
- CoursesPlanner#162: comment 7894207780 with phone CLS numbers (0.245 and 0.558). These changes do not cause them.

## Skipped candidates

- harness#394: open linked PR SImpleFP#207.
- harness#427, SImpleFP#206, zscore#1, johnyc-infra#85 (score 70), johnyc-infra#97: not taken (limit 2).
- Decide items: SImpleFP#204 and #202, harness#395, zscore#1.
- harness#403: done by another session (harness PR #429 merged).
- Review-eligible past-commit and refactor PRs: not taken (limit 2).
- GitHub Projects: no REST form (GraphQL blocked).
- Default-branch CI: not checked (Actions blocked by billing). Local runs: typecheck, test, build and the live proofs.

## Notes

- The #255 implementer edited the #236 proof (another ticket) to accept the new status layout. The TL review found that the edit does not weaken it. #236 proof 32/0.
- #255: `npm test` 470/470. Proofs #255 56/0 (old code 4 FAIL), #220 130/0, #236 32/0. Mutants M1–M10 caught.
- #256: `npm test` 465/465. Proofs #256 129/0 (base 112/17), #246 194/0, #235 75/0.
- No real screen reader was used. Only Chromium was used.
- The CoursesPlanner clone has no remote-tracking refs for `claude/*` branches. Use pushed SHAs for `git merge-tree`.
- The local Postgres was left running for later sessions.
