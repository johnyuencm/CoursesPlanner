---
issue: johnyuencm/CoursesPlanner#388
role: tech_lead + project_manager (one combined seat, fresh context, not the implementer)
branch: claude/388-plan-card-layout
base_sha: dd6286e1244c90ba6950c16ff1860ce667b5942e
reviewed_head_sha: e6ac96f3b53fa31bd9670565b4278ea50106f717
record_head_sha: 8965fd12b1e4e8215ede3b9f3137fc9f44d00222
date: 2026-12-31
---

# #388 plan card layout: tech lead + project manager review

## Verdict

**PASS-WITH-NITS.**

All four items are fixed in the live page at all widths that I checked.
No fault is High or Medium. The nits are about evidence and record words, not about the code.

```
issue item                         live fault check   CSS rule pinned by     mutant red?
1 credit text past cell            green (10 widths)  unit test only         live: NO, unit: yes (TLPM388-1)
2 Move select cut at left          green              live + unit            live: yes, unit: yes
3 credit select squeezes title     green              live + unit            live: yes, unit: yes
4 long code wraps next to pill     green              live + unit            live: yes, unit: yes
```

## Findings

| ID | Severity | File:line | Evidence | Fix |
|---|---|---|---|---|
| TLPM388-1 | Low | `app/globals.css:669`, record "Result table" row 1 | Mutant M1 sets `.plan-course-credits` back to `grid-column: 2`. The live checks stay green (impl 210/0, TLPM 470/0). Only the unit regex fails. Cause: `.plan-course-head` and the credit select now span 2-3, so grid column 3 has no own item and is 0 px wide. Column 2 is wide, so "Unknown credits" fits in it. The record names the credit rule as the item 1 fix. In the live page, the head wrapper also prevents the fault. | Say in the record that item 1 has two causes of the fix, and that the live check pins the fault, not the rule. Optional: add a live check that the `.plan-course-credits` box ends at the card content edge (span 2-3). |
| TLPM388-2 | Nit | record "Reasons for anything closed", item 2 limit | The record says the 74 px select "shows 'Move to'". The screenshot `logs-388/after-column-390.png` shows "Move tc": the text is cut in the middle of the "o". The accessible name ("Move GE 1111") and the option list are correct. Before, at 98 px, the text was also cut ("Move to Fal…"). | Change the record words to "the visible text is cut ('Move tc')". A shorter visible value (for example an icon plus the term) is a possible follow-up, not part of #388. |
| TLPM388-3 | Nit | `artifacts/reviews/logs-388/after-column-390.png` | The element screenshot at 390 px has the sticky page header, the search bar and the bottom nav painted over the column. The `ZZ 9999` and `ENGR 155M` cards (the item 4 card) are hidden. The JSON numbers in `live-388-after-*.txt` are complete, so the claim is still proven. | For later screenshots, hide sticky bars (`position: static`) or screenshot each card alone. |

No other findings. The items below were checked and are correct.

## Tech lead checks

| Check | Result | Evidence |
|---|---|---|
| CSS at 320, 375, 390, 620, 621, 860, 1000, 1180, 1181, 1280 px | Pass, 0 fail | `logs-388-tlpm/live-388-tlpm-head.txt`. 1000, 1180 and 1181 are in the 861-1279 range that the implementer did not check. The column is 248 px at all widths, so only the touch rule (<= 860 px) and the phone rule (<= 620 px) change the card. |
| Widest legal code `ZZZZZZ 9999ZZ` | Pass | 1 line, inside the title, at all 10 widths. At <= 860 px the pill goes below the title. This confirms the item 4 limit in the record. |
| Co-op term card (`DS 5110` in a co-op term) | Pass | Same layout checks, 0 fail. The `.coop-card` box is not changed by the diff. |
| Placeholder cards (`GE 1111`, `ENGR 155M`), unknown course (`ZZ 9999`), normal cards | Pass | Every plan card has a status pill ("Planned" at least). A card with no pill does not exist in `components/planner-board.tsx:146`. |
| Drag and drop with the new `.plan-course-head` wrapper | Pass at 390 and 1280 | Pointer drag on the handle (`ZZ 9999` to Spring 2027) and keyboard drag (Space, ArrowRight, Space on `GE 1111`) both move the card. The wrapper is not on the handle and has no listeners. |
| Title click | Pass | A click on the `ARTG 5100` title opens the course dialog. |
| Focus order | Pass | Tab order in the card is DOM order: handle, title, credit select, Move select, completed, waived, remove. The diff does not change the order of focusable elements. |
| Title button accessible name | Pass | `button "GE 1111 External course (GE 1111)"` and the same form for all 9 cards. The button content is the same as before. |
| Move select at 74 x 44 px | Acceptable | Name `Move <code>` for all 9 cards. On keyboard focus: `outline: 2px solid`, offset 2 px, `:focus-visible` true, 0 px cut by the column (`overflow: hidden`). 74 x 44 px is above the 24 px target minimum. The visible text is cut (TLPM388-2). Arithmetic: card content 212 px - 3 x 44 px buttons - 3 x 2 px gaps = 74 px. |
| `contain: inline-size` on the course name | No bad side effect in Chromium | The course name keeps a width of 67-162 px (check: >= 40 px at all widths). Mutant M4a (no `contain`) gives up to 121 px card overflow. `contain: inline-size` needs Chromium 105, Safari 15.4 or Firefox 101. Safari and Firefox were not run. |
| Empty grid column 3 | Not a fault | All items that used column 3 now span 2-3, so the auto track is 0 px. No item sits only in column 2 or 3, so no width is lost. |
| Security and ops | No impact | CSS and one JSX wrapper `div`. No new data path, no dependency, no network change. A scan of `logs-388-tlpm/` for `token=`, `session-token` and `Set-Cookie` found nothing. No dev-server log is saved. |

