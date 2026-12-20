---
reviewed_head_sha: f6407c1631605f811018b5b7bd8c767458a8479e
---
# Issue 256 review: tech lead and project manager (2-seat panel)

- Issue: johnyuencm/CoursesPlanner#256 (explorer toolbar and course grid wider than `.page-main`).
- Base: `1462b095b393b0e3e4e99a04a802fc99158efb0d`. Head: `f6407c1631605f811018b5b7bd8c767458a8479e`.
- Code commit: `7f07743`. Proof commit: `7b12a93`. Record commit: `f6407c1`.
- Changed files: `app/globals.css` (+6/-1), `docs/reviews/2026-12-20-issue256-live-proof.cjs`, `docs/reviews/2026-12-20-issue256-verification.md`.
- Reviewer: independent review copy `.worktrees/256-tlpm`. The reviewer did not change product files.

## Verdict

**PASS-WITH-NITS.** No high finding. One medium finding: the proof does not guard the `flex: 1 1 0` rule.

## What the reviewer ran

Every run used the production runtime (`npm run build`, then `wrangler dev` on port 3260, inspector port 9260).

| Run | CSS | Result |
| --- | --- | --- |
| `npm run typecheck` | head | exit 0 |
| `npm test` | head | exit 0: 465 tests, 465 pass, 0 fail |
| `npm run build` | head | exit 0 |
| #256 live proof | head | exit 0: 114 PASS, 0 FAIL, 0 SKIP |
| #246 live proof | head | exit 0: 194 PASS, 0 FAIL, 0 SKIP |
| #235 live proof | head | exit 0: 75 PASS, 0 FAIL |
| #256 live proof | base `app/globals.css` (from `1462b095`) | exit 1: 100 PASS, 14 FAIL, 0 SKIP |
| #256 live proof | mutant A: head without `.filter-bottom-row > .switch-row { flex: 1 1 0; }` | exit 0: 114 PASS, 0 FAIL (mutant not caught) |
| #256 live proof | mutant B: head without `flex-wrap: wrap` on `.filter-bottom-row` | exit 1: 102 PASS, 12 FAIL (mutant caught) |

The 14 base FAIL lines are the same lines and the same values as in the verification record.
The issue case shows on the base: `select "Course code" ends 7.1 px past .page-main` at 1181 px (DejaVu Sans, 17 px scrollbar).
On the head, the same case gives `.page-main 516.3 px, toolbar 516.3 px wide`.

Mutant B keeps the 320 px fix (the 620 px media rule), so its sweep FAIL lines do not include 320 px. That is correct.

```
base CSS  --build--> proof: exit 1 (14 FAIL)   red
head CSS  --build--> proof: exit 0 (114 PASS)  green
mutant B  --build--> proof: exit 1 (12 FAIL)   caught
mutant A  --build--> proof: exit 0 (114 PASS)  NOT caught  -> finding M1
```

## Tech lead review

### Root cause

The claim is correct. `.page-main` is a grid with one `auto` column. The column grows to the min-content width of the toolbar.
On the base, `.filter-bottom-row` is a flex row with no wrap. Its min-content width is the sum of its items and gaps.
The base proof output confirms the numbers: 523.4 px against 516.3 px (7.1 px).

### CSS correctness

- `flex-wrap: wrap` on `.filter-bottom-row` (`app/globals.css:344`) removes the sum. The row min-content width becomes its widest item. This is the root-cause fix.
- `.filter-bottom-row > .switch-row { flex: 1 1 0; }` (`app/globals.css:347`) sets a zero basis for the filters. The row breaks a line only when the sort control does not fit next to the widest filter. Without it, the sort control goes to a new line at many widths (see M1).
- At `max-width: 620px`, `.filter-bottom-row` is a column (`app/globals.css:908`). There, `flex: 1 1 0` acts on height. The container height is `auto` and `min-height: auto` keeps the content height. So the filters keep their height. The 390 px proof rows give the same heights on base and head.
- `.sort-select { flex-wrap: wrap; }` only at `max-width: 620px` (`app/globals.css:917`). It lets a filter text go above its select at 320 px. The scope is correct: the implementer shows that a global rule moves the Area text at 621, 1240 and 1280 px.

### Side effects (grep)

| Selector | Users |
| --- | --- |
| `.filter-bottom-row` | `components/courses-explorer.tsx:134` only. CSS at `app/globals.css:344` and `:908`. |
| `.switch-row` | `components/courses-explorer.tsx:135` only. CSS at `app/globals.css:774`. The new rule uses the child selector `.filter-bottom-row > .switch-row`, so it cannot reach other `.switch-row` boxes. |
| `.sort-select` | `components/courses-explorer.tsx:136-140` (Area, Unlocks > N, Credits, sort). CSS at `app/globals.css:352-353` and `:917`. |

No other page uses these classes. The change has no TypeScript or JSX.

### Operations and security

- CSS only. Rollback is one revert of `7f07743`.
- The proof aborts every request to a host other than the base URL host (`docs/reviews/2026-12-20-issue256-live-proof.cjs:97`). No secrets. No destructive commands.

### Findings

