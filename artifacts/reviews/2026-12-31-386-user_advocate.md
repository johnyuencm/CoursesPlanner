# Review of CoursesPlanner#386: user advocate

- reviewed_head_sha: 7e0b65480503ee5f64ae6262f79cf75d2325fc3b
- base: origin/master
- verdict: PASS (no high finding; one medium finding to fix or to file)

## Verify

| Command | Result |
| --- | --- |
| `npm run build` | exit 0 |
| `npm test` | 637 pass, 0 fail |
| `npm run typecheck` | exit 0 |
| `artifacts/issue-386/walk.cjs` on `vite preview`, port 4700 | exit 0, no FAIL |
| Own probes on the same preview, Chrome | see below |

## Problem solved

Yes. At 390x844 with CS 5001 selected, the result list shows 3 of 5 rows (196 px).
The corequisite warning and "Also add CS 5003" show in full.
With the checkbox set, "Add to semester" adds CS 5001 and CS 5003. I checked the stored plan at three sizes.

## Findings

### UA386-1 (medium): on a phone, the dialog can hide the term that gets the course

Path: Courses page, open CS 5001, "Add to my plan".
The new scroll effect runs when the dialog opens with a course already selected.
The dialog opens in the middle of its content.

| Viewport | Term select, visible / total | Search field, visible / total |
| --- | --- | --- |
| 390x844 | 0/44 | 44/44 |
| 390x667 | 0/44 | 0/44 |
| 1280x800 | 37/37 | 37/37 |

- The student did not see the term select before. The dialog chose the first term for them.
- The footer button says "Add to semester". It does not name the term.
- Thus the student can add the course to the wrong term and not know it.
- The click path also scrolls the term select out (0/44 at 390x844 and 390x667). There, the student saw it at open.
- The base had no scroll code. The dialog opened at the top.
- Cause: `components/course-dialogs.tsx:77-85` also runs on mount.
- Recovery: scroll up before the add, or remove the course after it.

### UA386-2 (low): short screens keep the warning below the fold

This agrees with L2 and L3 of the tech lead and project manager re-check. I did not measure it again.

## Interaction design

| Rule | Note |
| --- | --- |
| Consistency | Same dialog, controls and styles. The callout is now above the credit line. |
| Shortcuts for frequent users | No change. Enter on a result selects it. |
| Informative feedback | The selection scrolls to the warning. This is better than the base. |
| Closure | "Add to semester" closes the dialog. |
| Simple error handling | The warning names the companion course and gives the checkbox. |
| Easy reversal | The plan permits removal of a course. |
| Internal locus of control | The dialog scrolls without a user scroll. See UA386-1. |
| Short-term memory load | The term can be out of view at the add. See UA386-1. |
| Clarity, hierarchy | The warning comes first. It is clear. |
| Accessibility | The warning uses an icon and text, not color only. Escape returns focus to "Add course". |

## Stress walk

Config: the planner page, the Add course dialog with CS 5001, on-screen back = "Close dialog". 390x844.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Add course dialog | PASS | 1 press(es) |
| N2 | Back (on-screen) reaches home within 2 presses | Add course dialog | PASS | 1 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

The config has no list and no send: the change has no API call. So D1, M1, A1, A2 and N3 did not run.

## Manual checklist

| Item | State | Reason |
| --- | --- | --- |
| N1 | PASS | Close and Escape return to the planner. |
| N4, N6 | NOT TESTED | The dialog has no link of its own. The diff does not change this. |
| N5 | PASS (keyboard) | Escape returns focus to "Add course". |
| L2 | FAIL (not from this diff) | A backdrop click does not close the dialog. Escape and Close do. |
| L3 | PASS | Focus goes to "Close dialog" at open and returns at Escape. |
| L4 | PASS | The add has no confirm dialog. |
| D2, D4, D5 | NOT TESTED | The diff does not change data load. |
| A3, A4, A5, A6 | NOT TESTED | The add is local. It sends no request. |
| M1 to M5 | NOT TESTED | The diff adds no motion and no live data. |

## Not checked

A real touch device, Firefox, Safari and a screen reader.
