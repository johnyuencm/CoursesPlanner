# work-lite 2026-12-12: #153 the board says when the course map loaded

- **Goal:** fix johnyuencm/CoursesPlanner#153. A screen reader user heard "Loading the course map" and then nothing when the board landed.
- **Shipped:** branch `claude/153-board-loaded-live`, PR #213.
  - `components/planner-board.tsx`: one `<p className="sr-only" role="status">` right after the page heading, in both returns. React keeps the same node, so the region is in the page before its text changes. It says "Course map loaded." when the catalog lands. A board that mounts with the catalog loaded stays silent (`useState(!catalog)`).
  - `tests/planner-loaded-status.test.ts`.
- **Verify:** `npm test` 420/420 (base 419); typecheck 0; build 0. Browser proof 16 PASS, 0 FAIL (the base build fails it). Mutants M1-M3 killed.
- **Review:** TL+PM and UA PASS-WITH-NITS at `0962024`.
  - Records: `docs/reviews/2026-12-12-issue153-*.md` on the PR branch.
- **Leftovers:** #211 (Explore has the same gap), #212 (fast-load double message).
