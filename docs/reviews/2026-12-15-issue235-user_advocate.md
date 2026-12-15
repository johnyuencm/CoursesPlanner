---
reviewed_head_sha: 5d428da6b5e73c94d32482c7d2758c660795b538
---
# Issue 235 review: user_advocate seat

- Ticket: johnyuencm/CoursesPlanner#235. On /courses at 1280 px, "Set as target" ends past the course card edge.
- Change: `app/globals.css:279`, `.course-card-footer` gets `flex-wrap: wrap`.
- Seat copy: `.worktrees/seat235b`, detached at `5d428da`. Base: throwaway worktree at `af504f7`, now removed.
- This seat is independent. It did not write the change. It runs last, after tech_lead and project_manager (PASS-WITH-NITS).

## Verdict

**PASS-WITH-NITS.** The student job is done: at every width, in every footer state, each control is inside its card, shows its full label on one line, and responds to mouse, touch and keyboard. No high finding. One medium finding is old (on base too) and not caused by this change. Three low findings.

## What the student sees

```text
Base af504f7, 1280 px (3 columns, content box 167 px)      Head 5d428da, 1280 px
+---------------------------+                              +---------------------------+
| Details  v Completed  Set |as targ   <- 44.2 px out      | Details        v Completed|
+---------------------------+                              | (o) Set as target         |
                                                           +---------------------------+
Base 1440 px: labels break word by word                    Head 1440 px: labels on one line
"Add / to / Plan" (49 px high), "Set / as / target"        "Add to Plan" 31 px, "Set as target" 19 px
```

The fix also helps 1366 and 1440 px. On base, those widths had no overflow, but the labels broke into 2 or 3 lines. On head, each label is on one line.

## Live walk

Method:

1. `npm run build` in both copies. Both said "Build complete".
2. `npx wrangler dev --config dist/server/wrangler.json`: head on port 3435, base on port 3436 (`--inspector-port 9336`, because two servers cannot share the default inspector port).
3. `node docs/reviews/2026-12-15-issue235-ux-walk.cjs <URL> <dir>` against each server.
   - The script seeds `neu-mscs-planner-plan-v1`. The first cards then show Completed, Waived, In your plan and Add to Plan.
   - It sets card 4 (`CS 5100`) as the target with Tab and Enter, as a keyboard student does. That card then shows "Current target".
   - It runs each width twice: mouse (`pointer: fine`) and touch (`hasTouch`, `pointer: coarse` confirmed by `matchMedia`).
4. The skill script `stress-walk.mjs` on head (table below).
5. A manual keyboard check of the Details drawer at 390 and 1280 px.

### Numbers (first 12 cards per run, all 5 states present in every run)

| Width | Columns, content box | Base: most px out | Head: most px out | Head: footer rows (most) | Head: footer height, mouse / touch | Head: smallest button, mouse / touch |
|---|---|---|---|---|---|---|
| 390 | 1, 332 px | 0 | 0 | 1 | 53 / 53 px | 58x44 / 58x44 |
| 768 | 2, 326 px | 0 | 0 | 1 | 53 / 53 px | 58x44 / 58x44 |
| 1024 | 2, 406 px | 0 | 0 | 1 | 40 / 53 px | 58x19 / 58x44 |
| 1181 | 3, 136 px | 75.6 | 0 | 3 | 107 / 157 px | 58x19 / 58x44 |
| 1280 | 3, 167 px | 44.2 | 0 | 3 (Add to Plan), 2 (others) | 107 / 157 px | 58x19 / 58x44 |
| 1366 | 3, 194 px | 16.9 | 0 | 2 | 67 / 105 px | 58x19 / 58x44 |
| 1440 | 3, 218 px | 0 (labels wrap) | 0 | 2 | 67 / 105 px | 58x19 / 58x44 |

Other results, head, all 14 runs:

- Horizontal page scroll: 0 px. Page errors: 0.
- Keyboard order in the footer: Details, then the middle control, then Set as target. It matches the visual order (left to right, then top to bottom). Each control shows a focus ring.
- Base gives the same keyboard order and the same focus ring.

### Wrapped layouts on head (1181 to 1440 px)

```text
State: Completed / Waived / In your plan / Current target      State: Add to Plan (1181, 1280 px)
row 1: [Details] ........................ [middle control]     row 1: [Details]
row 2: [Set as target]                                          row 2: [+ Add to Plan]
                                                                row 3: [Set as target]
```

### Skill stress walk (`stress-walk.mjs`, head, 390 px)

Config: home is the courses page (`ready: .course-card-footer`). Screens: footer "Details" and footer "Add to Plan".

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Footer Details | PASS | 0 press(es) |
| N2 | Back (system) reaches home within 2 presses | Footer Add to Plan | PASS | 0 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

3 PASS, 0 FAIL, exit 0. Note: N2 says "0 presses" because the drawer opens over the courses page, so the home selector stays visible. N2 is weak evidence here. The manual check below covers the drawer.

### Checklist (`checklist.md`) for this change

The change is one CSS line on one layout. It adds no screen, layer, request or animation. Most items do not apply.

