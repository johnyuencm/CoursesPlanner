---
reviewed_head_sha: 6f0b78825ee93759a53e0454fed18c43254b38e7
---
# Issue 256 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/256`.
The branch is `claude/256-explorer-toolbar-fit`. The base is `1462b09` (`origin/master`).
The code head is `6f0b788`. The commit that updates this record changes only `docs/reviews/`.
This record is not an independent review.

The first round ended at `7f07743`.
The fix round (`e97edb6` to `6f0b788`) fixes the findings M1, L1, L2 and L3 of `docs/reviews/2026-12-20-issue256-tech_lead-project_manager.md`.
See "Fix round".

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
| `app/globals.css` | `.filter-bottom-row` gets `flex-wrap: wrap`. A new rule `.filter-bottom-row > .switch-row { flex: 1 1 0; }` lets the filters take the free space. In the `@media (max-width: 620px)` block, `.sort-select` gets `flex-wrap: wrap`, so the text of a filter goes above its select when they do not fit on one line. In the same block, `.explorer-toolbar { container-type: inline-size; }` and `.sort-select select { max-width: 100cqi; }` keep each select inside the toolbar (fix round, L2). |
| `docs/reviews/2026-12-20-issue256-live-proof.cjs` | New live proof. It measures the toolbar and the course grid against `.page-main` in a real browser. It also checks the line count of the filter row and a long Area option at 320 px (fix round). |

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
| The proof fails on the base and passes on the head | Done | Base: exit 1, 112 PASS, 17 FAIL, 0 SKIP. Head `6f0b788`: exit 0, 129 PASS, 0 FAIL, 0 SKIP. The first-round proof gave base 100 PASS, 14 FAIL and head 114 PASS. |
| 1380, 1600 and 390 px do not regress | Done, with layout changes when a filter is on | With no filter, each value at these widths is the same on the base and the head, in all 3 setups. At 390 px with a filter on, each box is the same too. At 1380 px and 1600 px with a filter on, the widths are the same. The Clear label stays on one line (the base wraps it to 2 or 3 lines), so the sort control moves 8.3 px to 53.9 px to the left. At 1380 px with DejaVu Sans and a 17 px scrollbar, the toolbar is then 46 px (mouse) or 56 px (touch) higher. See "Layout changes". |
| A browser proof is committed | Done, as a new file | `docs/reviews/2026-12-20-issue256-live-proof.cjs`. The issue asks to extend the #246 proof. This proof is a new file because the #246 proof checks the card footers, not the toolbar. The #246 proof still passes. |
| `npm run typecheck`, `npm test` and `npm run build` pass | Done | Exit 0 for each on `6f0b788`. `npm test`: 465 pass, 0 fail. |
| A unit test pins the CSS rule | Not added | See "No CSS unit test". |
| Build output is deleted after the check | Done | `dist`, `.vinext`, `.wrangler` and `.next` were removed after the last build. |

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

The base build is a build of `1462b09`. In the first round, a copy of its `dist/` in the session scratchpad was served on port 3257.
In the fix round, the base build was made in the worktree and served on port 3256. The red proof ran against it.
The only source file that differs between the base and the head builds is `app/globals.css`.
In this cloud image, `npm root -g` is `/opt/node22/lib/node_modules`, and it holds Playwright.

Playwright 1.63.0 with Chromium 158.0.8127.36 (headless) is preinstalled in the cloud image. It is not in `package.json`.
DejaVu Sans is installed (`/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf`), so no setup is a SKIP line in the normal runs.
The L1 run hides DejaVu Sans on purpose. See "Fix round".

## Results: base against head

| Check | Base `1462b09` | Head `6f0b788` |
| --- | --- | --- |
| #256 live proof | exit 1: 112 PASS, 17 FAIL, 0 SKIP (178 s) | exit 0: 129 PASS, 0 FAIL, 0 SKIP (189 s) |
| `npm run typecheck` | not run | exit 0 |
| `npm test` | not run | exit 0: 465 tests, 465 pass, 0 fail |
| `npm run build` | exit 0 | exit 0 |
| #246 live proof (card footer rows, 1181 to 1440 px, 3 setups) | not run | exit 0: 194 PASS, 0 FAIL, 0 SKIP (76 s) |
| #235 live proof (card footers stay in their cards, 15 widths) | not run | exit 0: 75 PASS, 0 FAIL (14 s) |

The change has no TypeScript, so the base typecheck and the base unit tests were not run.
The first round got the same results on `7f07743`, with the first-round proof (114 PASS).

The 17 base FAIL lines of the #256 proof:

- 1181 px, with a mouse and with touch (8 lines): DejaVu Sans with a 17 px scrollbar and no filter (the issue), and 3 setups with a filter on.
- The sweep of each setup (6 lines). See "Width sweep".
- 320 px with an Area option of 119 characters (3 lines, one for each setup). The toolbar and the grid are 840 px (page font) or 892.4 px (DejaVu Sans).

The 12 new line checks (1380 px and 1600 px, no filter) pass on the base, because the base row does not wrap.

### Fixed widths

The proof measures each width with a mouse and with touch. The widths are the same for both.
The head values are the same on `7f07743` and `6f0b788`: each of the 114 first-round PASS lines is in the `6f0b788` output with the same values.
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

## Fix round

The tech lead and project manager review of `f6407c1` gave PASS-WITH-NITS. This round fixes each finding.

