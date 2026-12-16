---
reviewed_head_sha: 0c90e9c85a685ffe044e3bc1db377ca8c5aac482
---
# Issue 246 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/246`.
The branch is `claude/246-card-footer-rows`. The base is `7589da5` (`origin/master`).
The code head is `0c90e9c`. The commit that adds this record changes only `docs/reviews/`.
This record is not an independent review.

## Problem

Above 1180 px, the sidebar (255 px) and the rail (320 px) stay next to the course list.
On the base, the course grid has 3 columns from 1181 px. The cards are narrow there.
A card footer holds 3 controls: the status (Completed, Waived, In your plan or Add to Plan), "Details" and the target button.
When the card content box is too narrow, the footer wraps to 3 rows.

The card content box is the card width minus 34 px (1 rem padding and a 1 px border on each side).
The footer needs this content box for 2 rows:

| Font | Content box for 2 footer rows | Source |
| --- | --- | --- |
| Page font (`ui-sans-serif, system-ui`, Inter on this machine) | 170 px | Base sweep: 3 rows up to 1288 px, 2 rows from 1289 px |
| Liberation Sans (metrics of Arial) | 170 px | Scratch probe: same widths as the page font |
| DejaVu Sans (the widest local font) | 190 px | Base sweep: 3 rows up to 1368 px with a 17 px scrollbar |

The base content box with 3 columns, with no scrollbar:

| Width | 1181 px | 1280 px | 1358 px | 1366 px | 1380 px | 1440 px |
| --- | --- | --- | --- | --- | --- | --- |
| Content box | 135.8 px | 167.2 px | 191.9 px | 194.5 px | 198.9 px | 218 px |

A media query width includes a classic scrollbar, but the layout width does not.
A 15 px to 17 px scrollbar makes the content box 5 px to 5.7 px smaller.
At 1366 px, the box is then 188.8 px to 189.5 px. That is too narrow for DejaVu Sans.
At 1380 px, the box is 193.3 px or more.

The issue says "1181 to about 1358 px". At 1358 px, the content box reaches 192 px.
The page font footers have 3 rows only up to 1288 px, but wider fonts and scrollbars move that limit up to 1368 px.

## Change

| File | Change |
| --- | --- |
| `app/globals.css` | A new block `@media (max-width: 1379px) { .course-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }` comes before the 1180 px block. The `.course-grid` line moves out of the 1180 px block. No other rule changes. |
| `tests/course-grid.test.ts` | New unit test. It reads the `.course-grid` column count from the CSS cascade at 15 widths. |
| `docs/reviews/2026-12-16-issue246-live-proof.cjs` | New live proof. It measures the footer rows in a real browser. |

Only `components/courses-explorer.tsx` renders `.course-grid`. No test pinned the grid CSS before this change.

```mermaid
flowchart TD
  W["Media query width"] --> Q1{"1379 px or less?<br/>(base: 1180 px or less)"}
  Q1 -- "no" --> C3["3 columns<br/>top-level rule"]
  Q1 -- "yes" --> Q2{"620 px or less?"}
  Q2 -- "no" --> C2["2 columns<br/>new 1379 px block"]
  Q2 -- "yes" --> C1["1 column<br/>620 px block, later in the file"]
```

| Columns | Base `7589da5` | Head `0c90e9c` |
| --- | --- | --- |
| 1 column | 620 px or less | 620 px or less |
| 2 columns | 621 px to 1180 px | 621 px to 1379 px |
| 3 columns | 1181 px or more | 1380 px or more |

### Why 1380 px and not 1366 px

Commit `27460b5` first set the breakpoint at 1365 px, so 3 columns started at 1366 px.
A scratch probe then used a 15 px scrollbar and DejaVu Sans.
At 1366 px, 12 of 18 footers had 3 rows (content box 189.5 px, need 189.7 px).
Commit `34cbc25` moved the breakpoint to 1379 px. The unit test got 1366 and 1379 (2 columns) and 1380 (3 columns) first.
It failed with `1366 px` and `3 !== 2`, and then passed after the CSS change.