| # | Result | Reason |
|---|---|---|
| N1, N2 | PASS | The footer opens the Details drawer over the page. Escape closes it. No history entry is added. |
| N3, N4, N6 | NOT TESTED | No flow, deep link or route changed. |
| N5 | NOT TESTED | No back navigation in the footer. Focus return is in L3. |
| L1 | PASS | Stress walk: never more than one layer. |
| L2 | NOT TESTED | Only Escape was tried. Backdrop and close button not tried. Not changed by this ticket. |
| L3 | PASS | Focus moves into the Details drawer on open (`focusIn: true`). Escape returns focus to the "Details" button in the same footer (390 and 1280 px). |
| L4 | PASS | No confirm dialog in the footer. |
| D1 to D5 | NOT TESTED | The course list is server rendered. No data state changed. |
| A1 | PASS | "Set as target" changes to "Current target" within 300 ms (local state). |
| A2 | PASS | "Set as target" unmounts after the first press, so a second press cannot repeat it. |
| A3 to A6 | NOT TESTED | No send to a server in the footer. |
| M1 | PASS, with note | No live data. Setting the target makes the card up to 26 px shorter on touch (see L3 below). |
| M2 to M5 | NOT TESTED | No count or animation changed. |

## Findings

| ID | Severity | File:line | Finding |
|---|---|---|---|
| M1 | medium (old, not caused by #235) | `components/target-path.tsx:346-349` | After a keyboard student presses Enter on "Set as target", focus goes to `BODY`. The button is replaced by a `<span>` "Current target", so the focused element is gone. The next Tab starts again from "Skip to content". Base `af504f7` does the same at all 7 widths. It is out of the scope of #235. A separate ticket is a good idea. |
| L1 | low | `app/globals.css:259`, `app/globals.css:279` | Wrapped rows keep `justify-content: space-between`. In 4 of 5 states the eye goes left ("Details"), far right (status), then back left ("Set as target"). The status and the target action are both about this course's place in the plan, but they are on different rows and different edges. It is easy to read, but not grouped. Same as the tech_lead L3 note. |
| L2 | low | `app/globals.css:279` | At 1181 to 1280 px with touch, the Add to Plan footer is 3 rows and 157 px high. The card then holds more footer than content on a 136 px content box. It is usable. The real cause is the narrow 3-column card, which the record puts out of scope. |
| L3 | low | `app/globals.css:279`, `components/target-path.tsx:349` | On head, "Current target" is narrower than "Set as target", so the footer can drop one row after the press. The card gets 26 px shorter with touch at 1181, 1280, 1366 and 1440 px (2 px with mouse). The cards below can move up after the press. On base the height did not change. The press target itself does not move. |

Size of targets (not a finding): with a mouse at 1024 px and wider, the text buttons "In your plan" and "Set as target" are 19 px high. This is under 24 px, but WCAG 2.5.8 passes by spacing: on head the rows are 8 px apart, so centers are at least 27 px apart. Base has the same 19 px buttons where labels fit. With touch or at 860 px and narrower, every button is at least 44 px high (`app/globals.css:941-950`).

## Shneiderman rules

| Rule | Note |
|---|---|
| Consistency | The footer uses the same wrap pattern as `.button-row` and `.relationship-chips`. The order of the three controls is the same in every state and width. |
| Shortcuts for frequent users | Not changed. The compact view hides the footer for scanning. |
| Informative feedback | "Set as target" turns into "Current target" in place. The My Target bar also updates. Good. |
| Closure | The press ends in a clear state label. |
| Simple error handling | No error path in the footer. |
| Easy reversal | "Current target" is a label, not a button. To change the target, the student presses "Set as target" on another card. Old behavior, not changed. |
| Internal locus of control | No surprise movement of the pressed control. L3: cards below can move up after the press. |
| Short-term memory load | All labels are now whole words on one line. On base at 1366 and 1440 px, "Add / to / Plan" and "Set / as / target" broke into 2 or 3 lines. Head is better. |
| Clarity, hierarchy | The primary "Add to Plan" (red, filled) stays the strongest control. On narrow cards it is on its own row, which makes it stand out more. |
| Accessibility | Focus ring on each control. Keyboard order matches visual order. State is in text ("Completed", "Waived", "Current target"), not only in color. Contrast not measured. |

## Problem solved?

Yes. The issue asks for the full "Set as target" text at 390 and 1280 px, and no text button wider than its card. The walk shows 0 px out at all 7 widths, in all 5 states, with mouse and touch. Base shows 75.6 px out at 1181 px and 44.2 px out at 1280 px.

## What I did not check

- Firefox, Safari, real phones, and Windows or macOS fonts. Only headless Chromium on Linux.
- Color contrast values. Screen readers.
- Other catalogs. Only `/northeastern/computer-science-mscs-sea-8b0d00dbda/courses`, the first 12 cards.
- Widths between the 7 listed. The implementer proof covers 15 widths.
- Backdrop click and close button of the Details drawer (L2).
- `npm test` and `npm run typecheck`. The tech_lead seat ran them (447 pass, exit 0).

## Clean-up

- Both servers stopped by their task ids. `dist/`, `.vinext/`, `.wrangler/` deleted in both copies.
- `git worktree remove --force .worktrees/seat235base` done.
