# work-lite 2026-12-12: #141 one name and one list for the plan checks

- **Goal:** fix johnyuencm/CoursesPlanner#141. The Map tier said "Plan checks prerequisites and term order only." The planner checks more than that, and it has no term order check.
- **Root cause:** each place wrote its own list of checks (`MAP_TIER_CHECKS`, the heading, the rail, the toast). The lists drifted from the `PlanIssue` kinds.
- **Shipped:** branch `claude/141-plan-check-name`.
  - `lib/validation.ts`: `PLAN_CHECKS` (a `Record<PlanIssue["kind"], string>`) and `PLAN_CHECK_LIST`, a hand-written join so the server and the browser render the same text. A new kind fails `tsc` until it has a name.
  - The Map heading, the Map status card, the page description, the empty-plan rail and the chain toast use the list. `MAP_TIER_CHECKS` is deleted.
  - The Plan validity card text depends on `satisfied`, the issue count and the tier (B1).
  - The page description puts "only in your browser" in the first 160 characters (N1).
  - `GLOSSARY.md`: plan check, degree audit, and two more terms.
- **Verify:** `npm test` 423/423 (base 419); `npm run typecheck` 0; `npm run build` 0. Live walk: 5 programs at 1280 and 390 wide, no "term order" or "catalog-based checks", no console error, no sideways scroll.
- **Review:** TL+PM FAIL at `3a8f5c7` (B1: "Keep resolving catalog-based checks." on a Map plan with 0 issues). UA PASS-WITH-NITS at `81584d1`.
  - Records: `docs/reviews/2026-12-12-issue141-{verification,tech_lead-project_manager,user_advocate}.md`.
- **Leftovers:** #214 (Audit card "open", rail kind ids, long Map heading). Merge with #213 needs the `PageHeading` resolution in the journal entry.
