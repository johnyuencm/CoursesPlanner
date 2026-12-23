---
reviewed_head_sha: fdbdc5f0d1b9b817bf888d5a07636e546205f54e
---
# Issue 249 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/tp-249`.
The branch is `claude/249-loading-min-show`. The base is `695cc92` (`origin/master`).
The code head is `fdbdc5f`. The commit that adds this record changes only `docs/reviews/`.
This record is not an independent review.

The first round ended at `b5d663c`.
Fix round 1 answers the panel review of `b5d663c` (TL327-1 to TL327-4, PM327-1 to PM327-5). See "Fix round 1".
It merged `origin/master` `5f12cc0` (`ec8fc48`), and its records commit changes only `docs/reviews/`.

- Ticket: [johnyuencm/CoursesPlanner#249](https://github.com/johnyuencm/CoursesPlanner/issues/249). Size: large.
- Exit codes and test counts: `docs/reviews/2026-12-23-issue249-verify-head.log`.
- Live walk logs: `docs/reviews/2026-12-23-issue249-live-walk-vinext.log` (production runtime) and `docs/reviews/2026-12-23-issue249-live-walk-next-dev.log`.
- Walk script: `docs/reviews/2026-12-23-issue249-live-walk.cjs`. The #238 proof on this branch: `docs/reviews/2026-12-23-issue249-proof238-vinext.log`.
- The #238 proof and the W4 and W5 walk lines on master `5f12cc0` (fix round 1): `docs/reviews/2026-12-23-issue249-proof238-vinext-base.log`.

Commits:

- `3668d8e` fix(loading): keep the planner loading box at least 500 ms once it shows (#249)
- `82b5099` fix(loading): after Try again, keep the box at least 500 ms (#249 F2)
- `b126c97` fix(loading): keep the Explore loading box at least 500 ms once it shows (#249)
- `5588504` fix(no-js): say only true things when JavaScript is off (#249 item 2, F1)
- `6ae0bee` fix(no-js): keep the course index link inline and underlined (#249 F4)
- `dac277d` fix(loading): end the hold also after React drops a render (#249, live walk)
- `9ec15e3` docs(loading): name the straddle limit of the box hold (#249)
- `fdbdc5f` docs(loading): give the straddle limit its vinext numbers (#249)
- `ec8fc48` Merge origin/master (5f12cc0) into claude/249-loading-min-show (fix round 1, no conflict)

## Scope

The issue has two items. Two comments on the issue add the low findings of the #238 reviews.

| Item | Problem on the base | Change | Evidence |
|------|--------------------|--------|----------|
| 1 | At 4x CPU, the Explore box shows faintly for about 100 ms, then the map replaces it (issue data). Master on `vite preview`: see "Master and this branch on the production runtime". | Once the box shows, it stays at least 500 ms (`useBoxHold`). | Walk W1, W2, W5. Tests 3, 20, 21 and test 1 (#211, extended). |
| 2 | With JS off, the backup panel says "Wait for the catalog to finish loading before restoring." | With JS off, it says "Turn on JavaScript to download or restore a backup." | Walk W6. Test 35. |
| F1 | With JS off, the spinner, the loading heading and two load texts stay. | With JS off, `@media (scripting: none)` hides them. `ScriptText` gives the true text. | Walk W6. Tests 18, 35. |
| F2 | A fast Try again shows the full box for about 133 ms. | Try again marks the time. The box then stays at least 500 ms after the press. | Walk W3. Tests 24, 25. |
| F3 | The loading heading is in the accessibility tree before the box shows. | Not changed. It needs the screen reader check of #223. | Comment on #223. |
| F4 | With JS off at 390 px, the course index link is a 44 px box with no underline. | Inside the noscript line, the link is inline and underlined. | Walk W6 (line boxes 16 px, underline). |
| #238 low | No unit test guards the fade-in sync of a new box. | `FakeElement` gets animations. A test checks that a new box keeps the first start time. | The #238 guard test. |

Test numbers are the order of the red run in the verify log.

## Design: show after 300 ms, keep at least 500 ms

The issue asked for a design choice: a minimum show time, a longer delay, or no fade.
The claim comment recorded the choice: the house UX rule.
"Show a loading indicator only after 300 ms; once shown, keep it at least 500 ms."
The 300 ms delay was there (#226). This branch adds the 500 ms minimum.

```mermaid
stateDiagram-v2
  [*] --> Waiting: load starts, box in the page at opacity 0
  Waiting --> Content: content ready before 300 ms (no box)
  Waiting --> Shown: fade-in starts at 300 ms
  Shown --> Held: content or failure ready less than 500 ms after the box showed
  Held --> Content: 500 ms after the box showed
  Shown --> Content: content ready 500 ms or more after the box showed
  Content --> [*]
```

### The hold

`useBoxHold` in `components/ui.tsx` returns `held`.
While `held` is true, the view keeps its loading box, also when its content or its failure card is ready.

- `until = max(start + 300, again) + 500`.
  - `start` is the start time of the fade-in animation of the box on screen.
  - `again` is the time of the last Try again. After Try again, the box shows at once (#238), so the 500 ms count from the press.
- `held = 0 < until - now <= 500`.
  - Before the box shows, `until - now` is more than 500, so `held` is false. A fast load still shows nothing (#212).
- While `held` is true, an effect sets a timer for `until`. The timer renders the view again, and `held` is then false.

The hold acts in three places:

```mermaid
flowchart LR
  SL["useSlowLoad<br/>fade, onScreen, again"] --> LS["LoadingState<br/>sets onScreen to the animation of its box"]
  SL --> PB["PlannerBoard<br/>held: keep the box, not the board or the failure card"]
  SL --> CG["CourseGraph<br/>held: the map acts as if the catalog did not come"]
  CG --> CS["CatalogState held<br/>keeps the box, continues its fade-in"]
  CS --> TA["Try again<br/>sets again to now"]
```

- `PlannerBoard`: `if (!catalog || held)` keeps the loading return. The "Course map loaded." status waits for the same condition.
- `CourseGraph`: `onLanded` runs only when `catalog && !held`. `GraphWorkspace` uses `catalog = held ? null : appCatalog`, so its effects run when the map lands, as before.
- `CatalogState`: `busy = catalogBusy || held`. Try again sets `again.current = performance.now()`.

The hold reads the animation of the box, not the status clock.
On a slow phone, the page can hydrate after the fade-in of the server HTML started.
The start time of the animation is the time when the box shows.

### The dropped render (found by the live walk)

The first version had the deps `[held, until]` on the timer effect.
In the walk on `next dev`, a load failed once the box showed. After Try again, the board never landed.

Cause: React can render a view, find no state change, and drop that render.
`bailoutHooks` in react-dom clears the effect flags of the render, but the fiber keeps the new deps.
So the next render had the same deps, the effect did not run, and no timer ended the hold.

Fix (`dac277d`): the effect has no deps array, so it runs after each commit.
A browser also drops the fraction of a timer delay (WebIDL `long`), so the delay is rounded up with `Math.ceil`.
The test "after a load that fails once the box showed, Try again keeps the box at least 500 ms, then the board lands" covers both. Mutant M3 (the deps come back) fails it.

### Options not taken

| Option | Why not |
|--------|---------|
| A longer delay | It changes the house rule, and a slow load waits longer for its first feedback. |
| No fade | The box then shows at full opacity at 300 ms. A load that ends at 310 ms still flashes. |
| A render in two phases, with a frame between | It costs a frame on every fast load, and it needs a yield in each view. |
| A fade that JS starts | The fade-in then needs JS. With slow JS the box stays empty, and #226 put the fade in CSS for that reason. |

## JS off: only true text

With JS off, the catalog never loads. Each text about the load is then false.

- `ScriptText` (`components/ui.tsx`) renders the text for JS in `span.script-only` and the text for no JS in `noscript`.
  - A browser with JS does not show noscript content. With no JS, `globals.css` hides `.script-only`.
- `@media (scripting: none) { .loading-state > :not(noscript), .script-only, .roadmap-selector { display: none; } }`.
  - The box shows only its noscript line: "The course map needs JavaScript. Turn on JavaScript, or use the course index."
  - The university roadmaps do not show. Each of their parts needs JS.
- The planner heading says "Your local plan stays in this browser. Turn on JavaScript to see it or download a backup."
- The reason under Restore backup says "Turn on JavaScript to download or restore a backup." It stays the visible text that describes the button (#149).
- With JS, every text is as before. Test 35 and the Restore backup tests of #145 and #149 check this with `withJs`.
- F4: `.loading-state noscript .text-link { display: inline; text-decoration: underline; text-underline-offset: 3px; }`.

The tests read the server HTML as a browser with no JS shows it (`withoutJs` in `tests/page-text.ts`).
It reads only rules of the form `@media (scripting: none) { <selectors> { display: none; } }`. A `shortcut:` comment names this limit.

## Tests

The branch adds 8 tests and extends 1 test. It adapts 5 tests to the new HTML or to the animated boxes. `npm test`: 529 tests, 529 pass.

`tests/fake-dom.ts` gets two parts:

- `animateLoadingBoxes`: each loading box gets a fade-in animation with a start time, as in a browser. A test can then see when a box shows.
- The fake clock drops the fraction of a timer delay, as a browser does.

### Red first

The new tests ran with the product files of `origin/master`: exit 1, 48 tests, 40 pass, 8 fail.
The 8 failures are the 7 new #249 tests and the extended #211 test. The full list is in the verify log.
The #238 guard test passes on the base too. It guards behavior that the hold needs.

### Mutants

| Mutant | Change | Result |
|--------|--------|--------|
| M1 | `CourseGraph` says that the map landed while the box holds: `if (catalog)` | Exit 1, 2 of 15 fail. Killed. |
| M2 | The hold counts from the start of the delay, not from when the box shows: `start` | Exit 1, 6 of 23 fail. Killed. |
| M3 | The effect deps `[held, until]` come back | Exit 1, 1 of 24 fails (the dropped render test). Killed. |

### Input space

| Case | Covered by |
|------|-----------|
| The load ends before the box shows | The #212 tests (planner and Explore), walk W4 |
| The content comes 0-500 ms after the box showed | Tests 3, 20, test 1 (late map code), walk W1, W2 |
| The failure comes 0-500 ms after the box showed | Test 21, walk W3 (first load) |
| Try again with a fast answer | Test 24, walk W3 |
| Try again after a failure once the box showed, at a fraction of a ms | Test 25 |
| The content comes 500 ms or more after the box showed | The #153, #211 and #212 tests |
| A new box of the same wait | The #238 guard test, walk W2 |
| JS off | Tests 18, 35, walk W6 |

## Live walks

The walk ran on two runtimes.
Each run covers 390x844 and 1280x800, keyboard and pointer, with 5 runs at 4x CPU per view and page.

| Walk | Runtime | Code | Result |
|------|---------|------|--------|
| 1 | `next dev` (Next 16.5.1), port 3249 | `dac277d` | Exit 0. 110 of 110 checks pass. 6 KNOWN lines. |
| 2 | `npm run build`, then `npx vite preview` (vinext 1.4.9 in workerd), port 4249 | `9ec15e3` | 4 runs. Each: exit 0, 110 of 110 pass. 2, 0, 2 and 0 KNOWN lines. |

Results on the production runtime (walk 2, run 4, unless named):

| Step | Result |
|------|--------|
| W1 catalog late | The catalog came 53-57 ms after the box showed. The box stayed 511-513 ms (planner) and 545 ms (Explore), at opacity 1. |
| W2 map code late | The map code came 60-61 ms after the box showed. The map box continued the fallback box: one showing of 545 ms, 0 drops. |
| W3 Try again | The box was at full opacity 4-11 ms after the press. It left 511-548 ms after the press. Keyboard and pointer. |
| W4 fast load | Planner: the content came before the box showed, so no box. Explore: in 7 of 8 samples (runs 1-4), the map came 520-525 ms after the fade-in start, behind a box at opacity 1. See "React's fallback throttle" and "W4 picks its check from the result". |
| W5 4x CPU | Explore: 40 of 40 runs held the box 627-737 ms at opacity 1, 0 drops. Planner: 545-564 ms, or a straddle (13 of 40 runs). |
| W6 JS off | Only true text. The link is inline and underlined, with 16 px line boxes. Tab reaches it, and Enter and a click open it. |

A showing longer than 500 ms at 4x CPU is the hold plus the time to render the content.

### W4 picks its check from the result (PM327-3)

W4 selects its check after the load (`docs/reviews/2026-12-23-issue249-live-walk.cjs:256-257,266-267,280-281`).

- If the content came before the fade-in start of the last box, W4 checks "no loading box showed (#212)".
- Else W4 checks "the box stayed at least 500 ms, and the content came only after it".
- On `vite preview`, Explore took the "slower" branch in 7 of 8 samples (`live-walk-vinext.log:129,153,157,163,167,175,179`). Only `:142` showed no box.
- So "110 of 110" cannot show the Explore box of a fast load. The #212 check of the #238 proof shows it. The walk is not changed.

### KNOWN classes

A KNOWN line does not fail the walk. Each one names a known limit.

- **Hydration replay (`next dev` only).** On Next, `dynamic(ssr: false)` throws `BailoutToCSRError` on the server (`BailoutToCSRForNextDynamic` in `next/dist/shared/lib/lazy-dynamic/dynamic-bailout-to-csr.js`). The client then renders a new box with a new fade-in at hydration. vinext keeps the box of the server HTML (`ClientSSRFalse` in `vinext/dist/shims/dynamic.js`), and walk 2 had 0 hydration drops. Production runs vinext.
- **Straddle.** The render that puts the content in place started before the box showed, so the hold could not act. One long task covers the whole showing, and the box fades in on the compositor. See "Straddle limit".

## React's fallback throttle

On the production runtime, the Explore box can show on a fast load at 1x CPU.

```mermaid
sequenceDiagram
  participant S as Server HTML
  participant V as vinext ClientSSRFalse
  participant R as React 19.3.1
  participant M as Map code
  S->>R: box 0 in the page (-327 ms)
  V->>R: mounted, Suspense with a new fallback box 1 (-249 ms)
  M-->>R: map code ready (scripts end -210 ms)
  Note over R: a retry render waits until 300 ms after the last fallback
  Note over R: fade-in of the box starts (0 ms)
  R->>R: CourseGraph renders (+45 ms)
  Note over R: branch: box held, map at about 522 ms. master (base log): map at 59-66 ms, most box opacity 0.075-0.15
```

Times are from walk 2, run 4, 390 px, relative to the start of the fade-in.

- vinext `ClientSSRFalse` renders the loading box at hydration. When it mounts, it renders a `Suspense` with a new fallback box. The map code then suspends.
- React delays a commit whose lanes are only retry lanes until 300 ms after the last fallback commit.
  In `react-dom-client.development.js`: `(lanes & 62914560) === lanes` and `globalMostRecentFallbackTime + FALLBACK_THROTTLE_MS - now$1()`, with `FALLBACK_THROTTLE_MS = 300`.
- So the map rendered 294 ms after box 1, 45 ms after the fade-in started. The catalog and map code responses ended before the fade-in.
- A render that also has a normal update is not throttled. This can explain run 4 at 1280 px: the map came 157 ms before the fade-in, and no box showed.
- The unit tests cannot see this. In `act`, React commits at once.

Result on this branch: when the throttle puts the reveal after the fade-in start, the box stays about 520 ms at opacity 1.
On master, the same path shows a faint flash. Fix round 1 measured it on `vite preview` (see "Master and this branch on the production runtime").
The map came 59-66 ms after the fade-in start, and the most box opacity was 0.075-0.15.
The reveal time does not depend on this change, because the hold acts only after the reveal.

This is a trade-off: a held box of about 0.5 s, or a faint flash. The panel kept the held box (see "Panel decision").
No box at all needs a change to how the map code loads (for example, no new fallback at mount).
That is outside #249. [#331](https://github.com/johnyuencm/CoursesPlanner/issues/331) tracks it.

## The #238 proof on this branch

`docs/reviews/2026-12-15-issue238-live-proof.cjs` ran unchanged on walk 2's server: exit 1, 50 of 56 checks pass.
The 6 FAIL lines are 3 checks, each at 390 px and 1280 px.
All 6 FAIL lines are on master too, so they are older than #327 (`docs/reviews/2026-12-23-issue249-proof238-vinext-base.log`).

| Check | Why it fails | On master `5f12cc0` (2 runs) |
|-------|-------------|------------------------------|
| "explore, late map code: the fallback box showed fully, then a second box replaced it" | 3 boxes. Box 0 is the box of the server HTML. On vinext it leaves when `ClientSSRFalse` mounts, before its fade-in starts, so its most opacity is 0. The other boxes reach 1. | FAIL at both widths in both runs: 3 boxes, `[0,1,1]` |
| "the new box did not replay the fade-in" | 0 drops. The check also asks that every box reaches 0.99, and box 0 never showed. | FAIL at both widths in both runs: 0 drops |
| "explore fast load: no loading box showed (#212)" | React's fallback throttle delays the reveal after the vinext fallback mounts, so the map comes after the fade-in start. Master shows a faint box. This branch holds the box at opacity 1. | FAIL in 3 of 4 samples: most opacity 0.0758, 0.151, 0.0757. PASS once (0). |

The #238 run (2026-12-15, before the build change of #269) saw 2 boxes on this path.
I did not find which change made box 0 leave before its fade-in. The vinext dynamic shim of 1.4.8 and 1.4.9 differs only in import order.
[#331](https://github.com/johnyuencm/CoursesPlanner/issues/331) tracks the #212 check on the production runtime and this change.

The 4x CPU peaks of the proof: Explore 1 in every run (a held box, not a faint flash). Planner at 390 px `[1,1,1,0,0]`, the others 1.
On master: Explore 0.61-1, planner 0 in 20 of 20 runs (see "Straddle limit").
Done when: "the chosen design is recorded". This record and the claim comment record it. The panel decision records the trade-off.

## Straddle limit

The hold acts only in a render that starts after the box shows.
If the render that puts the content in place starts earlier and is a long task, the box fades in on the compositor until that render commits.
The main thread sees opacity 0 for the whole time.

| Page | Runtime | Runs with a straddle at 4x CPU | Length | Most opacity |
|------|---------|-------------------------------|--------|--------------|
| Planner | vinext | 13 of 40 | 16-38 ms | 38/220 = 17% |
| Explore | vinext | 0 of 40 | - | - |
| Explore | `next dev` | 8 of 10 | 336-470 ms | dev build, not production |

Master has the same class, so its planner opacity of 0 at 4x CPU is not "no flash" (PM327-4).

- The #238 proof on master read the planner frame opacity as 0 in 20 of 20 runs. The content came 377-524 ms after the first box.
- The walk on the same server saw that box on screen for 124, 147, 128 and 75 ms by the animation clock (4 of 4 runs). Its frames read opacity 0 in all 4.
- The walk marked the 75 ms showing as a straddle (KNOWN), and the other 3 as a flash (FAIL).
- So the box was on screen while the main thread was busy, and the frames could not see it.

A `shortcut:` comment in `useBoxHold` names the limit and the walk numbers. Upgrade if a walk shows a longer straddle.

## Fix round 1

The panel review of `b5d663c` (tech_lead, then project_manager) gave FAIL (narrow, records only). This round changes no product code.

| Finding | Change | Evidence |
|---------|--------|----------|
| TL327-1, PM327-1 (medium): the trade-off and the 6 FAIL lines rest on a base that nobody measured | Master measured on `vite preview`. The measured 0.075-0.15 replaces the computed 0.2. The 6 FAIL lines are marked as on master too. The panel decision is recorded. | Base log. "Master and this branch on the production runtime", "Panel decision", "The #238 proof on this branch". |
| PM327-2 (medium): no issue tracks the #212 failure on the production runtime | Filed [#331](https://github.com/johnyuencm/CoursesPlanner/issues/331): numbers, root cause, suspect #269, the fix. | #331. "Open". |
| PM327-3 (low): W4 picks its check from the result | The record and the PR test plan say it. The walk is not changed. | "W4 picks its check from the result". |
| PM327-4 (low): the master planner opacity of 0 at 4x CPU is not "no flash" | The master numbers are in the record with this limit. | "Straddle limit". |
| TL327-2, TL327-3, TL327-4 (low, not fix-now) | Listed in #331. No code change. | #331. |
| PM327-5 (low): #79 release hygiene | Not in this round. It is outside #249, for the owner of the pull-tickets routine. | - |

### Master and this branch on the production runtime

Both sides used `npm run build`, then `npx vite preview` (vinext 1.4.9 in workerd), one server at a time.
Master is `5f12cc0`: 2 runs of the #238 proof and 2 runs of the walk with 1 run at 4x CPU (base log).
This branch is walk 2 and its #238 proof, product code `9ec15e3`.

| Path | Measure | Master `5f12cc0` | This branch |
|------|---------|------------------|-------------|
| Explore fast load, 1x | #212 check of the #238 proof: most box opacity | 0.0758, 0.151, 0.0757 (FAIL). 0 once (PASS). Base log :41, :69, :118, :146. | 1 and 1 (FAIL). `proof238-vinext.log:32,60`. |
| Explore fast load, 1x | Walk W4: map time after the fade-in start | 59, 66 and 61 ms, most box opacity 0.15. -157 ms once (no box). Base log :192, :196, :225, :221. | 520-525 ms at opacity 1 in 7 of 8 samples. -157 ms once (no box). `live-walk-vinext.log:129,142,153,157,163,167,175,179`. |
| Explore, 4x CPU | #238 proof: most frame opacity | 0.61-1 (20 runs). Base log :78, :84, :155, :161. | 1 (10 runs). `proof238-vinext.log:69,75`. |
| Explore, 4x CPU | #238 proof: content after the first box | 697-966 ms | 1056-1117 ms |
| Explore, 4x CPU | Walk W5: box on screen | 421-527 ms, most opacity 0.91-1 (4 runs, 2 flashes). Base log :194, :198, :223, :227. | 627-737 ms at opacity 1 (40 runs), 0 drops |
| Planner, 4x CPU | #238 proof: most frame opacity | 0 (20 runs). Base log :77, :83, :154, :160. | 390 px `[1,1,1,0,0]`, 1280 px `[1,1,1,1,1]`. `proof238-vinext.log:68,74`. |
| Planner, 4x CPU | #238 proof: content after the first box | 377-524 ms | 910-939 ms when held. 401-403 ms in the 2 runs at opacity 0. |
| Planner, 4x CPU | Walk W5: box on screen | 75-147 ms, frames at opacity 0 (4 runs: 3 flashes, 1 straddle). Base log :193, :197, :222, :226. | 545-564 ms, or a straddle (13 of 40 runs) |

The project_manager ran the #238 proof 2 times on master `3f613c0` (the product files of `695cc92`). The result was the same.
Explore fast load: 0.151, 0.075, 0.076 and 0.076 (FAIL 4 of 4). Explore at 4x CPU: 0.61-1. Planner at 4x CPU: 0 in 19 of 20, 0.08 once.
Scratch logs are not committed.

### Panel decision

The panel chose option (a): keep the code design and the house rule "show after 300 ms, keep at least 500 ms".

1. No accepted gate breaks. The #212 check fails on master on the production runtime too.
2. A change to the hold (option b) cannot pass the #212 check inside #249. The box shows because of React's fallback throttle after the vinext fallback mount, not because of the hold. Master shows the box too.
3. A grace rule (no hold when the content comes within N ms of the fade-in start) needs a constant from one machine.
   It brings back a faint flash up to that opacity. It needs a special case for Try again, where the box is at full opacity at once. It still fails the #212 check.
4. The real fix is the root cause: no new Suspense fallback at mount, or a reveal that React does not throttle.
   That fix removes the faint flash and the hold cost. It is outside #249. #331 tracks it.

The cost, measured:

- A fast cold Explore load at 1x on the production runtime shows the map about 0.5 s later, behind a full box.
  The map comes 520-525 ms after the fade-in start, against 59-66 ms on master.
- At 4x CPU, a box that shows stays at least 500 ms, so the content also comes later.
  Explore: 1056-1117 ms after the first box, against 697-966 ms on master. Planner: 910-939 ms when held, against 377-524 ms.

The gain, measured:

- At 4x CPU, the Explore box stays at opacity 1 for 627-737 ms (40 of 40 runs, 0 drops).
  On master, it reaches 0.61-1 and leaves after 421-527 ms (2 of 4 walk runs are a flash).
- At 4x CPU, the planner box stays 545-564 ms, apart from the straddles (13 of 40 runs). On master, it is on screen 75-147 ms.

### Merge of origin/master

- `git fetch --depth=1000 origin master`, then `git merge --no-ff origin/master`: exit 0, no conflict. The clone stayed full (not shallow).
- Merge commit `ec8fc48`, parents `b5d663c` and `5f12cc0`. `5f12cc0` has #326 (#173).
- Git merged the #326 lines into `components/ui.tsx`, `planner-board.tsx` and `course-graph.tsx`. They change `requirementBadge`, the credits of placeholder courses and the next step text. They do not touch the loading path.
- The #249 change of the 6 product files is the same before and after the merge.
  `git diff -U0 695cc92 b5d663c` and `git diff -U0 5f12cc0 ec8fc48` on the 6 files, with the hunk headers removed: `cmp` exit 0.
- So this round did not run a new build or a new #238 proof on the merged head.

## Open

- F3 needs a person with a screen reader. The check is on #223.
- [#331](https://github.com/johnyuencm/CoursesPlanner/issues/331): the #212 check fails on the production runtime, on master too (the Explore box of a fast load, and the late map code lines of the #238 proof).
  The root cause is the new fallback of vinext `ClientSSRFalse` at mount and React's `FALLBACK_THROTTLE_MS`. Its fix also removes the hold cost of about 0.5 s on this path.
  #331 also lists the low findings TL327-2, TL327-3 and TL327-4.

## Verify

| Step | Exit | Result |
|------|------|--------|
| `npm ci` | 0 | 14 s, same lockfile as `origin/master` |
| `npm run typecheck` | 0 | Also 0 with `next-env.d.ts` and `tsconfig.tsbuildinfo` deleted |
| `npm test` | 0 | 529 tests, 529 pass, 0 fail |
| `npm run build` | 0 | 9.5 s, no `SecurityFatalError`. Output deleted after. |
| `npm run typecheck` at `fdbdc5f` | 0 | |
| `npm test` at `fdbdc5f` | 0 | 529 tests, 529 pass, 0 fail |
| Walk on `next dev` | 0 | 110 of 110 |
| Walk on `vite preview` (4 runs) | 0 | 110 of 110 each |
| #238 proof on `vite preview` | 1 | 50 of 56. The 6 FAIL lines are on master too ("The #238 proof on this branch"). |
| #238 proof on master `5f12cc0`, `vite preview` (fix round 1, 2 runs) | 1, 1 | 51 and 50 of 56. Base log. |
| Walk on master `5f12cc0`, `vite preview` (fix round 1, 2 runs, 1 run at 4x CPU) | 1, 1 | 55 and 57 of 110. The other FAIL lines check the #249 change. Base log appendix: W4 and W5 lines only. |
| Merge of `origin/master` `5f12cc0` (`ec8fc48`) | 0 | No conflict. The #249 lines of the 6 product files are the same (`cmp` exit 0). |
| `npm ci` after the merge | 0 | 14 s |
| `npm run typecheck` after the merge | 0 | Also 0 with `npx tsc --noEmit --incremental false` |
| `npm test` after the merge | 0 | 537 tests, 537 pass, 0 fail |
| `grep -rn "requirementBadge(" app components lib` after the merge | 0 | Each call has the new signature of #326 |
