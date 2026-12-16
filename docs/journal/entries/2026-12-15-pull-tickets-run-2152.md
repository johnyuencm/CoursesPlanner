# Pull-tickets run 2026-12-15 21:52 UTC

Routine `pull-tickets (all repos)`, round U. Harness source `johnyuencm/harness` at `fe417db5` (private clone, `origin/HEAD`). Limit 2 tickets. Round T PRs (#244, #245) and round S PRs (#237, #239) were merged, so no carry-over was in progress. The boot hook gave no FAILED repo.

| Rank | Repo | Ticket | Score | Result | PR |
|------|------|--------|-------|--------|----|
| 1 | CoursesPlanner | #243 focus lost after Set as target; wrapped footer; one width; proof states | 110 (ready-for-agent, bug, small) | TL+PM PASS-WITH-NITS, one fix round, UA PASS-WITH-NITS | CoursesPlanner#248 |
| 2 | CoursesPlanner | #238 loading heading in the accessibility tree; noscript line; no fade replay; timer test | 90 (ready-for-agent, small, a11y) | TL+PM PASS-WITH-NITS, record fix, UA PASS-WITH-NITS | this PR |

Claims: #243 comment 7751127594, #238 comment 7751128390. #238 tied with TravelBuddy-Pro#751 at 90; the lower number won.

```mermaid
flowchart LR
  A[#243 at 3a132a1] -->|TL+PM PASS-WITH-NITS| B[fix 2a2fed9]
  B -->|UA PASS-WITH-NITS| C[#248 8374feb]
  D[#238 at 81445b0] -->|TL+PM PASS-WITH-NITS| E[record fix 620e064]
  E -->|UA PASS-WITH-NITS| F[this PR]
  B -.-> G[#246]
  C -.-> H[#247]
  F -.-> I[#249]
```

## Merge note

- `git merge-tree` of this branch with #248 (`8374feb`) and with `master` (`3420ed9`): no conflict.
- #248 changes `components/target-path.tsx` and the card footer CSS. This PR changes `components/ui.tsx` and the loading tests.

## New issues

- CoursesPlanner#246: course card footers wrap to 3 rows at 1181-1358 px (#243 L2).
- CoursesPlanner#247: "Current target" gives no hint on how to change the target; no live message confirms a new target (#243 UA lows, older than #243).
- CoursesPlanner#249: faint loading flash at 4x CPU on Explore; backup text false with JS off. Comments add the TL unit-test gap and the #238 UA lows (F1-F4).
- CoursesPlanner#223: a comment adds the loading-box screen reader procedure (press H; detail read once).

## Skipped candidates

- TravelBuddy-Pro#751: same score as #238; #238 has the lower number.
- CoursesPlanner#236, #233, #214: lower score.
- CoursesPlanner#242: dated recheck on 2027-01-05.
- OpenApps#214 (security): owner decision. Dependabot alerts are a repository setting, and the fix moves Expo, which the owner rule (OpenApps issue 179) keeps as one planned upgrade.
- CoursesPlanner#110: Cloudflare credentials (owner).
- CoursesPlanner#172, #173: linked to open PRs.
- harness#262: waits on harness#385 (owner).
- Owner decisions: SImpleFP#136, #145, #147; TravelBuddy-Pro#714, #410.
- Stale stacked PRs: workspace#13 (owner).
- GitHub Projects: no REST form (GraphQL blocked).
- Default-branch CI: not checked (Actions blocked by billing).

## Notes

- Records were written only after the last review record.
- A seat worktree was first made inside `.worktrees/243/.worktrees/` by a relative path. It was removed at once. Make seats from the main clone: `git -C <clone> worktree add .worktrees/<seat>`.
- No real screen reader, Firefox or Safari was used. #223 holds the human check.
