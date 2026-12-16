# work-lite 2026-12-15: #243 focus stays on Set as target

- **Goal:** fix johnyuencm/CoursesPlanner#243. After "Set as target", the button became a span and keyboard focus went to BODY.
- **Shipped:** CoursesPlanner#248, branch `claude/243-target-focus`.
  - `components/target-path.tsx`: one `<button>` in both states; `aria-disabled="true"` and no handler when current.
  - `app/globals.css`: both labels share one grid cell (one width); `.course-card-footer` uses `justify-content: flex-start`.
  - `tests/set-target-focus.test.ts`; `docs/reviews/2026-12-15-issue243-live-proof.cjs` (all card states, focus check).
- **Verify:** `npm test` 451 base, 452 head; typecheck 0; build 0. Live proof base 225/120, head 345/0.
- **Review:** TL+PM PASS-WITH-NITS at `3a132a1`; fix round `2a2fed9` (no `disabled` attribute, second press). UA PASS-WITH-NITS at `2a2fed9`, live keyboard, mouse and touch walk.
  - Records: `docs/reviews/2026-12-15-issue243-*.md`.
- **Leftovers:** #246 (3-row footers at 1181-1358 px). #247 (hint on how to change the target; live confirmation).
