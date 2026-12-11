# Pull-tickets run 2026-12-11 18:52 UTC

Routine `pull-tickets (all repos)`, round L. Harness source `johnyuencm/harness` at `24c8629a`. Limit 2 tickets. No carry-over was in progress, so the run claimed 2 new tickets.

| Repo | Ticket | Result | PR |
|------|--------|--------|----|
| SImpleFP | #141 annual label "FY2024 FY" | TL+PM PASS, UA PASS | SImpleFP#188 |
| CoursesPlanner | #165 grade floor kept as its own node | TL+PM PASS, UA PASS | this PR |

## New issues

- SImpleFP#187: quarterly Overview labels the 10-K row "Annual report · FY2024 Q4".
- CoursesPlanner#206: parser shapes not in the data (grade after a group, leading or comma grade, two floors, "Instructor" split at "or").
- CoursesPlanner#207: short "Requires X" line drops the grade floor; long rail line; "1 credits".

## Skipped candidates

- harness#337 and #313: open PRs #339 and #340 link them or touch the same files.
- TravelBuddy-Pro#751: the standing merge bar pauses the quick-add money seam.
- CoursesPlanner#172 and #173: they need open PR #171.
- SImpleFP#137: open PR #148 links it.
- vpn#2: Windows-only scripts; this machine has no `pwsh`, so no verify.
- Decide items (owner): TravelBuddy-Pro#714 part 3 (#682), TravelBuddy-Pro#774, CoursesPlanner#110 (Cloudflare credentials).

## Notes

- A SImpleFP full `npm test` run once reported 697 tests, not 698. The missing test passes alone and in the next full run. The report probably dropped it at `--test-force-exit`.
- Merges wait for the merge routine.
