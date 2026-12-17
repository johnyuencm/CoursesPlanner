---
reviewed_head_sha: 25aba25a012e53a26ef9cda1685b2b3d8715f1c7
---
# Issue 253 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/253` (branch `claude/253-proof-slow-map`, base `7589da5`). This record is not the independent verification or review.

Commits:

- `19be897` test(explore): hold the map code in the #218 proof cold load (#253)
- `6e6a220` test(explore): add a fast-load case to the #218 proof (#253)
- `25aba25` test(explore): add the fast-load timing script for the #218 proof (#253)

Only two files in `docs/reviews/` change. The app code does not change.

- `docs/reviews/2026-12-14-issue218-browser-proof.cjs` (changed)
- `docs/reviews/2026-12-17-issue253-fast-load-timing.cjs` (new)

Seams under test:

- A cold load of Explore in Chromium, on the production runtime (vinext on `wrangler dev`).
- The network at the browser boundary (`page.route`). The proof holds one script there.
- What a screen reader can hear from the status regions, and the opacity of the loading box.

## The problem

The #218 proof expects "Course map loaded." on each cold load of Explore. Since #212, that message speaks only after the loading text was said. The loading text comes only when the load lasts longer than the 300 ms delay (`LOADING_DELAY` in `components/ui.tsx`).

On a fast local server, the map code and the catalog come back in less than 80 ms. So the load is fast, nothing speaks, and the proof fails by design of #212. The base proof on `wrangler dev` gave exit 1, 24 PASS, 2 FAIL:

```text
FAIL [desktop 1280px] land: Course map loaded. speaks ([{"kind":"added","text":"Loading universities…"},{"kind":"changed","text":"Select a university to browse its ready programs."}])
FAIL [phone 390px] land: Course map loaded. speaks ([{"kind":"added","text":"Loading universities…"},{"kind":"changed","text":"Select a university to browse its ready programs."}])
24 PASS, 2 FAIL
```

The app is correct here. The proof assumed a slow load, so the fix goes into the proof.

## What changed

### 1. The cold load holds the map code for 600 ms

`holdMapCode(page, ms)` routes each `.js` request of the site through Playwright. It fetches the response. If the body has the text "Map legend", it waits 600 ms. Then it sends the same response to the page.

- The match is by text, not by file name. Only the map code has "Map legend" (the label of the map legend). A new build hash does not change the match.
- The #212 proof uses the same rule (`holdMapCode` in `docs/reviews/2026-12-13-issue212-live-proof.cjs`).
- The helper counts the held scripts. If the count is 0 at a width, the proof prints an `ERROR` line and exits 2. Then the proof cannot pass without the hold.

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as Proof (page.route)
  participant S as wrangler dev
  B->>P: request for a .js file of the site
  P->>S: fetch the same request
  S-->>P: response
  alt the body has "Map legend"
    P->>P: count it, wait 600 ms
  end
  P-->>B: the same response
  Note over B: 300 ms: the loading box fades in and the status says the loading text
  Note over B: about 750 ms: the map lands and the status says "Course map loaded."
