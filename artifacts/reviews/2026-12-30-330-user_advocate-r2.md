---
reviewed_head_sha: 561dea9281624944a599f36de306e155ab95e6bf
---

# #330 user advocate re-check, fix round 2

Seat: user_advocate, re-check. Branch: `claude/330-unverified-placeholder-lows`.
Previous UA verdict: PASS-WITH-NITS at `eb12445` (`artifacts/reviews/2026-12-30-330-user_advocate.md`).
Fix round 2 commits: `d835536`, `8ce43b8`, `329f0cb`, `561dea9`.

## Verdict

**PASS-WITH-NITS**

- UA330-1 is fixed for the student.
- UA330-2 is fixed for the student.
- The phone CSS change (`app/globals.css:962-963`) adds no new fault. The title keeps its base width at 320, 375, 390 and 620 px.
- One new low item: UA330-R2-1. It is cosmetic. It does not block a task.

UA330-3 and UA330-4 are issues #387 and #386. This review does not raise them again.

## Method (live)

```
copy of 561dea9 --vite build--> vite preview (workerd) :8931 --Playwright Chromium, DSF 1--> ua2-cards.cjs, ua2-rail.cjs
base dff6587    --vite build--> vite preview (workerd) :8932 --Playwright Chromium, DSF 1--> ua2-cards.cjs
eb12445 state   = branch page + old text "Unknown" + old phone rule (credits in column 3), put in the live DOM
```

- Program: `northeastern/data-science-ms-ptl-0da0db71be`, plan seeded in `localStorage`.
- Cards: `GE 1111` (placeholder), `ZZ 9999` (not in catalog), `ENGR 155M` (long code, not in catalog),
  `EECE 2150` (prereq unmet), `ARTG 5100` (long code, known), `DS 7995` (1-4 credits, planned 3), `DS 5220`.
- Viewports: 320x700, 375x812, 390x844, 620x900, 621x900, 1280x800.
- Measures per card: code lines, title width, pill, credit text box and text width, text past box and past card,
  overlap of the credit text with pill, title and credit select, credit select edge, Move-to select edge, card and page overflow.
- Servers stopped. Build outputs (`dist`, `.vinext`, `.next`, `.cloudflare`, `next-env.d.ts`) and the base copy deleted.

Logs and screenshots: `artifacts/reviews/logs-330-ua2/`.

| File | Content |
|---|---|
| `ua2-cards.cjs`, `ua2-rail.cjs` | Walk scripts |
| `cards-branch.log`, `cards-base.log`, `cards-eb12445-emulated.log` | Card measures |
| `rail-branch.log` | Rail kicker and h2 for three issue mixes |
| `branch-column-<w>.png`, `base-column-<w>.png`, `branch-eb12445-column-<w>.png` | First term column per width |
| `branch-rail-<mix>-<w>.png` | Issue rail |

Note: the column screenshots are element screenshots of a tall column. The sticky top bar, the skip link and the bottom nav
show inside some of them at phone widths. That is a capture artifact, not a layout fault.

## Status of the previous findings

| Finding | Status | Live evidence |
|---|---|---|
| UA330-1 (plan card says bare "Unknown") | **Fixed** | `cards-branch.log`: `GE 1111`, `ZZ 9999`, `ENGR 155M` read `Unknown credits` at all 6 widths. `DS 7995` reads `3 credits` (planned value, not the range). Known courses read `5 credits`, `4 credits`. `branch-column-1280.png`, `branch-column-390.png`. |
| UA330-1, phone title width (found by the implementer) | **Fixed** | Title width at 320-620 px on the branch equals base: `GE 1111` 67 px, `ZZ 9999` 96 px, `EECE 2150` 67 px. With the eb12445 rule and the new text, `ZZ 9999` would drop to 60 px (fix-2 `measure-card-before-css.log`). No credit text passes its box or the card at <=620 px (`textPastBox` 0, `textPastCard` 0). |
| UA330-2 (mixed rail says "attention" twice) | **Fixed** | `rail-branch.log` at 390 and 1280: mixed = `What needs attention?` + `Plan checks to resolve or review.`; review only = `What needs review?` + `Plan checks that need attention.`; unmet only = `Why is this blocked?` + `Plan checks that need attention.`. The h2 keeps the spoken count (`... 3 issues.`). `branch-rail-mixed-390.png`. |