| ID | Rank | Where | Finding | Fix idea |
| --- | --- | --- | --- | --- |
| M1 | Medium | `app/globals.css:347`, `docs/reviews/2026-12-20-issue256-live-proof.cjs:132` | The proof checks only fit and horizontal scroll. Mutant A (no `flex: 1 1 0`) passes the proof: exit 0, 114 PASS. The verification record says this rule prevents 176 taller-toolbar states. So a later edit can remove the rule and the proof stays green. | Add a layout check to the proof. For example: at 1380 px and 1600 px with no filter, the filter row has 1 line (the `lines` value already exists in `measure`). Or check a toolbar height limit per setup. Then confirm that mutant A fails. |
| L1 | Low | `docs/reviews/2026-12-20-issue256-live-proof.cjs:107`, `:126` | When DejaVu Sans is not installed, the DejaVu setup is a SKIP line and the proof exits 0. The issue case is only in that setup. So on a machine without the font, the proof is green and does not check the issue case. The header comment says this, and this host has the font. | Print a clear warning when a SKIP line hides the issue case, or exit with a separate code when the issue setup is skipped. |
| L2 | Low | `app/globals.css:917`, verification record "Limits" | At 320 px, the Area select keeps the width of its widest option (279 px with DejaVu Sans, `.page-main` is 296 px). A font more than 17 px wider, or a longer area name, makes the toolbar go past `.page-main` again. The record states this limit honestly. | Optional follow-up: `max-width: 100%` on the filter selects at `max-width: 620px`. Not needed to close #256. |

## Project manager review

### Done-when items

| Done-when item (issue #256) | Status | Evidence |
| --- | --- | --- |
| At 1181 px with DejaVu Sans and a 17 px scrollbar, the toolbar and the grid fit inside `.page-main`. | Done | Reviewer run, head: `.page-main 516.3 px, toolbar 516.3 px wide, grid 516.3 px` (mouse and touch). Base: 523.4 px. |
| A browser proof checks it (extend `docs/reviews/2026-12-16-issue246-live-proof.cjs`). | Done, with a deviation | The proof is a new file, `docs/reviews/2026-12-20-issue256-live-proof.cjs`. It does not extend the #246 proof. A separate file is a better fit: the #246 proof checks card footers, and this proof checks the toolbar. The #246 proof still passes (194 PASS). See L3. |
| `npm run typecheck`, `npm test` and `npm run build` pass. | Done | Reviewer run: exit 0 for each. 465 of 465 tests pass. |

### Honest done-state

- The verification record matches the reviewer runs: base 14 FAIL, head 114 PASS, #246 194 PASS, #235 75 PASS, 465 tests.
- The record says that it is not an independent review. Its front matter names `7f07743`, the code head. It says that `f6407c1` changes only `docs/reviews/`. `git diff --stat 7f07743..f6407c16` confirms this.
- The record names the 2 extra cases the proof found (filter on at 1181 px, and 320 px). Both fail on the base and pass on the head in the reviewer run.
- The record lists the limits: Chromium on Linux only, a simulated scrollbar, no zoom, one filter.
- The record says "Not added" for a CSS unit test and gives the reason. The reason is sound: the fix depends on font metrics, so only a browser can measure it.

### Height growth

On the head, with a filter on and DejaVu Sans, the toolbar is 46 px (mouse) or 56 px (touch) higher at 1366 px to 1380 px and at some other widths.
The cause: on the base, "Clear filters (1)" is squeezed to 3 lines. On the head, it stays on one line, so the filters get less width.
The trade is acceptable:

- On the base, the same states either overflow `.page-main` or wrap a button label to 3 lines. A one-line button label is better.
- It occurs only with a filter on and with the wide fallback font. With the page font, the change is -7 px to +4 px.
- No content is cut off and no control goes past `.page-main`.

No follow-up issue is needed for the height growth.

### 320 px margin

The headroom at 320 px is 17 px with DejaVu Sans (L2). The cause is the select width, not this change.
`body { min-width: 320px }` also gives a horizontal scroll of up to 17 px at 320 px to 336 px with a 17 px scrollbar. That is older than this change and out of scope.
A follow-up issue is optional. It is not a blocker.

### Findings

| ID | Rank | Where | Finding | Fix idea |
| --- | --- | --- | --- | --- |
| L3 | Low | `docs/reviews/2026-12-20-issue256-verification.md` (acceptance map, row "A browser proof is committed") | The issue asks to extend the #246 proof. The record marks the item "Done" and names the new file, but it does not say that this is a deviation or why. | Add one sentence: the proof is a new file because the #246 proof checks a different component; the #246 proof still passes. |

## Summary of findings

| ID | Rank | Short text |
| --- | --- | --- |
| M1 | Medium | The proof does not catch removal of `flex: 1 1 0` (mutant A passes). |
| L1 | Low | A missing DejaVu Sans font makes the issue case a SKIP with exit 0. |
| L2 | Low | 320 px headroom is 17 px; a wider select can overflow again (documented limit). |
| L3 | Low | The record does not state the deviation from "extend the #246 proof". |

No high finding. No skipped, disabled or loosened test. The proof fails on the base and passes on the head.

## Clean-up

The reviewer stopped each `wrangler dev` server that the reviewer started.
The reviewer removed `dist`, `.vinext`, `.wrangler` and `.next` in the review copy.