```

The held flow now logs the loading text and then "Course map loaded.":

```text
PASS [desktop 1280px] land: Course map loaded. speaks ([{"kind":"added","text":"Loading universities…"},{"kind":"changed","text":"Select a university to browse its ready programs."},{"kind":"changed","text":"Reading the official catalog and the plan saved in this browser."},{"kind":"changed","text":"Course map loaded."}])
```

### 2. A fast-load case pins the #212 rule

`fastLoad(browser, size)` makes a second cold load at each width, with no hold. It waits for the map summary, and then 600 ms more. A late timer would show the loading text or say the message by then. It has two checks:

- "fast load: no loading text shows or speaks": the highest opacity of the loading box is below `UNSEEN` (0.1), and the status log does not have the loading text.
- "fast load: Course map loaded. does not speak": the status log does not have "Course map loaded.".

The fast load runs after the held flow at each width. The first request to a new `wrangler dev` server can be slow, so the fast load must not be the first request.

The proof now has 15 checks at each width: 30 checks in total.

### 3. Why the visual check has a tolerance

On a fast load, the map does not show at 13 to 75 ms, when its code and data are in. It shows at about 300 ms. React 19.3.1 holds a retry commit until 300 ms after the last Suspense fallback (`node_modules/react-dom/cjs/react-dom-client.production.js`, line 10811 sets `globalMostRecentFallbackTime`, line 12185 waits `globalMostRecentFallbackTime + 300 - now()`). This is the React fallback throttle.

So three things are due at the same time, about 300 ms after mount:

```mermaid
sequenceDiagram
  participant B as Browser
  participant R as React
  participant T as App timer (300 ms)
  participant C as CSS fade-in (300 ms delay)
  Note over B: 0 ms: Explore mounts with the loading box (Suspense fallback)
  B->>R: map code and catalog are in (13 to 75 ms)
  R->>R: hold the map commit until 300 ms after the fallback
  Note over R,C: about 300 ms: React, the app timer and the fade-in are all due
  alt React fires first
    R->>B: commit the map (shown 292 to 304 ms after mount)
    R->>T: the map landed, so the app timer stops
  else the app timer fires first (from the code, not measured)
    T->>R: slow = true
    R->>B: this render also shows the map, and removes the loading box before the box sets shown
  end
  C-->>B: the fade-in starts. In most loads the box is gone. In some loads one frame paints it at almost opacity 0.
```

- In the 8 fast loads of the four head runs, the status stayed silent.
- The `shown` gate of #212 keeps it silent. Mutant M5 removes the gate, and then the fast load says "Course map loaded.".
- The fade-in starts on a frame time (the animation start time plus 300 ms). 300 ms is 18 frames at 60 Hz. So the frame at the fade-in start paints the box at almost opacity 0.
- In 240 fast loads, 6 loads painted the box. The highest opacity was 0.000377 (see "Timing evidence").
- The fade-in goes from opacity 0 to 1 in 220 ms (`--dur`). One more frame (16.7 ms) is opacity 0.076. An earlier scratch run of the same method, with a 200 ms hold, saw 0.0758 (one frame after the fade-in start) in one load. That script was not committed.
- `UNSEEN` is 0.1. The check fails when a frame paints the box more than 22 ms (0.1 x 220 ms) into its fade-in.

Two designs were tried and rejected:

| Design | Decision | Reason |
|---|---|---|
| A check that the map lands within the 300 ms delay | Rejected | Each fast load shows the map at about 300 ms, because of the React fallback throttle. One run measured 298 ms. The check failed at random. |
| A check that the box opacity stays exactly 0 | Rejected | 6 of 240 fast loads painted the box at opacity 0.000377 at most. The check would fail at random. |

### 4. The timing script

`docs/reviews/2026-12-17-issue253-fast-load-timing.cjs` gives the evidence for `UNSEEN`. Each load uses a new browser context, so the cache is empty. For each load it records, in ms after Explore mounted:

- "map code", "catalog": the time the response ended.
- "shown": the time the map summary came into the page.
- "late": the time from the start of the fade-in to the time the loading box went. A negative value means that the box went first.
- "opacity": the highest opacity of a loading box in any frame.

## Commands and results

| Command | Exit | Result |
|---|---|---|
| base `7589da5`: `npm run build` | 0 | "Build complete." Five warnings: 3 `INEFFECTIVE_DYNAMIC_IMPORT` and 2 `MODULE_LEVEL_DIRECTIVE`. This branch does not change these files. The map code is `dist/client/_next/static/chunks/BTR-l656.js`. |
| `npx wrangler dev --config dist/server/wrangler.json --port 8801 --ip 127.0.0.1 --inspector-port 9301` | - | Served the build on port 8801. Stopped by its process group after the runs. |
| base proof: `NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-14-issue218-browser-proof.cjs http://127.0.0.1:8801` | 1 | 24 PASS, 2 FAIL: "land: Course map loaded. speaks" at 1280 px and 390 px |
| proof at `19be897` (hold and guard), the same server | 0 | 26 PASS, 0 FAIL |
| red step: proof at `6e6a220` with a temporary hold in the fast case | 1 | 26 PASS, 4 FAIL: both fast-load checks at both widths. Opacity 1. The loading text and "Course map loaded." spoke. |
| head run 1: proof at `6e6a220`, the same server | 0 | 30 PASS, 0 FAIL |
| head run 2: the same command again | 0 | 30 PASS, 0 FAIL, the same lines as run 1 |
| `npm run build` again (no app change) | 0 | "Build complete." The same five warnings. The map code is again `BTR-l656.js`. This build served runs 3 and 4 and all timing runs. |
| head run 3: proof at `6e6a220`, on the new build | 0 | 30 PASS, 0 FAIL, the same lines as run 1 |
| head run 4: proof at `25aba25` (comment change only), the same build | 0 | 30 PASS, 0 FAIL, the same check names and results as run 1 |
| timing: `NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-17-issue253-fast-load-timing.cjs http://127.0.0.1:8801 60 0` (two runs) | 0, 0 | see "Timing evidence" |
| timing: the same script with `15 100` | 0 | see "Timing evidence" |
| `npm run typecheck` | 0 | no error |
| `npm test` | 0 | 458 tests, 458 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo |

`npm test` runs `tests/*.test.ts`, and `tsc` does not read `.cjs` files. So neither check reads the changed files. They show that the branch breaks nothing else. They were not run on base.

The app code is the same on base and head. So one build serves the base proof and the head proof.

### Base versus head

| Proof | Exit | Checks | Result |
|---|---|---|---|
| base `7589da5` | 1 | 26 | 24 PASS, 2 FAIL |
| head `25aba25` | 0 | 30 | 30 PASS, 0 FAIL (four runs, on two builds) |

## Mutation check

Each mutant is a temporary change. The proof mutants ran from a temporary copy of the proof. The app mutants were built and served on a new `wrangler dev`, then reverted.

| Mutant | Exit | Result |
|---|---|---|
| M1: `HOLD = 0` in the proof (no hold) | 1 | 28 PASS, 2 FAIL: "land: Course map loaded. speaks" at both widths |
| M2: the fast case expects "Course map loaded." (`log.some` for `!log.some`) | 1 | 28 PASS, 2 FAIL: "fast load: Course map loaded. does not speak" at both widths |
| M3: `MAP_CODE = "Map legend (renamed)"` (the hold rule matches no script) | 2 | 28 PASS, 2 FAIL ("land: Course map loaded. speaks"), and `ERROR [desktop 1280px] [phone 390px]: no script had the text "Map legend (renamed)", so the proof did not hold the map code. Put a text that only the map code has in MAP_CODE.` |
| M4: `const LOADING_DELAY = 0;` in `components/ui.tsx` | 1 | 26 PASS, 4 FAIL: both fast-load checks at both widths. Opacity 1. The loading text and "Course map loaded." spoke. |
| M5: `{landed && "Course map loaded."}` in `components/explore-workspace.tsx` (no `shown` gate) | 1 | 26 PASS, 4 FAIL: "page change: nothing speaks" and "fast load: Course map loaded. does not speak" at both widths. The fast visual check passed (opacity 0). |

M4 and M5 are the two halves of the #212 rule. The fast-load case catches both. Before this change, the proof caught only M5.

## Timing evidence

All runs used the head build on `wrangler dev`, Chromium (headless), each load in a new browser context.

| Run | Hold | Width | Loads | Map code ended | Catalog ended | Map shown | Late | Loads that painted the box | Highest opacity |
|---|---|---|---|---|---|---|---|---|---|
| A | 0 ms | 1280 px | 60 | 72 ms at most | 43 ms at most | 293 to 301 ms | 1 ms at most | 0 | 0 |
| A | 0 ms | 390 px | 60 | 75 ms at most | 43 ms at most | 296 to 301 ms | 6 ms at most | 1 | 0.0000273 |
| B | 0 ms | 1280 px | 60 | 61 ms at most | 40 ms at most | 294 to 300 ms | 7 ms at most | 1 | 0.000277 |
| B | 0 ms | 390 px | 60 | 55 ms at most | 26 ms at most | 294 to 302 ms | 4 ms at most | 4 | 0.000377 |
| C | 100 ms | 1280 px | 15 | 202 ms at most | 82 ms at most | 293 to 300 ms | 2 ms at most | 0 | 0 |
| C | 100 ms | 390 px | 15 | 197 ms at most | 60 ms at most | 292 to 304 ms | 1 ms at most | 0 | 0 |

