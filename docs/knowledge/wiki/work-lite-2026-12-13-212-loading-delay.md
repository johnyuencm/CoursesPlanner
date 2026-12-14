# work-lite 2026-12-13: #212 the loading state shows only after 300 ms

- **Goal:** fix johnyuencm/CoursesPlanner#212. A fast load said "Loading the course map" and then "Course map loaded." right after it.
- **Shipped:** branch `claude/212-loading-delay`.
  - `components/ui.tsx`: `useSlowLoad(waiting)` returns `slow` (300 ms passed, show the text) and `shown` (the text really showed). One wait per mount.
  - The planner board and the Explore view each own one clock and pass it through `SlowLoadContext`. A loading state that mounts again does not wait again. The context default is silent. The `mapCodeLoaded` module flag is gone.
  - "Course map loaded." is said only when the content lands and `shown` is true. The server HTML and hydration render the empty region (no mismatch).
- **Verify:** `npm test` 443/443 (base 437); typecheck 0; build 0. Live proof `docs/reviews/2026-12-13-issue212-live-proof.cjs` 80 PASS, 0 FAIL at 1280 and 390 wide, including 4x CPU (base 30 FAIL).
- **Review:** TL+PM PASS-WITH-NITS at `bfd6487` (N3-N5 fixed in `7cd8781`..`46abc55`). UA PASS-WITH-NITS at `8cd40ec`.
  - Records: `docs/reviews/2026-12-13-issue212-{verification,tech_lead-project_manager,user_advocate}.md`.
- **Leftovers:** #226 (server HTML empty box, minimum show time, two clock starts, one 300 ms source, fake timers).
