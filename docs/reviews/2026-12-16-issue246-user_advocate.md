---
reviewed_head_sha: 003fb73f727cf0aa57a96caafbd3c81181686580
---

# Issue #246: user_advocate review

- Issue: https://github.com/johnyuencm/CoursesPlanner/issues/246
- Base: `origin/master` 7589da54de7cacfde90fa33db2a84d51f6815c7c
- Head: 003fb73f727cf0aa57a96caafbd3c81181686580
- Change: `app/globals.css:830-834` gives `.course-grid` 2 columns up to 1379 px. Before, 3 columns started at 1181 px.
- Prior review: `docs/reviews/2026-12-16-issue246-tech_lead-project_manager.md` (PASS-WITH-NITS).

## Verdict

**PASS-WITH-NITS**

The change solves the user problem in the issue. At 1181 to 1379 px, no card footer wraps to 3 rows. The cards are easier to scan. No layout harm occurs at other widths. The two nits below are small and do not block the merge.

```
width (px)   0 ... 620 | 621 ... 1180 | 1181 ... 1379 | 1380 ...
base         1 col     | 2 col        | 3 col (bad)   | 3 col
head         1 col     | 2 col        | 2 col (fix)   | 3 col (same as base)
```

## Findings

| # | Severity | Where | Finding |
|---|---|---|---|
| 1 | low | `app/globals.css:830-834` (layout at 1181 to about 1239 px) | At 1181 px, the 3 stat boxes (Prereqs, Unlocks, Required by) in each card still wrap to 2 rows (18 of 18 cards). At 1240 px they fit on 1 row. Base is worse at this width (cards 170 px wide). This is not in the issue's "Done when". The footer, which is the issue scope, is correct. |
| 2 | low | `app/globals.css:830-834` (card width at 1380 px) | At the 1379/1380 px step, the card width drops from 355 px to 233 px, and card height grows from 316-395 px to 463-520 px. A user who resizes the window sees a large reflow. Footers stay at 2 rows or fewer. Layout at 1380 px and above is the same as base. No action is necessary. Record only. |

Known related items are not repeated here: #257 (20 px root font, 3 rows at 1380-1599 px) and #256 (toolbar overflow at 1181 px). Both also occur on base.

## User-side judgment (1181 to 1440 px)

Measured with a 1280 x 900 window, deviceScaleFactor 1, page font, no scrollbar. "Base" is the head build with a 3-column override above 1180 px. This override gives the same rule as base.

| Width | Base: card width, height | Head: card width, height | Base footers with 3+ rows | Head footers with 3+ rows | Page height base to head |
|---|---|---|---|---|---|
| 1181 | 170 px, 617-730 px | 261 px, 422-504 px | 18 of 18 | 0 | 7989 to 8237 px (+3.1%) |
| 1280 | 201 px, 523-636 px | 308 px, 384-457 px | 18 of 18 | 0 | 7434 to 7776 px (+4.6%) |
| 1366 | 228 px, 465-548 px | 349 px, 316-395 px | 0 | 0 | 6961 to 7210 px (+3.6%) |
| 1379 | 233 px, 465-537 px | 355 px, 316-395 px | 0 | 0 | 6933 to 7148 px (+3.1%) |
| 1380, 1440, 1600 | same | same | 0 | 0 | no change |

My row count counts distinct control tops, so it counts 18 at base. The issue counts 12 to 16 by another method. Both methods give 0 at head.

What the user gets:

- **Footer actions:** "Add to Plan" and the status label sit on 1 or 2 rows. The action is in the same place on each card, so the eye finds it faster.
- **Card length:** each card is about 30% shorter. The user reads a card with less scrolling.
- **Titles:** at base 1280 px, titles such as "Programming Design Paradigm" break onto 3 lines. At head they use 1 or 2 lines.
- **Stat boxes:** at base 1280 px, "Required by" drops to a second row. At head all 3 boxes are on 1 row from 1240 px.
- **Page length:** the page is 3 to 5% longer. The brief said 6 to 12%; my whole-page measure is lower because the header and filters do not change. Shorter cards make the extra length a fair trade. The user scans 2 wide cards per row more easily than 3 narrow cards.

