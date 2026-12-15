---
reviewed_head_sha: bfa9e09defe00e736fcbf703d33cb9b77dfeefc8
---
# Issue 235 review: tech_lead and project_manager seat

- Ticket: johnyuencm/CoursesPlanner#235.
- Range: `af504f7..bfa9e09` (commits `c490d41`, `2b87d08`, `bfa9e09`).
- Seat copy: `.worktrees/seat235a`, detached at `bfa9e09`.
- This seat is independent. It did not write the change.

## Verdict

**PASS-WITH-NITS.** No high or medium finding. Two low findings are in the verification record only. The CSS change needs no change.

## What changed

```text
app/globals.css:279   .course-card-footer  +flex-wrap: wrap
docs/reviews/2026-12-15-issue235-live-proof.cjs     new live proof (15 widths x 5 checks)
docs/reviews/2026-12-15-issue235-verification.md    implementer record
```

## Root cause check

- `.course-card-footer` gets `display: flex; justify-content: space-between` from the shared rule at `app/globals.css:259`. Without wrap, it is one line.
- Flex items have `min-width: auto`. They do not shrink below their min-content width.
- At 1181 to about 1358 px the grid has 3 columns. The card content box is 136 to 192 px. The three controls need more. So the last control ("Set as target") goes past the card edge.
- I reproduced this. Mutant M1 (the base rule) gives the same 65 PASS / 10 FAIL as the implementer's base run, 25.2 px out at 1280 px.

Is wrap the right fix? Yes, for this ticket:

- Shrink (`min-width: 0`) cannot fit: the text then clips or wraps word by word. Mutants M3 and M4 show this. The proof rejects both.
- Shorter labels change copy on other screens. `SetAsTargetButton` is shared with `components/course-dialogs.tsx:47` and `components/course-graph.tsx:977`.
- A grid breakpoint change fixes the narrow card too, but it is a bigger layout change and depends on font width. The narrow 3-column card is a separate layout question (see L3).
- `flex-wrap` is the existing pattern in this file (`.button-row`, `.relationship-chips`, `.coreq-note` at `app/globals.css:276-278`).

## Reach of the change (grep)

| Use | File:line | Effect |
|---|---|---|
| `.course-card-footer` markup | `components/course-card.tsx:82` | Only one renderer. Changed as intended. |
| Shared flex rule | `app/globals.css:259` | Also styles `.course-card-top`. The new declaration is on the footer rule only, so the top row does not change. |
| Compact view | `app/globals.css:280`, `app/globals.css:775` | Footer is `display: none`. Not affected. |
| `SetAsTargetButton` | `components/target-path.tsx:346` | Not changed. The dialog and graph uses do not get the footer class. |

No TS, test or fixture uses the class. No other screen changes.

## Card states

I seeded LocalStorage (`neu-mscs-planner-plan-v1`, `neu-mscs-course-target-v1`) so that the 18 cards rotate through Completed, Waived, In your plan and Add to Plan. `CS 5097` is the current target ("Current target" label). I confirmed the footers in the DOM, for example `CS 5097: Details | In your plan | Current target`.

| State | Head, 15 widths | Base rule (M1), same seed |
|---|---|---|
| Completed, Waived, In your plan, Add to Plan, Current target | 75 PASS, 0 FAIL | 63 PASS, 12 FAIL. Completed cards reach 44.2 px past the edge at 1280 px, and 16.9 px at 1366 px. |

Compact view hides the footer, so it has no state to check.

## Mutants (proof sensitivity)

The proof was run with a CSS mutant injected after page load (`page.addStyleTag`), on the head build, at all 15 widths.

| ID | Mutant CSS | Expected | Result |
|---|---|---|---|
| M1 | `.course-card-footer{flex-wrap:nowrap !important}` (revert the line) | FAIL | exit 1, 65 PASS / 10 FAIL (same as base) |
| M2 | M1 plus `overflow:hidden` (hide the overflow) | FAIL | exit 1, 65 / 10. The proof measures boxes, so a clip does not hide the bug. |
| M3 | M1 plus children `min-width:0; overflow:hidden; white-space:nowrap` (shrink and clip) | FAIL | exit 1, 63 / 12 (clipped check) |
| M4 | M1 plus children `min-width:0` (shrink, labels wrap word by word) | FAIL | exit 1, 65 / 10 (clipped and one-line checks) |
| M5 | children `white-space:nowrap`, wrap kept | PASS (a valid variant) | exit 0, 75 / 0 |
| M6 | M1 with the card-state seed | FAIL | exit 1, 63 / 12 |

The proof can fail. It catches the revert, a hidden overflow, and both shrink fixes.

## Commands run in this seat

| Command | Result |
|---|---|
| `npm run build` | "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json --port 3335 --ip 127.0.0.1` | served. Stopped by its task id. |
| `node docs/reviews/2026-12-15-issue235-live-proof.cjs http://127.0.0.1:3335` | exit 0, 75 PASS / 0 FAIL |
| `npm test` | 447 pass, 0 fail |
| `npm run typecheck` | exit 0 |
| `rm -rf dist .vinext .wrangler` | done. `git status` shows only the `node_modules` symlink. |

## Acceptance map

| Done when (issue #235) | Evidence | Status |
|---|---|---|
| Button text shows in full at 390 and 1280 px | Proof check 1 PASS at 390 and 1280 px, default and seeded states. Screenshot of the first card at 1280 px shows "Set as target" in full on its own line. | Met |
| A browser check proves it | `docs/reviews/2026-12-15-issue235-live-proof.cjs`. It fails on M1 to M4. | Met |
| Expected: no text button wider than its card | Proof check 2 at 15 widths, all states | Met |

The done-state in the record is honest. The record says that it is not an independent review, and it lists its limits.

## Findings

| ID | Severity | File:line | Finding |
|---|---|---|---|
| L1 | low | `docs/reviews/2026-12-15-issue235-verification.md:189` | The record says the default footer ("Details", "Add to Plan", "Set as target") "is the widest footer". On the base rule this is false: Completed cards overflow more (44.2 px against 25.2 px at 1280 px) and also overflow at 1366 px. The head passes in all states, so the fix is not affected. Only the claim is wrong. |
| L2 | low | `docs/reviews/2026-12-15-issue235-live-proof.cjs:61` | The proof checks only the default state. The card states (Completed, Waived, In your plan, Current target) are not in the committed proof. This seat checked them by hand (table above). A future regression in one state only would not be caught. |
| L3 | low (note, not in scope) | `app/globals.css:259`, course grid | Wrapped rows keep `justify-content: space-between`. A row with two items spreads them to both edges, and a row with one item is at the left. At 1181 to about 1358 px the 3-column card is about 200 px wide, so the footer takes 3 rows and the card is 31 px taller. The narrow 3-column card is the deeper layout issue. The record already names it as out of scope. |

No high or medium finding. No test was skipped, deleted or loosened. `npm test` count is the same on base and head (447).

## Not checked

- Firefox, Safari, and Windows or macOS fonts. Only headless Chromium on Linux.
- Real touch devices. The touch rule at `app/globals.css:942-950` (`min-height: var(--touch)`) was not tested under `pointer: coarse` emulation.
- Other catalogs. Only the default catalog page `/northeastern/computer-science-mscs-sea-8b0d00dbda/courses`, first 18 cards.
- The merge with other open branches. I did not repeat the implementer's `git merge-tree` check.
- I did not re-run the base `af504f7` build. M1 stands in for it and gives the same result.