| Finding | Change | Evidence |
| --- | --- | --- |
| M1 (Medium): the proof did not guard `.filter-bottom-row > .switch-row { flex: 1 1 0; }` | Part 1 checks that the filter row has 1 line at 1380 px and 1600 px with no filter (12 checks). | Mutant A (`6f0b788` without that rule): exit 1, 123 PASS, 6 FAIL. Each FAIL line is 1380 px with no filter and gives "filter row 2 lines". At 1600 px, the row has room for the 3 filters on one line and the sort control, so mutant A passes there. The base and the head pass the 12 checks. |
| L1 (Low): without DejaVu Sans, the issue setup was a SKIP line and the proof exited 0 | When no check fails but that setup is skipped, the proof prints a WARNING line and exits 3. | DejaVu Sans hidden from fontconfig: exit 3, 86 PASS, 0 FAIL, 7 SKIP, then the WARNING line. |
| L2 (Low): at 320 px, the Area select had only 17 px of headroom | In the 620 px block: `.explorer-toolbar { container-type: inline-size; }` and `.sort-select select { max-width: 100cqi; }`. Part 3 of the proof adds an Area option of 119 characters at 320 px. | Red: the `7f07743` CSS with the new proof gives exit 1, 126 PASS, 3 FAIL (toolbar and grid 802 px or 853 px). Green: `6f0b788` gives exit 0, 129 PASS. The census gives the same boxes as `7f07743`. The #246 and #235 proofs pass. |
| L3 (Low): the record did not say why the proof is a new file | The acceptance map gives the reason. | This record, row "A browser proof is committed". |

```mermaid
flowchart LR
  P["Issue 256 proof (fix round)"] --> B["base 1462b09: exit 1, 17 FAIL (red)"]
  P --> R["7f07743 CSS: exit 1, 3 FAIL (L2 red)"]
  P --> H["6f0b788: exit 0, 129 PASS (green)"]
  P --> A["mutant A: exit 1, 6 FAIL (M1 caught)"]
  P --> N["6f0b788 without DejaVu Sans: exit 3, 7 SKIP (L1)"]
```

Why `100cqi`, and not `100%`:

- With `max-width: 100%`, the long option still made the toolbar and the grid 802 px wide.
- A percentage does not limit the min-content width of a select. The label grows to the select, so 100% of the label is the full select.
- `container-type: inline-size` makes the toolbar a query container. Then `100cqi` is the toolbar width, which is a fixed length. A fixed length limits the select.
- Inline-size containment also stops the toolbar content from making `.page-main` wider at 620 px and less.
- No other rule in `app/globals.css` uses container queries.

How the extra runs were made:

- Mutant A: delete the rule line with `sed`, then build and serve. Restore the file with `git checkout -- app/globals.css`.
- No DejaVu Sans: a fontconfig file includes `/etc/fonts/fonts.conf` and rejects `/usr/share/fonts/truetype/dejavu/*`. Run the proof with `FONTCONFIG_FILE` set to that file.
- Base: `git show 1462b09:app/globals.css > app/globals.css`, then build and serve. Restore the file after the run.
- Each run used the production build on `wrangler dev`, port 3256.

## Layout changes

A scratch probe (not committed) recorded the box of each filter control at 20 widths.
It used 4 setups (page font and DejaVu Sans, each with no scrollbar and with a 17 px scrollbar), with no filter and with the "Core" filter, with a mouse and with touch.
That gives 320 states. It ran on the base build, and on the base build with the 3 first-round declarations injected.
It then ran on the head build. The head gives the same boxes as the injected run in all 320 states.
In the fix round, it ran on the `6f0b788` build. That build gives the same boxes as `7f07743` in all 320 states. So the L2 rules change no box with the real area names.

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
| `max-width: 100%` on the selects at 620 px and less (the first fix idea for L2) | With a long Area option at 320 px, the toolbar and the grid stay 802 px wide | A percentage does not limit the min-content width of the select. The label grows to the select, so 100% of the label is the full select. |
| `min-width: 0` on the toolbar, the filters and each filter label, with no wrap | Not built | The Area select would have to shrink by the overflow: 7.1 px in the issue case, and 38.2 px to 84.3 px at 1181 px with a filter on. A long selected area name would be cut off. The Clear label would still wrap to 3 lines. |

## No CSS unit test

`tests/course-grid.test.ts` reads the CSS cascade to count grid columns. That works because the column count is in the CSS text.
This fix depends on the font, on the widest option of each select and on the flex line breaking.
Only a browser can measure these. A test that reads the CSS text would only repeat the declarations.
So the live proof is the test for this change. It fails on the base and passes on the head.

## Limits

- Only Chromium on Linux was used (Playwright 1.63.0, headless). No Firefox or Safari, and no Windows or macOS fonts.
- The page font on this machine is Inter. DejaVu Sans is the widest local font. A wider font can need more width, but the row now wraps.
- The scrollbar is `::-webkit-scrollbar { width: 17px; }`, not a real Windows scrollbar.
- The proof uses one filter ("No prereqs"), so the Clear label is "Clear filters (1)". A label with 2 digits is 1 character wider.
- `body` has `min-width: 320px`. So at 320 px, `.page-main` is 296 px in each setup, also with a 17 px scrollbar.
  With a 17 px scrollbar, the page then scrolls sideways by up to 17 px from 320 px to 336 px (head build, measured).
  The cause is the `body` rule, not the toolbar. This change does not touch that rule.
- At 620 px and less, each filter select is not wider than the toolbar (`max-width: 100cqi`). A longer option is cut off in the closed select, but the toolbar fits.
- Above 620 px, the selects have no cap. The narrowest `.page-main` there is 516.3 px (1181 px, 17 px scrollbar).
  So the Area select can grow by 197.9 px (DejaVu Sans) before the toolbar is too wide again.
- The proof does not test browser zoom or a default font size above 16 px.
- The scratch probe used the "Core" filter. The proof uses "No prereqs", which keeps 67 of 96 courses, so the page keeps its scrollbar.
