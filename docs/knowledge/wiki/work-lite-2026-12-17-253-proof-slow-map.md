# work-lite 2026-12-17: #253 Explore #218 proof holds the map code so the loading state shows

- **Goal:** fix johnyuencm/CoursesPlanner#253. On a fast local server the map loaded before the 300 ms loading delay, so the 'Course map loaded.' checks failed.
- **Shipped:** this PR, branch `claude/253-proof-slow-map`.
  - `docs/reviews/2026-12-14-issue218-browser-proof.cjs`: holds the map code 600 ms with `page.route` (match: body text "Map legend"); exits 2 if nothing matched. Adds a fast-load case per width: loading box opacity below 0.1 and no loading speech. The FAIL detail names both causes.
  - `docs/reviews/2026-12-17-issue253-fast-load-timing.cjs`: timing script.
  - `docs/reviews/2026-12-17-issue253-verification.md`: evidence.
- **Verify:** base 24 PASS / 2 FAIL; head 30 PASS / 0 FAIL. `npm test` 458/458; typecheck 0; build 0. Mutants M1–M5 caught.
- **Review:** TL+PM PASS-WITH-NITS at `bff94e3`; fix round `fa952e7` (finding 1). UA PASS at `fa952e7`.
  - Records: `docs/reviews/2026-12-17-issue253-*.md`.
- **Leftovers:** #265 (300 ms timer race with React Suspense). #266 (fast-server condition; selector match check).
