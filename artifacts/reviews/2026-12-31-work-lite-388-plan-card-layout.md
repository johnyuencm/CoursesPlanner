---
issue: johnyuencm/CoursesPlanner#388
role: implementer
branch: claude/388-plan-card-layout
base_sha: dd6286e1244c90ba6950c16ff1860ce667b5942e
code_head_sha: e6ac96f3b53fa31bd9670565b4278ea50106f717
date: 2026-12-31
---

# #388 plan card layout: implementer record

## Goal

Fix four layout faults on the planner plan card in Chromium.
Pin each fix with a live check at 320, 390, 621 and 1280 px.
The plan and the courses come from the #330 UA re-check (`artifacts/reviews/2026-12-30-330-user_advocate-r2.md`).

## Result table

| Item | Status | Evidence (before -> after) | Code |
|---|---|---|---|
| 1. UA330-R2-1: "Unknown credits" passes its cell above 620 px | Fixed | `GE 1111`, `ENGR 155M`: text past box 28.6 px at 621 and 860, 12.6 px at 1280 -> 0 px at all 7 widths. `DS 7995` "3 credits": 9.8 px at 621 and 860 -> 0 px. | `app/globals.css`: `.plan-course-credits { grid-column: 2 / 4; ... }` in the base rule |
| 2. Move-to select cut at the left | Fixed | Select left edge 24 px past the card content edge, 6 px past the term column, at 320-860 px -> 0 px. The select is 74 x 44 px at 320-860 px and 98 x 30 px at 1280 px (`move-select-width.txt`). | `.compact-select { min-width: 0; }`, `.compact-select select { width: 100%; max-width: 98px; ... }` |
| 3. Credit select squeezes the title | Fixed | `DS 7995` title 40 px at 621 and 860, 56 px at 1280 -> 96, 96, 112 px. This equals `DS 5220` (same pill, no select) at all widths. | `.plan-course > .credit-select { grid-column: 2 / 4; }` in the base rule |
| 4. Long code wraps next to the pill | Fixed | `ENGR 155M` code on 2 lines at 320-860 px -> 1 line. The pill goes below the title (`pillBelowTitle: true`). At 1280 px the code and the pill stay on one line. | `components/planner-board.tsx`: new `.plan-course-head` around title and pill. CSS: head `flex-wrap: wrap`, code `white-space: nowrap`, course name `contain: inline-size` |

Live check result: before 149 pass, 61 fail. After: 3 runs, each 210 pass, 0 fail, exit 0.
Page horizontal overflow stays 0 px at all 7 widths.

## Reasons for anything closed

- All four items are fixed. No item is closed without a fix.
- Item 2 limit: at 320-860 px the Move select is 74 px wide. Its visible value shows "Move tc": the text is cut inside "to", and the term name does not show.
  The select was already too narrow for "Move to Fall 2026" at 98 px. The full name stays in the option list.
  The accessible name ("Move GE 1111") does not change. The focus outline stays (`outline solid`).
- Item 4 limit: a code that is wider than the title box alone would still pass the box.
  The widest legal code (`[A-Z]{6} \d{4}[A-Z]{2}`) is about 110 px. The title box alone is 162 px at 320-860 px, so it fits.
  The widest catalog code is 66.9 px (`ARTG 5100`).

## Change

```mermaid
flowchart LR
  subgraph Before["Before: grid columns 1 | 2 | 3"]
    B1["handle | title | pill"]
    B2["- | credits (col 2 only) | credit select"]
    B3["actions: select 98 px + 3 x 44 px buttons > card"]
  end
  subgraph After["After"]
    A1["handle | head (col 2-3): title, pill wraps below"]
    A2["- | credits (col 2-3)"]
    A3["- | credit select (col 2-3)"]
    A4["actions: select shrinks to 74 px"]
  end
  Before --> After
```

- The phone rule (`@media (max-width: 620px)`) keeps `justify-self: end` for the credit text.
  Its `grid-column: 2 / 4` lines moved to the base rule, so they hold at all widths.
- `tests/planner-page.test.ts`: the #330 phone test now reads the base rule.
  A new test pins the five CSS facts of this change.

## Verify

| Command | Exit | Counts | Log |
|---|---|---|---|
| `npm run typecheck` | 0 | - | `artifacts/reviews/logs-388/verify-typecheck.txt` |
| `npm test` | 0 | 654 tests, 654 pass, 0 fail | `artifacts/reviews/logs-388/verify-test.txt` |
| `npm run build` | 0 | - | `artifacts/reviews/logs-388/verify-build.txt` |
| `node live-388.cjs <url> before` on base `dd6286e` | 1 | 149 pass, 61 fail | `live-388-before.txt` |
| `node live-388.cjs <url> after`, 3 runs on the change | 0, 0, 0 | 210 pass, 0 fail each | `live-388-after-1.txt` to `-3.txt` |
| `node move-select-width.cjs` | 0 | 5 widths | `move-select-width.txt` |

- Runtime: `npm run build`, then `npx vite preview --strictPort` (workerd). Chromium from the pre-installed Playwright, deviceScaleFactor 1.
- Widths: 320, 375, 390, 620, 621, 860 and 1280 px. 375, 620 and 860 are breakpoint neighbours.
- Checks per card: credit text in its box and in the card; no overlap with pill, title or credit select;
  Move select and all controls inside the card and the term column; credit select inside the card;
  code on one line inside the title; pill on one line, inside the card, not on the code; `DS 7995` title not narrower than `DS 5220`.
- Screenshots: `before-column-<w>.png`, `after-column-<w>.png` for 320, 390, 621 and 1280 px.
- The preview server was stopped. Build output (`dist`, `.vinext`, `.next`, `.cloudflare`, `next-env.d.ts`, `tsconfig.tsbuildinfo`) was deleted.
- No dev-server log is committed. A scan of the log folder for `token=`, `session-token` and `Set-Cookie` found nothing.

## Not checked

- Safari, Firefox and real touch devices. Chromium only.
- Widths between 861 and 1279 px other than the 1280 px check.
- Co-op term cards and the drag overlay during a drag.
- A classic scrollbar (the headless browser has overlay scrollbars).
