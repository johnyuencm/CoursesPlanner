---
reviewed_head_sha: b9322fa4995e5993f297bcdb4e632d23f2a9be98
---
# Issue 226 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/226` at `b9322fa` (branch `claude/226-loading-ssr`, base `af504f7`). This record is not the independent verification or review.

Commits:

- `fe41ae6` test(loading): move the loading delay on a test clock, not in real time (#226, N6)
- `7a4cb00` test(explore): tests 4-6 load the map code first, so each passes alone (#226, N6)
- `c5f98b2` fix(ui): send the loading text in the server HTML, shown after one delay (#226, N1, N6)
- `00cd7ac` docs(reviews): add the browser proof for #226
- `b9322fa` docs(reviews): make the #226 proof check the text, and run on base too

Product changes are in `components/ui.tsx` (`LOADING_DELAY` and `LoadingState`) and `app/globals.css` (the `.loading-state` rule, line 344). Two comments in `components/planner-board.tsx` and `components/explore-workspace.tsx` change one word each. This change does not touch the #224 lines (`components/roadmap-selector.tsx`, `app/globals.css` near line 181).

## The problems

Both problems come from the #212 review (`docs/reviews/2026-12-13-issue212-tech_lead-project_manager.md`).

- N1 (medium): the planner server HTML had an empty loading box: `<div class="empty-state loading-state" role="status"></div>`. The text came only at hydration + 300 ms. With slow JS, the user saw an empty box until then. With no JS, the box stayed empty.
- N6: the 300 ms value had two sources: `LOADING_DELAY` in `components/ui.tsx` and `300ms` in the `.loading-state` CSS rule. No test kept them equal. The loading tests used real waits of 150 ms and 350 ms. Explore tests 4 to 6 used the map code that test 1 loaded, so each one failed alone. #218 fixed tests 2 and 3 only.

## What changed

```mermaid
flowchart LR
  subgraph before["Before: base af504f7"]
    direction LR
    b1["First paint<br/>empty box, hidden"] --> b2["+300 ms<br/>empty box fades in"] --> b3["hydration + 300 ms<br/>text comes, status speaks"]
  end
  subgraph after["After: this change"]
    direction LR
    a1["First paint<br/>box with text, hidden"] --> a2["+300 ms<br/>text fades in"] --> a3["hydration + 300 ms<br/>status speaks"]
  end
```

A load that ends before the +300 ms step removes the box. Then nothing shows and nothing speaks, before and after this change (#212).

### N1: the loading text is in the server HTML

- `LoadingState` always renders the spinner, the heading and the detail text. So the server HTML has the text.
- The box fades in 300 ms after it gets its style. A load that ends first removes the box before its fade-in starts.
- A separate `<p class="sr-only" role="status">` in the box is in the page and empty at first (#140). It gets the text on the JS clock (`useSlowLoad`), as before.
- When the status says the text, the visible heading and detail get `aria-hidden="true"`. Before that, a screen reader can read them, also with no JS. After that, a screen reader does not hear the words twice.
- `useSlowLoad`, `SlowLoadContext` and the `shown` gate do not change. "Course map loaded." still comes only after the loading status said its text (#212).

The planner server HTML on the production runtime (`wrangler dev`, program `computer-science-mscs-sea-8b0d00dbda`). The SVG paths are left out.

```text
base af504f7:
<div class="empty-state loading-state" role="status"></div>

head:
<div class="empty-state loading-state" style="animation-delay:300ms"><svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-loader-circle lucide-loader-2 spin" aria-hidden="true">…</svg><h2>Loading the course map</h2><p>Reading the official catalog and the plan saved in this browser.</p><p class="sr-only" role="status"></p></div>
```

The head page has 4 status regions. All 4 are empty in the server HTML.

### N6: one source for the delay

```mermaid
flowchart TD
  D["LOADING_DELAY = 300<br/>components/ui.tsx"] --> T["useSlowLoad: window.setTimeout<br/>the status says the text"]
  D --> S["LoadingState: style animation-delay 300ms<br/>the box fades in"]
  C["app/globals.css .loading-state<br/>animation: fade-in var(--dur) linear both<br/>no delay of its own"] --> S
```

- `LoadingState` sets ``style={{ animationDelay: `${LOADING_DELAY}ms` }}`` on the box.
- The CSS rule has no delay of its own: `.loading-state { border: 0; animation: fade-in var(--dur) linear both; }`.
- The inline `animation-delay` longhand wins over the shorthand in the stylesheet. The reduced motion rule sets only `animation-duration`, so the delay stays.
- `tests/planner-page.test.ts` checks that the server HTML has `style="animation-delay:300ms"`. It also checks that no `.loading-state` CSS rule has a time value of its own. A second delay in the CSS fails the test (mutant M2).

### N6: the tests use a fake clock

- `tests/fake-dom.ts` has a new `createFakeClock()` with `setTimeout`, `clearTimeout`, `tick(ms)` and `pending`. It is opt-in: the fake window keeps real timers by default.
- The planner and Explore loaded-status tests put this clock on the fake window. `tick(299)`, `tick(1)` and `tick(300)` replace the real waits of 150 ms and 350 ms. The planner file had 5, and the Explore file had 6.
- The tests also check the box now. The text is in the box at once. Its fade-in delay is 300 ms. The content replaces it before the delay ends.

### N6: Explore tests 4 to 6 pass alone

Tests 4, 5 and 6 call `await loadMapCodeFirst(t)` (the #218 helper) before their view mounts.

## Commands and results

| Command | Exit | Result |
|---|---|---|
| base `af504f7`: `npm test` | 0 | 447 tests, 447 pass, 0 fail. `duration_ms` 11158 (wall 11.4 s) |
| head `b9322fa`: `npm test`, right after the base run | 0 | 447 tests, 447 pass, 0 fail. `duration_ms` 10385 (wall 10.6 s) |
| head: `npm run typecheck` | 0 | no error |
| head: `npm run build` | 0 | "Build complete." 5 warnings, the same 5 as on base: 3 `INEFFECTIVE_DYNAMIC_IMPORT` and 2 `MODULE_LEVEL_DIRECTIVE` |
| head: `npx tsx --test tests/planner-loaded-status.test.ts tests/explore-loaded-status.test.ts tests/planner-page.test.ts` | 0 | 29 tests, 29 pass |
| head: each of the 10 loaded-status tests alone (`--test-name-pattern`, one file at a time) | 0 (10 runs) | 1 pass each |
| head: the two loaded-status files, 5 runs | 0 (5 runs) | 10 tests, 10 pass each run, 1582 to 1684 ms. No React `act` warning |
| `npx wrangler dev --config dist/server/wrangler.json --port 3226 --ip 127.0.0.1` | - | head build on port 3226, base build on port 3227. Each was stopped after its runs |
| `node docs/reviews/2026-12-14-issue226-browser-proof.cjs http://127.0.0.1:3226` | 0 (3 runs) | 73, 72 and 73 checks. All pass |
| the same script on the base build (port 3227) | 1 | 67 of 73 pass. 6 fail, all N1 or N6 checks |

The test count stays at 447. The change makes the existing tests stronger and adds no new test.

`.next`, `dist/` and `.vinext/` were deleted after the runs.

### Red, then green

| Slice | Commit | Red | Green |
|---|---|---|---|
| 1: fake clock | `fe41ae6` | No red step. This slice changes only how the tests move time. | The two loaded-status files pass: 4 of 4 and 6 of 6. `npm test`: 447 of 447 |
| 2: Explore tests 4 to 6 alone | `7a4cb00` | Base, each test alone: 1 test, 0 pass. Test 4 fails at "the loading state does not show yet". Tests 5 and 6 fail at "the map lands". After slice 1, all 3 fail at "the map lands". | Each test alone: 1 pass. The whole file: 6 of 6 |
| 3: N1 and one source | `c5f98b2` | The new tests on the base product code: 29 tests, 25 pass, 4 fail (list below) | 29 of 29. Each of the 10 loaded-status tests alone passes. `npm test`: 447 of 447 |

The 4 red failures of slice 3:

- planner test 1: "the loading box has its text at once"
- planner test 2 and Explore test 4: "the loading text waits for the fade-in of its box at 300 ms, so it does not show yet (#226)"
- the planner HTML test: "the loading box fades in after 300 ms"

### Duration, base versus head

The two runs of each row ran one after the other on the same machine.

| Test file | Base | Head |
|---|---|---|
| `tests/planner-loaded-status.test.ts` (4 tests) | 2207 ms | 721 ms |
| `tests/explore-loaded-status.test.ts` (6 tests) | 3280 ms | 1529 ms |
| `tests/planner-page.test.ts` (19 tests) | 913 ms | 899 ms |
| `npm test` (447 tests) | 11158 ms | 10385 ms |

`npm test` runs the files in parallel, so the two loaded-status files do not set its total time. A first base run at the start of the session took 18276 ms, with a higher machine load.

## Mutation check

Each mutant changes the head product code. A script ran the three test files above and then restored the files with `git checkout`.

| Mutant | Exit | Result |
|---|---|---|
| M1: the delay moves back to the CSS (`linear 300ms both`), and the box has no inline style | 1 | 25 pass, 4 fail. 2 tests: "the loading box fades in after 300 ms". 2 tests: "the loading text waits for the fade-in of its box at 300 ms, so it does not show yet (#226)" |
| M2: a second delay in the CSS, and the inline style stays | 1 | 28 pass, 1 fail: the planner HTML test, "the box stays hidden until its fade-in starts" |
| M3: `LOADING_DELAY` is 200 | 1 | 23 pass, 6 fail: the 4 failures of M1. 2 more tests: "1 ms before the delay ends, still no status region speaks" |
| M4: the visible text never gets `aria-hidden` | 1 | 28 pass, 1 fail: "the status says the words, so a screen reader does not read the visible text again" |
| M5: the visible text comes only after the delay, as before #226 | 1 | 27 pass, 2 fail: "the loading box has its text at once", "the loading text is in the server HTML" |
| M6: the status says the text at once | 1 | 22 pass, 7 fail: "the loading text never comes into a status region", "the loading status region is in the box, empty, before its text comes (#140)" |

## Browser proof (Chromium, Playwright, production runtime)

`docs/reviews/2026-12-14-issue226-browser-proof.cjs` runs on vinext on `wrangler dev`. A script starts in the page before the page scripts. It records each loading box, its fade-in start, each change in a status region, the catalog requests and the frame opacity of the box. Node finds Playwright through `NODE_PATH=/usr/local/lib/node_modules_global`, which this cloud image sets.

| Flow | What it does | What it must show |
|---|---|---|
| server | Fetches the planner HTML | N1: the text is in the HTML. N6: the delay is an inline style. The status regions are empty (#140). |
| JS off | Loads the planner with JavaScript off | The box is hidden for 300 ms. Then the user sees the loading text. |
| fast load | Planner, and Explore first visit, with no added delay | Each box goes out before its fade-in starts. Nothing shows and nothing speaks (#212). |
| slow JS | Each script file takes 2 s more | The user sees the loading text before hydration, not an empty box. |
| slow catalog | The catalog answers 1.5 s later | The text shows after 300 ms. Only the loading status speaks. Then "Course map loaded." comes once. |
| retry | The first catalog request fails. Try again answers after 1 s. | One alert. After Try again, only the loading status speaks. Then the message comes once. |
| 4x CPU | DevTools CPU throttling, no added delay | The box shows only after its delay. The speech rule of #212 holds. |

Each flow runs at 1280 px and at 390 px.

### Results

| Build | Runs | Result |
|---|---|---|
| head: product code of `c5f98b2`, script of `b9322fa` | 3 | 73 of 73, 72 of 72, 73 of 73 pass (exit 0) |
| base: product code of `af504f7`, the same script | 1 | 67 of 73 pass, 6 fail (exit 1). Each fail is an N1 or N6 check. |

The check count changes by one between runs, because two checks are conditional. The 4x CPU "showed only after its delay" check runs only when a frame sample sees the box. The second speech check runs only when the status said the text.

The 6 fails on base:

```text
FAIL [server] planner HTML: the loading box has the delay as an inline style (<div class="empty-state loading-state" role="status"></div>)
FAIL [server] planner HTML: the loading box has the loading text
FAIL [desktop 1280px] planner with JS off: after the fade-in, the user sees the loading text (opacity 1, "")
FAIL [desktop 1280px] planner with slow JS (+2 s): the user saw the loading text before the scripts ran, not an empty box (text fully shown at never ms, hydration at 2122 ms)
FAIL [phone 390px] planner with JS off: after the fade-in, the user sees the loading text (opacity 1, "")
FAIL [phone 390px] planner with slow JS (+2 s): the user saw the loading text before the scripts ran, not an empty box (text fully shown at never ms, hydration at 2114 ms)

67 of 73 checks pass.
```

All #140 and #212 checks pass on base and on head: the fast load, the speech rules, the slow catalog and the retry.

The first run on base found a gap in the script: the slow JS check read only the box opacity. So it passed on base with an empty box. Commit `b9322fa` makes the check wait for a frame with the loading heading in the box. It also lets the status checks match the box itself, which was the status region before #226.

Head output (run 1):

```text
PASS [server] planner HTML: the loading box has the delay as an inline style (<div class="empty-state loading-state" style="animation-delay:300ms"><svg xmlns=)
PASS [server] planner HTML: the loading box has the loading text
PASS [server] planner HTML: the loading box has a status region, and it is empty, so it is silent (#140) (this browser.</p><p class="sr-only" role="status"></p></div>)
PASS [server] planner HTML: no status region speaks
PASS [server] planner HTML: the box is not in a hidden part that only a script can show
PASS [desktop 1280px] planner with JS off: the server HTML has the loading box, and it can show ({"now":735,"opacity":1,"name":"fade-in","delay":300,"fill":"both","start":64.82299999970564,"canShow":true,"top":160,"height":240,"screen":800,"text":"Loading the course map Reading the official catalog and the plan saved in this browser."})
PASS [desktop 1280px] planner with JS off: the box fades in after the delay, and stays hidden until then (fade-in, delay 300 ms, fill both)
PASS [desktop 1280px] planner with JS off: before the delay ends, the box is hidden (239 samples, most opacity 0)
PASS [desktop 1280px] planner with JS off: after the fade-in, the user sees the loading text (opacity 1, "Loading the course map Reading the official catalog and the ")
PASS [desktop 1280px] planner with JS off: the loading text is in the first screen (top 160 px of 800 px)
PASS [desktop 1280px] planner fast load: each box went out before its fade-in could show it, so nothing showed (box life [168] ms, fade-in ran [0] ms before the box went out (peak opacity [0]), most opacity in a frame 0, landed 75 ms after the clock start)
PASS [desktop 1280px] planner fast load: the status did not say the loading text, and the page said "Course map loaded." nothing ([])
PASS [desktop 1280px] planner fast load: the status did not say the loading text, and the page did not say "Course map loaded."
PASS [desktop 1280px] planner with slow JS (+2 s): the loading box showed only after its delay (317 ms after the fade-in clock of the box started)
PASS [desktop 1280px] planner with slow JS (+2 s): the user saw the loading text before the scripts ran, not an empty box (text fully shown at 595 ms, hydration at 2130 ms)
PASS [desktop 1280px] planner with slow JS (+2 s): the status did not say the loading text, and the page said "Course map loaded." nothing ([])
PASS [desktop 1280px] planner slow catalog (+1.5 s): while it loads, only the loading state speaks (#140) (["Loading the course map. Reading the official catalog and the"])
PASS [desktop 1280px] planner slow catalog (+1.5 s): after the status speaks, the visible text outside it is hidden from a screen reader, so it does not hear the words twice (["true","true"])
PASS [desktop 1280px] planner slow catalog (+1.5 s): the loading box showed only after its delay (317 ms after the fade-in clock of the box started)
PASS [desktop 1280px] planner slow catalog (+1.5 s): the user saw the loading text before the view landed (text fully shown at 608 ms, landed at 1708 ms)
PASS [desktop 1280px] planner slow catalog (+1.5 s): the status said the loading text, then the page said "Course map loaded." once ([[465,"loading","Loading the course map. Reading the offi"],[1708,"sr-only","Course map loaded."]])
PASS [desktop 1280px] planner slow catalog (+1.5 s): the status said the loading text after the delay on the JS clock (299 ms after the clock start)
PASS [desktop 1280px] planner slow catalog (+1.5 s): the status said the loading text
PASS [desktop 1280px] planner retry: after the load fails, the failure card is the one alert, and no status speaks ([["The course catalog did not loadCheck your connection, or try later. Try again"],[]])
PASS [desktop 1280px] planner retry: after Try again, only the loading state speaks (#140) (["Loading the course map. Reading the official catalog and the"])
PASS [desktop 1280px] planner retry: the page said "Course map loaded." once ([["sr-only","Course map loaded."]])
PASS [desktop 1280px] explore first visit: each box went out before its fade-in could show it, so nothing showed (box life [301] ms, fade-in ran [0] ms before the box went out (peak opacity [0]), most opacity in a frame 0, landed 308 ms after the clock start)
PASS [desktop 1280px] explore first visit: the status did not say the loading text, and the page said "Course map loaded." nothing ([[241,"roadmap-selector-status","Select a university to browse its ready "]])
PASS [desktop 1280px] explore first visit: the status did not say the loading text, and the page did not say "Course map loaded."
PASS [desktop 1280px] explore slow catalog (+1.5 s): while it loads, only the loading state speaks (#140) (["Loading the course map. Reading the official catalog and the"])
PASS [desktop 1280px] explore slow catalog (+1.5 s): after the status speaks, the visible text outside it is hidden from a screen reader, so it does not hear the words twice (["true","true"])
PASS [desktop 1280px] explore slow catalog (+1.5 s): the loading box showed only after its delay (317 ms after the fade-in clock of the box started)
PASS [desktop 1280px] explore slow catalog (+1.5 s): the user saw the loading text before the view landed (text fully shown at 1004 ms, landed at 1731 ms)
PASS [desktop 1280px] explore slow catalog (+1.5 s): the status said the loading text, then the page said "Course map loaded." once ([[200,"roadmap-selector-status","Select a university to browse its ready "],[457,"loading","Loading the course map. Reading the offi"],[1769,"sr-only","Course map loaded."]])
PASS [desktop 1280px] explore slow catalog (+1.5 s): the status said the loading text after the delay on the JS clock (308 ms after the clock start)
PASS [desktop 1280px] explore slow catalog (+1.5 s): the status said the loading text
PASS [desktop 1280px] planner at 4x CPU: the status did not say the loading text, and the page said "Course map loaded." nothing ([])
PASS [desktop 1280px] explore first visit at 4x CPU: the loading box showed only after its delay (489 ms after the fade-in clock of the box started)
PASS [desktop 1280px] explore first visit at 4x CPU: the status did not say the loading text, and the page said "Course map loaded." nothing ([[725,"roadmap-selector-status","Select a university to browse its ready "]])
PASS [phone 390px] planner with JS off: the server HTML has the loading box, and it can show ({"now":708.5,"opacity":1,"name":"fade-in","delay":300,"fill":"both","start":37.49900000002526,"canShow":true,"top":318,"height":240,"screen":844,"text":"Loading the course map Reading the official catalog and the plan saved in this browser."})
PASS [phone 390px] planner with JS off: the box fades in after the delay, and stays hidden until then (fade-in, delay 300 ms, fill both)
PASS [phone 390px] planner with JS off: before the delay ends, the box is hidden (240 samples, most opacity 0)
PASS [phone 390px] planner with JS off: after the fade-in, the user sees the loading text (opacity 1, "Loading the course map Reading the official catalog and the ")
PASS [phone 390px] planner with JS off: the loading text is in the first screen (top 318 px of 844 px)
PASS [phone 390px] planner fast load: each box went out before its fade-in could show it, so nothing showed (box life [147] ms, fade-in ran [0] ms before the box went out (peak opacity [0]), most opacity in a frame 0, landed 46 ms after the clock start)
PASS [phone 390px] planner fast load: the status did not say the loading text, and the page said "Course map loaded." nothing ([])
PASS [phone 390px] planner fast load: the status did not say the loading text, and the page did not say "Course map loaded."
PASS [phone 390px] planner with slow JS (+2 s): the loading box showed only after its delay (317 ms after the fade-in clock of the box started)
PASS [phone 390px] planner with slow JS (+2 s): the user saw the loading text before the scripts ran, not an empty box (text fully shown at 588 ms, hydration at 2131 ms)
PASS [phone 390px] planner with slow JS (+2 s): the status did not say the loading text, and the page said "Course map loaded." nothing ([])
PASS [phone 390px] planner slow catalog (+1.5 s): while it loads, only the loading state speaks (#140) (["Loading the course map. Reading the official catalog and the"])
PASS [phone 390px] planner slow catalog (+1.5 s): after the status speaks, the visible text outside it is hidden from a screen reader, so it does not hear the words twice (["true","true"])
PASS [phone 390px] planner slow catalog (+1.5 s): the loading box showed only after its delay (317 ms after the fade-in clock of the box started)
PASS [phone 390px] planner slow catalog (+1.5 s): the user saw the loading text before the view landed (text fully shown at 589 ms, landed at 1680 ms)
PASS [phone 390px] planner slow catalog (+1.5 s): the status said the loading text, then the page said "Course map loaded." once ([[435,"loading","Loading the course map. Reading the offi"],[1680,"sr-only","Course map loaded."]])
PASS [phone 390px] planner slow catalog (+1.5 s): the status said the loading text after the delay on the JS clock (299 ms after the clock start)
PASS [phone 390px] planner slow catalog (+1.5 s): the status said the loading text
PASS [phone 390px] planner retry: after the load fails, the failure card is the one alert, and no status speaks ([["The course catalog did not loadCheck your connection, or try later. Try again"],[]])
PASS [phone 390px] planner retry: after Try again, only the loading state speaks (#140) (["Loading the course map. Reading the official catalog and the"])
PASS [phone 390px] planner retry: the page said "Course map loaded." once ([["sr-only","Course map loaded."]])
PASS [phone 390px] explore first visit: each box went out before its fade-in could show it, so nothing showed (box life [301] ms, fade-in ran [0] ms before the box went out (peak opacity [0]), most opacity in a frame 0, landed 308 ms after the clock start)
PASS [phone 390px] explore first visit: the status did not say the loading text, and the page said "Course map loaded." nothing ([[167,"roadmap-selector-status","Select a university to browse its ready "]])
PASS [phone 390px] explore first visit: the status did not say the loading text, and the page did not say "Course map loaded."
PASS [phone 390px] explore slow catalog (+1.5 s): while it loads, only the loading state speaks (#140) (["Loading the course map. Reading the official catalog and the"])
PASS [phone 390px] explore slow catalog (+1.5 s): after the status speaks, the visible text outside it is hidden from a screen reader, so it does not hear the words twice (["true","true"])
PASS [phone 390px] explore slow catalog (+1.5 s): the loading box showed only after its delay (317 ms after the fade-in clock of the box started)
PASS [phone 390px] explore slow catalog (+1.5 s): the user saw the loading text before the view landed (text fully shown at 967 ms, landed at 1700 ms)
PASS [phone 390px] explore slow catalog (+1.5 s): the status said the loading text, then the page said "Course map loaded." once ([[151,"roadmap-selector-status","Select a university to browse its ready "],[422,"loading","Loading the course map. Reading the offi"],[1730,"sr-only","Course map loaded."]])
PASS [phone 390px] explore slow catalog (+1.5 s): the status said the loading text after the delay on the JS clock (309 ms after the clock start)
PASS [phone 390px] explore slow catalog (+1.5 s): the status said the loading text
PASS [phone 390px] planner at 4x CPU: the status did not say the loading text, and the page said "Course map loaded." nothing ([])
PASS [phone 390px] explore first visit at 4x CPU: the loading box showed only after its delay (600 ms after the fade-in clock of the box started)
PASS [phone 390px] explore first visit at 4x CPU: the status did not say the loading text, and the page said "Course map loaded." nothing ([[829,"roadmap-selector-status","Select a university to browse its ready "]])

Notes:
[desktop 1280px] planner with JS off: fade-in started at 65 ms, first visible sample 317 ms after that, 641 styled samples, 1 before the stylesheet
[desktop 1280px] planner fast load: box life [168] ms, fade-in ran [0] ms before the box went out (peak opacity [0]), most opacity in a frame 0, landed 75 ms after the clock start
[desktop 1280px] planner with slow JS (+2 s): box came at 49 ms, fade-in started at 60 ms, box first visible at 378 ms, text fully shown at 595 ms, hydration at 2130 ms, landed at 2186 ms
[desktop 1280px] explore first visit: box life [301] ms, fade-in ran [0] ms before the box went out (peak opacity [0]), most opacity in a frame 0, landed 308 ms after the clock start
[desktop 1280px] planner at 4x CPU: box life [479] ms, fade-in ran [93] ms before the box went out (peak opacity [0.42]), most opacity in a frame 0, landed 195 ms after the clock start
[desktop 1280px] explore first visit at 4x CPU: box life [686] ms, fade-in ran [374] ms before the box went out (peak opacity [1]), most opacity in a frame 0.682, landed 756 ms after the clock start
[phone 390px] planner with JS off: fade-in started at 37 ms, first visible sample 319 ms after that, 607 styled samples, 1 before the stylesheet
[phone 390px] planner fast load: box life [147] ms, fade-in ran [0] ms before the box went out (peak opacity [0]), most opacity in a frame 0, landed 46 ms after the clock start
[phone 390px] planner with slow JS (+2 s): box came at 41 ms, fade-in started at 54 ms, box first visible at 371 ms, text fully shown at 588 ms, hydration at 2131 ms, landed at 2172 ms
[phone 390px] explore first visit: box life [301] ms, fade-in ran [0] ms before the box went out (peak opacity [0]), most opacity in a frame 0, landed 308 ms after the clock start
[phone 390px] planner at 4x CPU: box life [458] ms, fade-in ran [77] ms before the box went out (peak opacity [0.35]), most opacity in a frame 0, landed 200 ms after the clock start
[phone 390px] explore first visit at 4x CPU: box life [897] ms, fade-in ran [578] ms before the box went out (peak opacity [1]), most opacity in a frame 1, landed 956 ms after the clock start

73 of 73 checks pass.
```

### Timing, base versus head

Each cell gives desktop / phone. The times are from the proof notes and checks.

| Flow | Base | Head |
|---|---|---|
| JS off: first visible sample after the fade-in starts | 317 / 317 ms, the box is empty | 317 / 319 ms, the text shows |
| planner fast load: box life; fade-in time before the box went out | 137 / 127 ms; 0 / 0 ms | 168 / 147 ms; 0 / 0 ms |
| Explore first visit: box life; fade-in time before the box went out | 302 / 301 ms; 0 / 0 ms | 301 / 301 ms; 0 / 0 ms |
| slow JS: text fully shown; hydration | never / never; 2122 / 2114 ms | 595 / 588 ms; 2130 / 2131 ms |
| planner slow catalog: text fully shown; view landed | 585 / 583 ms; 1689 / 1678 ms | 608 / 589 ms; 1708 / 1680 ms |
| planner slow catalog: status spoke, after the first catalog request | 299 / 300 ms | 299 / 299 ms |

## Behavior at 4x CPU (for the review panel)

At 4x CPU, long tasks hold the JS timer. The CSS fade-in does not wait for them. So the box can fade in before the content lands, also on base. The proof estimates the opacity from the animation clock: fade-in time / 220 ms. A frame sample cannot see it, because long tasks hold the frames too.

| Flow (desktop / phone) | Base, 2 runs | Head, 3 runs |
|---|---|---|
| planner at 4x CPU: fade-in time (estimated peak opacity) | 20 to 176 ms (0.09 to 0.8) | 47 to 106 ms (0.21 to 0.48) |
| Explore first visit at 4x CPU: fade-in time (estimated peak opacity) | 177 to 362 ms (0.8 to 1) | 206 to 578 ms (0.94 to 1) |

The box shows for about the same time on base and on head. The change is what it holds:

- Base: an empty box fades in, and then the content replaces it.
- Head: the box fades in with the loading text, and then the content replaces it.

In both, the status does not speak, because the JS timer does not fire before the content lands. The text shows only after 300 ms of real waiting, so it follows the rule of #212. The review panel can decide if this is the wanted behavior.

## What this run did not check

- No test with a real screen reader (NVDA with Firefox, VoiceOver with Safari). This Linux container has neither. The proof records DOM changes in status regions.
- The browser proof uses Chromium only.
- With JS off, the user sees the text, and a screen reader can read it. No status speaks, because no script runs.
- With slow JS, the status speaks only when the catalog takes 300 ms or more after hydration. This is the same as on base.
- When a box mounts again, its fade-in starts again. This is older than this change (#212). Two cases:
  - Explore: the fallback box goes out, and the map shows its own loading box.
  - Try again: the status speaks at once, because `slow` stays true. The new box shows its text 300 ms after the click.
- Some real waits stay in the tests. They wait for React's own scheduler outside `act`, or for the module loader, not for the delay:
  - planner test 4 waits 100 ms.
  - Explore tests 5 and 6 wait 200 ms each.
  - `landMap()` polls each 5 ms until the map code loads.
- The `insertBefore` patch and the `IS_REACT_ACT_ENVIRONMENT` switch in the "same render" tests stay. They catch a status text that comes and goes in one task.
