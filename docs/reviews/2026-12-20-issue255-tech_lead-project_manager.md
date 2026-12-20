---
reviewed_head_sha: dc8c098fc68d4c038ed3f24fdc6c7bc35e80ec57
---

# Issue 255 review: tech lead and project manager (2-seat panel)

- Base: `1462b095b393b0e3e4e99a04a802fc99158efb0d` (master).
- Head: `dc8c098fc68d4c038ed3f24fdc6c7bc35e80ec57` (7 commits).
- Review copy: `.worktrees/255-tlpm`, detached at head.
- Verdict: **PASS-WITH-NITS**. No High finding. No Medium finding.

## What changed

```
find field  --key-->  findStatus (screen, aria-hidden, each key)
            --key-->  findSaid --500 ms, no change--> settledFind --> QuietStatus (sr-only, role=status)

selector    text --> useQuietStatus --> [plain]  in div.roadmap-selector-status (no live role)
                                    --> [spoken] in child div role=status tabindex=-1 (retry focus target, #220)
```

- `components/ui.tsx:126-163`: `QuietStatus` moved here from `course-graph.tsx`. New hook `useQuietStatus`. New helper `wordsOf` with a `shortcut:` comment.
- `components/course-graph.tsx:487-497`: `findSaid`, `settledFind` and a 500 ms timer.
- `components/course-graph.tsx:815-820`: visible count is `aria-hidden`. The spoken text is in a sr-only `QuietStatus`.
- `components/roadmap-selector.tsx:71-76, 201`: `StatusLine` uses the hook. The ref goes to the child region.
- `app/globals.css:445-447`: the empty-state margin now keys on the `aria-hidden` child.

## Evidence (this seat ran each check)

| Check | Result |
|---|---|
| `npm test` | 467 pass, 0 fail |
| `npm run typecheck` | exit 0 |
| `npm run build` | exit 0 |
| #255 live proof, production runtime, port 3270 | 40 PASS, 0 FAIL |
| #220 live proof (`2026-12-13-issue220-live-proof.cjs`) | 130 PASS, 0 FAIL |
| #236 live proof (edited) | 32 PASS, 0 FAIL |
| Live probe: Enter and fast Enter presses | see L1 |

Mutants (each one reverted after the run):

| Mutant | Killed by |
|---|---|
| M1 `FIND_SETTLE_MS = 0` | `explore-loaded-status` test 11 (#255 burst) |
| M2 zero result spoken as "No matches" | tests 10 and 11 |
| M3 selector region holds the text at mount (no hook) | `roadmap-retry-focus` test 19 (#255 empty at mount) |
| M4 region gets `findSaid` at once (no settle) | test 11 |

## Tech lead checks

1. **Move and hook.** Justified, not scope creep. The selector needs the rule with its own markup, because its region is also the retry focus target (#220). Review C2 asked for the shared place. The dropped `id` prop has no caller (grep: 4 `QuietStatus` callers in `course-graph.tsx:819, 849, 872, 890`, none pass `id`).
2. **Other callers.** Summary, zoom readout and full screen status pass plain strings. `wordsOf` of a string is the string. Behaviour is the same as before. Tests for #218 and #233 pass.
3. **Timers.** The effect at `course-graph.tsx:493-497` clears its timer on each change and on unmount. It reads only `findSaid` from its own closure and calls a state setter. No stale closure.
4. **Render-phase state update.** `if (!findSaid && settledFind) setSettledFind("")` at `course-graph.tsx:492` is the React pattern for state from props. It cannot loop.
5. **Visible count.** `findStatus` at `course-graph.tsx:723` is not changed. Sighted users see the same text as on base.
6. **Double speech.** The visible count is `aria-hidden`. The sr-only span holds the only text that a screen reader gets. The field `aria-describedby="graph-find-status"` skips the hidden child (accessible name rules). The live proof checks that the description has no count from the screen.
7. **Focusable status region.** `div role=status tabindex=-1` is the same pattern as base. Base had it on the outer line. The #220 proof (130/0) and the four retry focus tests pass.
8. **#236 proof edit.** The new selector accepts the region on the line or as a direct child. It still requires `document.activeElement === region`. This is not weaker. It is the same check for the new layout.
9. **Test changes.** `explore-loaded-status.test.ts:241-250` drops the closed-`details` exception. The check is now stronger: any live region with text at load fails. `roadmap-retry-focus.test.ts:490-503` now needs a person's choice before the focus click. Reason: before a person acts, the region is empty and the text is not in a focusable node. The intent of the test (only a retry moves focus) stays.

## Findings

### L1 (Low) The 500 ms settle also delays the position after Enter, Shift+Enter and the find buttons

- Where: `components/course-graph.tsx:493-497`.
- Live probe at head: after Enter, the region says "106 matches" at 100 ms and "1 of 106" at 600 ms. Three Enter presses 300 ms apart speak no position until the last press settles ("4 of 106").
- Impact: low. The map summary (`QuietStatus` at `course-graph.tsx:849`) still speaks the selected course at once on each press. Only the position number waits. On base, each press queued two polite messages, so the new order is arguably calmer. The implementer names this risk in the record.
- Fix idea: apply the settle only when `search` changes. When only `findIndex` changes, set `settledFind` at once (for example, set it in `cycle`, or keep the last settled search in a ref and skip the timer when the search is the same).
- Not a blocker for the Done-when items.

### L2 (Low) The content of the selector line remounts when it moves into the region

- Where: `components/roadmap-selector.tsx:74-76` and `components/ui.tsx:162`.
- The first change after a person acts moves the text from the line into the child region. React mounts new nodes for the span and the Retry button. If focus is on the old Retry button at that moment, focus goes to `body`.
- Today no path triggers it. Retry moves focus to the region before the text changes. Other changes replace the button anyway.
- Fix idea: none now. Add a one-line comment, or keep the plain and spoken nodes at the same tree position, if a later change keeps the button while the words change.

### L3 (Low, project manager) The #156 live proof stays stale

- `docs/reviews/2026-12-13-issue156-live-focus.cjs` gives the same 10 FAIL on base and head. The record says so (`2026-12-20-issue255-verification.md:192, 234`).
- Fix idea: open a follow-up issue to retire the #156 proof or point it to the #220 proof. A proof that always fails hides a real failure.

## Project manager checks

| Done-when item | Evidence | Status |
|---|---|---|
| Find count does not speak a new value for each key in a fast burst | test "the find status speaks the result once the typing stops..." (`tests/explore-loaded-status.test.ts:442-476`), mutants M1 and M4 killed, live proof | met |
| Zero result reads as no match | same test, region says "No match in 142 courses", mutant M2 killed, live proof | met |
| Selector status empty at mount, speaks on a change | test at `tests/roadmap-retry-focus.test.ts:507-530`, mutant M3 killed, live proof | met |
| `npm run typecheck`, `npm test`, `npm run build` pass | this seat: 0, 467/467, 0 | met |

- Record honesty: `docs/reviews/2026-12-20-issue255-verification.md` says it is the implementer run, not the review. It names the Enter delay risk and the stale #156 proof. The numbers match this seat's runs.
- Scope: the move of `QuietStatus` to `ui.tsx` was asked by review C2. No other scope.
- Follow-ups: L3 needs an issue. L1 is optional; open an issue if the user advocate wants the position at once.

## Clean-up

- The seat stopped its wrangler server by process id (ports 3270 and 9270).
- The seat deleted `dist`, `.vinext`, `.wrangler` and `.next` in the review copy.
- No product file changed. Each mutant was reverted with `git checkout`.