| Width with 3 columns | No scrollbar | 15 px scrollbar | 17 px scrollbar |
| --- | --- | --- | --- |
| 1366 px | 194.5 px | 189.5 px | 188.8 px |
| 1380 px | 198.9 px | 193.9 px | 193.3 px |

At 1380 px with a 17 px scrollbar, DejaVu Sans has 3.6 px more than it needs (193.3 px against 189.7 px).
The page font has 23 px more.

## Acceptance map

| Item | Status | Evidence |
| --- | --- | --- |
| At 1181, 1280 and 1358 px, no card footer has more than 2 rows, with a mouse and with touch | Done | Head: 1181 px has 18 footers with 2 rows. 1280 px has 6 with 1 row and 12 with 2 rows. 1358 px has 18 with 1 row. Mouse and touch give the same rows. Base: 16 of 18 footers with 3 rows at 1181 px, and 12 of 18 at 1280 px. |
| Touch: coarse pointer and 44 px targets | Done | Each touch run gives `pointer: coarse`. At each width, 0 of 50 footer buttons are under 44 px, on the base and on the head. |
| A proof checks the row count at these widths | Done | `docs/reviews/2026-12-16-issue246-live-proof.cjs`. It checks 13 widths and sweeps each width from 1181 to 1440 px in 3 setups. Head: 194 PASS, 0 FAIL. Base: 174 PASS, 20 FAIL. |
| Other widths do not change | Done | 390, 621, 768, 1024, 1180, 1380, 1440 and 1920 px have the same columns, card widths, footer rows, card heights and grid heights on the base and the head. |
| A unit test pins the CSS rule | Done | `tests/course-grid.test.ts`: FAIL on the base CSS (`1181 px`, `3 !== 2`), PASS on the head. |

## Commands

Run each command from the worktree root.

```bash
npm run typecheck
npm test
npm run build
npx wrangler dev --config dist/server/wrangler.json --port 8796 --ip 127.0.0.1 --inspector-port 9236
NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-16-issue246-live-proof.cjs http://127.0.0.1:8796
NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-15-issue243-live-proof.cjs http://127.0.0.1:8796
NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-15-issue235-live-proof.cjs http://127.0.0.1:8796
# stop wrangler dev by its process id, then:
rm -rf dist .vinext .wrangler .next
```

The base and the head servers ran at the same time.
Each build was copied out of `dist/` to the session scratchpad, and `wrangler dev` served the copy.
The base build is a build of `7589da5`. It ran on port 8795 with inspector port 9235.
The only source file that differs between the base and the head builds is `app/globals.css`.
The final head build has the same CSS files as the build that the head proof used (same SHA-256 of the CSS files).

The red check runs the new test on the base CSS:

```bash
mkdir -p <dir>/app && git show 7589da5:app/globals.css > <dir>/app/globals.css
cd <dir> && <worktree>/node_modules/.bin/tsx --test <worktree>/tests/course-grid.test.ts   # fails: "1181 px", 3 !== 2
```

The base `npm test` and typecheck ran on an export of `7589da5`, with a link to the worktree `node_modules`:

```bash
git archive 7589da5 | tar -x -C <dir> && ln -s <worktree>/node_modules <dir>/node_modules
cd <dir> && npx tsx --test tests/*.test.ts && npx tsc --noEmit
```

Playwright 1.63.0 with Chromium 158.0.8127.36 (headless) is preinstalled in the cloud image. It is not in `package.json`.

## Results: base against head

| Check | Base `7589da5` | Head `0c90e9c` |
| --- | --- | --- |
| `npm test` | 458 pass, 0 fail | 459 pass, 0 fail |
| `npm run typecheck` | exit 0 | exit 0 |
| `npm run build` | exit 0 | exit 0 |
| `tests/course-grid.test.ts` | FAIL: `1181 px`, `3 !== 2` | PASS |
| #246 live proof | 174 PASS, 20 FAIL (exit 1) | 194 PASS, 0 FAIL (exit 0, 72 s) |
| #243 live proof | 345 PASS, 0 FAIL | 345 PASS, 0 FAIL |
| #235 live proof | 75 PASS, 0 FAIL | 75 PASS, 0 FAIL |

The 20 base FAIL lines of the #246 proof:

