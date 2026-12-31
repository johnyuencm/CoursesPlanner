# Review of #394 (merge of PR #389 with master): user_advocate

- reviewed_head_sha: bb379a1a96e47763cbd5d206e9dddb6307f7d5d4
- Compared with: origin/master 794621115c0bcb832c9460c47d82cfef5dbf5469
- Surface: the Add course dialog. Production runtime: `npm run build`, then `vite preview` (ports 4700 head, 4701 master). Chromium.

## Verdict

PASS-WITH-NITS. No high finding. No medium finding that this merge causes.

The merge solves the problem of #394. The dialog has one prerequisite line. At 390x844, a tap on a course shows the line.
A screen reader now gets the line after a tap or a key press. On master it did not.

## Findings

### Low

- L1 (M1 of the tech_lead and project_manager review; my rating: low for this merge, also on master).
  At 390x667 and 375x667, the CS 5004 prerequisite line shows 0 px after a tap. The Add button stays on.
  Master shows 0 px too, and the view above the fold is the same. Thus this merge causes no regression.
  At 390x740, head shows 14 of 52 px and master shows 22 of 70 px.
  The harm is limited. A scroll reaches the line. After the add, the toast says "added to Fall 2026. Prerequisite not met."
  The plan page also shows the problem. The student can remove the course.
  A follow-up ticket is correct. It does not block this merge.
- L2. A broad search can cut the line a small amount more than on master.
  "CY 50", then CY 5065: 390x667 and 375x667 show 45 of 52 px (master 52 of 52). 360x640 shows 21 of 52 px (master 29 of 52).
  The merge also gives gains: CS 5004 at 390x844 shows 52 of 52 px (master 69 of 70).
- L3 (also on master). From a course page, "Add to my plan" opens the dialog at the top.
  At 390x844 and 390x667, the prerequisite line shows 0 px, and a screen reader gets no announcement.
  The dialog opens at the top on purpose (#386). The toast after the add states the problem.

## Live results, prerequisite line after a tap (shown / height, px)

| Size | Search, course | head | master |
|---|---|---|---|
| 390x844 | CS 5004 | 52/52 | 69/70 |
| 390x844 | CS 500, CS 5004 | 30/52 | 38/70 |
| 390x844 | CY 50, CY 5065 | 52/52 | 52/52 |
| 390x740 | CS 5004 | 14/52 | 22/70 |
| 390x667 | CS 5004 | 0/52 | 0/70 |
| 390x667 | CY 50, CY 5065 | 45/52 | 52/52 |
| 320x568 | CS 5004 | 0/70 | 0/104 |
| 844x390 | CS 5004 | 0/35 | 0/35 |
| 1280x800 | CS 5004 | 35/35 | 35/35 |

`node artifacts/issue-386/walk.cjs http://127.0.0.1:4700`: exit 0, no FAIL line.
`npm test` and `npm run typecheck`: see the end of this file.

## Stress walk (`stress-walk.mjs`, head build, 390x844)

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Add course | PASS | 0 press(es) |
| N2 | Back (on-screen) reaches home within 2 presses | Add course | PASS | 0 press(es) |
| N2 | Back (system) reaches home within 2 presses | Add course, course selected | PASS | 0 press(es) |
| N2 | Back (on-screen) reaches home within 2 presses | Add course, course selected | PASS | 0 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

The script counts "0 presses" because the home button stays in the page behind the dialog.
I checked the back action by hand: system back closes the dialog and keeps the URL.

## Manual checklist

| Item | Result | Reason |
|---|---|---|
| N1 | PASS | Back, Escape and close return to the plan page. |
| N2 | PASS | One press. |
| N3 | PASS (by hand) | The add closes the dialog. No form stays open. |
| N4, N6 | NOT TESTED | The dialog has no URL. The merge does not change this. |
| N5 | PASS | Escape returns focus to "Add course". |
| L1 | PASS | One dialog. |
| L2 | PASS | Back, Escape and backdrop close it. The walk uses the close button. |
| L3 | PASS | Focus moves into the dialog and returns to its trigger. |
| L4 | PASS | No confirm dialog. |
| D1, D2, D3 | NOT TESTED | The dialog loads no list from the network. |
| D4, D5 | PASS (offline part only) | Offline, the open page still shows the prerequisite line. No request can fail here. |
| A1 | NOT TESTED | I did not measure the response time. |
| A2 | PASS | A double click on Add puts CS 5004 in the term once. |
| A3, A4, A5 | NOT TESTED | The add is local. It sends no request. |
| A6 | PASS | The add is cheap and the student can remove the course. |
| M1 to M5 | NOT TESTED | The merge changes no live data and no motion. |

## Interaction design

- Consistency: the line has the same words as the plan checks ("Prerequisite not met").
- Shortcuts: Tab and Enter select a course. The scroll works for the keyboard too.
- Feedback: tap, line, toast. L1 and L3 give the limits.
- Closure: the toast names the courses and the term.
- Errors: the line says that the student can still add, and where to resolve the problem.
- Reversal: the student removes the course on the plan page. The toast has no Undo (also on master).
- Control: the prerequisite line does not block the Add button.
- Memory load: one prerequisite line, not two.
- Access: the line has an icon and text, so colour is not the only cue. Text rgb(138,86,10) on white has enough contrast.
  The text size is 12 px.

## Not checked

- Firefox, WebKit, a real phone, a real screen reader, the dark theme.

## Test run

- `npm test`: tests 653 pass 653 fail 0 
- `npm run typecheck`: exit 0
