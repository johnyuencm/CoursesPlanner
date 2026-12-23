# work-lite 2026-12-22: #304 Mark completed on a plan card keeps focus on the board

- **Goal:** fix johnyuencm/CoursesPlanner#304. Enter on "Mark CS 5010 completed" took the card off the board. The focused button left the DOM, so focus dropped to `<body>`. The next Tab started at the top of the page. The #291 user_advocate review found the fault (O1).
- **Shipped:** branch `claude/304-mark-completed-focus` (this PR).
  - `components/planner-board.tsx`: a `leaveCard` helper in `PlanCourseCard`. Before the action runs, it moves focus to Add course of the same term. That button stays in the DOM. Mark completed, Mark waived and Remove use it, because each one takes the card off the board.
  - The helper moves focus only for a keyboard press (`event.detail === 0`) on the focused button. Fix round 2: Chrome also focuses a button on a click or a tap, and `focus()` then scrolled the page 443-877 px. RCA: `docs/reviews/2026-12-23-rca-304-focus.md`.
  - `tests/set-target-focus.test.ts`: 4 tests. One per action (red first: `a81567c`), and one for a press when the button does not have focus. Fix round 1: the action tests use two terms, with the card in the second term.
- **Verify:** at `d2034a8`: `npm ci` 0, `npm run typecheck` 0, `npm test` 0 (507/507, 4 new), `npm run build` 0. Node 22.23.5 here; CI uses Node 24. Log: `docs/reviews/2026-12-22-issue304-verify-head.log`.
- **Live walk (fix round 2):** `docs/reviews/2026-12-23-issue304-live-walk.log`, 8 PASS. Keyboard: focus on Add course of the same term, in view. Click and tap: scrollY change 0.
- **Mutants:** 4. No `detail === 0` check (M4): test 5 catches it. The master code: tests 1-3 catch it. No focus guard: test 4 catches it. Focus on the first Add course of the page (M3, fix round 1): tests 1-3 catch it.
- **Review:** pending. The orchestrator runs the panel.
- **Follow-ups:**
  - Filed #306: the Move menu of a plan card and the status buttons of the course dialog also drop focus to `<body>`. Both remount the focused control.
  - Not done: a live keyboard walk on `vite preview`. The issue asks only for a test.
