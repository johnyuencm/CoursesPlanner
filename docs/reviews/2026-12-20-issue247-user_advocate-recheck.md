---
reviewed_head_sha: e12125aace652f5ee3b9409189c741f3256ba18b
---

# Issue #247: user advocate re-check after fix round 2

- Seat: user_advocate (owner of M1), plus a tech_lead check of the shared `announce` change.
- Fix range: `git diff ffcf584..HEAD` (4 files).
- Earlier records: `2026-12-20-issue247-tl-pm.md` (PASS-WITH-NITS), `2026-12-20-issue247-user_advocate.md` (FAIL, M1).

## Verdict

**PASS-WITH-NITS. M1 is closed.**

```mermaid
flowchart TD
  A["Mark completed: toast 'X marked completed...' + Undo"] --> B["Set as target / Clear target (keepUndo)"]
  B --> C["toast 'Y is your target. X marked completed...' + Undo (same id, same planVersion)"]
  C --> D["Undo: plan restored ('Planned in Fall 2026'), target unchanged"]
```

One new medium finding (M2) is pre-existing and outside the fix range.
It still blocks the keyboard path of the M1 job on `/planner`. Track it in a new ticket.

## Gates (run by this seat)

| Gate | Result |
|---|---|
| `npm test` | 472 pass, 0 fail |
| `npm run typecheck` | exit 0 |
| `npm run build` | exit 0 |
| `docs/reviews/2026-12-20-issue247-live-proof.cjs` on `wrangler dev` :8847 | 52 PASS, 0 FAIL |
| `docs/reviews/2026-12-15-issue243-live-proof.cjs` on :8847 | 345 PASS, 0 FAIL |
| Mutant A: `shown.current = notice` (keep a withdrawn Undo) | killed (test 389 fails) |
| Mutant B: kept notice gets `planVersion: undefined` | killed (test 389 fails) |

Mutants were reverted with `git checkout -- .`. The server was stopped by PID. `dist`, `.next`, `.vinext`, `.wrangler` were deleted.

## Own keyboard walk (production runtime, 1280 and 390 px)

Script: Playwright, Tab / Shift+Tab / Enter / Escape only after the first focus.

| Step | 1280 | 390 |
|---|---|---|
| Courses dialog: Tab to Mark completed, Enter | Undo shown | Undo shown |
| Tab to Set as target, Enter | "CS 5010 is your target. CS 5010 marked completed. Removed from planned semesters to avoid double counting." + Undo | same |
| Escape (dialog closes) | toast and Undo stay | toast and Undo stay |
| Open CS 5011, Set as target | "CS 5011 is your target. CS 5010 marked completed. ..." (no stacking) | same |
| Tab to Undo, Enter | CS 5010 back in Fall 2026, completed list empty, target stays CS 5011, focus on Dismiss | same |
| Toast fit | 578 x 56 in dialog, 430 x 75 on page | 358 x 112 in dialog, 352 x 112 on page; `scrollWidth` 390, no horizontal scroll |
| Page errors | none | none |
| `/planner`: Mark CS 5010 completed, then Shift+Tab to Clear target, Enter | Undo gone before Clear target (see M2) | same |

Screenshot: the 390 px dialog shows the merged toast on four lines next to Undo. It fits inside the dialog under the footer.

### Heard alone

The live region is `role="status"`, `aria-live="polite"`. React replaces the whole span text, so a screen reader reads the full merged sentence.
The sentence next to Undo is the plan change, and the Undo result says "CS 5010 is back to its earlier status.". This tells the user that Undo reversed the status, not the target. See L1 for the small doubt that stays.

## Shared code check (`components/app-provider.tsx:201-221`)

| Concern | Result |
|---|---|
| planVersion withdrawal | `shown` reads `liveNotice`, so a stale Undo is never kept. The kept notice keeps `planVersion`, so a later plan edit still withdraws it. Both mutants prove the test guards this. |
| Kept Undo undoes a later edit (data loss) | Not found. Set/Clear target do not change `plan` (target is separate state, `app-provider.tsx:222`). A plan edit between Mark completed and the target change bumps the version and strips the action before `announce` reads it. |
| StrictMode double render | `shown.current = liveNotice` is an idempotent render write. The planVersion ref is already StrictMode-safe. |
| Paths leave withdrawal by id (`pathways-workspace.tsx:58`) | The kept id stays, so the id match still clears the toast when the user leaves Paths. |
| Dismiss (`app-shell.tsx:35`) | `announce("")` skips the keep branch (`message &&`) and clears. |
| Focus | Kept notice sets `focusAction: false`; the Toast key stays the same, so nothing remounts and focus stays on the target button. |
| Timer | The kept notice has an action, so no 6 s timer starts (WCAG 2.2.1 kept). |
| Callers | Only `target-path.tsx:309` and `:363` opt in. The other callers keep replace behavior. |

## Findings

### M2 (medium, pre-existing, outside fix range): Tab through an unchanged semester name withdraws every Undo on `/planner`

- Evidence: Mark CS 5010 completed, focus "Semester name", press Tab with no edit. Toast before: Undo true. After: Undo false.
- Cause: `components/planner-board.tsx:150-153`. `commit` calls `onCommit(next)` on every blur, also when `next === name`. `updateTerms` (`:273`) makes a new plan object, the plan version goes up, and `app-provider.tsx:202` withdraws the Undo.
- User impact: on `/planner`, the target card is above the board. A keyboard user who marks a course completed and tabs back to Clear target passes a semester name and loses the only Undo that restores the semester placement. This is the M1 job, on the keyboard path. The live proof F2 uses `.focus()` and does not pass the input, so it does not catch this.
- Fix: in `commit`, call `onCommit` only when `next !== name`. Add a test: blur an unchanged semester name keeps the Undo.

### L1 (low): the merged toast does not say what Undo reverses

- Evidence: "CS 5011 is your target. CS 5010 marked completed. Removed from planned semesters to avoid double counting." then Undo.
- Two courses and two changes are in one toast. A user can think Undo reverses the target. The result toast corrects this after the press, so no data is lost.
- Fix: put the plan sentence last (done) and, if wanted, give the button an accessible name such as "Undo CS 5010 completed". Do not change if #284 covers toast naming.

### L2 (low): `shown` is a ref written during render

- `app-provider.tsx:205-206`. A render that React discards could leave `shown.current` one render ahead. Today no transition renders the provider, so there is no effect.
- Fix: none needed now. If transitions are added, set the ref in a layout effect.

## Not repeated

#284 items (accessible name of the target button, focus after Clear target, Undo for Clear target) are out of scope here.
