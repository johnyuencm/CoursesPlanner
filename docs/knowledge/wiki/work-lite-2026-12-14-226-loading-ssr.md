# work-lite 2026-12-14: #226 the loading text is in the server HTML

- **Goal:** fix johnyuencm/CoursesPlanner#226 (#212 follow-ups). The server HTML showed an empty box until hydration plus 300 ms. Two clocks (CSS and JS) and two 300 ms sources. Tests used real time.
- **Shipped:** branch `claude/226-loading-ssr`.
  - `LoadingState` always renders the text. CSS hides it for 300 ms: `animation: fade-in var(--dur) linear both` with an inline `animationDelay` from `LOADING_DELAY`, the one 300 ms source. The CSS clock starts at first paint, before hydration.
  - An sr-only status speaks; the visible text gets `aria-hidden` after the status speaks, so it is not read twice.
  - Tests use a fake clock. Explore tests 4-6 load the map code first.
- **Verify:** `npm test` 447/447 (base 447); typecheck 0. Browser proof 73/73 (base 67/73).
- **Review:** TL+PM PASS-WITH-NITS at `13da34c` (4/4 mutants killed). UA PASS-WITH-NITS at `76e298d`.
  - Records: `docs/reviews/2026-12-14-issue226-{verification,tech_lead-project_manager,user_advocate}.md`.
- **Leftovers:** #238 (h2 in the heading list while visible, noscript text, 4x CPU flash, timer test). Explore CLS: #162.
