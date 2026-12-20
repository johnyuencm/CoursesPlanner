---
reviewed_head_sha: e9094419bc142b789afc1d9f24e14c3eb4346cba
---
# Issue 256 review: user advocate (last seat)

- Issue: johnyuencm/CoursesPlanner#256 (explorer toolbar and course grid wider than `.page-main`).
- Base: `1462b095b393b0e3e4e99a04a802fc99158efb0d`. Head: `e9094419bc142b789afc1d9f24e14c3eb4346cba`.
- Earlier seat: tech lead and project manager, PASS-WITH-NITS at `f6407c1`. Its M1, L1, L2 and L3 are fixed in `e97edb6..e909441`.
- Reviewer: independent review copy `.worktrees/256-ua`. The reviewer did not change product files.

## Verdict

**PASS-WITH-NITS.** No high finding. No medium finding. Three low findings.

The change does the job for the student. The filter row and the course grid now stay inside `.page-main`.
The controls keep their order, their focus ring and their touch size. At 320 px, the Area select is no longer cut off at the right edge.

## Job to be done

A student opens `/courses`, sets one or more filters (Area, Unlocks > N, Credits, a pill), sorts the list, and scans the course cards.
The student uses a mouse, a touch screen or a keyboard. The window is between 320 px and 1920 px.

```
open /courses --> set filter --> sort --> scan grid --> open course
                     |                                      |
                     +---- "Clear filters (N)" <------------+
```

## What the reviewer ran

All runs used the production runtime: `npm run build`, then `wrangler dev` on port 3276 (inspector 9276). Chromium from Playwright, `deviceScaleFactor: 1`.

| Run | CSS | Result |
| --- | --- | --- |
| `npm run build` | head | exit 0 |
| `docs/reviews/2026-12-20-issue256-live-proof.cjs` | head | exit 0: 129 PASS, 0 FAIL, 0 SKIP. DejaVu Sans is installed. |
| Walk script: 1440, 1181, 768, 390, 320 px x 2 setups x mouse/touch x filter off/on (80 states) | base and head | Geometry, select widths, label position, control heights, Tab order and focus ring per state. Toolbar screenshots for mouse states. |
| Long Area option at 320 px, DejaVu Sans, 17 px scrollbar, touch | head | Select is 296 px wide (the toolbar width). Option text is clipped at the right. No horizontal scroll. |
| `stress-walk.mjs` (designing-ux-mechanics) | head | 4 PASS, 1 FAIL (M1, see "Mechanics"). |