## New findings

### UA330-R2-1 (low): above 620 px, "Unknown credits" passes its grid cell

- Where: `components/planner-board.tsx:147` (text), `app/globals.css:664` (`.plan-course-credits { grid-column: 2; white-space: nowrap; }`).
- Evidence (`cards-branch.log`): on a card with a wide pill (`Needs review`, 89 px) the text is 96 px in a cell of 83 px at 1280 px
  (12.6 px past) and of 67 px at 621 px (28.6 px past). `ZZ 9999` (`Planned` pill) fits.
- Effect for the student: none that they can see today. The text runs into the empty column 3 of the same row.
  It does not pass the card (`textPastCard` 0). It overlaps no pill, title or select. Page overflow is 0 px.
  No placeholder has variable credits (0 of 98 placeholders in `data/catalogs`), so no credit select can share that row.
- Risk: a later item auto-placed in column 3 of that row would collide with the text.
- New or pre-existing: **new**, from `d835536`. At `dff6587` and at `eb12445` the text was `Unknown` (54 px) and fit (`cards-base.log`, `cards-eb12445-emulated.log`).
- Fix: let the credit text span columns 2-3 at all widths, as the phone rule now does, or allow it to wrap.

No other new fault. The CSS change keeps the page overflow at 0 px at all 6 widths.

## Items found by the implementer

| Item | New or pre-existing | Evidence |
|---|---|---|
| Move-to select cut at the left edge (said: 6 px at 390 px) | **Pre-existing** | Base `dff6587` and branch give the same values at 320, 375, 390, 620 and 621 px: the select starts 15 px left of the card border and 24 px left of the card content edge. At 1280 px: 0 px. My measure is against the card, the implementer's is against the term column; both show a cut. It is also present at 621 px, so it is not a phone-only rule. Visible in `base-column-390.png` and `branch-column-390.png`. |
| Credit select squeezes the title above 620 px | **Pre-existing** | `DS 7995` at 621 px: title 40 px, code `DS 7995` on 2 lines, `3 credits` 9.8 px past its box. Same values on base. At 1280 px: title 56 px, code on 1 line, the `Planned` pill stretches to 116 px. Same on base. |
| "Unknown credits" 12.6 px past its cell above 620 px | **New** (fix round 2, `d835536`) | See UA330-R2-1. Cosmetic, no overlap. |

Also seen, pre-existing, not caused by this round: `ENGR 155M` wraps to 2 lines at 320-621 px next to the 89 px
`Needs review` pill, on base and branch alike (title 67 px in both).

## Interaction design notes (changed surface only)

| Rule | Note |
|---|---|
| Consistency | Card, picker list and picker selection now all name the unit: `Unknown credits` / `Unknown cr`. Credit text is right-aligned at <=620 px and left-aligned at >=621 px. That is a small shift between layouts, not a fault. |
| Shortcuts | No change. |
| Informative feedback | `Unknown credits` cannot read as "unknown course" next to `Not in this catalog`. The term total says `16 planned credits + unknown`. |
| Closure | Mixed rail h2 names both actions: resolve and review. |
| Simple error handling | No change. |
| Easy reversal | No change. |
| Locus of control | No change. |
| Short-term memory | The rail kicker and h2 no longer repeat one word, so the h2 adds information. |
| Clarity, hierarchy, accessibility | Credit text keeps muted color and xs size. The h2 keeps the screen reader count. No color-only information added. |

`designing-ux-mechanics` stress walk: not re-run. This round changes one text, one heading and one grid rule. It adds no navigation, layer, loading or send state. The first UA seat ran the walk at `eb12445`.

## Not checked

- Widths between 621 and 1279 px other than 621 (for example the 860 px breakpoint).
- Real touch devices and Safari or Firefox. Chromium only.
- The Audit tier wording (`audit issues`).