## Mutant results

Each mutant changes one fix in my copy of `app/globals.css`. Then: `npm run build`, `vite preview --port 4388` (workerd), the implementer live check, my live check (`--layout-only`) and `tests/planner-page.test.ts`. I restored the source after each mutant (`diff` clean).

| Mutant | Change | Impl live (`live-388.cjs`) | TLPM live | Unit test |
|---|---|---|---|---|
| M1 | `.plan-course-credits` back to `grid-column: 2` | **210 pass, 0 fail (green)** | **470 pass, 0 fail (green)** | 2 fail (red) |
| M2 | remove `.compact-select { min-width: 0 }` and `width: 100%` | 168 pass, 42 fail | 416 pass, 54 fail | 1 fail |
| M3 | remove `.plan-course > .credit-select { grid-column: 2 / 4 }` | 203 pass, 7 fail (DS 7995 title 90 < 96 px) | 460 pass, 10 fail | 1 fail |
| M4a | remove `contain: inline-size` | 175 pass, 35 fail | 410 pass, 60 fail | 1 fail |
| M4b | remove `white-space: nowrap` on the code | 204 pass, 6 fail (ENGR 155M) | 458 pass, 12 fail | 1 fail |
| M4c | remove `flex-wrap: wrap` on the head | 204 pass, 6 fail (ENGR 155M) | 458 pass, 12 fail | 1 fail |

M1 survives the live checks. See TLPM388-1. Full output: `logs-388-tlpm/mutants.txt`.

## Project manager checks

| Item | Fixed? | Live check at 320, 390, 621, 1280 pins it? | Note |
|---|---|---|---|
| 1. UA330-R2-1 credit text past its cell | Yes. Before: 28.6 px at 621, 12.6 px at 1280. After: 0 px. | Yes for the fault. No for the one rule (TLPM388-1). | The fault cannot come back while the head wrapper spans 2-3. |
| 2. Move select cut at the left | Yes. Before: 24 px past the card content edge at 320-860. After: 0 px. | Yes (M2 red at 320-860). | Limit named honestly, except the "shows 'Move to'" words (TLPM388-2). |
| 3. Credit select squeezes the title | Yes. DS 7995 title 40 px -> 96 px at 621, 56 -> 112 px at 1280. Equal to DS 5220. | Yes (M3 red at all widths). | |
| 4. Long code wraps next to the pill | Yes. ENGR 155M on 1 line at all widths; the pill goes below. | Yes (M4a, M4b, M4c red). | Widest legal code also fits (my check). |

- "Done when" is met: each item has a fix, and the live check runs at 320, 390, 621 and 1280 px, plus 6 more widths.
- The done-state in the record is honest. The "Not checked" list is true. My review closes 3 of its 4 gaps: widths in 861-1279, co-op cards, drag. Safari, Firefox, real touch devices and a classic scrollbar stay unchecked.

## Verify (my copy, code head `e6ac96f`)

| Command | Exit | Counts | Log |
|---|---|---|---|
| `npm run typecheck` | 0 | - | `artifacts/reviews/logs-388-tlpm/verify-typecheck.txt` |
| `npm test` | 0 | 654 tests, 654 pass, 0 fail | `artifacts/reviews/logs-388-tlpm/verify-test.txt` |
| `npm run build` | 0 | - | `artifacts/reviews/logs-388-tlpm/verify-build.txt` |
| `node live-388-tlpm.cjs http://localhost:4388 head` on `vite preview` (workerd) | 0 | 518 pass, 0 fail (10 widths x 9 cards, plus names, focus, focus ring, drag at 390 and 1280) | `artifacts/reviews/logs-388-tlpm/live-388-tlpm-head.txt` |
| 6 mutants | see table | see table | `artifacts/reviews/logs-388-tlpm/mutants.txt` |

- Chromium from the pre-installed Playwright, deviceScaleFactor 1. No browser install.
- My script is `artifacts/reviews/logs-388-tlpm/live-388-tlpm.cjs`. It holds every check of `logs-388/live-388.cjs` and adds the checks above.
- I stopped the preview server. I deleted `dist`, `.vinext`, `.next`, `.cloudflare`, `next-env.d.ts` and `tsconfig.tsbuildinfo`.
