# work-lite 2026-12-16: #246 Course card grid has 2 columns up to 1379 px

- **Goal:** fix johnyuencm/CoursesPlanner#246. At 1181–1379 px the /courses grid had 3 narrow columns, and card footers wrapped to 3 rows.
- **Shipped:** this PR, branch `claude/246-card-footer-rows`.
  - `app/globals.css`: `@media (max-width: 1379px)` gives `.course-grid` 2 columns; the 1180 px block no longer sets it.
  - `tests/course-grid.test.ts`: reads the column count per width from the CSS; throws on an unknown at-rule or a grid shorthand.
  - `docs/reviews/2026-12-16-issue246-live-proof.cjs`: base 174/20, head 194/0.
- **Verify:** `npm test` 458 base, 459 head; typecheck 0; build 0. Page 3–5% longer; cards about 30% shorter.
- **Review:** TL+PM PASS-WITH-NITS at `f61e579`; fix round `003fb73` (findings 2, 3). UA PASS-WITH-NITS at `003fb73`.
  - Records: `docs/reviews/2026-12-16-issue246-*.md`.
- **Leftovers:** #257 (20 px default font, 1380–1599 px). #256 (toolbar 7.1 px overflow at 1181 px, also on base).
