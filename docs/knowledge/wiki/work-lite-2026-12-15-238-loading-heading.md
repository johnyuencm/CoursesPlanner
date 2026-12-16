# work-lite 2026-12-15: #238 loading heading, noscript line, no fade replay

- **Goal:** fix johnyuencm/CoursesPlanner#238, the follow-ups of the #226 loading box.
- **Shipped:** branch `claude/238-loading-heading` (product code in `components/ui.tsx` only).
  - U1: the loading h2 stays in the accessibility tree; the polite status says only the detail line.
  - U2: a `<noscript>` line says the course map needs JavaScript and links the course index.
  - U3: a new loading box of the same wait continues the first fade (no replay). The 4x CPU flash stays.
  - F2: the test picks the 300 ms timer by its delay.
- **Verify:** `npm test` 451 base, 452 head; typecheck 0; build 0. Live proof base 32/48, head 56/56. Try again box: base about 540 ms, head 6-10 ms.
- **Review:** TL+PM PASS-WITH-NITS at `81445b0` (5 mutants; the fade sync has only the live proof). UA PASS-WITH-NITS at `620e064`.
  - Records: `docs/reviews/2026-12-15-issue238-*.md`.
- **Leftovers:** #249 (4x CPU flash, JS-off loading text, unit test for the fade sync, UA lows). #223 (human screen reader check). #162 (Explore CLS).