The 2 setups are "page font, no scrollbar" and "DejaVu Sans, 17 px scrollbar" (the #256 case).
Screenshots are in the session scratchpad (`256ua/`). They are not committed.

## Base and head, side by side

Toolbar width (W) and height (H) in px. "Over" is page horizontal scroll in px (negative: the scrollbar takes width, no scroll).

| State | Base W / H | Head W / H | Notes |
| --- | --- | --- | --- |
| page font, mouse, filter on, 1181 | 571.5 / 352 | 533.3 / 392 | Base: toolbar 38 px past `.page-main`, "Clear filters (1)" on 3 lines (57 px). Head: fits, button on 1 line, on its own line. |
| page font, touch, filter on, 1181 | 571.5 / 417 | 533.3 / 477 | Same as above, +60 px height. |
| DejaVu, mouse, no filter, 1181 | 523.4 / 349 | 516.3 / 353 | The #256 case. Head: fits. Sort control moves to line 3. |
| DejaVu, mouse, filter on, 1181 | 600.6 / 349 | 516.3 / 353 | Base: 84 px past `.page-main`. Head: fits. |
| DejaVu, mouse/touch, filter on, 768 | 714.2 / 431 | 714.2 / 487 | +56 px. Credits goes to line 3. Base button on 3 lines. |
| page font, any, 320 | 302 / 597 | 296 / 624 | Area label goes above its select (+27 px). |
| DejaVu, any, 320 | 318.4 / 597, over 10 | 296 / 674, over 0 | Base: page scrolls sideways 10 px, Area select cut off. Head: fits. Pill rows wrap to the real width (+50 px). |
| 1440, 390, all other 768 states | same | same | No change. |

The extra height is real but small. It comes from two good effects: the "Clear filters" button stays on one line, and content wraps to the true width instead of running past it.

## Judgment questions

| Question | Answer | Evidence |
| --- | --- | --- |
| Is the toolbar still scannable? | Yes. | Screenshots `head-*-1181.png`, `head-*-320.png`. The three filters stay in one block, top to bottom, left to right. The sort control and "Clear filters" stay at the end. |
| Does the new sort position make sense? | Yes. | At 1181 px with DejaVu Sans, the sort control starts line 3, left, after Credits. It keeps its sort icon. At 1181 px with the page font, it stays at the right of the filter block, as on the base. Tab order and visual order agree. |
| Are labels readable at 320 px? | Yes, with a nit (L2). | "Area" is on its own line above a 264 px (page font) or 279 px (DejaVu) select. "Unlocks > N" and "Credits" stay on the left of their selects. |
| Does the 100cqi cap hide meaning? | Not with real data. | The longest real area, "Artificial Intelligence and Data Science", needs 232 px of text (DejaVu). The select is 279 px. A made-up 68-character name is clipped to "...Distributed Sys" at 296 px. The native picker still shows the full text. |
| Are touch targets unchanged? | Yes. | Every select is 44 px high under `pointer: coarse` and at 860 px and less, on base and head. With a mouse at 1181 px and more, the selects stay 34-35 px. "Clear filters" is 44 px under touch. With a mouse it is 24 px high on head (one line) against 38-57 px on base (wrapped text). 24 px meets WCAG 2.5.8. |
| Is the focus order logical after wrapping? | Yes. | Tab order is Area, Unlocks > N, Credits, sort, Clear filters in all 80 states, on base and head. Each control shows a 2 px solid focus ring. |

## Mechanics (designing-ux-mechanics)

Config: home = `/courses` page, screens "Filter No prereqs" and "Course detail", list "Course grid" with API `/api/catalog`, no send action. Throttle 2500 ms.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Filter No prereqs | PASS | 0 press(es) |
| N2 | Back (system) reaches home within 2 presses | Course detail | PASS | 0 press(es) |
| D1 | No empty state before the first answer | Course grid | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Course grid | FAIL | CLS 0.558 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

M1 is not caused by this change. The stress walk runs at phone width. At 390 px, base and head give the same toolbar width, height and control positions in all 8 states. The shift comes from the catalog load, which this change does not touch. The reviewer did not run the stress walk on the base build. A follow-up issue for the load shift is optional.

Manual checklist items:

| # | Result | Reason |
| --- | --- | --- |
| N1, N5, N6 | NOT TESTED | No navigation change. CSS only. |
| N3, N4 | NOT TESTED | No flow or deep link in this change. |
| L2, L3, L4 | NOT TESTED | No layer change. |
| D2, D3, D4, D5 | NOT TESTED | No data-state change. D3 overlaps M1 above. |
| A1-A6 | NOT TESTED | No action change. The page has no send action in scope. |
| M2-M5 | NOT TESTED | No motion or live data in this change. |

## Interaction design (Shneiderman rules)

| Rule | Note |
| --- | --- |
| Consistency | Mostly kept. One gap: at 320 px only the Area label goes above its select (L2). |
| Shortcuts for frequent users | No change. Native select keys work. |
| Informative feedback | No change. The result count (`role="status"`) still updates. |
| Closure | No change. |
| Simple error handling | No change. Empty state and "Reset all filters" are not touched. |
| Easy reversal | Improved. "Clear filters (N)" is now one line, so it reads as one button. |
| Internal locus of control | Improved at 320 px. The base hid the right end of the Area select and made the page scroll sideways. |
| Reduced memory load | No change. Filter values stay visible. |
| Clarity and hierarchy | Kept. Filters first, sort and clear last. |
| Accessibility | Kept. Same DOM, same Tab order, same focus ring, same touch heights, no meaning by color alone. |

## Findings

| ID | Rank | Where | Finding | Fix idea |
| --- | --- | --- | --- | --- |
| L1 | Low | `docs/reviews/2026-12-20-issue256-live-proof.cjs:19` | The header comment says Part 3 guards `.sort-select select { max-width: 100%; }`. The CSS uses `max-width: 100cqi` with `container-type: inline-size`. The verification record (line 242) explains why 100% does not work. The comment misleads the next reader. | Change the comment to name `max-width: 100cqi` and the container rule. |
| L2 | Low | `app/globals.css:917` | At 320 px, only "Area" goes above its select. "Unlocks > N" and "Credits" stay beside theirs. The three filters look different from each other. The labels are still readable and correct. | At 620 px and less, put every filter label above its select (for example `flex-direction: column; align-items: stretch` on `.sort-select`), or accept as is. |
| L3 | Low, older than this change | `components/courses-explorer.tsx:140` | The sort control has no visible label, only an icon and the `sr-only` text "Sort courses". When it starts its own line (1181 px, DejaVu Sans), it can look like a fourth filter that shows "Course code". | Optional: show a short visible "Sort" text next to the icon. Not needed to close #256. |

Out of scope, seen during the walk: at 320 px the top header clips "My Target" and "Become" pills ("Cho"). It is the same on base and head.

## Clean-up

The reviewer stopped the `wrangler dev` servers that the reviewer started (port 3276), by process id.
The reviewer removed `dist`, `.vinext`, `.wrangler` and `.next` in the review copy.
`app/globals.css` is back at the head version (`git diff e9094419 -- app/globals.css` is empty).
