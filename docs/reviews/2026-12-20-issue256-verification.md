---
reviewed_head_sha: 7f07743d1dd50853d660ee65c9494d5baafe14ba
---
# Issue 256 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/256`.
The branch is `claude/256-explorer-toolbar-fit`. The base is `1462b09` (`origin/master`).
The code head is `7f07743`. The commit that adds this record changes only `docs/reviews/`.
This record is not an independent review.

## Problem

On `/courses` at 1181 px, with DejaVu Sans and a 17 px classic scrollbar, the explorer toolbar and the course grid are 7.1 px wider than `.page-main`.

### Root cause

`.page-main` is a grid with one implicit `auto` column.
An `auto` column is never narrower than the largest min-content width of its items.
So the min-content width of the toolbar sets the column width, and the course grid gets the same width.

The widest row of the toolbar is the filter row (`.filter-bottom-row`).
On the base, the filter row is a flex row that does not wrap.
The min-content width of such a row is the sum of the min-content widths of its items and its gaps.

The filter row holds 2 items, plus a third item when a filter is on:

- The filters (`.switch-row`): Area, Unlocks > N and Credits. This item wraps, so its min-content width is its widest filter, the Area filter.
- The sort control (`label.sort-select` with the sort icon and a select).
- "Clear filters (N)" (only when a filter is on).

Each select is as wide as its widest option. The selects do not shrink, because each label keeps its min-content width.

| Part (1181 px, DejaVu Sans, 17 px scrollbar, no filter) | Width |
| --- | --- |
| Area select (widest option "Artificial Intelligence and Data Science") | 279 px |
| Area filter (text "Area", 6 px gap, select) | 318.4 px |
| Gap of the filter row | 16 px |
| Sort select (widest option "Unlocks, high to low") | 167 px |
| Sort control (icon, 6 px gap, select) | 189 px |
| Min-content width of the filter row (318.4 + 16 + 189) | 523.4 px |
| `.page-main` | 516.3 px |
| Toolbar and course grid past `.page-main` | 7.1 px |

The toolbar and the grid go into the 16 px gap before the rail. They stop 9 px from the rail (toolbar right edge 806.7 px, rail left edge 815.7 px).
The page does not scroll sideways.

```mermaid
flowchart TD
  A["Area select: 279 px"] --> AF["Area filter: 318.4 px"]
  S["Sort select: 167 px"] --> SC["Sort control: 189 px"]
  AF --> R{"Filter row wraps?"}
  SC --> R
  R -- "no (base)" --> B1["Row min-content: 318.4 + 16 + 189 = 523.4 px"]
  R -- "yes (head)" --> H1["Row min-content: widest item = 318.4 px"]
  B1 --> B2[".page-main column: 523.4 px<br/>toolbar and grid 7.1 px past .page-main (516.3 px)"]
  H1 --> H2[".page-main column: 516.3 px<br/>toolbar and grid fit"]
```

### The same cause in more cases

The new proof found 2 more cases with the same cause. The issue does not name them.

1. With a filter on, "Clear filters (1)" is a third item in the row. The base squeezes this button: its label wraps to 2 or 3 lines.
   It still needs about 55 px to 61 px. So the toolbar goes past `.page-main` with the page font too.
   At 1181 px: 38.2 px (page font), 55.2 px (page font, 17 px scrollbar) and 84.3 px (DejaVu Sans, 17 px scrollbar).
2. At 620 px and less, the filter row is a column. Then the widest item is the Area filter, with the text and the select on one line.
   The Area filter is 302 px (page font) or 318.4 px (DejaVu Sans). At 320 px, `.page-main` is 296 px.
   So the toolbar goes 6 px (page font) or 22.4 px (DejaVu Sans) past `.page-main`.

## Change

| File | Change |
| --- | --- |
| `app/globals.css` | `.filter-bottom-row` gets `flex-wrap: wrap`. A new rule `.filter-bottom-row > .switch-row { flex: 1 1 0; }` lets the filters take the free space. In the `@media (max-width: 620px)` block, `.sort-select` gets `flex-wrap: wrap`, so the text of a filter goes above its select when they do not fit on one line. |
| `docs/reviews/2026-12-20-issue256-live-proof.cjs` | New live proof. It measures the toolbar and the course grid against `.page-main` in a real browser. |

