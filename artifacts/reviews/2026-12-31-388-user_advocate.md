---
issue: johnyuencm/CoursesPlanner#388
role: user_advocate (fresh context, not the implementer, runs after tech_lead + project_manager)
branch: claude/388-plan-card-layout
base_sha: dd6286e1244c90ba6950c16ff1860ce667b5942e
reviewed_head_sha: e6ac96f3b53fa31bd9670565b4278ea50106f717
date: 2026-12-31
---

# #388 plan card layout: user advocate review

## Verdict

**PASS-WITH-NITS.**

The student can read the code, the status and the credits on every card at 320, 390, 621, 860 and 1280 px.
The change makes the card better for the student. It makes nothing worse at normal text size.
At 200% text size the change is a large gain: before, the course name was 0 px wide.
The findings below are Low or Nit. Only UA388-1 touches code that this branch changed.

```
job: "move a course to another term"            job: "read a card at a glance"
  Move select  -> visible text cut                code    -> 1 line, all widths       OK
  320-860 px:  "Move tc"  (74 x 44 px)            pill    -> right of code, or below   OK
  1280 px:     "Move to Fall" (98 x 30 px)        credits -> inside card (100% text)   OK
  200% text:   no text, arrow only (36 px)        name    -> cut to 67-162 px          pre-existing
  name for SR: "Move GE 1111"            OK
  focus ring:  2 px solid                OK
  after move:  focus -> BODY (#306, pre-existing)
```

## Findings

| ID | Severity | Where | Measured evidence | Fix | New or pre-existing |
|---|---|---|---|---|---|
| UA388-1 | Low | `components/planner-board.tsx:157` (option text), `app/globals.css:673-674` (select width) | The closed Move select shows "Move tc" at 320-860 px (74 x 44 px, 11 px text). See `ua-390.png`. At 1280 px it shows "Move to Fall": the year is cut. At 200% text on a phone the select is 36 px wide and shows no text, only the arrow. Before: 98 px, "Move to Fall", but 6 px (100% text) and 21-55 px (200% text) past the column, so cut at the left. The student must open the select to know what it does. The words "Move to" repeat in every option. | Make the option text the term name only (`{term.name}`), and keep the accessible name `Move <code>`. Optional: put a small move icon before the select. "Fall 2026" is about 50 px at 11 px, so it fits in 74 px. Follow-up ticket; not a blocker for #388. | Cut text is pre-existing. The shorter cut ("tc", and no text at 200%) is new with the narrower select. The new select is no longer cut by the column, which is the issue item. |
| UA388-2 | Low | `app/globals.css:669` `.plan-course-credits { white-space: nowrap }` | At 200% root text on a 1280 px laptop, "Unknown credits" ends 51 px past the card content edge, and the card scrolls 35 px sideways (`probe-text200.txt`). Base: the same 51 px (`probe-text200-base.txt`). At 390 px with 200% text: 0 px. | Let the credit text wrap (`white-space: normal`), or use `overflow-wrap: anywhere`. | Pre-existing. Same item class as issue item 1, but only at large text. |
| UA388-3 | Nit | `app/globals.css:666` (`.plan-course-title span`, ellipsis) | The course name is cut on 6 of 7 test cards. Shown/full width at 390 px: GE 1111 67/140, EECE 2150 67/254, DS 5220 96/291 px. "Circuits a..." does not tell the student the course. The base has the same widths. The full name is in the button accessible name and in the course dialog. No hover `title` on the name. | Let the name use 2 lines (`-webkit-line-clamp: 2`) in place of 1 line with ellipsis. Separate ticket. | Pre-existing. |
| UA388-4 | Nit (reference only) | `components/planner-board.tsx:157` | A keyboard ArrowDown on the Move select moves the card at once. Focus then goes to BODY, and no live message is read (`probe-move-focus.txt`). | Already tracked in open issue #306 ("Move menu ... drop focus to body"). No new ticket. | Pre-existing. Not changed by this diff. |

No other findings.

## What I checked

All checks ran on a build of the reviewed head in my copy: `npm run build`, then `vite preview --port 4398` (workerd).
Chromium from the pre-installed Playwright, deviceScaleFactor 1. The base (`dd6286e`) ran the same script on port 4399 for the "before" numbers.