Total with no hold: 240 loads, 6 loads painted the box, highest opacity 0.000377.

Run C shows a margin of at least 100 ms in 30 loads. With the map code 100 ms later, the map still shows at about 300 ms, and no frame paints the box.

## Head proof output (run 4, Chromium, program `computer-science-mscs-sea-8b0d00dbda`)

```text
PASS [desktop 1280px] land: the map summary shows (8 courses. 8 relationships. Selected CS 5010, 6 in focus.)
PASS [desktop 1280px] land: the summary region is in the page, and it is empty
PASS [desktop 1280px] land: Course map loaded. speaks ([{"kind":"added","text":"Loading universities…"},{"kind":"changed","text":"Select a university to browse its ready programs."},{"kind":"changed","text":"Reading the official catalog and the plan saved in this browser."},{"kind":"changed","text":"Course map loaded."}])
PASS [desktop 1280px] land: the map summary does not speak ([])
PASS [desktop 1280px] land: the summary has its own full line in the heading ({"display":"block","order":"1","width":606,"line":606})
PASS [desktop 1280px] Entire program: the summary region says the new summary (114 courses. 80 relationships. Selected CS 5010, 6 in focus.)
PASS [desktop 1280px] Entire program: Course map loaded. does not speak again ([{"kind":"changed","text":"114 courses. 80 relationships. Selected CS 5010, 6 in focus."}])
PASS [desktop 1280px] Entire program: the text in the region looks the same as the first text ({"inner":{"size":"11px","line":"15.95px","color":"rgb(100, 109, 123)"},"outer":{"size":"11px","line":"15.95px","color":"rgb(100, 109, 123)"},"filled":true})
PASS [desktop 1280px] Find: the summary region says "Selected CS 2550" ([{"kind":"changed","text":"2 courses. 1 relationship. Selected CS 2550, 2 in focus."}])
PASS [desktop 1280px] Find: focus stays in the find field
PASS [desktop 1280px] page change: the map summary shows, and its region is empty
PASS [desktop 1280px] page change: nothing speaks ([{"kind":"added","text":"Loading universities…"},{"kind":"changed","text":"Select a university to browse its ready programs."}])
PASS [desktop 1280px] full screen blocked: the message has its own full line in the heading, in the summary font size ({"text":"Full screen was blocked. You can still zoom and scroll the map here.","display":"block","order":"1","size":"11px","summarySize":"11px","width":606,"line":606})
PASS [desktop 1280px] fast load: no loading text shows or speaks (highest opacity of the loading box 0)
PASS [desktop 1280px] fast load: Course map loaded. does not speak ([{"kind":"added","text":"Loading universities…"},{"kind":"changed","text":"Select a university to browse its ready programs."}])
PASS [phone 390px] land: the map summary shows (8 courses. 8 relationships. Selected CS 5010, 6 in focus.)
PASS [phone 390px] land: the summary region is in the page, and it is empty
PASS [phone 390px] land: Course map loaded. speaks ([{"kind":"added","text":"Loading universities…"},{"kind":"changed","text":"Select a university to browse its ready programs."},{"kind":"changed","text":"Reading the official catalog and the plan saved in this browser."},{"kind":"changed","text":"Course map loaded."}])
PASS [phone 390px] land: the map summary does not speak ([])
PASS [phone 390px] land: the summary has its own full line in the heading ({"display":"block","order":"1","width":340,"line":340})
PASS [phone 390px] Entire program: the summary region says the new summary (114 courses. 80 relationships. Selected CS 5010, 6 in focus.)
PASS [phone 390px] Entire program: Course map loaded. does not speak again ([{"kind":"changed","text":"114 courses. 80 relationships. Selected CS 5010, 6 in focus."}])
PASS [phone 390px] Entire program: the text in the region looks the same as the first text ({"inner":{"size":"11px","line":"15.95px","color":"rgb(100, 109, 123)"},"outer":{"size":"11px","line":"15.95px","color":"rgb(100, 109, 123)"},"filled":true})
PASS [phone 390px] Find: the summary region says "Selected CS 2550" ([{"kind":"changed","text":"2 courses. 1 relationship. Selected CS 2550, 2 in focus."}])
PASS [phone 390px] Find: focus stays in the find field
PASS [phone 390px] page change: the map summary shows, and its region is empty
PASS [phone 390px] page change: nothing speaks ([{"kind":"added","text":"Loading universities…"},{"kind":"changed","text":"Select a university to browse its ready programs."}])
PASS [phone 390px] full screen blocked: the message has its own full line in the heading, in the summary font size ({"text":"Full screen was blocked. You can still zoom and scroll the map here.","display":"block","order":"1","size":"11px","summarySize":"11px","width":340,"line":340})
PASS [phone 390px] fast load: no loading text shows or speaks (highest opacity of the loading box 0)
PASS [phone 390px] fast load: Course map loaded. does not speak ([{"kind":"added","text":"Loading universities…"},{"kind":"changed","text":"Select a university to browse its ready programs."}])
30 PASS, 0 FAIL
```

