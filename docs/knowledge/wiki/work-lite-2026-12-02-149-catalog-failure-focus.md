# work-lite 2026-12-02: #149 catalog failure on Courses and Explore keeps focus and plain words

- **Goal:** fix johnyuencm/CoursesPlanner#149. On Courses and Explore, focus dropped to `<body>` after Try again. The refresh banner showed the raw error. A disabled Restore had no reason while the plan loaded.
- **Root cause:** Courses and Explore showed no h1 while the catalog was missing, so the #145 focus step had no target. The banner printed `catalogError` as is. `plan-backup.tsx` had no reason for the "plan not loaded" state.
- **Shipped:** branch `fix/149-catalog-failure-focus`.
  - `bc3e6cb`, `cefc905`, `906e59f`: the Courses h1 moves outside the Suspense (now in the server HTML). The new `components/explore-heading.tsx` shows in the loading, failed and loaded states and in the map-code fallback.
  - `24c6e9b`: the banner says "The catalog did not refresh. The last loaded catalog is still in use." The raw error goes to the console (the #145 provider code).
  - `90b3c58`: Restore says "Wait for your saved plan to finish loading before restoring." It is tied by `aria-describedby`.
  - `7fa11c9`, `6321dae`: `tests/catalog-retry-focus.test.ts` (renamed from `planner-retry-focus.test.ts`) runs 5 pages: fail, retry fail, retry load. Focus stays on the same h1.
  - `302b5c5`, `16503e6`: proof scripts `docs/reviews/2026-12-02-issue149-{browser-proof,load-shifts}.cjs`.
- **Verify:** `npm test` 0 (377 pass; base 370); `npm run typecheck` 0; `npm run build` 0. Browser proof on wrangler dev: 34 of 34 at 1280 and 390 px. Record: `docs/reviews/2026-12-02-issue149-verification.md`.
- **Review:** TL r1 PASS (M-1: no test for a good retry; M-2: proof results not committed). PM r1 PASS (M1: no verification record). The fix round added the test (mutation M7 now fails it), hardened the scripts and added the record. UA r1 PASS at `e640619`, with a live walk.
  - Records: `docs/reviews/2026-12-02-issue149-{tech_lead,project_manager,user_advocate,verification}.md`.
- **Architecture:** one candidate, done: one shared `ExploreHeading` serves the 3 places that show the map heading (fallback, failed, loaded). No other candidate in this diff.
- **Leftovers:** #162 (UA M1: a failed operator refresh banner hides under the sticky top bar; UA L1 and L2; load layout shift above 0.1; Explore has no h1 in the server HTML). TL L2 accepted: the readable 4xx refresh reasons now go to the console only, as the issue asks. Older #145 records keep the old test file name on purpose.
