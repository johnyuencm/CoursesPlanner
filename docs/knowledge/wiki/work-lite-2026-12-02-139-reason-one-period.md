# work-lite 2026-12-02: #139 each requirement reason ends in one period

- **Goal:** fix johnyuencm/CoursesPlanner#139. The reason for an unverified requirement ended in `sources..` (two periods) on both tiers.
- **Root cause:** `formatExpression` (`lib/validation.ts`) used the catalog text of an "unknown" rule as a label with its final period. Each template adds one more period: `Could not verify <label>.`.
- **Shipped:** branch `fix/139-reason-double-period`.
  - `9dbbcc5`: red test, then the label drops its final periods.
  - `f1d7257`: trailing periods and spaces go together (`/[.\s]+$/`), so `"X. "` no longer gives `..`. An empty result still says "unspecified text".
  - `5b1a6cb`: the test also pins both plan-issue messages (prerequisite and corequisite).
  - `9fb0db2`: one exported helper `withoutFinalPeriod`. `formatExpression` and `requirementText` (`lib/course-pages.ts`, the pathway page) both use it.
- **Verify:** `npm test` 0 (373 pass, 0 fail; base 370); `npm run typecheck` 0; `npm run build` 0. Data scan over all 5 catalogs: 0 `..` in reasons, plan issues, labels and pathway text (base: 196 reasons, 196 plan issues).
- **Review:** TL r1 PASS and PM r1 PASS at `9dbbcc5`. UA r1 PASS at `9fb0db2`, with a live walk on vinext dev (Audit tier mscs-sea and Map tier cybersecurity-ms). No high or medium finding.
  - TL and PM lows, fixed in the round above: trailing space, honest test name, the same bug in `requirementText`.
  - TL low, accepted: `"X..."` loses its ellipsis. No catalog text ends in an ellipsis.
  - UA low, accepted: the graph rule label now has no final period for a rule that is only unknown. No edge can lead to such a course.
  - Records: `docs/reviews/2026-12-02-issue139-{tech_lead,project_manager,user_advocate}.md`.
- **Architecture:** the one candidate (two formatters with one rule) is done: `withoutFinalPeriod` is the single place. No other candidate in this diff.
- **Leftovers:** #160 (UA L1: a plan issue says its reason two times; UA L2: a Map-tier nested rule is about 700 characters). Both are older than #139.