| Check | Result | Evidence |
|---|---|---|
| Code on 1 line, not under the pill | Pass at 320, 390, 621, 860, 1280, 200% zoom, 200% text. Base at 200% text: code overlaps the pill. | `live-388-ua.txt`, `probe-text200*.txt` |
| Pill below the title when it wraps (ENGR 155M, <= 860 px) | Scans well. The pill sits under the name, left-aligned with the code, and the chip row follows. The card is 16 px taller (309 to 325 px at 390). The pill does not hide the code. | `ua-390.png`, `ua-621.png` |
| Credits text inside the card at 100% text | Pass at all widths. "Unknown credits" is right-aligned at <= 620 px and left-aligned above. | `live-388-ua.txt`, screenshots |
| Credit select (DS 7995) | 70 x 44 px on its own row with the label "Credits". The title is 96 px, same as the other cards (base 56 px at 1280). | `live-388-ua.txt` vs `live-388-ua-base.txt` |
| Touch targets at <= 860 px | Handle, title button, Move select, credit select and the 3 icon buttons are all 44 px high. Handle and icons are 44 x 44. | `live-388-ua.txt` |
| Targets at 1280 px (mouse) | Handle 28 x 32, icons 32 x 32, Move 98 x 30. Above the WCAG 2.5.8 minimum of 24 px. The `(pointer: coarse)` rule gives 44 px to a touch laptop. | `live-388-ua.txt`, `app/globals.css:1003` |
| Controls inside the column | 0 px past the column at all 8 runs (base: 6 px at 390, 21 px at 200% text). | `live-388-ua.txt` |
| Keyboard focus visible | Title button and Move select: `:focus-visible` true, `outline: 2px solid`. | `live-388-ua.txt` |
| Screen-reader names | Article tree: "Drag GE 1111 to another semester", button "GE 1111 External course (GE 1111)", combobox "Move GE 1111" with full options "Move to Fall 2026" etc., "Mark GE 1111 completed", "Mark GE 1111 waived", "Remove GE 1111 from Fall 2026". The new `div` adds no role. | `live-388-ua.txt` (aria snapshot) |
| 200% browser zoom on a 1280 laptop (CSS width 640) | Same layout as 621 px. 0 px page overflow. | `ua-zoom200.png` |
| 200% text size | Course name now 124-140 px (base: 0 px, the name was hidden). Code no longer overlaps the pill. Two lows stay: UA388-1, UA388-2. | `ua-text200-390.png`, `ua-text200-1280-GE1111.png` |
| Dark theme | Not applicable. The app has no dark theme (`prefers-color-scheme` and `data-theme` do not occur in `app/globals.css`). | grep |

## What I did not check

- Safari, Firefox and real touch devices. `contain: inline-size` needs Safari 15.4 or Firefox 101.
- A real screen reader (NVDA, VoiceOver). I read the Chromium accessibility tree only.
- Windows high-contrast (`forced-colors`) mode.
- Drag and drop. The TL+PM seat checked it at 390 and 1280 px.
- The visible select text is computed from the text width and the select content box (minus about 16 px for the arrow). The screenshots confirm "Move tc" at 390 px and "Move to Fall" at 1280 px.

## Files

All under `artifacts/reviews/logs-388-ua/`:

- `live-388-ua.cjs`: the main live check. `live-388-ua.txt` (head), `live-388-ua-base.txt` (base).
- `probe-text200.cjs`: 200% text probe. `probe-text200.txt` (head), `probe-text200-base.txt` (base).
- `probe-move-focus.cjs`, `probe-move-focus.txt`: focus after a keyboard move.
- `ua-320.png`, `ua-390.png`, `ua-621.png`, `ua-1280.png`, `ua-zoom200.png`, `ua-text200-390.png`, `ua-text200-1280-GE1111.png`: head screenshots, sticky bars set to `position: static`. In `ua-390.png` and `ua-1280.png` the GE 1111 card is not in Fall 2026, because the keyboard move check moved it to Spring 2027 first.

The preview servers were stopped. `dist`, `.vinext`, `.next`, `.cloudflare` were deleted. No dev-server log is saved.
