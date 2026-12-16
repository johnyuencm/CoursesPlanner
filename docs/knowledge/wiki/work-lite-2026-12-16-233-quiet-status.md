# work-lite 2026-12-16: #233 Explore map status regions stay silent at mount

- **Goal:** fix johnyuencm/CoursesPlanner#233. The zoom readout, the find status and the full screen status mounted with text in a live region.
- **Shipped:** CoursesPlanner#254, branch `claude/233-quiet-status`.
  - `components/course-graph.tsx`: `MapSummary` becomes `QuietStatus({ text, className, id })` for four regions. Regions stay in the page, empty; text enters only after a user event (PR #240 rule).
  - `app/globals.css`: three size and margin rules keep the base layout; the full screen selector is `> .graph-fullscreen-status`.
  - `tests/explore-loaded-status.test.ts` (3 new); `docs/reviews/2026-12-16-issue233-layout-probe.cjs`, `-ua-probe.cjs`.
- **Verify:** `npm test` 451 base, 454 head; typecheck 0; build 0. Layout same in 12 of 12 states. 11 mutants each fail a test.
- **Review:** TL+PM PASS-WITH-NITS at `0eaf6cd`; fix round `cdba888` (L1 `shortcut:` comment). UA PASS-WITH-NITS at `cdba888`, live probe at 390 and 1280 px.
  - Records: `docs/reviews/2026-12-16-issue233-*.md`.
- **Leftovers:** #253 (#218 proof on a fast server). #255 (find count per key; roadmap selector status at mount).
