# work-lite 2026-12-15: #235 the course card footer wraps inside its card

- **Goal:** fix johnyuencm/CoursesPlanner#235. On `/courses` the "Set as target" button left the course card at narrow widths.
- **Shipped:** CoursesPlanner#244, branch `claude/235-target-button-fit`.
  - `app/globals.css`: `.course-card-footer` gets `flex-wrap: wrap`, `min-height: 36px`, a top border and spacing.
  - `docs/reviews/2026-12-15-issue235-live-proof.cjs`: live proof at 15 widths.
- **Verify:** `npm test` 447/447 (base and head); typecheck 0; build ok. Live proof head 75/0, base 65/10. Card states head 75/0, base 63/12. 6 mutants.
- **Review:** TL+PM PASS-WITH-NITS at `bfa9e09`. UA PASS-WITH-NITS at `5d428da`, live walk (`docs/reviews/2026-12-15-issue235-ux-walk.cjs`).
- **Leftovers:** #243 (focus goes to BODY after "Set as target", older than #235; lows L1-L5).
