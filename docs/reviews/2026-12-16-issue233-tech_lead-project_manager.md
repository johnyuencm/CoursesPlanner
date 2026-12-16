---
reviewed_head_sha: 0eaf6cd19c76355f94abef6cbca71f2b71f069b3
---
# Issue 233 review: tech_lead and project_manager (combined seat)

- Issue: johnyuencm/CoursesPlanner#233 (Explore map live regions speak at mount).
- Base: `3420ed924d08681c44dc41ff9bb2f1d559bbbece` (origin/master). Head: `0eaf6cd`.
- Review copy: `.worktrees/seat233` (detached). This seat did not change product files.

## Verdict

**PASS-WITH-NITS.** No high or medium findings. Three low findings. None blocks the merge.

```
mount            user event (capture on document)      later change
-----            --------------------------------      ------------
plain text  -->  userActed = true                 -->  text moves into the
empty region     (pointerdown keydown click            region that was in the
                  input change)                         page, empty -> speaks
```

## Commands run on head

| Command | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm test` | 454 tests, 454 pass, 0 fail, 0 skipped |
| `npm run build` | "Build complete." |

## Mutants (this seat, `npx tsx --test tests/explore-loaded-status.test.ts`, 11 tests)

| Mutant in `components/course-graph.tsx` | Result |
|---|---|
| M1: zoom readout back to `<span aria-live="polite">` | 6 fail (tests 1, 2, 3, 7, 8, 9) |
| M2: find status back to conditional mount with `role="status"` | 1 fail (test 10) |
| M3: full screen status back to conditional mount | 1 fail (test 11) |
| M4: `QuietStatus` puts the text in the region at mount | 6 fail |
| M5: remove the user-event rule | 2 fail (tests 7, 8) |

The file was restored after each run. The tests kill each mutant. No test was skipped, removed or loosened. The change to the #218 "later change" test (`tests/explore-loaded-status.test.ts:137-144`) compares against the regions that spoke before the change. This is necessary because the zoom readout region now holds "125%" after Zoom in. The assert still requires exactly one new speaking region, with the summary text.

## Checks

### Correctness of `QuietStatus` (`components/course-graph.tsx:135-150`)

- Mount: the text is plain. The `role="status"` region is empty. Correct.
- First change before a user event: `setFirst(text)`. The text stays plain. Correct (rule from PR #240).
- First change after a user event: `changed` becomes true. The plain part goes away. The text goes into the region, which was in the page. Correct.
- Later changes stay in the region. A change to "" empties the region. An empty region is silent. Correct.
- `role="status"` replaces `aria-live="polite"` on the zoom readout. `role="status"` has implicit `aria-live="polite"` and `aria-atomic="true"`. This is correct for "125%".
- `id="graph-find-status"` is on the wrapper (`components/course-graph.tsx:825`). `aria-describedby="graph-find-status"` (`:802`) still resolves. Before a search the description is empty. On base the id did not exist before a search, so the description was a dangling reference. Head is better.
- The full screen status is an empty `role="status"` span in the heading `div`. It is not in a heading element (`h1`-`h6`). It adds no accessible name. No problem.

### Can the user-event rule swallow a real user change?

| Path | First user event before the state change? | Result |
|---|---|---|
| Find result: `search` changes only from typing (`onChange`) or from handlers. `findStatus` is computed in render (`:732`), not after an async filter. | Yes (`keydown`, `input`) | Speaks |
| Full screen "blocked": set in `catch` after `await requestFullscreen()` (`:708`) | Yes (`pointerdown`, `click`) | Speaks |
| Full screen "not available": set in the click handler (`:693`) | Yes | Speaks |
| Zoom buttons, 100%, Fit (Fit sets zoom in a canvas effect after the click) | Yes | Speaks |
| Wheel or pinch zoom | Not possible: `zoomOnScroll={false}`, `zoomOnPinch={false}` (`components/graph-canvas.tsx:154-155`) | n/a |
| Escape restores a view and its zoom (`window` capture `keydown`, `:543-561`) | Needs a non-empty `viewStack`, which only `enterConnections` fills after a user action | Speaks (see L1) |

### CSS (`app/globals.css`)

- `:434` `.graph-find-count:has(> [role="status"]:empty)` with margin -0.5rem. The find status is now always a flex item, so the gap must be cancelled. Correct in browsers with `:has()`.
- `:451` `.graph-panel-heading .graph-zoom-readout { gap: 0 }`. The readout now has two flex items (plain text and the region). Gap 0 keeps the text still. Correct.
- `:463` `> span[role="status"]` became `> .graph-fullscreen-status`. The #218 fix round kept `> span[role="status"]` only so that the full screen message keeps `display: block; flex-basis: 100%; order: 1; font-size: var(--fs-2xs)` (`docs/reviews/2026-12-14-issue218-tech_lead-project_manager.md` F1, `docs/reviews/2026-12-14-issue218-verification.md:210-212`). On head, `role="status"` is on the inner span, and the direct child is `span.graph-fullscreen-status`. The old selector would no longer match it. So the new selector is necessary, and it keeps the #218 intent. No other direct child of `.graph-panel-heading` has `role="status"` on base, so no element loses the rule.
- `:465` the empty full screen status gets `flex-basis: 0; margin-left: -1rem`. Its outer width becomes negative (-1rem plus the 0.75rem gap), so it fits on the summary line, and the heading keeps its height. This is a layout trick, but it is scoped by `:has(... :empty)` and documented.
- This seat did not run the browser probe again (`docs/reviews/2026-12-16-issue233-layout-probe.cjs`). The implementer record reports 12 of 12 states equal to base, and three CSS mutants that the probe detects. This seat checked the rules by reading the selectors and the DOM only.

### Done-when of the issue

| Done-when | Status |
|---|---|
| `npm run typecheck`, `npm test`, `npm run build` pass | Pass (table above) |
| A test shows that no status region speaks when the map lands, except "Course map loaded." | Pass. `regions()` now also counts `aria-live` (`tests/explore-loaded-status.test.ts:37`). The landing assert (`:126`) requires `[MESSAGE]` only. M1 shows the zoom readout case fails without the fix. |
| Each region: empty at mount, speaks on a change | Pass. Tests 9, 10, 11 (`:380-453`). |
| Expected: use the #218 pattern | Pass. One `QuietStatus` holds the mount rule and the user-event rule, as the 2026-12-15 0131 review comment proposed. |

## Findings

| ID | Severity | Location | Finding |
|---|---|---|---|
| L1 | low | `components/course-graph.tsx:139`, `:529`, `:560` | The comment says capture on the document runs before React's listeners. That is true. But the two `window` capture `keydown` listeners run before the document listener. If one of them changes a `QuietStatus` text as the very first user event, React 19 can render between the two listeners, and the change goes to `first`, silent. Today no such path exists: the find keys need a typed search, and Escape restore needs a `viewStack` that a user action filled. This is a latent trap for a future window shortcut (for example a zoom key). |
| L2 | low | `app/globals.css:434`, `:465` | In browsers without `:has()` (Chrome < 105, Safari < 15.4, Firefox < 121), the find input is 8 px narrower before a search, and the heading is 12 px taller with no full screen message. The implementer disclosed this. Speech is not affected. Accept. |
| L3 | low | `components/course-graph.tsx:135-150` | `userActed` is per instance and never resets. After any key or click anywhere in the document, later changes that the map makes in its own effects also speak. This behavior comes from PR #240 and is unchanged here. It is a design choice, not a regression. |

## Limits of this review

- No real screen reader. The tests check the DOM, not speech.
- The browser layout probe was not run again by this seat.
- The find test uses React's fallback path (`focusin` and `keyup`) for the fake DOM. The implementer reports that the browser probe uses the real `input` event. This seat did not reproduce that run.
