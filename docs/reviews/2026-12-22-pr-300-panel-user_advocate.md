# Review: PR #300 (fixes #298), head 3665369, seat user_advocate

- Repo: johnyuencm/CoursesPlanner
- Pinned head: `36653699f8b0435d09fd044c2b0b57062cfa3fed` (checked: worktree `tp-298` HEAD is equal, tree is clean)
- Base: master `6dfbd6b`
- Date: 2026-12-22

## Verdict

**PASS.** No fix-now.

## Fix-now list

None.

## Job to be done

A student renames a term on the planner board. The student changes their mind and presses Escape.
The student expects the old name back, with no plan change. The student also expects to keep the Undo of an earlier action.

```text
type "Spring 2027" -> Escape
  before: plan saves "Spring 2027", Undo of "Mark completed" is gone, focus -> BODY
  after:  field shows "Fall 2026", plan keeps "Fall 2026", Undo stays, focus stays on the field
```

The PR does this job. Head log step C and D show it at 1280 px and 390 px.

## Usability (Shneiderman rules)

| Rule | Result | Evidence |
|---|---|---|
| Easy reversal | Good. Escape is now a real cancel. The earlier Undo also stays. | Head log C, D: saved plan "Fall 2026", `undo: true`. |
| Feedback | Good for sighted users. The field text goes back to the old name at once. | Head log C: field "Fall 2026". |
| Keyboard | Good. All steps use keys only after the first focus. | Live proof steps B to F. |
| 390 px | Good. Same 14 checks pass at 390 px. | Head log, rows "390". |
| No surprise | Good. Escape cancels, Enter and Tab save. This is the common contract of an inline edit field. | Head log E (Tab), F (Enter). |
| Internal locus of control | Good. A cancel no longer changes the plan behind the user. | Unit test "Escape after a new semester name…". |

## Focus after Escape

Focus stays on the field. I judge this correct for a keyboard user:

1. The user stays in place. They can type again, or press Tab to go on. Head log D shows Tab reaches the next control ("Academic term").
2. Before the fix, focus went to `BODY`. That is a focus loss: the next Tab starts from the top of the page. Staying on the field removes this problem.
3. A native text field and the ARIA inline edit pattern also keep focus on Escape.
4. My Target (`components/target-path.tsx`) keeps focus on its field after Enter. So "focus stays" matches the app.

## Live proof on the merged build

I ran the proof again on the merged tree (master `6dfbd6b` + PR head, merge `43c2346`).
The merged tree is the same as the head tree.

| Step | Result |
|---|---|
| `npm run build` | exit 0 |
| `vite preview` on 127.0.0.1, then `node docs/reviews/2026-12-22-issue298-live-proof.cjs` | exit 0, 28 PASS, 0 FAIL |
| Build output (`dist`, `.vinext`, `.wrangler`, `.next`) | deleted after the run |

## Low follow-ups (not blockers)

- **U1 (low, screen reader feedback).** After Escape, the field value changes with no announcement. Many screen readers do not read a changed value of the focused field. A blind user may not know that the cancel worked. Option: a polite live region that says "Name not changed". This gap is older than the PR.
- **U2 (low, existing behavior).** Enter saves the name and sends focus to `BODY`. Head log F: focus "BODY". A keyboard user then must Tab from the top. Option: keep focus on the field after Enter. This gap is older than the PR.
- **U3 (low, touch).** A phone keyboard has no Escape key. At 390 px on touch, a user cannot cancel a rename. Every blur saves. This gap is older than the PR.
- **U4 (low).** Agree with tl_pm L1 to L3: a stronger unit test for the field text, IME guard, and no live mouse click-out check.

## Commands run

| Command | Exit |
|---|---|
| `git rev-parse HEAD` in `tp-298` | 0, equals pin |
| `gh api repos/johnyuencm/CoursesPlanner/issues/298` | 0 |
| `gh api repos/johnyuencm/CoursesPlanner/pulls/300` | 0 |
| `npm run build` (merged tree) | 0 |
| Live proof on merged build | 0 (28 PASS, 0 FAIL) |