Only `components/courses-explorer.tsx` uses `.filter-bottom-row`, `.switch-row` and `.sort-select`.
No TypeScript or JSX changes.

Why `flex: 1 1 0` on the filters:

- With `flex-wrap: wrap` only, the row breaks a line when the items at their max-content width do not fit.
  The max-content width of the filters is the 3 filters on one line (about 673 px with the page font).
  So the sort control goes to a new line at many widths that fit on the base. A scratch probe found 176 taller toolbars with this rule alone.
- With `flex-basis: 0`, the row breaks a line only when the sort control does not fit next to the widest filter.
  The filters then grow into the free space and wrap inside it as on the base.

Why the 620 px rule:

- With `flex-wrap: wrap` on the row only, the toolbar still goes past `.page-main` at 320 px to 358 px. The Area filter alone is too wide.
- A global `.sort-select { flex-wrap: wrap; }` also moved the Area text above its select at 621 px, 1240 px and 1280 px with a filter on. So the rule is only in the 620 px block.

## Acceptance map

| Item | Status | Evidence |
| --- | --- | --- |
| At 1181 px, with DejaVu Sans and a 17 px scrollbar, the toolbar and the grid fit inside `.page-main` | Done | Head: `.page-main`, toolbar and grid are 516.3 px. Base: toolbar and grid are 523.4 px. Mouse and touch give the same widths. |
| The proof fails on the base and passes on the head | Done | Base: exit 1, 100 PASS, 14 FAIL, 0 SKIP. Head: exit 0, 114 PASS, 0 FAIL, 0 SKIP. |
| 1380, 1600 and 390 px do not regress | Done, with layout changes when a filter is on | With no filter, each value at these widths is the same on the base and the head, in all 3 setups. At 390 px with a filter on, each box is the same too. At 1380 px and 1600 px with a filter on, the widths are the same. The Clear label stays on one line (the base wraps it to 2 or 3 lines), so the sort control moves 8.3 px to 53.9 px to the left. At 1380 px with DejaVu Sans and a 17 px scrollbar, the toolbar is then 46 px (mouse) or 56 px (touch) higher. See "Layout changes". |
| A browser proof is committed | Done | `docs/reviews/2026-12-20-issue256-live-proof.cjs` |
| `npm run typecheck`, `npm test` and `npm run build` pass | Done | Exit 0 for each. `npm test`: 465 pass, 0 fail. |
| A unit test pins the CSS rule | Not added | See "No CSS unit test". |
| Build output is deleted after the check | Done | `dist`, `.vinext`, `.wrangler` and `.next` were removed after the last proof. |

## Commands

Run each command from the worktree root.

```bash
npm run typecheck
npm test
npm run build
npx wrangler dev --config dist/server/wrangler.json --port 3256 --ip 127.0.0.1 --inspector-port 9256
NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-20-issue256-live-proof.cjs http://127.0.0.1:3256
NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-16-issue246-live-proof.cjs http://127.0.0.1:3256
NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-15-issue235-live-proof.cjs http://127.0.0.1:3256
# stop wrangler dev by its process id, then:
rm -rf dist .vinext .wrangler .next
```

The base build is a build of `1462b09`. It was copied out of `dist/` to the session scratchpad.
`wrangler dev` served the copy on port 3257 with inspector port 9257. The red proof ran against it.
The only source file that differs between the base and the head builds is `app/globals.css`.
In this cloud image, `npm root -g` is `/opt/node22/lib/node_modules`, and it holds Playwright.

Playwright 1.63.0 with Chromium 158.0.8127.36 (headless) is preinstalled in the cloud image. It is not in `package.json`.
DejaVu Sans is installed (`/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf`), so no setup is a SKIP line.

## Results: base against head

| Check | Base `1462b09` | Head `7f07743` |
| --- | --- | --- |
| #256 live proof | exit 1: 100 PASS, 14 FAIL, 0 SKIP (178 s) | exit 0: 114 PASS, 0 FAIL, 0 SKIP (178 s) |
| `npm run typecheck` | not run | exit 0 |
| `npm test` | not run | exit 0: 465 tests, 465 pass, 0 fail |
| `npm run build` | exit 0 | exit 0 |
| #246 live proof (card footer rows, 1181 to 1440 px, 3 setups) | not run | exit 0: 194 PASS, 0 FAIL, 0 SKIP |
| #235 live proof (card footers stay in their cards, 15 widths) | not run | exit 0: 75 PASS, 0 FAIL |