Other widths: 390 px (1 column), 621 px, 1024 px and 1180 px (2 columns) are the same as base. No horizontal scroll at any measured width.

## Interaction design (Shneiderman rules)

The change is CSS only. It changes no control, text, flow or DOM order.

| Rule | Note |
|---|---|
| Consistency | Better. The footer layout is now the same at 621 to 1379 px. Before, it changed at 1181 px. |
| Shortcuts for frequent users | No change. No new controls. |
| Informative feedback | No change. Status labels and buttons keep the same text. |
| Closure | No change. "Add to Plan" flow is the same. |
| Simple error handling | Not applicable. No new error path. |
| Easy reversal | No change. |
| Internal locus of control | Better. Wider cards make each control larger and easier to aim at. |
| Reduced short-term memory load | Better. The user scans 2 cards per row, with title, stats and action in fixed places. |
| Clarity and visual hierarchy | Better at 1181-1379 px. Fewer broken titles and wrapped stat boxes. |
| Accessibility | No change in DOM order, so keyboard order is the same. Touch footer buttons are at least 44 px high (live proof). No color or contrast change. |

## App UI mechanics

`designing-ux-mechanics` stress walk, run against the live build, home `/northeastern/computer-science-mscs-sea-8b0d00dbda/courses`, ready `.course-grid`:

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

`1 PASS, 0 FAIL.`

Manual checklist items. The change is layout CSS only, so the mechanics items do not change from base.

| # | Result | Reason |
|---|---|---|
| N1, N2, N3, N4, N5, N6 | NOT TESTED | No route, history or navigation change in the diff. |
| L1 | PASS | Stress walk. |
| L2, L3, L4 | NOT TESTED | No layer, dialog or focus change in the diff. |
| D1, D2, D3, D4, D5 | NOT TESTED | No data loading change. D3 (layout jump when data lands): the grid column count depends only on width, not on data. |
| A1, A2, A3, A4, A5, A6 | NOT TESTED | No action or send change. "Add to Plan" code is not in the diff. |
| M1, M2, M3, M4, M5 | NOT TESTED | No motion or live data change. |

None of N2, N3, L1, D1 or A2 is FAIL.

## Checks run

| Check | Result |
|---|---|
| `npm run typecheck && npm test` | PASS, 459 of 459 |
| `npm run build` | PASS |
| `npx wrangler dev --config dist/server/wrangler.json --port 8799 --ip 127.0.0.1 --inspector-port 9299` | started; `/courses` gives 308 to the seeded program page, then 200 |
| `NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-16-issue246-live-proof.cjs http://127.0.0.1:8799` | `194 PASS, 0 FAIL, 0 SKIP` |
| Stress walk (`stress-walk.mjs`, config above) | `1 PASS, 0 FAIL` |
| Own measure script, head and base-override, 1024 to 1600 px | table above |
| Own stat-box row script, 1181 / 1240 / 1280 / 1379 / 1380 px | 2 / 1 / 1 / 1 / 2 rows (finding 1; 1380 px is the same as base) |
| Screenshots at 1280 px (head and base-override), 1379 px and 1380 px, deviceScaleFactor 1 | looked at; not committed |
| Cleanup | wrangler stopped by PID; ports 8799 and 9299 free; `dist .vinext .wrangler .next` removed |

## Not checked

- Real Windows or macOS browsers with OS font scaling. The live proof uses a 17 px scrollbar emulation and DejaVu Sans as a stand-in.
- A real touch device. Touch is emulated (`pointer: coarse`).
- Screen reader output. The DOM does not change, so I expect no change.
- Base build itself. I used a CSS override on the head build to show the base rule.
- Exact width where the stat boxes go to 1 row (between 1181 and 1240 px).
