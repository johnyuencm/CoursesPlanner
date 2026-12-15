---
reviewed_head_sha: cd9a4c436c3ebbee2d587c611e1194fa87b6a87c
---
# Issue 238 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/238` (branch `claude/238-loading-heading`, base `3420ed9`). The product code is at `73f306b`. Commit `cd9a4c4` changes only the proof script. This record is not the independent verification or review.

Commits:

- `a977d0c` test(planner): pick the loading delay timer by its delay (#238 F2)
- `b108c3f` fix(ui): keep the loading heading readable while the box shows (#238 U1)
- `ae99a73` fix(ui): tell users with no JavaScript why the map does not load (#238 U2)
- `a4a117c` docs(reviews): add the #238 live proof
- `73f306b` fix(ui): a new loading box of the same wait does not replay the fade-in (#238 U3)
- `cd9a4c4` docs(reviews): compare the 4x CPU flash on two builds in the #238 proof

The product change is only in `components/ui.tsx` (`useSlowLoad`, `SlowLoadContext` and `LoadingState`). The test changes are in `tests/planner-loaded-status.test.ts`, `tests/explore-loaded-status.test.ts` and `tests/planner-page.test.ts`. `app/globals.css` does not change.

## The problems

The items come from the #226 review panel (issue #238) and from one past-commit review comment on the issue.

- U1 (medium, WCAG 1.3.1): when the status spoke, the visible heading and detail got `aria-hidden="true"`. So while the box showed, the heading was not in the heading list. A screen reader user who pressed H found no loading heading.
- U2 (low): with JS off, the box said "Loading the course map" for ever. No text said why.
- U3 (low): at 4x CPU, Explore showed a faint loading box. The issue comment adds a second fault: a new loading box replays the fade-in. On Explore, the box of the map code fallback goes, and `CatalogState` mounts a new box. The text goes to opacity 0 and fades in again. After Try again, the status speaks at once, but the box shows only after 300 ms.
- F2 (low): `tests/planner-loaded-status.test.ts:99` took the first pending timer as the loading delay.

U4 (the Explore CLS) is not in this issue. #162 tracks it.

## What changed

### U1: the heading stays in the accessibility tree

```mermaid
flowchart LR
  subgraph before["Before: base 3420ed9, after the status speaks"]
    direction TB
    b1["h2 'Loading the course map'<br/>aria-hidden: not in the heading list"]
    b2["p detail<br/>aria-hidden"]
    b3["status: heading + detail"]
  end
  subgraph after["After: head, after the status speaks"]
    direction TB
    a1["h2 'Loading the course map'<br/>in the heading list"]
    a2["p detail<br/>aria-hidden"]
    a3["status: detail only"]
  end
```

- The `<h2>` never gets `aria-hidden`.
- The status says only the detail: "Reading the official catalog and the plan saved in this browser." Before, it said the heading and the detail.
- When the status says the detail, the visible detail gets `aria-hidden="true"`. So a screen reader can reach the heading once and the detail once.
- The time when the status speaks does not change. It is still 300 ms after the wait starts (`useSlowLoad`).

### U2: a noscript line in the loading box

The planner server HTML of the box on the production runtime. The SVG is left out.

```html
<h2>Loading the course map</h2><p>Reading the official catalog and the plan saved in this browser.</p><noscript><p>The course map needs JavaScript. Turn on JavaScript, or use the <a class="text-link" href="/northeastern/computer-science-mscs-sea-8b0d00dbda/courses">course index</a>.</p></noscript><p class="sr-only" role="status"></p></div>
```

- The link goes to the course index of the program (`useRoutes().courses`). The course index is server HTML, so it works with no JS.
- The line names "the course map", as the loading heading does. The same box shows on Explore.
- With JS on, the browser does not show `<noscript>` content, and React does not render it on the client.
- Only the planner has the box in its server HTML. The Explore view renders on the client, so its server HTML has no box. Its static text already links to the course index.

### U3: one fade-in for each wait

```mermaid
flowchart LR
  subgraph before["Before: base 3420ed9"]
    direction LR
    b1["Box 1 mounts<br/>fade-in starts at S1"] --> b2["S1 + 300 ms<br/>box 1 shows"] --> b3["Box 2 mounts<br/>opacity 0"] --> b4["S2 + 300 ms<br/>box 2 fades in again"]
  end
  subgraph after["After: head"]
    direction LR
    a1["Box 1 mounts<br/>fade-in starts at S1"] --> a2["S1 + 300 ms<br/>box 1 shows"] --> a3["Box 2 mounts<br/>startTime = S1"] --> a4["Box 2 continues<br/>no second delay"]
  end
```

- `useSlowLoad` keeps `fade`: the start time of the fade-in animation of the first box of the wait.
- When a box goes, its layout effect cleanup stores the start time of its animation, if none is stored. React runs this cleanup before it removes the box, so the animation is still there.
- A new box of the same wait sets the `startTime` of its animation to the stored start time. So it continues the fade-in. It does not wait for the delay again.
- The first box keeps the start time that the browser gives it. So a fast load still shows nothing (#212).
- After Try again, the wait is past its delay. So the new box shows at once, when its status speaks.
- The start time stays for the whole mount, as `slow` does. No view waits twice in one mount. A `shortcut:` comment in `useSlowLoad` records this limit.
- The test DOM (`tests/fake-dom.ts`) has no Web Animations API, so this code does nothing there. The live proof checks U3 in Chromium.

The issue comment proposed another fix: "skip the animation delay when the view clock is already `slow` at mount". With that fix, a box that comes during the fade-in jumps to full opacity. A box that comes before the delay ends starts a new delay. With one start time, all boxes of one wait use one fade-in.

### F2: the test picks the timer by its delay

The test now takes the pending timer that is due at 300 ms: `[...clock.pending].find(([, timer]) => timer.at === 300)`. Another timer, such as the short timer of a link, cannot take its place.

## Commands and results

| Command | Exit | Result |
|---|---|---|
| base `3420ed9`: `npm test` | 0 | 451 tests, 451 pass, 0 fail. `duration_ms` 16983 (wall 17.2 s) |
| base: `npm run typecheck` | 0 | no error |
| base: `npm run build` | 0 | "Build complete." in 18.6 s. 5 warnings: 3 `INEFFECTIVE_DYNAMIC_IMPORT`, 2 `MODULE_LEVEL_DIRECTIVE` |
| head `73f306b`: `npm test` | 0 | 452 tests, 452 pass, 0 fail. `duration_ms` 11578 (wall 11.8 s) |
| head `73f306b`: `npm run typecheck` | 0 | no error |
| head `73f306b`: `npm run build` | 0 | "Build complete." in 10.8 s. The same 5 warnings as on base |
| head `cd9a4c4`: `npm test` and `npm run typecheck` | 0 and 0 | 452 tests, 452 pass. `duration_ms` 14540. No type error |
| head `cd9a4c4`: `npx tsx --test` on each of the 3 changed test files | 0 (3 runs) | `planner-loaded-status` 4 of 4, `explore-loaded-status` 8 of 8, `planner-page` 20 of 20 |
| `npx wrangler dev --config dist/server/wrangler.json --port 3238 --ip 127.0.0.1` | - | The head build on port 3238. A copy of the base build ran on port 3237. Both were stopped after the runs |
| `node docs/reviews/2026-12-15-issue238-live-proof.cjs http://127.0.0.1:3238 10 http://127.0.0.1:3237` | 0 | head: 56 of 56 checks pass. Wall 205 s. The 4x runs alternate between head and base |
| `node docs/reviews/2026-12-15-issue238-live-proof.cjs http://127.0.0.1:3237 1` | 1 | base: 32 of 48 checks pass, 16 fail. Each fail is a U1, U2 or U3 check |

The test count goes from 451 to 452. The new test is the U2 noscript test. The U1 change adds checks to existing tests.

`.next`, `dist/` and `.vinext/` were deleted after the runs.

### Red, then green

| Slice | Commit | Red | Green |
|---|---|---|---|
| F2 | `a977d0c` | No red step. The change makes a test select its timer by its delay. | The test passes. `npm test` at head: 452 of 452 |
| U1 | `b108c3f` | The new checks on the base product code: 12 tests, 7 pass, 5 fail | The two loaded-status files: 12 of 12. `npm test`: 451 of 451 |
| U2 | `ae99a73` | `tests/planner-page.test.ts` on the base product code: 20 tests, 19 pass, 1 fail, at "the loading box has a noscript line" | 20 of 20. `npm test`: 452 of 452 |
| U3 | `73f306b` | No unit test, because the test DOM has no animations. The live proof on base: the 4 Try again checks and the 2 late map code checks fail | The live proof: 56 of 56. `npm test`: 452 of 452 |

The 5 red failures of U1:

- 4 tests: the status said "Loading the course map. Reading the official catalog and the plan saved in this browser." The new check wants the detail only. These are Explore tests 1, 2 and 3 and the planner Try again test.
- 1 test: "while the box shows, a screen reader can read the loading heading". This is the planner slow load test.

## Live proof (Chromium, Playwright, production runtime)

`docs/reviews/2026-12-15-issue238-live-proof.cjs` runs on vinext on `wrangler dev`. A script starts in the page before the page scripts. It records each loading box, the box opacity in each frame, the drops and the time of the content. Each flow runs at 390 px and at 1280 px. Node finds Playwright through `NODE_PATH`, which this cloud image sets.

| Flow | What it does | What it must show |
|---|---|---|
| JS off | Planner with JavaScript off | U2: the noscript line shows in the first screen. The Chromium accessibility tree has the line and the link. The link opens the course index, and the index lists the courses. |
| slow catalog | The catalog answers after 5 s. The proof reads the page when the box is at full opacity and its status spoke. | U1: the heading is in the ARIA snapshot and on screen. The tree has the heading text once and the detail once. The status does not say the heading. With JS on, the noscript line is not shown and not in the tree. |
| Try again | The first catalog request fails (503). Try again answers after 2 s. | U3: the box is at full opacity less than 100 ms after the click |
| late map code | The map code comes 1.5 s late. The catalog comes 4 s late. | U3: the fallback box shows fully, and a second box replaces it. The box never goes back to hidden. |
| fast load | No added delay | #212: no box shows (most opacity 0.01 or less) |
| 4x CPU | DevTools CPU throttling at 4x, no added delay, 10 runs for each page and width | Information only: the most box opacity in a frame for each run |

Each flow also checks that no page error and no unexpected console error occurs.

Playwright text and role locators skip `<noscript>` content, also with JS off. So the JS off flow uses CSS locators and the Chromium accessibility tree (`Accessibility.getFullAXTree`).

### Results, base versus head

| Check | Base `3420ed9` | Head |
|---|---|---|
| All checks | 32 of 48 pass (exit 1) | 56 of 56 pass (exit 0) |
| U2: with JS off, the line shows | fail at both widths (no line) | pass. The line is at 474-539 px of 844 px (390 px) and at 307-349 px of 800 px (1280 px) |
| U2: the link opens the course index | not run | pass, 115 courses at each width |
| U1: the heading is in the tree while the box shows | fail 4 times (planner and Explore, both widths) | pass 4 times |
| U1: the status does not say the heading | fail 4 times. Status: "Loading the course map. Reading the official catalog and the plan save…" | pass 4 times. Status: "Reading the official catalog and the plan saved in this browser." |
| U3: Try again, click to full opacity | 540, 539, 541 and 543 ms (fail 4 times) | 9, 10, 8 and 6 ms (pass 4 times) |
| U3: late map code, drops to hidden | 1 drop at each width (fail 2 times) | 0 drops (pass 2 times) |
| #212: fast load | pass 4 times | pass 4 times |

The Try again order is: planner 390 px, Explore 390 px, planner 1280 px, Explore 1280 px. The base run has 8 fewer checks, because the JS off flow stops when the line is not there.

### The faint flash at 4x CPU

The flash changes a lot with the machine load. Another worktree ran builds and servers on this machine at the same time. Two separate head runs of the same U3 code gave Explore 1280 px medians of 0.15 and 0.53. So the final run alternates base and head in each of its 10 runs.

| Page, width | Head: median, max | Base: median, max | Boxes in each run |
|---|---|---|---|
| planner 390 px | 0, 0.23 (7 of 10 runs at 0) | 0, 0.15 (6 of 10 runs at 0) | 1 |
| planner 1280 px | 0, 0.23 (7 of 10 runs at 0) | 0, 0.08 (6 of 10 runs at 0) | 1 |
| Explore 390 px | 0.42, 0.53 | 0.53, 0.68 | 1 |
| Explore 1280 px | 0.45, 0.53 | 0.46, 1 | 1 |

The values are the most box opacity in a frame. 0 means no flash.

- Each 4x run had one box. The map code was there before the catalog, so no box replaced another box. So the U3 code did not run, and head and base behave the same. The differences are noise.
- The flash follows the time of the content. On Explore, the content came 587 to 809 ms after the box, and once at 1043 ms (head and base). The later the content, the higher the flash.
- The base run with opacity 1 had its content at 1043 ms. There the box showed fully, as for a real wait.
- The flash stays. See "Not done, and why".

## Not done, and why

- U4 (the Explore CLS) is out of scope. #162 tracks it.
- The screen reader check by a person (NVDA or VoiceOver) moves to #223. A comment there adds the loading-box procedure (press H, detail read once). The U1 "done when" names it. This run checked only the Chromium accessibility tree.
- The faint flash at 4x CPU stays. A minimum show time of about 500 ms would remove it. That is not a small change: `PlannerBoard`, `ExploreWorkspace` and `CatalogState` must keep the box after the content is ready, so the content comes later. The brief permits this: fix the replay only, and record the rest. #249 tracks it.
- U3 has one trade-off. When a new box comes before the delay ends, it now shows 300 ms after the first box, when the status speaks. Before, it showed 300 ms after the new box. In the 4x runs, no box replaced another box, so this did not change the flash.
- With JS off, the plan backup still says "Wait for the catalog to finish loading before restoring." The brief limits U2 to the noscript line. That reason text has its own rules (#145, #149). The noscript line above it now tells the user that the course map needs JavaScript. #249 tracks the backup text.

## Outputs

The 16 fails on base (`node docs/reviews/2026-12-15-issue238-live-proof.cjs http://127.0.0.1:3237 1`):

```text
FAIL [phone 390px] planner with JS off: the loading box says that the course map needs JavaScript ("Loading the course map Reading the official catalog and the plan saved in this browser.")
FAIL [phone 390px] planner, slow catalog: while the box shows, its heading is in the accessibility tree (WCAG 1.3.1) (- heading "Build your plan" [level=1]; - heading "How the planner works" [level=2]; - 'heading "Computer Science, MSCS (Seattle): degree rules" [level=2]'; - heading "Required core courses" [level=3]; - heading "Breadth areas" [level=3]; - heading "Electives" [level=3])
FAIL [phone 390px] planner, slow catalog: the status does not say the heading again (status: "Loading the course map. Reading the official catalog and the plan save")
FAIL [phone 390px] explore, slow catalog: while the box shows, its heading is in the accessibility tree (WCAG 1.3.1) (- heading "Other university roadmaps" [level=2]; - heading "Explore the course map" [level=1]; - heading "About the course map" [level=2]; - heading "Courses that unlock the most" [level=2])
FAIL [phone 390px] explore, slow catalog: the status does not say the heading again (status: "Loading the course map. Reading the official catalog and the plan save")
FAIL [phone 390px] planner Try again: the loading box shows at once, as its status speaks at once, and does not wait for the delay again (540 ms from the click to full opacity)
FAIL [phone 390px] explore Try again: the loading box shows at once, as its status speaks at once, and does not wait for the delay again (539 ms from the click to full opacity)
FAIL [phone 390px] explore, late map code: the new box did not replay the fade-in: the box did not go back to hidden (1 drops)
FAIL [desktop 1280px] planner with JS off: the loading box says that the course map needs JavaScript ("Loading the course map Reading the official catalog and the plan saved in this browser.")
FAIL [desktop 1280px] planner, slow catalog: while the box shows, its heading is in the accessibility tree (WCAG 1.3.1) (- heading "Build your plan" [level=1]; - heading "How the planner works" [level=2]; - 'heading "Computer Science, MSCS (Seattle): degree rules" [level=2]'; - heading "Required core courses" [level=3]; - heading "Breadth areas" [level=3]; - heading "Electives" [level=3])
FAIL [desktop 1280px] planner, slow catalog: the status does not say the heading again (status: "Loading the course map. Reading the official catalog and the plan save")
FAIL [desktop 1280px] explore, slow catalog: while the box shows, its heading is in the accessibility tree (WCAG 1.3.1) (- heading "Other university roadmaps" [level=2]; - heading "Explore the course map" [level=1]; - heading "About the course map" [level=2]; - heading "Courses that unlock the most" [level=2])
FAIL [desktop 1280px] explore, slow catalog: the status does not say the heading again (status: "Loading the course map. Reading the official catalog and the plan save")
FAIL [desktop 1280px] planner Try again: the loading box shows at once, as its status speaks at once, and does not wait for the delay again (541 ms from the click to full opacity)
FAIL [desktop 1280px] explore Try again: the loading box shows at once, as its status speaks at once, and does not wait for the delay again (543 ms from the click to full opacity)
FAIL [desktop 1280px] explore, late map code: the new box did not replay the fade-in: the box did not go back to hidden (1 drops)
32 of 48 checks pass.
```

The notes of the head run (`node docs/reviews/2026-12-15-issue238-live-proof.cjs http://127.0.0.1:3238 10 http://127.0.0.1:3237`). "(compare)" is the base build.

```text
[phone 390px] planner with JS off: the noscript line is at 474 to 539 px, the screen is 844 px high
[phone 390px] planner Try again: the box was at full opacity 9 ms after the click
[phone 390px] explore Try again: the box was at full opacity 10 ms after the click
[phone 390px] explore, late map code: 2 boxes, most opacity per box [1,1], drops []
[phone 390px] planner at 4x CPU, 10 runs: most box opacity in a frame [0,0,0,0,0,0.08,0,0.23,0.15,0], boxes [1,1,1,1,1,1,1,1,1,1], content ms after the first box [560,520,569,565,508,569,511,591,609,491], drops [0,0,0,0,0,0,0,0,0,0]
[phone 390px] planner at 4x CPU (compare), 10 runs: most box opacity in a frame [0,0,0.15,0,0.08,0,0.08,0.15,0,0], boxes [1,1,1,1,1,1,1,1,1,1], content ms after the first box [519,548,608,499,551,517,545,581,558,534], drops [0,0,0,0,0,0,0,0,0,0]
[phone 390px] explore at 4x CPU, 10 runs: most box opacity in a frame [0.53,0.53,0.53,0.38,0.45,0.3,0.45,0.38,0.3,0.38], boxes [1,1,1,1,1,1,1,1,1,1], content ms after the first box [676,703,680,645,677,627,686,644,669,658], drops [0,0,0,0,0,0,0,0,0,0]
[phone 390px] explore at 4x CPU (compare), 10 runs: most box opacity in a frame [0.68,0.53,0.61,0.45,0.53,0.45,0.53,0.68,0.38,0.45], boxes [1,1,1,1,1,1,1,1,1,1], content ms after the first box [708,702,681,663,700,704,690,727,626,655], drops [0,0,0,0,0,0,0,0,0,0]
[desktop 1280px] planner with JS off: the noscript line is at 307 to 349 px, the screen is 800 px high
[desktop 1280px] planner Try again: the box was at full opacity 8 ms after the click
[desktop 1280px] explore Try again: the box was at full opacity 6 ms after the click
[desktop 1280px] explore, late map code: 2 boxes, most opacity per box [1,1], drops []
[desktop 1280px] planner at 4x CPU, 10 runs: most box opacity in a frame [0,0,0.23,0,0,0,0,0,0.08,0.15], boxes [1,1,1,1,1,1,1,1,1,1], content ms after the first box [570,561,624,555,569,578,596,574,590,581], drops [0,0,0,0,0,0,0,0,0,0]
[desktop 1280px] planner at 4x CPU (compare), 10 runs: most box opacity in a frame [0,0,0,0,0.08,0,0.08,0,0.08,0.08], boxes [1,1,1,1,1,1,1,1,1,1], content ms after the first box [509,527,557,517,584,544,579,546,542,562], drops [0,0,0,0,0,0,0,0,0,0]
[desktop 1280px] explore at 4x CPU, 10 runs: most box opacity in a frame [0.23,0.53,0.53,0.45,0.45,0.3,0.38,0.53,0.38,0.53], boxes [1,1,1,1,1,1,1,1,1,1], content ms after the first box [587,689,650,691,635,649,649,689,629,673], drops [0,0,0,0,0,0,0,0,0,0]
[desktop 1280px] explore at 4x CPU (compare), 10 runs: most box opacity in a frame [0.38,0.53,0,1,0.61,0.53,0.38,0.61,0.3,0.3], boxes [1,1,1,1,1,1,1,1,1,1], content ms after the first box [664,680,809,1043,692,687,615,684,624,663], drops [0,0,0,0,0,0,0,0,0,0]
```
