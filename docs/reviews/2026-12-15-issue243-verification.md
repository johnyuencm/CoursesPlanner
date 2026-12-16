---
reviewed_head_sha: 59b5ac2a600fc5096998e6cbbaea6d38214162d8
---
# Issue 243 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/243`.
The branch is `claude/243-target-focus`. The base is `3420ed9` (`origin/master`).
The code head is `59b5ac2`. Commits `c1d72d5` and `2df8897` change only files in `docs/reviews/`.
This record is not an independent review.

## Problems

Issue #243 lists follow-ups from the #235 review.

| Item | Problem on the base |
| --- | --- |
| M1 | After Enter or a click on "Set as target", a span "Current target" replaces the button. Focus goes to BODY. |
| L1 | A footer row keeps `justify-content: space-between`. The eye goes left, far right, then back left. |
| L3 | "Current target" (82.9 px) is narrower than "Set as target" (97.3 px). The footer can lose a row after the press, so cards move. |
| L4 | The #235 live proof checks only the first footer state. |
| L5 | The #235 record says that the first footer state is the widest. On the base rule, Completed cards overflow more. |
| L2 | The 3-column card from 1181 to about 1358 px is narrow. This item is out of scope (see "Out of scope"). |

## Changes

| File | Change |
| --- | --- |
| `components/target-path.tsx` | `SetAsTargetButton` renders one `<button>` in both states. The current state has `aria-disabled="true"` and no click handler. |
| `app/globals.css` | The current state looks like a status: green, no border, no hover effect. A label stack gives both states one width. The card footer uses `justify-content: flex-start`. |
| `tests/set-target-focus.test.ts` | New unit test for M1. It fails on the base component and passes on the head. |
| `docs/reviews/2026-12-15-issue243-live-proof.cjs` | New live proof for M1, L1, L3 and L4. It seeds all 5 footer states. |
| `docs/reviews/2026-12-15-issue235-verification.md` | L5: the "Limits" list now gives the measured base numbers. |

### Focus after the press

```mermaid
flowchart LR
  P["Enter or click on 'Set as target'"] --> V{Version}
  V -- "base 3420ed9" --> B1["React removes the button and adds a span 'Current target'"]
  B1 --> B2["Focus goes to BODY. No button for a screen reader."]
  V -- "head 59b5ac2" --> H1["React keeps the same button. The label changes. aria-disabled='true'."]
  H1 --> H2["Focus stays on the button. A screen reader hears 'Current target', button, unavailable."]
```

Why `aria-disabled` and not `disabled`: a `disabled` button loses focus, so focus goes to BODY again.
Why not `aria-pressed`: it makes a toggle button. A press on a pressed toggle must then clear the target. That is a new feature.
A press on "Current target" does nothing. The base span did nothing too.

### One width in both states (L3)

```mermaid
flowchart TB
  subgraph Btn["button.target-button"]
    I["Target icon"]
    subgraph Cell["span.target-button-label: one grid cell"]
      S["span: the label that shows"]
      A["::after: the other label, visibility: hidden"]
    end
  end
```

The two labels share one grid cell. So the cell is as wide as the wider label, in both states.
The hidden label is CSS text. It is not in the button name or in its `textContent`.
"Current target" keeps the `.status-label` text style (small, bold, green), shown or hidden.
In the card footer, the button is 100.9 px wide in both states. On the base, "Set as target" was 97.3 px and the "Current target" span was 82.9 px.
The stack does not depend on the font, so other fonts also give one width.

## Acceptance map

| Item | Status | Evidence |
| --- | --- | --- |
| M1: focus stays on the card after "Set as target" | Done | Unit test `tests/set-target-focus.test.ts` (click): FAIL on the base component, PASS on the head. Live check "focus stays on the pressed control in its card" (Enter): base 0 of 30 runs, head 30 of 30. |
| M1: the screen reader meaning stays right | Done | Live check "a screen reader gets one "Current target" button, marked unavailable": base 0 of 30 runs, head 30 of 30. The other cards keep the exact name "Set as target". |
| L1: a wrapped row reads left to right | Done | Live check "each footer row starts at the left edge and packs its controls one gap apart": base 0 of 30 runs, head 30 of 30. |
| L3: both states take the same width | Done | Live check "the press keeps each target control width and each card height": base 0 of 30 runs, head 30 of 30. |
| L4: the proof seeds Completed, Waived, In your plan and Current target, and checks focus | Done | `docs/reviews/2026-12-15-issue243-live-proof.cjs`. The check "the seed shows all 5 footer states" passes in 30 of 30 runs on the base and on the head. |
| L5: correct the #235 record | Done | Commit `2df8897`. The numbers come from the base with the pre-#235 rule put back (see below). |
| L2: the 3-column card | Out of scope | See "Out of scope". |

## Commands

Run each command from the worktree root.

