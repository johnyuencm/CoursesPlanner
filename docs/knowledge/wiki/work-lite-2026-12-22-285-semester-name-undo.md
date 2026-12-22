# work-lite 2026-12-22: #285 tabbing through an unchanged semester name keeps every Undo

- **Goal:** fix johnyuencm/CoursesPlanner#285 (M2 of the #247 user_advocate re-check). The blur of the semester name field committed the same name. That made a new plan, so every live Undo was withdrawn. A keyboard user lost the Undo of Mark completed on Shift+Tab back to Clear target.
- **Shipped:** branch `claude/285-semester-name-undo` (this PR).
  - `components/planner-board.tsx`: `SemesterName.commit` calls `onCommit` only when the trimmed name is not blank and is not the old name. Else the field shows the old name again.
  - `tests/set-target-focus.test.ts`: 3 tests. Focus into and out of the name field keeps the Undo, and Undo still works (red first, `063b71b`). A new name renames the term and withdraws the Undo. A name with only added spaces, or a blank name, keeps the old name and the Undo.
  - `docs/reviews/2026-12-22-issue285-live-proof.cjs`: live proof, keys only after the first focus, at 1280 and 390 px. Shift+Tab to Clear target and Tab to Undo both go through the name field. A typed new name still withdraws the Undo.
- **Verify:** at `a1616e4`: `npm ci` 0, `npm run typecheck` 0, `npm test` 0 (494/494, 3 new), `npm run build` 0. Node 22.23.5 here; CI uses Node 24. Live proof on `vite preview`: base 6 PASS, 6 FAIL (exit 1); head 22 PASS, 0 FAIL (exit 0). The #247 proof on the head build: 52/0. Logs: `docs/reviews/2026-12-22-issue285-*.log`. Mutants: 5 on the changed line, all caught.
- **Review:** pending. The orchestrator runs the panel.
- **Follow-ups:**
  - Not filed: Escape after an edit keeps the typed name. `onKeyDown` calls `setValue(name)`, then `blur()`. The blur runs `commit` with the old `value`, so the typed text is committed. Seen on the base build: type " X" at the end, press Escape. The board and the saved plan show "Fall 2026 X". This fix does not change that path. A cancel ref could skip the commit on Escape.
  - L2 of #285 (the `shown` ref written during render) stays. No transition renders the provider today: `app`, `components` and `lib` have no `useTransition`, `startTransition` or `useDeferredValue`. The issue says to move it only when transitions come.
