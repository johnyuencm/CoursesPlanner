# Review: PR #297 (issue #285) at 2a7ee67, seat user_advocate

- PR: johnyuencm/CoursesPlanner#297, "tabbing through an unchanged semester name keeps every Undo".
- Pinned head: `2a7ee67924e6575dd36d2b80c132e9433482e392`. The worktree `tp-285` HEAD matches.
- Base: `origin/master` = `536136c`. The merged tree is the same as the head tree (`git diff 2a7ee67 HEAD` is empty).
- Panel: last seat of 2. The tech_lead + project_manager seat gave PASS with no fix-now. I checked its main claims myself.

## Verdict: PASS

## Fix now

None.

## Job to be done

A keyboard user marks a course completed. Then the user moves back to Clear target, or forward to Undo. The user expects the Undo to stay until the plan really changes.

```
Mark completed --> toast [Undo]
      |
      +-- Shift+Tab / Tab through "Semester name" (no edit)
      |       before: blur commits same name --> new plan --> Undo gone
      |       now:    no commit               --> Undo stays
      |
      +-- type a new name, then leave the field
              before and now: rename --> Undo withdrawn (correct: Undo would roll back the rename)
```

The PR does this job. The change is one condition: `if (next && next !== name) onCommit(next)` (`components/planner-board.tsx:153`).

## What I ran myself

I built the merged tree (`npm run build`, exit 0). I ran it with `vite preview` (workerd) on port 8897. Browser: Chromium from Playwright.

| Check | Result |
|---|---|
| PR live proof `docs/reviews/2026-12-22-issue285-live-proof.cjs` | exit 0, 22 PASS, 0 FAIL. Same lines as the committed head log. |
| My check: Enter on the unchanged name, 390 and 1280 px | PASS. Undo stays. Field and saved plan keep "Fall 2026". |
| My check: Escape on the unchanged name, 390 and 1280 px | PASS. Undo stays. Before the fix, this path also withdrew the Undo. |
| My check: type "  Fall 2026  ", press Enter, 390 and 1280 px | PASS. Field shows "Fall 2026". Undo stays. |
| My check: focus the field, then click outside, 390 and 1280 px | PASS. Undo stays. |
| My check: toast at 390 px | PASS. Toast box x 19 to 371. `scrollWidth` 390. The Undo button is fully visible. |

## Shneiderman rules

| Rule | Status | Evidence |
|---|---|---|
| Easy reversal (Undo) | Better | A visit to the name field no longer removes the Undo. A real rename still withdraws it, so Undo never rolls back a rename by surprise. |
| Informative feedback | No change | The field shows the old name again after a blank or padded entry. The toast message stays. |
| Keyboard use | Better | Tab, Shift+Tab, Enter and Escape on an unchanged name all keep the Undo (live proof B, D and my checks). |
| Small screen (390 px) | OK | Live proof runs at 390 px. Toast and Undo fit with no side scroll. |
| No surprise | Better | Focus alone does not change the plan any more. The saved plan does not change on a no-op. |

## Low follow-ups (do not block merge)

1. L1 (same as the tech_lead seat): `updateTerms` makes a new plan for a no-op updater. A no-op guard there would protect every future no-op path. Today the field fix is enough.
2. L2: On a real rename, the Undo leaves the toast with no message. The toast text stays "CS 5010 marked completed. ...". A user who looks for Undo finds no reason. This is the #247 design for every plan change, not new in this PR. Consider a short note, for example "Undo is off: the plan changed."
3. L3: Tab from the board to Undo takes 51 presses at 1280 and 390 px. The toast is late in the Tab order. This is older than this PR. A shortcut or an earlier place in the Tab order would help keyboard users.

## Out of scope

- Escape after an edit saves the typed name. It is filed as CoursesPlanner#298. I did not count it against this PR.
- No screen reader ran. Only Chromium ran.
