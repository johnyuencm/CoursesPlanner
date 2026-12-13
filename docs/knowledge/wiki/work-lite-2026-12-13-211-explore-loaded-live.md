# work-lite 2026-12-13: #211 the Explore page says when the course map loaded

- **Goal:** fix johnyuencm/CoursesPlanner#211. The Explore page gave no sign when the course map finished loading (same gap as #153 on the planner).
- **Shipped:** branch `claude/211-explore-loaded-live`, PR #219.
  - `components/explore-workspace.tsx`: a `sr-only` `role="status"` line says "Course map loaded." only when the map landed after a wait (`waited` is true when the catalog or the map code was not ready at mount).
  - `components/course-graph.tsx`: an optional `onLanded` prop. JSDoc: may be called more than once; keep it idempotent.
  - `tests/explore-loaded-status.test.ts`: 3 tests.
- **Verify:** `npm test` 422 pass; typecheck 0; build 0. Browser proof 66 PASS, 0 FAIL (base 18 FAIL). Trial merge with #213: clean.
- **Review:** TL+PM PASS-WITH-NITS at `dffc0aa` (N1 `useCallback`, N2 third test; fixed in `ac2b163`, `fc5ef5e`). UA PASS-WITH-NITS at `7e410ac`.
- **Leftovers:** #218 (test order dependency; map summary speaks on mount). Explore CLS 0.245 noted on #162.