The change has no TypeScript, so the base typecheck and the base unit tests were not run.

The 14 base FAIL lines of the #256 proof:

- 1181 px, with a mouse and with touch (8 lines): DejaVu Sans with a 17 px scrollbar and no filter (the issue), and 3 setups with a filter on.
- The sweep of each setup (6 lines). See "Width sweep".

### Fixed widths

The proof measures each width with a mouse and with touch. The widths are the same for both.
"Past `.page-main`" is how far the control that reaches out most ends past `.page-main`.
"Filter row lines" counts the flex lines of the filter row. The filters count as one item, so their own lines are not in this count.

| Setup | Filter | Width | `.page-main` | Toolbar and grid width (base / head) | Past `.page-main` (base / head) | Toolbar height, mouse (base / head) | Toolbar height, touch (base / head) | Filter row lines (base / head) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| page font | no filter | 1181 px | 533.3 px | 533.3 / 533.3 px | 0 / 0 px | 352.2 / 352.2 px | 417 / 417 px | 1 / 1 |
| page font | no filter | 1380 px | 722.8 px | 722.8 / 722.8 px | 0 / 0 px | 305.2 / 305.2 px | 361 / 361 px | 1 / 1 |
| page font | no filter | 1600 px | 938.6 px | 938.6 / 938.6 px | 0 / 0 px | 220.8 / 220.8 px | 255 / 255 px | 1 / 1 |
| page font | no filter | 390 px | 366 px | 366 / 366 px | 0 / 0 px | 540.7 / 540.7 px | 540.7 / 540.7 px | 2 / 2 |
| page font | 1 filter on | 1181 px | 533.3 px | 571.5 / 533.3 px | 38.2 / 0 px | 352.2 / 392.2 px | 417 / 477 px | 1 / 2 |
| page font | 1 filter on | 1380 px | 722.8 px | 722.8 / 722.8 px | 0 / 0 px | 305.2 / 305.2 px | 361 / 361 px | 1 / 1 |
| page font | 1 filter on | 1600 px | 938.6 px | 938.6 / 938.6 px | 0 / 0 px | 267.8 / 267.8 px | 311 / 311 px | 1 / 1 |
| page font | 1 filter on | 390 px | 366 px | 366 / 366 px | 0 / 0 px | 600.7 / 600.7 px | 600.7 / 600.7 px | 3 / 3 |
| page font, 17 px scrollbar | no filter | 1181 px | 516.3 px | 516.3 / 516.3 px | 0 / 0 px | 352.2 / 352.2 px | 417 / 417 px | 1 / 1 |
| page font, 17 px scrollbar | no filter | 1380 px | 705.8 px | 705.8 / 705.8 px | 0 / 0 px | 305.2 / 305.2 px | 361 / 361 px | 1 / 1 |
| page font, 17 px scrollbar | no filter | 1600 px | 921.6 px | 921.6 / 921.6 px | 0 / 0 px | 220.8 / 220.8 px | 255 / 255 px | 1 / 1 |
| page font, 17 px scrollbar | no filter | 390 px | 349 px | 349 / 349 px | 0 / 0 px | 596.7 / 596.7 px | 596.7 / 596.7 px | 2 / 2 |
| page font, 17 px scrollbar | 1 filter on | 1181 px | 516.3 px | 571.5 / 516.3 px | 55.2 / 0 px | 352.2 / 392.2 px | 417 / 477 px | 1 / 2 |
| page font, 17 px scrollbar | 1 filter on | 1380 px | 705.8 px | 705.8 / 705.8 px | 0 / 0 px | 305.2 / 305.2 px | 361 / 361 px | 1 / 1 |
| page font, 17 px scrollbar | 1 filter on | 1600 px | 921.6 px | 921.6 / 921.6 px | 0 / 0 px | 267.8 / 267.8 px | 311 / 311 px | 1 / 1 |
| page font, 17 px scrollbar | 1 filter on | 390 px | 349 px | 349 / 349 px | 0 / 0 px | 656.7 / 656.7 px | 656.7 / 656.7 px | 3 / 3 |
| DejaVu Sans, 17 px scrollbar | no filter | 1181 px | 516.3 px | 523.4 / 516.3 px | 7.1 / 0 px | 349.2 / 353.2 px | 417 / 421 px | 1 / 2 |
| DejaVu Sans, 17 px scrollbar | no filter | 1380 px | 705.8 px | 705.8 / 705.8 px | 0 / 0 px | 303.2 / 303.2 px | 361 / 361 px | 1 / 1 |
| DejaVu Sans, 17 px scrollbar | no filter | 1600 px | 921.6 px | 921.6 / 921.6 px | 0 / 0 px | 219.8 / 219.8 px | 255 / 255 px | 1 / 1 |
| DejaVu Sans, 17 px scrollbar | no filter | 390 px | 349 px | 349 / 349 px | 0 / 0 px | 596.7 / 596.7 px | 596.7 / 596.7 px | 2 / 2 |
| DejaVu Sans, 17 px scrollbar | 1 filter on | 1181 px | 516.3 px | 600.6 / 516.3 px | 84.3 / 0 px | 349.2 / 353.2 px | 417 / 421 px | 1 / 2 |
| DejaVu Sans, 17 px scrollbar | 1 filter on | 1380 px | 705.8 px | 705.8 / 705.8 px | 0 / 0 px | 303.2 / 349.2 px | 361 / 417 px | 1 / 1 |
| DejaVu Sans, 17 px scrollbar | 1 filter on | 1600 px | 921.6 px | 921.6 / 921.6 px | 0 / 0 px | 265.8 / 265.8 px | 311 / 311 px | 1 / 1 |
| DejaVu Sans, 17 px scrollbar | 1 filter on | 390 px | 349 px | 349 / 349 px | 0 / 0 px | 656.7 / 656.7 px | 656.7 / 656.7 px | 3 / 3 |

