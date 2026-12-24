# 2026-12-23 pull-tickets run (all repos, limit 2)

This run used the private harness clone at `fe1625a`.

## Ranked frontier (top)

| Repo | # | Score | Result |
|------|---|-------|--------|
| OpenApps | 242 (PR #240, #154) | carry-over | Fixed, full panel PASS, merged `6f24bda`. |
| CoursesPlanner | 331 | 140 | Fixed, 2-seat review PASS, PR #339. |
| TravelBuddy-Pro | 410, 666, 786 | 140 / 90 / 90 | Not worked. Each waits for a human step (production script or deploy). |
| TravelBuddy-Pro | 714 | 140 | Not worked. Part 3 waits for the decision in #682. |
| SImpleFP | 244, 78 | 60 | Not worked. Another pull-tickets cycle claimed them today. |

## Facts for the next run

- GitHub Actions does not start jobs: account payment or spending limit (TravelBuddy-Pro#845). Red checks on `SImpleFP`, `TravelBuddy-Pro` and `OpenApps` have this cause. The runs used local verify.
- The review-commit check fails when the orchestrator edits a record outside the review paths during a panel. Put such a note in the PR body.
- Follow-ups filed: OpenApps#244 (double tap on "Launch once"). The #331 test lows are in CoursesPlanner#340.
