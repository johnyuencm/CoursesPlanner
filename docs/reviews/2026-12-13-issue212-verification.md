---
reviewed_head_sha: 46abc55172e6753a0fcc3a60cbea91a939fe8dd1
---
# Issue 212 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/212-loading-delay` at `ba2fa95` (branch `claude/212-loading-delay`, base `bc4ce64`). This record is not the independent verification or review. The fix round at the end ran at `46abc55`.

## What changed

The loading state ("Loading the course map") shows only when the wait lasts 300 ms. A load that ends first shows and says nothing until the board or the map lands.

- `components/ui.tsx`: `useSlowLoad(waiting)` is the clock for one wait. It returns `slow` (300 ms passed, so a loading state shows its text) and `shown` (a loading state showed its text). `LoadingState` renders its status region empty and silent until `slow` is true. Then it sets `shown`.
- `components/planner-board.tsx` and `components/explore-workspace.tsx`: each view owns one clock and gives it to its loading states through `SlowLoadContext`. A loading state that mounts again (Try again, or the Explore fallback and then the map's own) reads the view clock. So it does not wait again.
- Each view says "Course map loaded." only when the content lands and `shown` is true (#153, #211). With no loading text, the message is noise.
- The server render and the hydration render the empty region. So the server HTML and the first client render are the same.
- `components/course-graph.tsx` is the same as on master.

```mermaid
stateDiagram-v2
  direction LR
  state "Quiet: region empty, nothing speaks" as Quiet
  state "Shown: loading text speaks, shown = true" as Shown
  state "Failed: the failure alert speaks" as Failed
  state "Landed, silent" as Silent
  state "Landed: region says Course map loaded." as Said
  [*] --> Quiet: view mounts and waits
  Quiet --> Silent: content lands before 300 ms
  Quiet --> Silent: end of delay and content in one render
  Quiet --> Shown: 300 ms pass
  Quiet --> Failed: request fails
  Failed --> Shown: Try again after 300 ms (no new wait)
  Shown --> Said: content lands
  [*] --> Silent: view mounts with the content
```

## Why the rule reads `shown`, not `slow`

Two timing facts make `slow` alone wrong. The unit tests 5 and 6 of `tests/explore-loaded-status.test.ts` and test 4 of `tests/planner-loaded-status.test.ts` cover them.

1. React shows a Suspense child that waited for its code no earlier than 300 ms after its fallback (`FALLBACK_THROTTLE_MS = 300` in `react-dom`). So the first Explore visit lands at about 300 ms, the same time as the delay. The delay can end in the task just after the map lands. With `slow`, the view then said "Course map loaded." with no loading text.
2. On a slow CPU, a long task can hold the delay timer past its time (418 to 468 ms at 4x CPU). When it fires, the content can be ready too. React then renders the end of the delay and the content in one render. The content replaces the loading state, so its text never shows. With `slow`, the view said "Course map loaded." (6 of 6 runs at 4x before the fix).

With `shown`, neither case speaks, in either timer order. A first fix (`df3f886`) told the view in a layout effect. The `shown` rule made it unnecessary, so `ba2fa95` reverts it.

## Commands and results

| Command | Exit | Result |
|---|---|---|
| `npm ci` | 0 | dependencies installed in the worktree |
| `npm run typecheck` | 0 | no error (base `bc4ce64`: 0) |
| `npm test` | 0 | 443 pass, 0 fail, 13 s (base `bc4ce64`: 437 pass, 0 fail) |
| `npm run build` | 0 | "Build complete.", 11 s (base: 0). Then `dist/` and `.vinext/` deleted. |
| the four touched test files on the base `ui.tsx`, `planner-board.tsx`, `explore-workspace.tsx` | 1 | red: 19 pass, 11 fail of 30 |
| `npx wrangler dev --config dist/server/wrangler.json --port 3212 --ip 127.0.0.1` | - | production build served on port 3212. Stopped by the process ids of its tree after the runs. |
| `node docs/reviews/2026-12-13-issue212-live-proof.cjs http://127.0.0.1:3212` | 0 | 80 PASS, 0 FAIL (two runs) |
| the same proof against a build of base `bc4ce64` on port 3212 | 1 | 54 PASS, 30 FAIL |

The base fails because its loading text is there at once: in the server HTML on the planner, and at mount on Explore. Its fast loads say "Loading the course map" and then "Course map loaded.".

## Red runs

| Test | Code | Result |
|---|---|---|
| planner test 4, one render (`8f96a18`) | rule `catalog && slow` | fail: one region speaks (`1 !== 0`), and the loading text never came into the page |
| Explore test 6, one render (`abbc33d`) | rule `landed && slow` | fail: actual `'Course map loaded.'`, expected `''` |
| Explore test 5, delay ends just after the map (`df3f886`) | rule `landed && slow`, passive `onLanded` | fail 3 of 3: actual `'Course map loaded.'` |

## Mutation checks on the final code

| Mutant | Tests that fail |
|---|---|
| M0: Explore without `SlowLoadContext.Provider` | Explore 1, 2, 3 |
| M1: planner without `SlowLoadContext.Provider` | planner 1, 3 |
| M2: planner rule `catalog && "Course map loaded."` | planner 1, 2, 4 |
| M3: loading text always (`{true && ...}`) | 10 tests in the planner, Explore and SSR files |
| M4: Explore rule `landed && "Course map loaded."` | Explore 1, 4, 5, 6 |
| M5: Explore rule `landed && load.slow` | Explore 5, 6 |
| M6: planner rule `catalog && load.slow` | planner 4 |
| M7: no `setShown` effect in `LoadingState` | the five slow-path tests (Explore 1, 2, 3, planner 1, 3) |

## Live proof (production runtime, Chromium, Playwright)

The proof runs each flow at 1280 x 800 and 390 x 844, program `computer-science-mscs-sea-8b0d00dbda`. A `MutationObserver` logs each DOM change in a status region and each time the loading text comes or goes. `page.route` delays or fails `/api/catalog`, or holds the map code. Chrome DevTools CPU throttling gives the 4x flows.

| Flow | Head (`ba2fa95`) | Base (`bc4ce64`) |
|---|---|---|
| planner fast load | lands at 44 to 67 ms, silent | loading text at once, then the message |
| planner slow load (catalog +1.5 s) | text after 300 ms, box height kept, message once | text at once |
| planner retry | text at once after Try again, message once | pass |
| Explore first visit | lands at 301 to 303 ms, fast path, silent | slow path, text at 0 ms |
| Explore slow load (catalog +1.5 s) | text after 300 ms, message once | text at 0 ms |
| from Plan, map code only | lands at 296 to 297 ms, silent | slow path, text at 0 ms |
| from Plan, map code +1 s | text after 300 ms, message once | text at 0 ms |
| back on Explore | lands at 0 ms, silent | pass |
| Explore retry | text at once after Try again, message once | pass |
| planner at 4x CPU | lands at 214 to 252 ms, no text, silent | text before hydration |
| Explore first visit at 4x CPU | lands at 627 to 671 ms, no text, silent | text at 0 ms, lands at 594 to 740 ms |

A separate probe on the head build logged the timers. At 1x CPU (12 first visits), all were silent. The map came into the DOM at 300.4 to 301.5 ms, and the first frame came at a median of 327.6 ms. At 4x CPU (6 first visits), all were silent. The delay timer fired at 418 to 468 ms with the box empty, and the map came at 614 to 671 ms.

## Risks and limits

- On a slow CPU (4x), the first Explore visit shows no loading text. The faint empty box fades in at 300 ms (`globals.css`), and the map comes at about 0.6 to 0.7 s. The base showed the spinner and the text. This stays under 1 s, where most guidance asks for no progress signal. To force the text there (for example with `flushSync`) would flash it on a 1x first visit, which lands at about 300 ms.
- Only Chromium was measured. Firefox and WebKit are not installed in this environment. The `shown` rule does not depend on the timer order, and tests 5 and 6 cover both orders.
- No real screen reader was used. The proof checks the DOM changes in status regions, which a screen reader reads.
- The delay timer runs on the main thread, so long tasks make it late. The rule stays correct, but "300 ms" is a lower limit.
- Unchanged from base: the planner heading text says "while the catalog loads" during the quiet 300 ms (not a live region). A loading box that mounts again starts its CSS fade-in again.
- After a failure, the clock has run, so Try again shows the loading text at once. This is the intended result, and tests cover it.

## Fix round (TL+PM nits)

The TL+PM panel gave PASS-WITH-NITS at `bfd6487` (`docs/reviews/2026-12-13-issue212-tech_lead-project_manager.md`). This round fixes N3, N4 and N5. It also adds an assertion for mutant MA. The coordinator files N1, N6 and N7 as follow-ups, so this round does not change them. The checks in this section ran at `46abc55`.

| Nit | Change | Commit |
|---|---|---|
| N3: the own clock of `LoadingState` is dead and has no test | Remove it. The context default (`slow: false`) is now the only path with no provider. | `7cd8781` |
| N4: the timer comment claims too much | The comment now says that the timer can fire just before the commit that ends the wait. Then the `shown` gate keeps the status correct. | `d40a07c` |
| N5: `slow` and `shown` never go back to false | The doc comment now says "One wait per mount". | `9b1a49a` |
| MA: only a stray timer after the test end caught a missing `clearTimeout` | Planner test 2 records the window timers. It checks that the board stops the delay timer when the board lands. | `46abc55` |

### Why N3 uses a context default and not a throw

- Each `LoadingState` in the app renders under a view clock: the planner board, and the Explore fallback and map (`CatalogState` in `course-graph.tsx`).
- Two tests render `CourseGraph` with no view: `tests/explore-page.test.ts` (server HTML) and `tests/catalog-retry-focus.test.ts` (Try again on the client). A throw would break both tests.
- `tests/explore-page.test.ts` compares the HTML of the map alone with the Explore fallback. So it pins the default: with `slow: true`, that test fails.
- With no view clock, the loading state now stays empty. Before, it used its own 300 ms clock. No app path and no test reads that difference.

### Mutants for this round

Each mutant ran on the six touched test files (`explore-page`, `catalog-retry-focus`, `planner-loaded-status`, `explore-loaded-status`, `planner-page`, `planner-load-focus`), except MA, MD and MB, which ran on planner test 2. `git checkout -- components` restored each mutant.

| Mutant | Tests that fail |
|---|---|
| N3a: context default `slow: true` | `explore-page` (the #149 heading test) |
| N3b: Explore without `SlowLoadContext.Provider` (the fallback and the map read the default) | Explore 1, 2, 3. Explore 4, 5, 6 then fail at "the map lands", because they need test 1 to load the map code (N6). |
| N3c: planner without `SlowLoadContext.Provider` | planner 1, 3 |
| MA: no `clearTimeout` in the cleanup | planner 2, at the new assertion |
| MD: effect deps `[]` in place of `[waiting]` | planner 2, at the new assertion |
| MB: `useEffect` in place of `useLayoutEffect` | none. The `shown` gate keeps the result correct, as the TL+PM record says. |

The timer record keeps only the first window timer. That timer is the loading delay. A link (`next/link`) sets a 1 ms idle timer after the board lands, so a check on all timers could fail by chance.

### Commands and results (fix round)

| Command | Exit | Result |
|---|---|---|
| six touched test files, before and after N3 | 0 | 36 pass, 0 fail |
| `tests/planner-loaded-status.test.ts`, 3 runs | 0 | 4 pass, 0 fail in each run |
| `npm run typecheck` | 0 | no errors |
| `npm test` | 0 | 443 pass, 0 fail, 14 s. Same count as `ba2fa95`: the timer check is a new assertion in an existing test. |
| `npm run build` | 0 | 12 s. Same warnings as at `ba2fa95`: 2 environment warnings, 3 dynamic-import notes. |

`dist/` and `.vinext/` were deleted after the live proof.

### Live proof (fix round)

The proof ran on a fresh head build at `46abc55`, with `wrangler dev` on port 3212. Two runs gave 80 PASS, 0 FAIL each, the same as at `ba2fa95`. The server was stopped by the process ids of its tree.

| Flow | `46abc55` (2 runs, 1280 px and 390 px) |
|---|---|
| planner fast load | lands at 52 to 93 ms, silent |
| Explore first visit | lands at 301 to 302 ms, fast path, silent |
| from Plan, map code only | lands at 292 to 296 ms, silent |
| back on Explore | lands at -1 to 0 ms, silent |
| planner at 4x CPU | lands at 215 to 239 ms, no text, silent |
| Explore first visit at 4x CPU | lands at 608 to 684 ms, no text, silent |
| slow loads and retries | text after 300 ms (at once after Try again), then "Course map loaded." once |

### Not done in this round

- N1 (the planner server HTML has no loading text), N6 (test time and test patches that depend on React) and N7 (a fast Try again gives two messages): the coordinator files them as follow-ups.
- MB survives. The layout effect only makes the time for a stray timer shorter.