At 860 px or less, the touch rule `@media (pointer: coarse), (max-width: 860px)` also applies to a mouse. So 390 px gives one height.
No row shows a horizontal scroll, on the base or on the head.

At 1181 px with DejaVu Sans and no filter, the head layout of the filter row is:

```mermaid
flowchart TB
  subgraph L1["Line 1: the filters (they wrap inside their item)"]
    direction LR
    A["Area"] --- U["Unlocks > N"]
    C["Credits"]
  end
  subgraph L2["Line 2"]
    S["Sort control"]
  end
  L1 --> L2
```

### Width sweep

Part 2 of the #256 proof checks each width from 320 to 1920 px (1601 widths), with a mouse.
It also checks that the scrollbar has the width of the setup at each width. These checks pass on the base and the head.

| Setup | Filter | Base: widths past `.page-main` | Head |
| --- | --- | --- | --- |
| page font | no filter | 320 to 325 px (up to 6 px) | None |
| page font | 1 filter on | 320 to 325 px (up to 6 px), 1181 to 1220 px (up to 38.2 px) | None |
| page font, 17 px scrollbar | no filter | 320 to 342 px (up to 6 px) | None |
| page font, 17 px scrollbar | 1 filter on | 320 to 342 px (up to 6 px), 1181 to 1238 px (up to 55.2 px) | None |
| DejaVu Sans, 17 px scrollbar | no filter | 320 to 358 px (up to 22.4 px), 1181 to 1187 px (up to 7.1 px) | None |
| DejaVu Sans, 17 px scrollbar | 1 filter on | 320 to 358 px (up to 22.4 px), 621 to 649 px (up to 28.6 px), 1181 to 1269 px (up to 84.3 px) | None |

## Layout changes

A scratch probe (not committed) recorded the box of each filter control at 20 widths.
It used 4 setups (page font and DejaVu Sans, each with no scrollbar and with a 17 px scrollbar), with no filter and with the "Core" filter, with a mouse and with touch.
That gives 320 states. It ran on the base build, and on the base build with the 3 new declarations injected.
It then ran on the head build. The head gives the same boxes as the injected run in all 320 states.

