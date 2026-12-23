# work-lite 2026-12-23: #290 keepUndo keeps only an Undo of a plan change

- **Goal:** fix johnyuencm/CoursesPlanner#290. `announce(message, { keepUndo: true })` merged the message into any toast with an action. It did not check that the action undoes a plan change.
- **Cases from the issue:**
  - Set or Clear target while a refresh failure toast shows: the target text joined that toast, and **Try again** stayed under it.
  - Set as target on Paths after **Restore all defaults**: the target text joined the reset toast, and that Undo stayed. Leaving Paths then cleared the target message, because the toast kept the reset id.
- **Shipped:** branch `claude/290-keepundo-plan-change-only`.
  - `components/app-provider.tsx`, the only production change:
    - `announce` keeps the live toast only when it has `undoesPlanChange`. A stale Undo has no action, so it is still replaced.
    - The refresh `outcome` uses the same check for its extra text. A failure toast that replaces a toast keeps its own **Try again**, so its text does not name another way to try again.
  - `tests/app-provider.test.ts`: 1 test. Refresh failure toast, Paths-style Undo, refresh ends under that Undo (fail and work), and an Undo of a plan change that still merges.
  - `tests/set-target-focus.test.ts`: 1 test. The real Paths page and course card: Restore all defaults, Set as target, leave Paths.
  - `artifacts/issue-290/walk.cjs`: live walk at 1280 and 390 px, with keyboard and pointer.

```mermaid
flowchart TD
  M["announce with keepUndo"] --> Q{"Live toast has an action and undoesPlanChange?"}
  Q -- yes --> K["Merge: message in front, same id, Undo stays"]
  Q -- "no: no toast, no action, stale Undo, Try again, Paths reset Undo" --> R["New toast with a new id"]
```

- **Verify:** Node 22.23.5 here. CI uses Node 24. `npm run typecheck` 0. `npm test` 0 (515/515, 2 new). `npm run build` 0. Logs: `artifacts/issue-290/verify-*.log`, `artifacts/issue-290/verify-exits.txt`.
- **Red first:** `06285df` adds the 2 tests. Both fail on master (`artifacts/issue-290/red.log`). The fix commit makes them pass (`artifacts/issue-290/green.log`).
- **Mutants:**
  - M1: fix `announce` only, not the refresh text. The unit test fails: the failure text names "Use Refresh catalog" while it keeps Try again (`artifacts/issue-290/mutation-m1.log`).
  - M2: keep any action labelled "Undo". Both tests fail (`artifacts/issue-290/mutation-m2.log`).
- **Live walk** on `vite preview` (workerd): base 20 PASS, 8 FAIL (exit 1). Head 28 PASS, 0 FAIL (exit 0). On base, the target text joins the reset toast, and the toast is gone on Explore. Logs: `artifacts/issue-290/walk-base.log`, `artifacts/issue-290/walk-head.log`.
- **Changed behavior:** Set or Clear target now removes the Paths reset Undo. The issue comment names this result as the fix of the Paths case.
- **Limit:** only Chromium was walked. The `keepUndo = shownId !== refreshNotice.current` guard in the refresh `outcome` is now redundant for a refresh toast, but it stays, so the change stays small.