- The column check at 1181, 1280, 1358, 1366 and 1379 px, with a mouse and with touch (10 lines). The base has 3 columns there.
- The row check at 1181 and 1280 px, with a mouse and with touch (4 lines).
- The row check of each sweep (6 lines). See "Width sweep".

### Widths that change

Each width shows 18 cards. The card width and the column count are the same with a mouse and with touch.

| Width | Version | Columns | Card width | Footer rows (mouse and touch) | Tallest footer (mouse / touch) | Card heights, mouse | Card heights, touch | Grid height (mouse / touch) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1379 px | Base | 3 | 232.6 px | 18 with 2 rows | 72.4 / 105 px | 464.6 to 537.4 px | 549 to 660.6 px | 3025.7 / 3626.9 px |
| 1379 px | Head | 2 | 354.9 px | 18 with 1 row | 40.4 / 53 px | 316.1 to 394.5 px | 359.4 to 494.8 px | 3293 / 3974.2 px |
| 1366 px | Base | 3 | 228.5 px | 18 with 2 rows | 72.4 / 105 px | 464.6 to 537.4 px | 549 to 660.6 px | 3053.7 / 3674.9 px |
| 1366 px | Head | 2 | 348.7 px | 18 with 1 row | 40.4 / 53 px | 316.1 to 405.8 px | 359.4 to 494.8 px | 3355.8 / 3974.2 px |
| 1358 px | Base | 3 | 225.9 px | 18 with 2 rows | 72.4 / 105 px | 464.6 to 537.4 px | 549 to 660.6 px | 3053.7 / 3674.9 px |
| 1358 px | Head | 2 | 344.9 px | 18 with 1 row | 40.4 / 53 px | 316.1 to 405.8 px | 359.4 to 494.8 px | 3355.8 / 3974.2 px |
| 1280 px | Base | 3 | 201.2 px | 6 with 2 rows, 12 with 3 rows | 111.8 / 157 px | 522.9 to 652.4 px | 619.8 to 774.1 px | 3525.1 / 4181.3 px |
| 1280 px | Head | 2 | 307.8 px | 6 with 1 row, 12 with 2 rows | 72.4 / 105 px | 361.9 to 456.6 px | 417.7 to 565.7 px | 3799.1 / 4548.7 px |
| 1181 px | Base | 3 | 169.8 px | 2 with 2 rows, 16 with 3 rows | 111.8 / 157 px | 616.6 to 728.8 px | 678.9 to 833 px | 4064.1 / 4582 px |
| 1181 px | Head | 2 | 260.7 px | 18 with 2 rows | 72.4 / 105 px | 421.8 to 511.5 px | 481 to 620.5 px | 4311.3 / 5107.2 px |

The cards are shorter on the head, but the grid has 9 card rows, not 6.
So the grid is longer: 247 px to 302 px with a mouse (6% to 10%), and 299 px to 525 px with touch (8% to 12%).

### Widths that do not change

These values are the same on the base and on the head.

| Width | Columns | Card width | Footer rows | Tallest footer (mouse / touch) | Card heights (mouse / touch) | Grid height (mouse / touch) |
| --- | --- | --- | --- | --- | --- | --- |
| 1920 px | 3 | 369.9 px | 18 with 1 row | 40.4 / 53 px | 326.1 to 394.5 / 386 to 491 px | 2193.1 / 2632.9 px |
| 1440 px | 3 | 252 px | 18 with 2 rows | 72.4 / 105 px | 438.7 to 511.5 / 516.2 to 620.5 px | 2927.1 / 3483.4 px |
| 1380 px | 3 | 232.9 px | 18 with 2 rows | 72.4 / 105 px | 463.2 to 511.5 / 549 to 660.6 px | 2998.3 / 3601 px |
| 1180 px | 2 | 514.7 px | 18 with 1 row | 40.4 / 53 px | 316.1 to 366.5 / 359.4 to 443 px | 3124.3 / 3696.8 px |
| 1024 px | 2 | 440.4 px | 18 with 1 row | 40.4 / 53 px | 316.1 to 366.5 / 359.4 to 443 px | 3141.2 / 3709.6 px |
| 768 px | 2 | 359.6 px | 18 with 1 row | 53 px | 359.4 to 494.8 px | 3961.4 px |
| 621 px | 2 | 288.5 px | 4 with 1 row, 14 with 2 rows | 105 px | 430.3 to 574.7 px | 4632.2 px |
| 390 px | 1 | 366 px | 18 with 1 row | 53 px | 463.5 to 547.2 px | 9019.5 px |

