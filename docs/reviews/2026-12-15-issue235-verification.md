---
reviewed_head_sha: 2b87d08b0c965de36d5209a622ec3f2f7b2cbddf
---
# Issue 235 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/235`.
The branch is `claude/235-target-button-fit`. The base is `af504f7` (`origin/master`).
The code head is `2b87d08`. Commit `c490d41` adds only the live proof script.
This record is not an independent review.

## Problem

On `/courses` at 1280 px, the "Set as target" button ended past the course card edge (#235).
`/courses` redirects (308) to `/northeastern/computer-science-mscs-sea-8b0d00dbda/courses`.

## Root cause

`.course-card-footer` is a flex row (`app/globals.css` line 259) that does not wrap.
It holds three controls: "Details", "Add to Plan" and "Set as target" (`components/course-card.tsx` line 82).
A flex item does not shrink below its min-content width (`min-width: auto`).
At min-content, with each label wrapped word by word, the three controls and two gaps need 192 px.
Above 1180 px, the course grid has 3 columns. From 1181 px to about 1358 px, the footer gets only 136 to 192 px.
So the row is wider than the card, and the last control ends past the card edge.

```mermaid
flowchart TD
  W["Viewport width"] --> G{"Course grid"}
  G -- "3 columns, above 1180 px" --> N["Footer box: 136 px at 1181 px, 167 px at 1280 px, 218 px at 1440 px"]
  G -- "2 columns or 1 column" --> L["Footer box: 255 to 562 px"]
  N --> Q{"Base: flex row, no wrap"}
  L --> Q
  Q -- "box under 192 px: 1181 to about 1358 px" --> X["Row overflows the card. 'Set as target' ends 25.2 px out at 1280 px"]
  Q -- "box 192 to 275 px" --> S["Row fits. Labels wrap word by word: 'Add / to / Plan'"]
  Q -- "box 275 px or more" --> O["Row fits. Each label is on one line"]
```

`CourseTargetControl` (the "My Target" field in the header) is not the cause. This change does not touch it.

## Fix

Commit `2b87d08` adds one declaration to the footer rule only:

```css
.course-card-footer { flex-wrap: wrap; min-height: 36px; padding-top: 0.5rem; border-top: 1px solid var(--line); margin-top: 0.5rem; }
```

- When the row is full, the next control moves to a new line. `.button-row` already uses this pattern.
- Only the course cards on `/courses` use `.course-card-footer` (`components/course-card.tsx`, from `components/courses-explorer.tsx`). No other screen changes.
- Where the three controls fit on one line, the footer is the same as on the base. Examples: 390, 768 and 1024 px.

Footer of the first card at each width of the proof:

| Width | Grid | Footer box | Base footer | Head footer |
|---|---|---|---|---|
| 1920 | 3 columns | 336 px | 1 row | 1 row (same) |
| 1440 | 3 columns | 218 px | 1 row, 2 labels on 2 lines | 2 rows |
| 1366 | 3 columns | 194 px | 1 row, 2 labels on 3 lines | 2 rows |
| 1280 | 3 columns | 167 px | overflow: "Set as target" 25.2 px out | 3 rows |
| 1181 | 3 columns | 136 px | overflow: "Set as target" 56.6 px out | 3 rows |
| 1180 | 2 columns | 481 px | 1 row | 1 row (same) |
| 1024 | 2 columns | 406 px | 1 row | 1 row (same) |
| 861 | 2 columns | 329 px | 1 row | 1 row (same) |
| 860 | 2 columns | 369 px | 1 row | 1 row (same) |
| 768 | 2 columns | 326 px | 1 row | 1 row (same) |
| 621 | 2 columns | 255 px | 1 row, 2 labels on 2 lines | 2 rows |
| 620 | 1 column | 562 px | 1 row | 1 row (same) |
| 390 | 1 column | 332 px | 1 row | 1 row (same) |
| 360 | 1 column | 302 px | 1 row | 1 row (same) |
| 320 | 1 column | 268 px | 1 row, 2 labels on 2 lines | 2 rows |

The card height changes only where the footer wraps.
The numbers come from the head build, once with a `flex-wrap: nowrap !important` override (the base rule) and once without it.

| Width | Footer height, base rule | Footer height, head | Card height, base rule to head |
|---|---|---|---|
| 1440 | 58 px | 67 px | 489 to 498 px |
| 1366 | 75 px | 67 px | 523 to 515 px |
| 1280 | 75 px | 107 px | 591 to 622 px |
| 1181 | 75 px | 107 px | 689 to 720 px |
| 621 | 58 px | 105 px | 527 to 575 px |
| 320 | 58 px | 105 px | 565 to 612 px |
| 1920, 1024, 768, 390 | no change | no change | no change |

## Why this fix

- At 1280 px, the row cannot fit, even with each label wrapped word by word: 192 px is more than 167 px.
- So the row needs more lines, a wider card or smaller text.
- A media query that sets 2 grid columns depends on font widths. With another font, the row can overflow again. `flex-wrap` works for each font and each label.
- A global `.text-button` size rule broke other screens before (#224, commit `927b757`). This fix changes only `.course-card-footer`.
- There is no unit test. The unit tests run in Node, with no layout engine. A test that reads the CSS text for `flex-wrap: wrap` passes by construction.
- The live proof measures the real boxes, so it is the check. The #224 record makes the same choice.

## Acceptance map

| Item (issue #235) | Status | Proof |
|---|---|---|
| The button text shows in full at 390 and 1280 px | Done | Live check "each "Set as target" button lies inside its card and shows its whole text": PASS at 390 and 1280 px on the head. FAIL at 1280 px on the base (18 of 18 out, 25.2 px). |
| A browser check proves it | Done | `docs/reviews/2026-12-15-issue235-live-proof.cjs`. Base: 65 PASS, 10 FAIL. Head: 75 PASS, 0 FAIL. |
| The footer and its buttons stay inside the card (issue "Expected") | Done | Live check "each control of each card footer lies inside its card": PASS at all 15 widths on the head. |
| Nearby widths do not get the overflow (task) | Done | 15 widths: 390 and 1280 px, the edges of each grid layout, and common screens. No horizontal scroll at any width. |

## Commands and results

Tools: node v22.23.5, npm 10.9.9, Playwright 1.63.0, Chromium 158.0.8127.36.

| Command | Code | Exit | Result |
|---|---|---|---|
| `npm ci` | `af504f7` | 0 | 310 packages added |
| `npm test` | `af504f7` | 0 | 447 pass, 0 fail |
| `npm run typecheck` | `af504f7` | 0 | no error |
| `npm run build` | `af504f7` | 0 | "Build complete." |
| `npm test` | `2b87d08` | 0 | 447 pass, 0 fail, 0 cancelled, 0 skipped (no new unit test) |
| `npm run typecheck` | `2b87d08` | 0 | no error |
| `npm run build` | `2b87d08` | 0 | "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json --port 3235 --ip 127.0.0.1` | each build | - | served the build. Stopped by its task id after each run. |
| `node docs/reviews/2026-12-15-issue235-live-proof.cjs http://127.0.0.1:3235 <shots dir>` | `af504f7` | 1 | 65 PASS, 10 FAIL |
| the same | `2b87d08` | 0 | 75 PASS, 0 FAIL |
| `git merge-tree --write-tree HEAD <sha>` | `2b87d08` | 0 | clean merge with #224 `ce3e104` and #226 `ad1fbe0` |
| `rm -rf dist .vinext .wrangler .next` | - | 0 | removed after each run. `git status` shows no change. |

The final base run used a build of the `af504f7` `app/globals.css` in this worktree.
The only other change from `af504f7` is the proof script. The build does not use it.
A first base run at `af504f7` itself gave the same 65 PASS and 10 FAIL.

## Red test proof

The live proof was committed first (`c490d41`). It failed on the base. Then the fix (`2b87d08`) made it pass.

| Check | Base `af504f7` | Head `2b87d08` |
|---|---|---|
| each "Set as target" button lies inside its card and shows its whole text, 1280 px | FAIL: 18 of 18 out or clipped, 25.2 px | PASS: 0 of 18 |
| the same, 1181 px | FAIL: 18 of 18, 56.6 px | PASS: 0 of 18 |
| each control of each card footer lies inside its card, 1280 and 1181 px | FAIL: 18 of 54 | PASS: 0 of 54 |
| each footer control keeps its label on one line, 1440, 1366, 1280, 1181, 621 and 320 px | FAIL: 36 of 54 labels on 2 or 3 lines | PASS: 0 of 54 |

## Live results

- Runtime: the `vite build` output, served by `wrangler dev` (workerd), as in production.
- Browser: headless Chromium through Playwright. The viewport is 800 px high, or 844 px under 500 px wide.
- Page: `/northeastern/computer-science-mscs-sea-8b0d00dbda/courses`, the first 18 course cards.
- No request leaves `127.0.0.1`.

The proof runs five checks at each width:

1. Each "Set as target" button lies inside the content box of its card. Its text is not wider than the button.
2. Each footer control lies inside the content box of its card and is not clipped.
3. Each footer control keeps its label on one line.
4. No horizontal scroll.
5. No page errors.

The 10 FAIL lines on the base `af504f7`:

```text
FAIL /courses at 1440 px: each footer control keeps its label on one line (36 of 54 labels on more than one line: CS 5010 "Add to Plan" 0 px out, 2 lines; CS 5010 "Set as target" 0 px out, 2 lines; CS 5011 "Add to Plan" 0 px out, 2 lines)
FAIL /courses at 1366 px: each footer control keeps its label on one line (36 of 54 labels on more than one line: CS 5010 "Add to Plan" 0 px out, 3 lines; CS 5010 "Set as target" 0 px out, 3 lines; CS 5011 "Add to Plan" 0 px out, 3 lines)
FAIL /courses at 1280 px: each "Set as target" button lies inside its card and shows its whole text (18 of 18 out or clipped, most reach 25.2 px past the content edge: CS 5010 "Set as target" 25.2 px out, 3 lines; CS 5011 "Set as target" 25.2 px out, 3 lines; CS 5097 "Set as target" 25.2 px out, 3 lines)
FAIL /courses at 1280 px: each control of each card footer lies inside its card (18 cards, 18 of 54 controls out or clipped: CS 5010 "Set as target" 25.2 px out, 3 lines; CS 5011 "Set as target" 25.2 px out, 3 lines; CS 5097 "Set as target" 25.2 px out, 3 lines)
FAIL /courses at 1280 px: each footer control keeps its label on one line (36 of 54 labels on more than one line: CS 5010 "Add to Plan" 0 px out, 3 lines; CS 5010 "Set as target" 25.2 px out, 3 lines; CS 5011 "Add to Plan" 0 px out, 3 lines)
FAIL /courses at 1181 px: each "Set as target" button lies inside its card and shows its whole text (18 of 18 out or clipped, most reach 56.6 px past the content edge: CS 5010 "Set as target" 56.6 px out, 3 lines; CS 5011 "Set as target" 56.6 px out, 3 lines; CS 5097 "Set as target" 56.6 px out, 3 lines)
FAIL /courses at 1181 px: each control of each card footer lies inside its card (18 cards, 18 of 54 controls out or clipped: CS 5010 "Set as target" 56.6 px out, 3 lines; CS 5011 "Set as target" 56.6 px out, 3 lines; CS 5097 "Set as target" 56.6 px out, 3 lines)
FAIL /courses at 1181 px: each footer control keeps its label on one line (36 of 54 labels on more than one line: CS 5010 "Add to Plan" 0 px out, 3 lines; CS 5010 "Set as target" 56.6 px out, 3 lines; CS 5011 "Add to Plan" 0 px out, 3 lines)
FAIL /courses at 621 px: each footer control keeps its label on one line (36 of 54 labels on more than one line: CS 5010 "Add to Plan" 0 px out, 2 lines; CS 5010 "Set as target" 0 px out, 2 lines; CS 5011 "Add to Plan" 0 px out, 2 lines)
FAIL /courses at 320 px: each footer control keeps its label on one line (36 of 54 labels on more than one line: CS 5010 "Add to Plan" 0 px out, 2 lines; CS 5010 "Set as target" 0 px out, 2 lines; CS 5011 "Add to Plan" 0 px out, 2 lines)
65 PASS, 10 FAIL
```

The head `2b87d08` at the two widths of the issue. The other 13 widths give the same five PASS lines.

```text
PASS /courses at 1280 px: each "Set as target" button lies inside its card and shows its whole text (0 of 18 out or clipped, most reach 0 px past the content edge)
PASS /courses at 1280 px: each control of each card footer lies inside its card (18 cards, 0 of 54 controls out or clipped)
PASS /courses at 1280 px: each footer control keeps its label on one line (0 of 54 labels on more than one line)
PASS /courses at 1280 px: no horizontal scroll (0 px)
PASS /courses at 1280 px: no page errors
PASS /courses at 390 px: each "Set as target" button lies inside its card and shows its whole text (0 of 18 out or clipped, most reach 0 px past the content edge)
PASS /courses at 390 px: each control of each card footer lies inside its card (18 cards, 0 of 54 controls out or clipped)
PASS /courses at 390 px: each footer control keeps its label on one line (0 of 54 labels on more than one line)
PASS /courses at 390 px: no horizontal scroll (0 px)
PASS /courses at 390 px: no page errors
75 PASS, 0 FAIL
```

A manual check on the head, not in the proof: click "Set as target" on the first card at 1440, 1366, 1280, 1181, 390 and 320 px.
The header field then shows "CS 5010", and the card shows "Current target".
At each width, each footer control lies inside the card.

## Limits

- The proof measures the first 18 cards in their first state: "Details", "Add to Plan" and "Set as target".
- Correction (#243): this first state is not the widest footer on the base rule. An earlier version of this list said that it was.
  A footer that does not wrap needs the min-content width of each control (see "Root cause").
  "Completed" is one word, so its min-content width is 82.2 px. "Add to Plan" wraps between words, so its min-content width is 63.1 px.
  On the base rule at 1280 px, Completed cards reach 44.2 px past the card edge. First-state cards reach 25.2 px, and Waived cards 23.7 px.
  At 1366 px, Completed cards reach 16.9 px past the edge. The first state fits there.
  These numbers come from `3420ed9` with the base rule put back (`flex-wrap: nowrap`), Chromium on Linux. The reviews found them first.
- On the head, all 5 footer states fit: Completed, Waived, In your plan, Add to Plan and Current target.
  The proof `2026-12-15-issue243-live-proof.cjs` seeds all 5 states and checks them at 15 widths.
- Cards get taller where the footer wraps: 31 px more at 1280 and 1181 px, 47 to 48 px more at 621 and 320 px. At 1366 px, the card is 8 px shorter.
- The 3-column cards from 1181 to about 1358 px stay narrow. Titles and the stats grid also wrap there. That layout is not in the scope of #235.
- Only Chromium on Linux was used. No Firefox, Safari, or Windows and macOS fonts. Other fonts change the widths, but `flex-wrap` does not depend on them.
- The header `CourseTargetControl` and the "Set as target" button on `/courses/[code]` were not measured. This change does not touch them.
- The screenshots stay in the session scratchpad. This repository does not keep screenshots in `docs/reviews/`.
