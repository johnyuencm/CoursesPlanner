# work-lite 2026-12-14: #224 roadmap selector text and target size

- **Goal:** fix johnyuencm/CoursesPlanner#224 (#220 UA lows). The unreadable-answer text said "Retry later" next to a Retry button. Any `TypeError` read as a network failure. The "+N" text button was 19 px wide.
- **Shipped:** branch `claude/224-roadmap-selector-text`, PR #237.
  - `components/roadmap-selector.tsx`: text "Wait a minute, then retry." An `unreachable` helper on the 3 fetch calls gives the network text only when `fetch` itself fails. A null roadmap answer shows the unreadable-answer text.
  - CSS: only `.relationship-chips .text-button` gets `min-width: 24px` (a rule on every text button broke other layouts).
- **Verify:** `npm test` 449/449 (base 447); typecheck 0. Live proof 80 PASS, 0 FAIL (base 58/20). The #220 proof gives 130/0.
- **Review:** TL+PM PASS-WITH-NITS at `08ae7f6` (5/5 mutants killed). UA PASS-WITH-NITS at `aa24f35`.
  - Records: `docs/reviews/2026-12-14-issue224-{verification,tech_lead-project_manager,user_advocate}.md`.
- **Leftovers:** #236 (UA U1, U2; TL+PM F1). #235 (pre-existing footer overflow at 1280 px).
