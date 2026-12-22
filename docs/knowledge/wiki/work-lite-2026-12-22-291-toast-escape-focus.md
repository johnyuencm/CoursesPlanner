# work-lite 2026-12-22: #291 Escape dismisses the toast, and focus goes back

- **Goal:** fix johnyuencm/CoursesPlanner#291. Escape did not dismiss the shared toast. After "Dismiss notification", focus went to `<body>`. A keyboard or screen reader user lost their place.
- **Shipped:** branch `claude/291-toast-escape-focus` (not pushed).
  - `components/app-shell.tsx` (`Toast`), the only production change:
    - `cameFrom` keeps the element that focus came from. The root `onFocus` sets it when `relatedTarget` is an element outside the toast.
    - A move inside the toast does not change `cameFrom`. A focusin that names no element does not change it either. After Undo, the Undo button leaves the page, so the focusin on Dismiss names no element.
    - When no toast shows, the toast forgets `cameFrom`. A later toast does not send focus to the place of an earlier toast.
    - `close` is the step for Escape and for Dismiss. The diagram below shows it. Then `close` calls `dismiss`. Each focus move uses `preventScroll`.
    - The root `onKeyDown`: Escape calls `preventDefault()`, then `close`. `preventDefault()` stops the cancel of the open dialog, so one Escape closes only the toast.
    - The 6 s timer still calls `dismiss`. The timer pauses while focus is in the toast, so it never runs with focus there.
  - `tests/app-provider.test.ts`: 6 tests. The shell test page now has `main h1`, as every page has. The tests send focusin with `relatedTarget` themselves, because the fake `focus()` sends no events.
  - `artifacts/issue-291/walk.cjs`: live walk with keys only after the first focus of each step, at 1280 and 390 px. Steps A to F.
- **Focus behavior:**

```mermaid
flowchart TD
  K["Escape in the toast, or Dismiss"] --> Q{"Is focus in the toast?"}
  Q -- "no: a click without focus, as in Safari" --> X["dismiss. Focus does not move."]
  Q -- yes --> B["focus on cameFrom"]
  B --> C{"Did cameFrom take focus?"}
  C -- yes --> X2["dismiss"]
  C -- "no: gone, cannot take focus, or no cameFrom" --> H{"Is the toast in a dialog?"}
  H -- yes --> H2["focus on the dialog h2"] --> X2
  H -- no --> H1["tabindex -1, focus on main h1, as catalog-state.tsx does"] --> X2
```

- **Walk steps:** A: Tab to Undo, Escape. B: Tab to Undo, Tab to Dismiss, Enter. C: the reset toast, Undo, Dismiss, so focus has no place to go back to. D: Escape on a toast in the course dialog. E: Dismiss in the dialog with no place to go back to. F: Tab to Undo, Enter, then Enter on Dismiss.
- **Verify:** at `8f3e0de`: `npm run typecheck` 0, `npm test` 0 (503/503, 6 new). At `abfc3b0`: `npm run build` 0. No production code changed after `abfc3b0`. Node 22.23.5 here. CI uses Node 24. There is no lint script. Live walk on `vite preview`: base 32 PASS, 20 FAIL (exit 1). Head 52 PASS, 0 FAIL (exit 0). Logs: `artifacts/issue-291/walk-head.log`, `artifacts/issue-291/walk-base.log` and `artifacts/issue-291/verify-head.log`.
- **Red first:** `5d5ed34` (no Escape handler), `1ca9929` (Dismiss sends focus to the body), `94a3352` (focus goes to the search box of an earlier toast). `ac9b152` makes test 2 stronger. `3adbf56` and `abfc3b0` add tests 4 and 5 for code that was green already. `8f3e0de` adds test 6, red first with mutant M7.
- **Mutants:** 9 on the changed code. The unit tests catch all 9. Test 6 catches M7 (Escape without `preventDefault()`). It reads `defaultPrevented` on the keydown, because the fake DOM has no dialog. Before `8f3e0de`, only the live walk caught M7: one Escape closes the toast and the dialog (44 PASS, 8 FAIL). The live walk also catches M9: only step F fails (50 PASS, 2 FAIL). So Chromium sends a focusin with no `relatedTarget` after Undo, as test 4 does. Details: `artifacts/issue-291/verify-head.log`.
- **Changed behavior:** with a toast in a dialog, Escape with focus in the toast now closes only the toast. A second Escape closes the dialog. Before, the first Escape closed the dialog, and the toast stayed on the page.
- **Limit:**
  - Only Chromium was walked. A browser can name the removed Undo button in the focusin after Undo. Then Dismiss sends focus to the heading, not back. Safari does not focus a clicked button. Test 5 covers that case in the fake DOM.
  - Walk E puts focus on Dismiss with a script, from no element, as a screen reader can. With keys, focus comes into the toast from the control before it, so the fallback does not run. The walk uses a script focus for this case.
  - Accepted (L2 of the review): the render writes a ref. `components/app-shell.tsx:133` clears `cameFrom` when it renders with no notice. React asks for a pure render. A concurrent render that React discards can clear `cameFrom` too early. Then focus goes to the heading, not back. The file writes a ref in render already, at line 162. The app does not render the toast in a transition. A StrictMode double render writes the same value twice, so it is safe.
- **Review:** tech_lead and project_manager: PASS-WITH-NITS, in `docs/reviews/2026-12-22-issue291-tl-pm.md`. L1 is fixed in `8f3e0de` (test 6). L2 is an accepted limit (see Limit). L3 is filed as [#302](https://github.com/johnyuencm/CoursesPlanner/issues/302). user_advocate: pending.
- **Follow-ups:**
  - Filed as [#302](https://github.com/johnyuencm/CoursesPlanner/issues/302): a new toast without a focus action can replace a toast while focus is on its Dismiss. Then focus still drops to `<body>`. This is old behavior. Only Undo, a withdrawn Undo and a tone change keep focus in the toast now. It is near #299 and #293.
  - Not filed: the test helper `name()` prints the whole page text when focus is on the body. A failed assert is then long, but still correct.
  - Not changed: #290 (announce `keepUndo`), #299 (Tab order of the toast) and #293 (toast module). The review-pr-122 rule still holds: after Undo, focus goes to Dismiss (walk C and F, test 4).