The 20 widths: 1920, 1700, 1600, 1440, 1380, 1379, 1366, 1280, 1240, 1181, 1180, 1024, 861, 860, 768, 621, 620, 390, 360 and 320 px.

| States | Count | What changes on the head |
| --- | --- | --- |
| No filter, same boxes | 150 of 160 | Nothing |
| No filter, past `.page-main` on the base | 10 of 160 | The toolbar fits. 320 px (all setups): the Area text goes above its select. 1181 px (DejaVu Sans, 17 px scrollbar): the sort control goes to a second line. |
| Filter on, same boxes | 24 of 160 | Nothing |
| Filter on, past `.page-main` on the base | 24 of 160 | The toolbar fits. |
| Filter on, other changes | 112 of 160 | "Clear filters (1)" keeps its label on one line (the base wraps it to 2 or 3 lines). At wide widths, the sort control moves next to the Clear button. |

The toolbar height changes in 28 of the 112 "other" states. In each of them, the base wraps the Clear label to 3 lines.

| Font | Height change | Widths |
| --- | --- | --- |
| Page font | -7 px to +4 px | 621, 1240 and 1280 px |
| DejaVu Sans | -6 px to +4 px | 1280 px |
| DejaVu Sans | +46 px (mouse), +56 px (touch) | 1366 and 1379 px; also 768, 861 and 1380 px with a 17 px scrollbar |

The +46 px and +56 px rows: the base fits the 3 filters in 2 lines, because the Clear button is only 73 px to 78 px wide with 3 label lines.
On the head, the Clear label stays on one line (129.3 px). The filters then get less width and use 3 lines.
Each layout without the 3-line Clear label needs at least one more line here.
The 2 filter lines, the sort control and a one-line Clear button need 722.3 px on one flex line, and `.page-main` is 705.8 px at 1380 px.

## Alternatives that were not used

| Option | Result in the scratch probe | Why not |
| --- | --- | --- |
| `flex-wrap: wrap` on the filter row only | 16 states still past `.page-main` (320 px). 176 states with a taller toolbar, up to +60 px. | The sort control goes to a new line at many widths that fit on the base. |
| The head rules, but `.sort-select { flex-wrap: wrap; }` at all widths | 0 states past `.page-main` | With a filter on, the Area text also moves above its select at 621, 1240 and 1280 px. |
| `min-width: 0` on the toolbar, the filters and each filter label, with no wrap | Not built | The Area select would have to shrink by the overflow: 7.1 px in the issue case, and 38.2 px to 84.3 px at 1181 px with a filter on. A long selected area name would be cut off. The Clear label would still wrap to 3 lines. |

## No CSS unit test

`tests/course-grid.test.ts` reads the CSS cascade to count grid columns. That works because the column count is in the CSS text.
This fix depends on the font, on the widest option of each select and on the flex line breaking.
Only a browser can measure these. A test that reads the CSS text would only repeat the 3 declarations.
So the live proof is the test for this change. It fails on the base and passes on the head.

## Limits

- Only Chromium on Linux was used (Playwright 1.63.0, headless). No Firefox or Safari, and no Windows or macOS fonts.
- The page font on this machine is Inter. DejaVu Sans is the widest local font. A wider font can need more width, but the row now wraps.
- The scrollbar is `::-webkit-scrollbar { width: 17px; }`, not a real Windows scrollbar.
- The proof uses one filter ("No prereqs"), so the Clear label is "Clear filters (1)". A label with 2 digits is 1 character wider.
- `body` has `min-width: 320px`. So at 320 px, `.page-main` is 296 px in each setup, also with a 17 px scrollbar.
  With a 17 px scrollbar, the page then scrolls sideways by up to 17 px from 320 px to 336 px (head build, measured).
  The cause is the `body` rule, not the toolbar. This change does not touch that rule.
- At 320 px, the Area select is 279 px with DejaVu Sans and 264 px with the page font.
  A select keeps the width of its widest option. So a select more than 17 px wider than with DejaVu Sans makes the toolbar go past `.page-main` again at 320 px. A wider font or a longer area name can do this.
- The proof does not test browser zoom or a default font size above 16 px.
- The scratch probe used the "Core" filter. The proof uses "No prereqs", which keeps 67 of 96 courses, so the page keeps its scrollbar.
