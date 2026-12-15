# Pull-tickets run 2026-12-15 18:52 UTC

Routine `pull-tickets (all repos)`, round T. Harness source `johnyuencm/harness` at `0c9182d6` (private clone, `origin/HEAD`). Limit 2 tickets. Round S PRs (#237, #239) were still open, so the merge routine owns them; no carry-over was in progress. Both tickets scored 110.

| Rank | Repo | Ticket | Score | Result | PR |
|------|------|--------|-------|--------|----|
| 1 | CoursesPlanner | #235 course card footer overflows at narrow widths | 110 (bug, ready-for-agent, small) | TL+PM PASS-WITH-NITS, UA PASS-WITH-NITS | CoursesPlanner#244 |
| 2 | harness | #262 npm audit decisions for CoursesPlanner | 110 (security +80, ready-for-agent +50, Low -20) | TL+PM PASS-WITH-NITS, UA PASS-WITH-NITS, one fix round, fix review PASS-WITH-NITS | this PR |

Claims: CoursesPlanner#235 comment 7746227887, harness#262 comment 7746228315.

```mermaid
flowchart LR
  A[#235 at bfa9e09] -->|TL+PM PASS-WITH-NITS| B[5d428da]
  B -->|UA PASS-WITH-NITS| C[#244 d43ae37]
  D[harness#262 at 84fa749] -->|TL+PM PASS-WITH-NITS| E[176a41e]
  E -->|UA PASS-WITH-NITS| F[fix 44a3e7c]
  F -->|fix review PASS-WITH-NITS| G[this PR]
  G -.->|4 medium, 3 low| H[#242]
```

## Merge note

- `git merge-tree` of #244 with #237 and #239: no conflict.
- This PR adds lines to `docs/knowledge/wiki/index.md` and `log.md`. #239 also adds lines there. Merge #239 first, then keep both sets of lines.

## New issues

- CoursesPlanner#242: recheck the npm audit decisions on 2027-01-05. A comment (7747094949) holds the fix-review items for the recheck procedure.
- CoursesPlanner#243: #235 UA M1 (focus goes to BODY after "Set as target", older than #235) and lows.
- harness#385 (`ready-for-human`): add the weekly security check to the owner's scheduled security routine (#262 criterion 3).

## Skipped candidates

- CoursesPlanner#238, #236, #233, #214 and TravelBuddy-Pro#751: lower score; limit 2.
- TravelBuddy-Pro#786: closed by a PR; waits on a human deploy step.
- CoursesPlanner#110: Cloudflare credentials (owner).
- CoursesPlanner#172, #173: linked to open PRs.
- CoursesPlanner#223: needs a human screen reader.
- Owner decisions: SImpleFP#136, #145, #147; TravelBuddy-Pro#714, #641, #410.
- Stale stacked PRs: workspace#13 (owner).
- GitHub Projects: no REST form (GraphQL blocked).
- No access: token-usage-widget, Hourbridge, blog-comments, WANDERERS. preMORTEM is archived.
- Default-branch CI: not checked (Actions blocked by billing).

## Notes

- Records were written only after the last review record. Round S lesson applied.
- Fix-loop rule: the fix review of `44a3e7c` found new medium items in the fix round. The run did not start a third patch round. The items moved to #242.
- harness#262 stays open: criterion 3 waits on harness#385. css-what was accepted by the agent; the owner must confirm it (open owner item in `docs/security/audit-decisions.md`).
