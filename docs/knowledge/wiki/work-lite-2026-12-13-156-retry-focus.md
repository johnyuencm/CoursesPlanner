# work-lite 2026-12-13: #156 focus after Retry and Back; validator names the field

- **Goal:** fix johnyuencm/CoursesPlanner#156. After "Retry loading universities", focus dropped to `<body>`. The schema error named a program, not the field.
- **Root cause:** the Retry buttons unmount when loading starts, and nothing took focus. The validator built messages from the program, not the field path.
- **Shipped:** branch `claude/156-retry-focus`.
  - `components/roadmap-selector.tsx`: a `retry` helper focuses the status line (`tabIndex={-1}`). A `useLayoutEffect` moves focus to the error text or the select when loading ends. Back focuses the University select before the reset. The list-errors button says "Retry loading programs".
  - `lib/catalog.ts`: `validateDiscoveredPrograms` names the field. `catalog-service/roadmaps.ts` prefixes crawler errors with `programs.json: `.
  - `lib/roadmap-reader.ts`: the duplicate registry post-check is removed. The registry check has tests for all four fields.
- **Verify:** `npm test` 428/428 (base 419); typecheck 0; build 0. Live proof `docs/reviews/2026-12-13-issue156-live-focus.cjs` 58 PASS, 0 FAIL at 1280 and 390 wide (base 24 FAIL).
- **Review:** TL+PM PASS-WITH-NITS at `c53c3fc` (N1-N4, fixed in `a37f981`..`a12ce6e`). UA PASS-WITH-NITS at `3e87429`.
  - Records: `docs/reviews/2026-12-13-issue156-{verification,tech_lead-project_manager,user_advocate}.md`.
- **Leftovers:** #220 (U1-U3). Explore CLS in #162.