```bash
npm test
npm run typecheck
npm run build
npx wrangler dev --config dist/server/wrangler.json --port 3243 --ip 127.0.0.1 --inspector-port 9243
NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-15-issue243-live-proof.cjs http://127.0.0.1:3243
NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-15-issue235-live-proof.cjs http://127.0.0.1:3243
# stop wrangler dev by its process id, then:
rm -rf dist .vinext .wrangler .next
```

`npm start` sets port 3000, so the runs use the same `wrangler dev` command with port 3243.
The inspector port 9243 prevents a clash with other worktrees.
Playwright 1.63.0 is preinstalled in the cloud image. It is not in `package.json`.

The base build uses the base source files. Only these two source files differ from `3420ed9`:

```bash
git checkout 3420ed9 -- components/target-path.tsx app/globals.css
npm run build
git checkout HEAD -- components/target-path.tsx app/globals.css
```

The red check for the unit test uses the base component:

```bash
git checkout 3420ed9 -- components/target-path.tsx
npx tsx --test tests/set-target-focus.test.ts   # fails on the base component
git checkout HEAD -- components/target-path.tsx
```

## Results: base against head

| Check | Base `3420ed9` | Head `59b5ac2` |
| --- | --- | --- |
| `npm test` | 451 pass, 0 fail | 452 pass, 0 fail |
| `npm run typecheck` | exit 0 | exit 0 |
| `npm run build` | exit 0 | exit 0 |
| `tests/set-target-focus.test.ts` | FAIL: `'focus stays on the card, not on BODY'` | PASS |
| #243 live proof | 225 PASS, 120 FAIL (exit 1) | 345 PASS, 0 FAIL (exit 0) |
| #235 live proof | 75 PASS, 0 FAIL | 75 PASS, 0 FAIL |

The base `npm test` and `npm run typecheck` ran on `3420ed9` before any change. The head ran on `2df8897`. Its code is the same as `59b5ac2`.
The base proof used the proof script of `cf867ef`. Commit `c1d72d5` adds only comment lines to it.

The #243 proof makes 30 runs: 15 widths, each with a mouse and with touch.

| Check in the #243 live proof | Base runs passed | Head runs passed |
| --- | --- | --- |
| touch emulation gives pointer: coarse (touch runs only) | 15 of 15 | 15 of 15 |
| the seed shows all 5 footer states | 30 of 30 | 30 of 30 |
| each "Set as target" and "Current target" control lies inside its card and shows its whole text | 30 of 30 | 30 of 30 |
| each control of each card footer lies inside its card | 30 of 30 | 30 of 30 |
| each footer control keeps its label on one line | 30 of 30 | 30 of 30 |
| each footer row starts at the left edge and packs its controls one gap apart | 0 of 30 | 30 of 30 |
| no horizontal scroll | 30 of 30 | 30 of 30 |
| after "Set as target" with the keyboard, focus stays on the pressed control in its card | 0 of 30 | 30 of 30 |
| after the press, the next Tab goes to the next card | 30 of 30 | 30 of 30 |
| a screen reader gets one "Current target" button, marked unavailable, and "Set as target" on each other card | 0 of 30 | 30 of 30 |
| the press keeps each target control width and each card height | 0 of 30 | 30 of 30 |
| no page errors | 30 of 30 | 30 of 30 |

The Tab check also passes on the base. There, focus goes to BODY, but Chromium starts the next Tab where the removed button was.
So the Tab check only guards the head. The focus check is the one that fails on the base.

Base output at 1280 px with a mouse (the 4 FAIL lines):

```text
FAIL /courses at 1280 px, mouse: each footer row starts at the left edge and packs its controls one gap apart (18 footers: 6 with 2 rows, 12 with 3 rows; 6 controls out of place: CS 5010 row 1 "Completed" starts 19.2 px from its place; CS 5011 row 1 "Waived" starts 39.7 px from its place; CS 5097 row 1 "In your plan" starts 27.9 px from its place)
FAIL /courses at 1280 px, mouse: after "Set as target" with the keyboard, focus stays on the pressed control in its card (0 of 4 presses; focus on CS 5100: BODY "Skip to contentCourse MapNorth"; CS 5010: BODY "Skip to contentCourse MapNorth"; CS 5011: BODY "Skip to contentCourse MapNorth"; CS 5097: BODY "Skip to contentCourse MapNorth")
FAIL /courses at 1280 px, mouse: a screen reader gets one "Current target" button, marked unavailable, and "Set as target" on each other card (CS 5100: 0 "Current target" buttons, 17 of 17 "Set as target" buttons; CS 5010: 0 "Current target" buttons, 17 of 17 "Set as target" buttons; CS 5011: 0 "Current target" buttons, 17 of 17 "Set as target" buttons; CS 5097: 0 "Current target" buttons, 17 of 17 "Set as target" buttons)
FAIL /courses at 1280 px, mouse: the press keeps each target control width and each card height (4 presses, 20 changes: CS 5100 card 583.2 px to 576.6 px; CS 5100 "Set as target" 97.3 px to "Current target" 82.9 px; CS 5150 card 583.2 px to 576.6 px)
```

Head output at 1280 px with a mouse, for the same checks:

