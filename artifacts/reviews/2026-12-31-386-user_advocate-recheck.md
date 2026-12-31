# Re-check of CoursesPlanner#386: user advocate

- reviewed_head_sha: 0a153d1d579b5b00a8446bb1a2fee58e0b04d2e5
- previous head: 7e0b65480503ee5f64ae6262f79cf75d2325fc3b
- base for comparison: origin/master (dff65871166c60aa74ad2dd1a112d3761964f923)
- verdict: PASS

## Verify

| Command | Result |
| --- | --- |
| `npm test` | 637 pass, 0 fail |
| `npm run typecheck` | exit 0 |
| `npm run build` | exit 0 (head and base) |
| `artifacts/issue-386/walk.cjs` on `vite preview`, port 4700 | exit 0, 49 PASS, no FAIL |
| Own probe, head (port 4700) and base (port 4701), Chrome | see below |

## UA386-1: fixed

On the "Add to my plan" path, the dialog opens at the top (scroll 0).
The term select and the search field show in full at all five sizes.
A click in the result list still scrolls to the warning. It does so also on the row that is already selected.
A second open after that click starts at the top again.

## UA386-3 (low): at open, a short phone does not show the corequisite warning

Path: Courses page, CS 5001, "Add to my plan". "Add to semester" is enabled.

| Viewport | Warning, head | Warning, base | Result list, head | Result list, base |
| --- | --- | --- | --- | --- |
| 390x844 | 112/112 | 112/112 | 121/121 | 2/2 |
| 390x667 | 0/112 | 0/112 | 121/121 | 2/2 |
| 375x667 | 0/112 | 0/112 | 138/138 | 2/2 |
| 360x640 | 0/112 | 0/112 | 138/138 | 2/2 |
| 1280x800 | 48/48 | 48/48 | 121/121 | 121/121 |

- The warning is not worse than on the base.
- The base showed the "CS 5001 selected" line at open (17/17). The head does not (0/17). The selected row shows in the list.
- I added CS 5001 without the checkbox at 390x667, on the head.
- The app then said "CS 5001 added to Fall 2026. Corequisite not met."
- The planner showed "Corequisite not met: CS 5003." with "View CS 5003".
- Thus the student learns of the fault at once and can correct it. Nothing is lost.
- The trade-off is correct. A visible term is more important at open than a warning that the app repeats after the add.

## Other findings

- UA386-1 on the click path: the term select still scrolls out on a phone (0/44 at 390x667). The student saw it at open. The button does not name the term. This stays as a note, not a defect of this change.
- UA386-2 (low, short screens) did not change. I did not measure it again.
- A change of term does not scroll the dialog. At 390x667, the dialog stayed at the top.

## Not checked

A real touch device, Firefox, Safari and a screen reader. I did not run the stress walk again.
