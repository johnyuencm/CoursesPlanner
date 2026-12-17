# work-lite 2026-12-16: #236 Roadmap selector says "Still unable" when a retry fails again

- **Goal:** fix johnyuencm/CoursesPlanner#236. A retry that failed again showed the same text, so the press did not show, and the user got no next step.
- **Shipped:** CoursesPlanner#259, branch `claude/236-roadmap-retry-text`.
  - `components/roadmap-selector.tsx`: a `retried` state names the load the retry was for. The same load failing again says "Still unable to load X: <reason> If this continues, try again later." A select change clears it.
  - `onRoadmapChange` runs after try/finally, for the current request only (F1).
  - `tests/roadmap-retry-focus.test.ts` (+5); `docs/reviews/2026-12-16-issue236-live-proof.cjs`.
- **Verify:** `npm test` 458 base, 463 head; typecheck 0; build 0. Live proof 32/0; #220 proof 130/0. Mutants for the stale check and the per-load flag fail tests.
- **Review:** TL+PM PASS-WITH-NITS at `5140512`; fix round `ee313b2` (L1, L3, L5). UA PASS-WITH-NITS at `ee313b2`.
  - Records: `docs/reviews/2026-12-16-issue236-*.md`.
- **Leftovers:** #258 (false "Still unable" for a new university failure after a list retry).