## How to run

Run from the repository root. Playwright is not in `package.json`. The cloud image has it in `/usr/local/lib/node_modules_global`.

1. Run `npm run build`.
2. Run `npx wrangler dev --config dist/server/wrangler.json --port 8801 --ip 127.0.0.1 --inspector-port 9301` and leave it running.
3. Run `NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-14-issue218-browser-proof.cjs http://127.0.0.1:8801`.
4. Expect exit 0 and `30 PASS, 0 FAIL`.
5. To measure the fast load, run `NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-17-issue253-fast-load-timing.cjs http://127.0.0.1:8801 60 0`. It takes about 160 s.
6. Stop `wrangler dev` before the next build. It keeps files in `dist/server`, and the build fails with ENOTEMPTY.

Exit 2 with the `ERROR` line means that no script has the text in `MAP_CODE`. Then find a text that only the map code has, and put it in `MAP_CODE`.

## Risks

- The fast-load case needs a fast server. The map code and the catalog must come in well before 300 ms. Run C shows a margin of at least 100 ms. On a remote server, for example the live site, the fast-load case can fail. Run the proof on a local `wrangler dev`.
- The app delay and the React fallback throttle are both 300 ms. Each fast load ends in a race of two timers. This run did not measure which timer fires first. From the code, the status stays silent in both orders (see the diagram in "Why the visual check has a tolerance"). A change of the React throttle, or of `LOADING_DELAY`, changes this timing. Then run the timing script again.
- The guard catches a hold rule that matches no script. It does not catch a rule that matches one more script. If a later build puts "Map legend" in a second script, the proof holds that script too.
- The opacity check runs in `requestAnimationFrame` on the main thread. A frame that the compositor paints while the main thread is busy is not seen. So the opacity values can be too low. The speech checks do not depend on frames.

## What this run did not check

- No test with a real screen reader. The proof logs DOM changes in the status regions. It does not run a screen reader.
- No run on a slow server, on the live site, or with network throttling.
- Only Chromium. No run in Firefox or WebKit.
- Only the headless frame rate (60 Hz). At 120 Hz, one frame of the fade-in is opacity 0.038.
- The timing script has no self-test. It is a measurement script. Its numbers agree with the opacity values of the proof and with the earlier scratch runs.
- No `npm run typecheck` or `npm test` on base. They do not read the changed files.

## Possible follow-up (not changed)

- Keep `LOADING_DELAY` clear of the React fallback throttle (300 ms). For example, with a delay of 400 ms, React shows the map about 100 ms before the fade-in starts. Then no frame paints the box on a fast load, and the app timer does not race the React commit. The loading text of a slow load then comes 100 ms later. This is an app change, and it is outside this ticket. The proof shows no failure of the #212 rule today.