At 860 px or less, the touch rule `@media (pointer: coarse), (max-width: 860px)` also applies to a mouse. So 768, 621 and 390 px give one value.

### Footer rows in the #243 proof

The #243 proof prints the footer rows at 15 widths. The head has the same rows as the base at 12 widths.

| Width | Base | Head |
| --- | --- | --- |
| 1366 px | 18 with 2 rows | 18 with 1 row |
| 1280 px | 6 with 2 rows, 12 with 3 rows | 6 with 1 row, 12 with 2 rows |
| 1181 px | 2 with 2 rows, 16 with 3 rows | 18 with 2 rows |

The same 12 widths: 1920, 1440, 1180, 1024, 861, 860, 768, 621, 620, 390, 360 and 320 px.

### Width sweep

Part 2 of the #246 proof checks each width from 1181 to 1440 px (260 widths), with a mouse and with touch.
The mouse and touch runs give the same widths.

| Setup | Base: widths with a 3-row footer | Head |
| --- | --- | --- |
| Page font, no scrollbar | 1181 to 1288 px | None. 2 columns at 1181 to 1379 px, 3 columns at 1380 to 1440 px. At most 2 rows. |
| Page font, 17 px scrollbar | 1181 to 1306 px | None. At most 2 rows. |
| DejaVu Sans, 17 px scrollbar | 1181 to 1368 px | None. At most 2 rows. |

A scratch probe (not committed) also swept the head from 1100 to 1700 px with a 15 px scrollbar.
It used the page font, Liberation Sans and DejaVu Sans, with a mouse and with touch. No footer had more than 2 rows.
On the base, the same probe found 3-row footers up to 1366 px with DejaVu Sans and a 15 px scrollbar, and up to 1350 px with no scrollbar.

## Out of scope

- With DejaVu Sans and a 17 px scrollbar at 1181 px, the toolbar row needs 523.4 px. `.page-main` is 516.3 px.
  So the toolbar and the course grid are 7.1 px wider than `.page-main`. They go into the 16 px gap before the rail and stay 9 px from the rail.
  The base and the head give the same numbers. There is no horizontal scroll. The page font and runs with no scrollbar do not show it.
- The issue also suggests a 2-row footer layout by design. The breakpoint change alone meets the "Done when" items, so this change does not add it.

## Limits

- Only Chromium on Linux was used (Playwright 1.63.0, headless). No Firefox or Safari, and no Windows or macOS fonts (Segoe UI, SF Pro).
- The page font on this machine is Inter. DejaVu Sans is the widest local font. A wider font can need more than 190 px.
- A browser default font size above 16 px is not covered. The footer controls use rem sizes, but the breakpoint uses px. Footers can then wrap to 3 rows again near 1181 px and 1380 px. This was not measured.
- Browser zoom changes the CSS viewport width, so the same breakpoints apply. The proof does not test zoom.
- Scrollbars wider than 17 px are not covered. The sweep injects `::-webkit-scrollbar { width: 17px; }`. It does not use a real Windows scrollbar.
- From 1181 to 1379 px, the grid is longer (see "Widths that change"). From 1366 to 1379 px, the base had 3 columns with 2-row footers. The head has 2 columns with 1-row footers there.
- At 1380 px, the cards change from 354.9 px (2 columns) to 232.9 px (3 columns). Each breakpoint has a step like this.
- The proof checks the first 18 cards only. The seed gives these cards all 5 footer states.
- The unit test reads only `@media (max-width: Npx)` blocks around a `.course-grid` column rule. Another at-rule form makes the test throw. This is on purpose, so a new form gets a test change.
- The fix took 2 CSS commits. The first breakpoint (1365 px) failed the 15 px scrollbar case. See "Why 1380 px and not 1366 px".
