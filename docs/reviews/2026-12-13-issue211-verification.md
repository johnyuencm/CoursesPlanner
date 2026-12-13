---
reviewed_head_sha: fc5ef5ebb710c93bbd585b9fefb10aef634c59ad
---
# Issue 211 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/211-explore-loaded-live` at `13c0a0a` (branch `claude/211-explore-loaded-live`, base `7029015`). This record is not the independent verification or review.

The "Fix round" section at the end adds the checks at `fc5ef5e`, after the review nits N1 and N2.

Code commits:

- `50c32e3` fix(explore): say "Course map loaded." when the map lands (#211)
- `13c0a0a` fix(explore): also say "Course map loaded." when only the map code loads (#211)

`components/planner-board.tsx` is not changed. The branch merges with #153 (`claude/153-board-loaded-live`) with no conflict (see "Trial merge with #153").

## What changed

`components/explore-workspace.tsx` renders one polite status region (`<p className="sr-only" role="status">`) between the roadmap selector and the map. The text is "Course map loaded.", the same text as the planner board (#153).

- `components/course-graph.tsx` calls a new `onLanded` prop when the map shows the catalog.
- At mount, the view records if it must wait: `useState(!catalog || !mapCodeLoaded)`.
- `mapCodeLoaded` is a module flag. The `next/dynamic` loader sets it when the map code lands.
- The region says the text when the map landed and the view waited. Otherwise it stays empty.

```mermaid
flowchart TD
  W["ExploreWorkspace (outside the map code)"] --> R["p.sr-only role=status: always in the page"]
  W --> D["next/dynamic: CourseGraph"]
  D -->|map code missing| F["fallback: heading + LoadingState"]
  D -->|map code here| C["CourseGraph"]
  C -->|catalog here| L["onLanded: landed = true"]
  C --> G["GraphWorkspace"]
  G -->|no catalog| S["CatalogState: LoadingState or failure alert"]
  G -->|catalog| M["the map"]
  L --> R
```

```mermaid
stateDiagram-v2
  direction LR
  state "Waiting: the loading state speaks, region empty" as Waiting
  state "Failed: the failure alert speaks, region empty" as Failed
  state "Landed: region says Course map loaded." as Landed
  state "Ready at mount: map shows at once, region empty" as Ready
  [*] --> Waiting: view mounts without the catalog or the map code
  Waiting --> Waiting: one of the two lands, the other is still missing
  Waiting --> Failed: the catalog request fails
  Failed --> Waiting: Try again
  Waiting --> Landed: the catalog and the map code are both here
  Landed --> Landed: later render, no DOM change
  [*] --> Ready: view mounts with the catalog and the map code
```

### Why the region is outside the map code

The #153 pattern puts the region in both returns of the board. On Explore, those returns are inside the map code (`GraphWorkspace`). The map code is a separate file (`next/dynamic`, `ssr: false`). On a first visit, the catalog usually lands before the map code:

- A scratch probe on the base build: catalog first in 6 of 6 cold loads (catalog 187 to 289 ms, map code 192 to 330 ms). Warm reloads: map code first.
- The committed proof repeats this in its cold-load flow: catalog first in 4 of 4 cold loads (NOTE lines below).

With the region inside the map code, the region mounts with the catalog already here. So it stays silent, and a first visit hears nothing. Also, the `next/dynamic` fallback and the map are different React trees. A region in the fallback is not the node that changes its text. Mutants M1 and M1b of the first commit showed both failures.

### Decision: the map-code wait also speaks

The rule for both pages: a view that shows the loading state says once that the map loaded. A view that does not show it stays silent.

- On Plan (#153), only the catalog can be missing.
- On Explore, the catalog or the map code can be missing.
- Example: open Plan first, then Explore. The catalog is here, but the map code is not. The view shows "Loading the course map", then the map. The region says "Course map loaded." once (proof flow "from Plan").
- A page change with the catalog and the map code both here shows no loading state. The region stays silent (proof rows "page change").

The first commit (`50c32e3`) used `useState(!catalog)` only. It stayed silent in the "from Plan" case, although the loading state showed. Commit `13c0a0a` adds the map-code wait.

## Commands and results

| Command | Exit | Result |
|---|---|---|
| `npm ci` | 0 | dependencies installed |
| `npm run build` on base `7029015` | 0 | "Build complete." |
| `npx tsx --test tests/explore-loaded-status.test.ts`, first test version, base components | 1 | red: 0 pass, 1 fail, "the Explore view has a polite status region while the catalog loads" |
| the same, first test version, `50c32e3` components | 0 | green: 1 pass |
| `npx tsx --test tests/explore-loaded-status.test.ts`, final test, `50c32e3` components | 1 | red: 1 pass, 1 fail, "the region says that the map loaded" (expected `'Course map loaded.'`, actual `''`) |
| the same, final test, base `7029015` components | 1 | red: 0 pass, 2 fail, "the Explore view has a polite status region while the map code loads" and "... while the catalog loads" |
| the same, final test, `13c0a0a` | 0 | green: 2 pass |
| `npm run typecheck` | 0 | no error |
| `npm test` | 0 | 421 tests, 421 pass, 0 fail (base `7029015`: 419 pass) |
| `npm run build` | 0 | "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json --port 3211 --ip 127.0.0.1` | - | production build served on port 3211, stopped by PID after the run |
| `NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-13-issue211-browser-proof.cjs http://127.0.0.1:3211` | 0 | 66 PASS, 0 FAIL (1280 px and 390 px) |
| the same proof against the base `7029015` build on port 3211 | 1 | 10 PASS, 18 FAIL: no region (`count 0`), then `locator.evaluate: Timeout 8000ms exceeded.` |
| trial merge with #153, then `npm run typecheck` and `npm test` | 0, 0 | 422 tests, 422 pass, 0 fail; then `git merge --abort` |

`dist/` and `.vinext/` were deleted after the runs.

## Mutation check of the final test

Each mutant changes `13c0a0a`. Each was restored with `git checkout -- components/`.

| Mutant | Exit | Failed assertion |
|---|---|---|
| M1: the #153 pattern in both `GraphWorkspace` returns, no region in the Explore view | 1 | test 1 "the Explore view has a polite status region while the map code loads"; test 2 "... while the catalog loads" |
| M2: no mount guard, `{landed && ...}` | 1 | test 1 "the new view has the region, and it is silent" |
| M3: `{catalog && waited && ...}` (text before the map lands) | 1 | test 1 "while the map code loads, only one status region speaks (#140)"; test 2 fails too |
| M4: guard on the catalog only, `useState(!catalog)` (the first commit) | 1 | test 1 "the region says that the map loaded" |
| M5: guard on the map code only, `useState(!mapCodeLoaded)` | 1 | test 2 "the region says that the map loaded" |

## The unit test

`tests/explore-loaded-status.test.ts` runs the real `AppProvider` and the real `ExploreWorkspace` in React's client renderer on the fake DOM. `fetch` is the system boundary. A resolve hook holds the map code until the test calls `landMapCode`.

1. The catalog loads under another page. Then Explore mounts: the catalog is here, the map code is not. Only the loading state speaks. The region is empty. The map code lands. The same region says the text once. Zoom in does not change the region. A page change mounts a new, silent region.
2. A new provider (another program) mounts Explore with the map code here and no catalog. Only the loading state speaks. The catalog lands. The same region says the text once.

## Browser proof output (Chromium, Playwright, program `computer-science-mscs-sea-8b0d00dbda`)

The proof delays or fails `/api/catalog` with `page.route`, and holds the map code file (the chunk with "Map legend") until the flow releases it. A `MutationObserver` logs each DOM change inside a status region before the page scripts run. `checkVisibility()` leaves out the roadmap selector status, which is in a closed disclosure.

Flows:

- `load`: catalog delayed 1.5 s (map code first). Then Zoom in, then a page change Explore, Plan, Explore.
- `catalog first`: map code held until the catalog is here (the usual first-visit order).
- `cold load`: no delay. It notes which landed first.
- `from Plan`: Plan loads the catalog, then Explore. The map code is held until the loading state shows.
- `retry`: the first catalog request gets 503. Then Try again, which answers after 1 s.

```text
PASS [desktop 1280px] load: while the catalog loads, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
PASS [desktop 1280px] load: while the catalog loads, the region is in the page and silent (count 1)
PASS [desktop 1280px] load: after the map lands, the region says the message ("Course map loaded.")
PASS [desktop 1280px] load: the region is the same node as before the map landed, so it was in the page before its text changed
PASS [desktop 1280px] load: one status region says the message (["Course map loaded.","8 courses. 8 relationships. Selected CS 5010, 6 in focus."])
PASS [desktop 1280px] load: the region changed once, to the message (["Course map loaded."])
PASS [desktop 1280px] load: the accessibility tree has one status with the message (- status: Course map loaded.)
PASS [desktop 1280px] load: the region is visually hidden and takes no layout space (#144) (absolute, 1x1)
PASS [desktop 1280px] render: after Zoom in, the region did not change again (zoom 100% -> 125%)
PASS [desktop 1280px] page change: back on Explore, a new view has the region, and it is silent ({"text":"","marked":false})
PASS [desktop 1280px] page change: the region did not speak again (["Course map loaded."])
PASS [desktop 1280px] catalog first: the catalog is here, and the map is not
PASS [desktop 1280px] catalog first: until the map code lands, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
PASS [desktop 1280px] catalog first: until the map code lands, the region is in the page and silent (count 1)
PASS [desktop 1280px] catalog first: after the map lands, the region says the message ("Course map loaded.")
PASS [desktop 1280px] catalog first: the region is the same node as before the map landed, so it was in the page before its text changed
PASS [desktop 1280px] catalog first: one status region says the message (["Course map loaded.","8 courses. 8 relationships. Selected CS 5010, 6 in focus."])
PASS [desktop 1280px] catalog first: the region changed once, to the message (["Course map loaded."])
PASS [desktop 1280px] cold load: the region says the message ("Course map loaded.")
PASS [desktop 1280px] cold load: the region changed once, to the message, so it was in the page before its text changed (["Course map loaded."])
PASS [desktop 1280px] from Plan: while the map code loads, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
PASS [desktop 1280px] from Plan: while the map code loads, the region is in the page and silent (count 1)
PASS [desktop 1280px] from Plan: after the map lands, the region says the message ("Course map loaded.")
PASS [desktop 1280px] from Plan: the region is the same node as before the map landed, so it was in the page before its text changed
PASS [desktop 1280px] from Plan: one status region says the message (["Course map loaded.","8 courses. 8 relationships. Selected CS 5010, 6 in focus."])
PASS [desktop 1280px] from Plan: the region changed once, to the message (["Course map loaded."])
PASS [desktop 1280px] retry: after the load fails, the region is silent and no status speaks ([])
PASS [desktop 1280px] retry: the failure card is the one alert that speaks (["The course catalog did not loadCheck your connection, or try later. Try again"])
PASS [desktop 1280px] retry: while the catalog loads again, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
PASS [desktop 1280px] retry: after the map lands, the region says the message ("Course map loaded.")
PASS [desktop 1280px] retry: the region is the same node as before the map landed, so it was in the page before its text changed
PASS [desktop 1280px] retry: one status region says the message (["Course map loaded.","8 courses. 8 relationships. Selected CS 5010, 6 in focus."])
PASS [desktop 1280px] retry: the region changed once, to the message (["Course map loaded."])
PASS [phone 390px] load: while the catalog loads, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
PASS [phone 390px] load: while the catalog loads, the region is in the page and silent (count 1)
PASS [phone 390px] load: after the map lands, the region says the message ("Course map loaded.")
PASS [phone 390px] load: the region is the same node as before the map landed, so it was in the page before its text changed
PASS [phone 390px] load: one status region says the message (["Course map loaded.","8 courses. 8 relationships. Selected CS 5010, 6 in focus."])
PASS [phone 390px] load: the region changed once, to the message (["Course map loaded."])
PASS [phone 390px] load: the accessibility tree has one status with the message (- status: Course map loaded.)
PASS [phone 390px] load: the region is visually hidden and takes no layout space (#144) (absolute, 1x1)
PASS [phone 390px] render: after Zoom in, the region did not change again (zoom 100% -> 125%)
PASS [phone 390px] page change: back on Explore, a new view has the region, and it is silent ({"text":"","marked":false})
PASS [phone 390px] page change: the region did not speak again (["Course map loaded."])
PASS [phone 390px] catalog first: the catalog is here, and the map is not
PASS [phone 390px] catalog first: until the map code lands, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
PASS [phone 390px] catalog first: until the map code lands, the region is in the page and silent (count 1)
PASS [phone 390px] catalog first: after the map lands, the region says the message ("Course map loaded.")
PASS [phone 390px] catalog first: the region is the same node as before the map landed, so it was in the page before its text changed
PASS [phone 390px] catalog first: one status region says the message (["Course map loaded.","8 courses. 8 relationships. Selected CS 5010, 6 in focus."])
PASS [phone 390px] catalog first: the region changed once, to the message (["Course map loaded."])
PASS [phone 390px] cold load: the region says the message ("Course map loaded.")
PASS [phone 390px] cold load: the region changed once, to the message, so it was in the page before its text changed (["Course map loaded."])
PASS [phone 390px] from Plan: while the map code loads, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
PASS [phone 390px] from Plan: while the map code loads, the region is in the page and silent (count 1)
PASS [phone 390px] from Plan: after the map lands, the region says the message ("Course map loaded.")
PASS [phone 390px] from Plan: the region is the same node as before the map landed, so it was in the page before its text changed
PASS [phone 390px] from Plan: one status region says the message (["Course map loaded.","8 courses. 8 relationships. Selected CS 5010, 6 in focus."])
PASS [phone 390px] from Plan: the region changed once, to the message (["Course map loaded."])
PASS [phone 390px] retry: after the load fails, the region is silent and no status speaks ([])
PASS [phone 390px] retry: the failure card is the one alert that speaks (["The course catalog did not loadCheck your connection, or try later. Try again"])
PASS [phone 390px] retry: while the catalog loads again, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
PASS [phone 390px] retry: after the map lands, the region says the message ("Course map loaded.")
PASS [phone 390px] retry: the region is the same node as before the map landed, so it was in the page before its text changed
PASS [phone 390px] retry: one status region says the message (["Course map loaded.","8 courses. 8 relationships. Selected CS 5010, 6 in focus."])
PASS [phone 390px] retry: the region changed once, to the message (["Course map loaded."])
NOTE [desktop 1280px] cold load: catalog 201 ms, map code 256 ms, catalog first
NOTE [phone 390px] cold load: catalog 191 ms, map code 239 ms, catalog first
66 PASS, 0 FAIL
```

The second text in "one status region says the message" is the map summary (`<span role="status">` in `course-graph.tsx`). It exists on base too, and this change does not touch it.

### The same proof against the base build

```text
PASS [desktop 1280px] load: while the catalog loads, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
FAIL [desktop 1280px] load: while the catalog loads, the region is in the page and silent (count 0)
FAIL [desktop 1280px] delayedCatalog: the flow ran to the end (locator.evaluate: Timeout 8000ms exceeded.)
PASS [desktop 1280px] catalog first: the catalog is here, and the map is not
PASS [desktop 1280px] catalog first: until the map code lands, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
FAIL [desktop 1280px] catalog first: until the map code lands, the region is in the page and silent (count 0)
FAIL [desktop 1280px] catalogFirst: the flow ran to the end (locator.evaluate: Timeout 8000ms exceeded.)
FAIL [desktop 1280px] coldLoad: the flow ran to the end (locator.textContent: Timeout 8000ms exceeded.)
PASS [desktop 1280px] from Plan: while the map code loads, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
FAIL [desktop 1280px] from Plan: while the map code loads, the region is in the page and silent (count 0)
FAIL [desktop 1280px] fromPlan: the flow ran to the end (locator.evaluate: Timeout 8000ms exceeded.)
FAIL [desktop 1280px] retry: after the load fails, the region is silent and no status speaks ([])
PASS [desktop 1280px] retry: the failure card is the one alert that speaks (["The course catalog did not loadCheck your connection, or try later. Try again"])
FAIL [desktop 1280px] retry: the flow ran to the end (locator.evaluate: Timeout 8000ms exceeded.)
PASS [phone 390px] load: while the catalog loads, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
FAIL [phone 390px] load: while the catalog loads, the region is in the page and silent (count 0)
FAIL [phone 390px] delayedCatalog: the flow ran to the end (locator.evaluate: Timeout 8000ms exceeded.)
PASS [phone 390px] catalog first: the catalog is here, and the map is not
PASS [phone 390px] catalog first: until the map code lands, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
FAIL [phone 390px] catalog first: until the map code lands, the region is in the page and silent (count 0)
FAIL [phone 390px] catalogFirst: the flow ran to the end (locator.evaluate: Timeout 8000ms exceeded.)
FAIL [phone 390px] coldLoad: the flow ran to the end (locator.textContent: Timeout 8000ms exceeded.)
PASS [phone 390px] from Plan: while the map code loads, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
FAIL [phone 390px] from Plan: while the map code loads, the region is in the page and silent (count 0)
FAIL [phone 390px] fromPlan: the flow ran to the end (locator.evaluate: Timeout 8000ms exceeded.)
FAIL [phone 390px] retry: after the load fails, the region is silent and no status speaks ([])
PASS [phone 390px] retry: the failure card is the one alert that speaks (["The course catalog did not loadCheck your connection, or try later. Try again"])
FAIL [phone 390px] retry: the flow ran to the end (locator.evaluate: Timeout 8000ms exceeded.)
NOTE [desktop 1280px] cold load: catalog 194 ms, map code 244 ms, catalog first
NOTE [phone 390px] cold load: catalog 228 ms, map code 279 ms, catalog first
10 PASS, 18 FAIL
```

## Trial merge with #153

- `git fetch origin claude/153-board-loaded-live`: `FETCH_HEAD` `8f356b174dacbd51c6169d8900922a483ef33f79`, merge base `7029015`.
- `git merge --no-commit --no-ff FETCH_HEAD`: "Automatic merge went well". No conflict.
- `npm run typecheck`: exit 0. `npm test`: exit 0, 422 tests, 422 pass, 0 fail. Both #211 tests and the #153 test pass.
- `git merge --abort`: the branch is back at `13c0a0a`.

## Acceptance map

- AC1, one polite region says that the map landed, once: proof rows "after the map lands" and "one status region says the message" in all five flows, at both widths. Unit tests 1 and 2.
- AC2, the region is in the page, empty, before its text changes, and does not repeat: proof rows "the region is the same node" and "the region changed once"; "render: after Zoom in"; "page change". Unit test 1 (Zoom in, then a page change).
- AC3, the #140 rule: proof rows "only the loading state speaks (#140)" in the load, catalog first, from Plan and retry flows. First assertion of each unit test.
- AC4, a test, typecheck, test and build: the table above.
- Failure path: proof rows "retry: after the load fails, the region is silent and no status speaks" and "retry: the failure card is the one alert that speaks". Unit test 3 (fix round).

## Notes and risks

- Not run: a real screen reader (NVDA, JAWS, VoiceOver) and a real phone. The 390 px runs use a Chromium viewport.
- The load order was measured on the local production runtime only. The fix does not depend on the order: the proof forces each order.
- `mapCodeLoaded` is module state. It is true after the first view in a browser tab loads the map code. A full reload resets it. It is false on the server, where `ssr: false` never runs the loader.
- At `13c0a0a`, `onLanded` was an inline arrow. The `CourseGraph` effect ran again after each render of the view. React skipped the update, because the value did not change. The fix round (`ac2b163`) passes a stable callback (review nit N1).
- The page has an empty alert, the framework's route announcer (`<next-route-announcer>`). The proof counts only alerts with text, as in #153.
- The roadmap selector has its own polite status ("Loading universities…"). It is in a closed disclosure, so a screen reader does not read it, and it does not break the #140 rule. This change does not touch it.

## Fix round (review nits N1 and N2)

The tech_lead and project_manager seat gave PASS-WITH-NITS at `dffc0aa`. Its record is `docs/reviews/2026-12-13-issue211-tech_lead-project_manager.md`. The implementer fixed both nits on top of `73badf5`.

Code commits:

- `ac2b163` fix(explore): pass a stable onLanded to the map (#211 review N1)
- `fc5ef5e` test(explore): cover the failed load and Try again order (#211 review N2)

### N1: a stable `onLanded`

- `ExploreWorkspace` passes `markLanded`, which is `useCallback(() => setLanded(true), [])`.
- The `CourseGraph` effect now runs only when the catalog changes. It does not run after each render of the view.
- The `onLanded` JSDoc has a new line: "May be called more than once; keep it idempotent."
- The behavior does not change, so N1 has no new test. A test that counts effect runs tests the code structure, not the behavior.

### N2: the failed load, then Try again

Unit test 3 in `tests/explore-loaded-status.test.ts` does these steps:

1. A new provider loads the catalog. The first request fails with `TypeError("Failed to fetch")`.
2. Only the failure alert speaks. No status region speaks. The loaded region is empty.
3. The test clicks Try again. The loading state is the only status that speaks (#140). The region is still empty.
4. The second request answers. The same region says "Course map loaded." once.

The red proof uses mutants, because the real code already handled this order. Each mutant is wrong only for the failure order. With each mutant, tests 1 and 2 pass and test 3 fails:

| Mutant | File | Test 3 fails at |
|---|---|---|
| N2-a: speak when the load ends (`!catalogBusy`) | `components/course-graph.tsx` | "after the load fails, no status region speaks" |
| N2-b: speak on the catalog or an error (`catalog \|\| catalogError`) | `components/course-graph.tsx` | "after the load fails, no status region speaks" |
| N2-c: stay silent after an error (`waited` turns false on `catalogError`) | `components/explore-workspace.tsx` | "the region says that the map loaded" |

With the real code, the file runs 3 tests, and 3 pass.

### Checks at `fc5ef5e`

| Check | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm test` | exit 0, 422 tests, 422 pass, 0 fail (421 before the fix round) |
| `npm run build` | exit 0 |
| Browser proof on the fix build (`wrangler dev`, port 3211) | exit 0, 66 PASS, 0 FAIL |
| `git merge-tree --write-tree HEAD FETCH_HEAD` with #153 (`8f356b1`) | exit 0, no conflict |

- The proof ran at 1280 px (desktop) and 390 px (phone). All five flows pass at both widths.
- Cold load: the catalog landed first at both widths (desktop: catalog 193 ms, map code 232 ms; phone: catalog 216 ms, map code 258 ms).
- The retry rows pass at both widths. The failure card is the one alert that speaks. The loading state is the only status while the catalog loads again. The region says the message once.
- The implementer stopped the server by its PIDs, then deleted `dist/` and `.vinext/`.
- The merge check found no conflict. The implementer did not run the test suite on a merged tree in this round.