```text
PASS /courses at 1280 px, mouse: each footer row starts at the left edge and packs its controls one gap apart (18 footers: 6 with 2 rows, 12 with 3 rows; 0 controls out of place)
PASS /courses at 1280 px, mouse: after "Set as target" with the keyboard, focus stays on the pressed control in its card (4 of 4 presses)
PASS /courses at 1280 px, mouse: a screen reader gets one "Current target" button, marked unavailable, and "Set as target" on each other card (4 presses)
PASS /courses at 1280 px, mouse: the press keeps each target control width and each card height (4 presses, no change)
```

Other base numbers from the same run:

- L1: at 1920 px, each footer has one row. "Completed" starts 41.3 px right of its packed place, and "Waived" 51.5 px.
- L3: at 1280 px with touch, the press makes a row of cards 26.7 px shorter (708.3 px to 681.6 px). At 320 px, one card gets 52 px shorter (555 px to 503 px), and the old target card gets 52 px taller.

## Footer rows: base against head

The L1 check prints the number of footer rows at each width. The head has the same rows as the base at 13 of 15 widths.

| Width | Base | Head | Cause |
| --- | --- | --- | --- |
| 621 px | 6 footers with 1 row, 12 with 2 rows | 4 footers with 1 row, 14 with 2 rows | The 2 Completed cards wrap. The footer is 255.0 px. On the head, their 3 controls and 2 gaps need 256.9 px (measured). On the base, they need 253.3 px (57.8 + 82.2 + 97.3 + 16, from the measured widths). |
| 320 px | 7 footers with 1 row, 11 with 2 rows | 6 footers with 1 row, 12 with 2 rows | The current target card keeps 2 rows. On the base, its footer drops to 1 row when the card becomes the target. That drop is the L3 problem. |

The 621 px change comes from the 3.6 px that the target button gets (100.9 px against 97.3 px).
"Current target" in the `.status-label` style is 82.9 px. "Set as target" in the text button style is 79.3 px.
Commit `f96171b` first used the text button style for both labels. That made the button 106.6 px. Commit `59b5ac2` brought it down to 100.9 px.

## L5: how the corrected numbers were measured

The page ran on the base build (`3420ed9`) at 1280 and 1366 px, in Chromium with a mouse.
The probe put back the pre-#235 rule with `.course-card-footer { flex-wrap: nowrap !important; }`.
It measured how far each footer reaches past the card content edge.
It measured each control at `width: min-content`.

| Footer state | Min-content width of the middle control | Past the edge at 1280 px | Past the edge at 1366 px |
| --- | --- | --- | --- |
| Completed | 82.2 px | 44.2 px | 16.9 px |
| Add to Plan (first state) | 63.1 px | 25.2 px | 0 px |
| Waived | 61.7 px | 23.7 px | 0 px |
| In your plan | 28.5 px | 0 px | 0 px |

"Completed" is one word, so it cannot wrap. "Add to Plan" wraps between words.
The difference in min-content width (19.1 px) matches the difference in overflow (19.0 px).
These numbers agree with `2026-12-15-issue235-tech_lead-project_manager.md` and `2026-12-15-issue235-user_advocate.md`.

## Other places that use the button

`SetAsTargetButton` is also in the course dialog footer and the Explore inspector.
A manual check, not in the proof, pressed "Set as target" with the keyboard there, at 1280 and 390 px.
In each place, focus stayed on the button, `aria-disabled` was `"true"`, the width did not change, and the button stayed inside its container.

| Place | 1280 px | 390 px (touch) |
| --- | --- | --- |
| Course dialog footer | 120.9 px in both states | 350 px in both states |
| Explore inspector (`/explore?focus=CS%205800`) | 286 px in both states | 332 px in both states |

## Out of scope

- L2: at 1181 to about 1358 px, the course grid has 3 narrow columns. Many footers there have 3 rows. That layout is a separate change. #246 tracks it.
  The #243 proof shows 12 of 18 footers with 3 rows at 1280 px, and 16 of 18 at 1181 px. The base and the head have the same counts.
- The header `CourseTargetControl` does not change.

## Limits

- Only Chromium on Linux was used (Playwright 1.63.0, headless). No Firefox or Safari, and no Windows or macOS fonts.
- No real screen reader was used. The proof reads the accessibility tree through Playwright `getByRole`.
- The unit test uses the small DOM in `tests/fake-dom.ts`, not a real browser. The live proof covers the real browser.
- In the Explore inspector, the target button is full width. "Current target" is now centered in it (286 px at 1280 px). On the base, the span was at the left. The proof covers only `/courses`.
- A footer with one row now packs its controls on the left. Before, `space-between` spread them across the card. This is the L1 change.
- The "Current target" button now shows the Target icon. The base span had no icon.
- At 621 px, the 2 Completed cards have 2 footer rows on the head and 1 row on the base (see "Footer rows").
- The proof presses with the keyboard only. The unit test covers the click.
- The screenshots stay in the session scratchpad. This repository does not keep screenshots in `docs/reviews/`.
