# work-lite 2026-12-22: #298 Escape in the semester name field cancels the edit

- **Goal:** fix johnyuencm/CoursesPlanner#298. Escape in the semester name field saved the typed name. `onKeyDown` called `setValue(name)` and then `blur()`. The blur ran `commit` at once, before the next render. So `commit` read the typed draft and called `onCommit`. That plan change also withdrew every live Undo. The #285 work (PR #297) found the fault.
- **Shipped:** branch `claude/298-escape-cancels-rename` (this PR).
  - `components/planner-board.tsx`: Escape only calls `setValue(name)`. It does not blur the field, so no `onCommit` runs. Enter and blur still save a new name through `commit`.
  - `tests/set-target-focus.test.ts`: 2 tests. Escape after a new name keeps the old name and the Undo, and focus stays on the field (red first: `7f529e9`, narrowed in `7c71066`). Enter still saves a new name and withdraws the Undo.
  - `tests/fake-dom.ts`: `blur()`, as in a browser. The focused element loses focus, the body gets focus, and focusout fires. An element without focus does nothing.
  - `docs/reviews/2026-12-22-issue298-live-proof.cjs`: live proof with keys only after the first focus, at 1280 and 390 px. It checks Escape, then Tab. It also checks that Tab and Enter save a new name.
- **Focus after Escape:** focus stays on the field. Before, Escape blurred the field, so focus went to the body. Now a keyboard user stays in place and presses Tab to go on. Enter still blurs the field, as before.
- **Verify:** at `58c98c8`: `npm ci` 0, `npm run typecheck` 0, `npm test` 0 (497/497, 2 new), `npm run build` 0. Node 22.23.5 here; CI uses Node 24. Live proof on `vite preview`: base 18 PASS, 10 FAIL (exit 1); head 28 PASS, 0 FAIL (exit 0). Logs: `docs/reviews/2026-12-22-issue298-*.log`.
- **Mutants:** 2 on the changed line. The master code (blur after `setValue`): the unit test and the live proof catch it. Delete the Escape line: the live proof catches it (C and D fail at both widths). The unit test does not catch it.
- **Limit:** the fake input has no value tracker. So React reads each key of the fake text field, also Escape, as new text. Then it puts the typed name back in the field. A browser does not do this. The unit test therefore cannot check the field text after Escape, and the live proof checks it. A `shortcut:` comment in the test marks this limit.
- **Review:** pending. The orchestrator runs the panel.
- **Follow-ups:**
  - Not filed: a fake value tracker. Then the unit test could check the field text and Tab after Escape. All typing tests set `value` with `Object.assign`. A tracker sees that as a program change, so each typing test must change too.
  - Not checked live: click-out with a mouse. It uses the same `onBlur` as Tab, and the #285 unit test sends that focusout. The live proof uses keys only.
