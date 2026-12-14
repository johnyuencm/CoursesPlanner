---
reviewed_head_sha: 9666ec3a30cdc4184c091e0cdc8f7370d2823852
---
# Issue 218 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/218-test-order` at `14b3989` (branch `claude/218-explore-test-order`, base `bc4ce64`). This record is not the independent verification or review.

The "Fix round" section at the end adds the checks at `9666ec3`, after the review finding F1.

Code commits:

- `be321d7` test(explore): let each loaded-status test pass alone (#218)
- `14b3989` fix(explore): keep the map summary silent when the map mounts (#218)

`components/explore-workspace.tsx` is not changed. The "Course map loaded." behavior stays the same.

## The two problems

Both problems come from the #211 user advocate review (`docs/reviews/2026-12-13-issue211-user_advocate.md`, rows N1 and N2).

- N1: only test 1 in `tests/explore-loaded-status.test.ts` lands the map code. Tests 2 and 3 use the map code from test 1. Each of them fails when it runs alone.
- N2: the map summary (`<span role="status">` in `components/course-graph.tsx`) mounts with its text. It mounts at the same time as "Course map loaded.". Some screen reader and browser pairs read a status region that mounts with text. Then the user hears two messages.

The #211 live log on the production runtime shows N2 on the old code:

```text
 551 ms INSERTED status (map summary)            "8 courses. 8 relationships. Selected CS 5010, 6 in focus."
 551 ms INSERTED span.graph-zoom-readout          "100%"
 585 ms status.sr-only                            "Course map loaded."
```

## What changed

### N1: each test loads the map code itself

- `landMap()` lands the map code and waits for the map inside `act`.
- `loadMapCodeFirst(t)` mounts a separate view with a new provider. It answers the catalog request, lands the map code and checks that the map shows. Then it unmounts the view.
- Tests 2 and 3 call `loadMapCodeFirst(t)` before their own view mounts.

The helper needs a catalog. Without the catalog, the map code does not change the DOM, because the map view and the loading fallback look the same. With the catalog, the helper can wait until the map shows.

```mermaid
sequenceDiagram
  participant T as Test 2 or 3
  participant H as loadMapCodeFirst
  participant V as Separate view
  T->>H: call before its own view mounts
  H->>V: mount with a new provider
  H->>V: answer the catalog request
  H->>V: land the map code, wait for the map
  H->>V: unmount
  H-->>T: the map code is here
  T->>T: mount its own view and run its checks
```

### N2: the map summary does not speak when the map mounts

`MapSummary` in `components/course-graph.tsx` renders the map summary.

- At mount, the map summary is plain text. An empty status region is next to it.
- At the first text change, the plain text goes away and the status region gets the text. The region was in the page and empty, so every screen reader reads this change.
- Each later change is a change inside the same region, so it also speaks.
- A new mount, for example after a page change, starts again with plain text.

```mermaid
stateDiagram-v2
  direction LR
  state "Mounted: plain text shows, region empty, nothing speaks" as Mounted
  state "Changed: region holds the text, each change speaks" as Changed
  [*] --> Mounted: the map mounts
  Mounted --> Mounted: render with the same text
  Mounted --> Changed: first text change (Show, Find, a course click)
  Changed --> Changed: each later text change
```

`app/globals.css` line 454 now selects `.graph-panel-heading > .graph-summary`. Before, it selected `.graph-panel-heading > span[role="status"]`. The map summary keeps its own full line in the heading. The browser proof shows the same layout and the same text style before and after the first change. The fix round changes this rule again (see "Fix round").

### Decision: keep the status region

The issue gives two options. The implementer checked both options and a third one.

| Option | Decision | Reason |
|---|---|---|
| Remove `role="status"` | Rejected | A Find result keeps focus in the find field (`#graph-find`). Then only this region tells the user which course is selected. Mutant M1 shows that a later change then does not speak. |
| Mount the region empty, then set the text after the map lands | Rejected | The text change happens inside a region that is in the page. So every screen reader reads the map summary at each landing, together with "Course map loaded.". Mutant M2 shows this. |
| Plain text at mount with an empty region next to it; the text moves into the region at the first change | Chosen | Nothing speaks at mount. Each later change speaks. Sighted users see the same text. |

## Commands and results

All single-test runs use the `npm test` loader and flag (`tsx --test`), plus `--test-name-pattern`. The patterns are:

- test 1: "when the Explore map lands after a load"
- test 2: "when the catalog lands after the map code"
- test 3: "when the catalog load fails"

| Command | Exit | Result |
|---|---|---|
| base `bc4ce64`: `npx tsx --test tests/explore-loaded-status.test.ts` | 0 | 3 tests, 3 pass |
| base: `npx tsx --test --test-name-pattern "<test 1>" tests/explore-loaded-status.test.ts` | 0 | 1 test, 1 pass |
| base: the same command for test 2 | 1 | red: 1 test, 0 pass, 1 fail, "the map lands" (expected `true`, actual `false`) |
| base: the same command for test 3 | 1 | red: 1 test, 0 pass, 1 fail, "after the load fails, no status region speaks" (`1 !== 0`) |
| test file of `be321d7`, base components: each test alone, then the whole file | 0, 0, 0, 0 | 1 pass each; whole file 3 pass |
| test file of `14b3989`, base components and CSS: the whole file | 1 | red: 3 tests, 0 pass, 3 fail, "only one status region speaks, and it says that the map loaded" |
| the same files: each test alone | 1, 1, 1 | red: 0 pass each, with the same message. The actual list adds `'8 courses. 8 relationships. Selected CS 5010, 6 in focus.'` |
| head `14b3989`: each test alone | 0, 0, 0 | green: 1 pass each, no React `act` warning |
| head: `npx tsx --test tests/explore-loaded-status.test.ts` | 0 | 3 tests, 3 pass |
| head: `npm run typecheck` | 0 | no error |
| head: `npm test` | 0 | 437 tests, 437 pass, 0 fail (base `bc4ce64`: 437 tests, 437 pass) |
| head: `npm run build` | 0 | "Build complete." Five warnings: 3 `INEFFECTIVE_DYNAMIC_IMPORT` (`app/layout.tsx`, `node_modules/vinext/dist/shims/slot.js`, `node_modules/vinext/dist/shims/default-global-error.js`) and 2 `MODULE_LEVEL_DIRECTIVE` ("use no memo" in `node_modules/react-compiler-runtime/dist/index.js`). This branch does not change these files. |
| `npx wrangler dev --config dist/server/wrangler.json --port 3218 --ip 127.0.0.1` | - | head build served on port 3218, stopped after each run |
| `NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-14-issue218-browser-proof.cjs http://127.0.0.1:3218` | 0 | 24 PASS, 0 FAIL (1280 px and 390 px). Two runs on two separate builds of the head code gave the same output. |
| the literal command in the issue: `node --test --test-name-pattern "<test 3>" tests/explore-loaded-status.test.ts` | 1, 1 | fails on base and on head with the same loader error: `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../node_modules/next/dist/shared/lib/app-router-context.shared-runtime'`. Plain Node cannot load this file without tsx. |

The test count stays at 437. The change makes three tests stronger and adds no new test.

`.next`, `dist/` and `.vinext/` were deleted after the runs.

### Base versus head

| Test file | Components and CSS | Each test alone | Whole file |
|---|---|---|---|
| base | base | 1 pass, 2 fail (N1) | 3 pass |
| `be321d7` | base | 3 pass | 3 pass |
| `14b3989` | base | 0 pass, 3 fail (N2) | 0 pass, 3 fail (N2) |
| `14b3989` | `14b3989` | 3 pass | 3 pass |

## Mutation check of the final test

Each mutant changes `MapSummary` at `14b3989`. Each one was restored with `git checkout -- components/course-graph.tsx`.

| Mutant | Exit | Result |
|---|---|---|
| M1: no status region, plain text only | 1 | 2 pass, 1 fail: test 1 "one more status region speaks" |
| M2: the region mounts empty, and an effect sets the text after mount | 1 | 0 pass, 3 fail: "only one status region speaks, and it says that the map loaded" |
| M3: no region at mount; a region with text is added at the first change | 1 | 2 pass, 1 fail: test 1 "the summary region was in the page, silent, before its text changed, so a screen reader hears the change" |

## The unit test

`tests/explore-loaded-status.test.ts` runs the real `AppProvider` and the real `ExploreWorkspace` in React's client renderer on the fake DOM. `fetch` is the system boundary. A resolve hook holds the map code until the test calls `landMapCode`. The test model is the #140 rule: a status region with text speaks, and an empty one stays silent until its text changes.

1. Test 1, after the map lands: the map summary shows, and only "Course map loaded." speaks. Then the user selects Show > Entire program. One more status region speaks, with the new map summary. That region was in the page and silent before. "Course map loaded." does not repeat. After a page change, no status region speaks.
2. Tests 2 and 3: each test loads the map code first. After the map lands, only "Course map loaded." speaks.

## Browser proof output (Chromium, Playwright, program `computer-science-mscs-sea-8b0d00dbda`)

`docs/reviews/2026-12-14-issue218-browser-proof.cjs` runs on the production runtime (vinext on `wrangler dev`). A `MutationObserver` starts before the page scripts. It logs two kinds of events:

- "changed": a DOM change inside a status region that was in the page. Every screen reader reads it.
- "added": a status region added with its text. Some screen readers read it.

The flow is a cold load of Explore, then Show > Entire program, then a Find result, then a page change (Plan, then Explore).

```text
PASS [desktop 1280px] land: the map summary shows (8 courses. 8 relationships. Selected CS 5010, 6 in focus.)
PASS [desktop 1280px] land: the summary region is in the page, and it is empty
PASS [desktop 1280px] land: Course map loaded. speaks ([{"kind":"added","text":"Loading universities…"},{"kind":"added","text":"Loading the course mapReading the official catalog and the plan saved in this browser."},{"kind":"changed","text":"Select a university to browse its ready programs."},{"kind":"changed","text":"Course map loaded."}])
PASS [desktop 1280px] land: the map summary does not speak ([])
PASS [desktop 1280px] land: the summary has its own full line in the heading ({"display":"block","order":"1","width":606,"line":606})
PASS [desktop 1280px] Entire program: the summary region says the new summary (114 courses. 80 relationships. Selected CS 5010, 6 in focus.)
PASS [desktop 1280px] Entire program: Course map loaded. does not speak again ([{"kind":"changed","text":"114 courses. 80 relationships. Selected CS 5010, 6 in focus."}])
PASS [desktop 1280px] Entire program: the text in the region looks the same as the first text ({"inner":{"size":"11px","line":"15.95px","color":"rgb(100, 109, 123)"},"outer":{"size":"11px","line":"15.95px","color":"rgb(100, 109, 123)"},"filled":true})
PASS [desktop 1280px] Find: the summary region says "Selected CS 2550" ([{"kind":"changed","text":"2 courses. 1 relationship. Selected CS 2550, 2 in focus."}])
PASS [desktop 1280px] Find: focus stays in the find field
PASS [desktop 1280px] page change: the map summary shows, and its region is empty
PASS [desktop 1280px] page change: nothing speaks ([{"kind":"added","text":"Loading universities…"},{"kind":"changed","text":"Select a university to browse its ready programs."}])
PASS [phone 390px] land: the map summary shows (8 courses. 8 relationships. Selected CS 5010, 6 in focus.)
PASS [phone 390px] land: the summary region is in the page, and it is empty
PASS [phone 390px] land: Course map loaded. speaks ([{"kind":"added","text":"Loading universities…"},{"kind":"added","text":"Loading the course mapReading the official catalog and the plan saved in this browser."},{"kind":"changed","text":"Select a university to browse its ready programs."},{"kind":"changed","text":"Course map loaded."}])
PASS [phone 390px] land: the map summary does not speak ([])
PASS [phone 390px] land: the summary has its own full line in the heading ({"display":"block","order":"1","width":340,"line":340})
PASS [phone 390px] Entire program: the summary region says the new summary (114 courses. 80 relationships. Selected CS 5010, 6 in focus.)
PASS [phone 390px] Entire program: Course map loaded. does not speak again ([{"kind":"changed","text":"114 courses. 80 relationships. Selected CS 5010, 6 in focus."}])
PASS [phone 390px] Entire program: the text in the region looks the same as the first text ({"inner":{"size":"11px","line":"15.95px","color":"rgb(100, 109, 123)"},"outer":{"size":"11px","line":"15.95px","color":"rgb(100, 109, 123)"},"filled":true})
PASS [phone 390px] Find: the summary region says "Selected CS 2550" ([{"kind":"changed","text":"2 courses. 1 relationship. Selected CS 2550, 2 in focus."}])
PASS [phone 390px] Find: focus stays in the find field
PASS [phone 390px] page change: the map summary shows, and its region is empty
PASS [phone 390px] page change: nothing speaks ([{"kind":"added","text":"Loading universities…"},{"kind":"changed","text":"Select a university to browse its ready programs."}])
24 PASS, 0 FAIL
```

The log has other entries. They are older than this change, and this change does not touch them:

- "Loading universities…" (added) and "Select a university to browse its ready programs." (changed) come from the roadmap selector. They are inside a closed disclosure, so they do not speak.
- "Loading the course map…" (added) is the loading state. It speaks by design (#140).

## What this run did not check

- No test with a real screen reader (NVDA with Firefox, VoiceOver with Safari). This Linux container has neither. The proof logs DOM changes, but it does not run a screen reader. After the fix, the summary region is empty at mount, so no pair can read the map summary at mount.
- No browser run on a base build in this run. The base evidence on the production runtime is the #211 live log above.

## Possible follow-ups (not changed)

These regions have the same class of problem: a live region that mounts with text. They are outside this ticket.

- `components/course-graph.tsx:863`: the zoom readout `<span className="graph-zoom-readout" aria-live="polite">` mounts with "100%". The #211 live log shows it inserted at 551 ms, together with the map summary.
- `components/course-graph.tsx:812`: the find status `#graph-find-status` (`role="status"`) mounts with its text when the user types the first character of a search.
- `components/course-graph.tsx:880`: the full screen message `.graph-fullscreen-status` (`role="status"`) mounts with its text when full screen fails.

## Fix round (review finding F1)

The tech_lead and project_manager seat gave PASS-WITH-NITS at `7bd0247`. Its record is `docs/reviews/2026-12-14-issue218-tech_lead-project_manager.md`. The implementer fixed F1 on top of `96f8a11`.

Code commit:

- `9666ec3` fix(explore): keep the full screen message on its own line (#218)

### F1: the full screen message lost its own line

- The full screen message (`<span className="graph-fullscreen-status" role="status">`) is a direct child of `.graph-panel-heading`.
- On base, the rule `.graph-panel-heading > span[role="status"]` selected the message. The rule puts it on its own full line under the controls, in the `--fs-2xs` font size.
- Commit `14b3989` changed the selector to `.graph-panel-heading > .graph-summary`. Then only `.graph-panel-heading span { display: flex; ... }` applied to the message, so it sat inline in the control row.
- The fix keeps the base selector and adds the wrapper: `.graph-panel-heading > span[role="status"], .graph-panel-heading > .graph-summary`. Against base, the diff only adds a selector.
- The fix keeps the base selector, not a new `.graph-fullscreen-status` selector. Then each status span that base styled keeps its line, also a later one.
- The inner summary region is not a direct child of the heading, so the restored selector does not select it.

```mermaid
flowchart LR
  H[".graph-panel-heading"] --> C["controls (search, zoom, Fit, Full screen)"]
  H --> FS["span.graph-fullscreen-status role=status"]
  H --> GS["span.graph-summary"]
  GS --> R["span role=status (not a direct child of the heading)"]
  S1["base: > span[role=status]"] -.-> FS
  S2["14b3989: > .graph-summary"] -.-> GS
  S3["9666ec3: > span[role=status], > .graph-summary"] -.-> FS
  S3 -.-> GS
```

### The check

The browser proof has a new step at the end of each flow:

1. The proof makes `Element.prototype.requestFullscreen` reject.
2. The proof clicks Full screen. The view shows "Full screen was blocked. You can still zoom and scroll the map here."
3. The proof checks four things: `display: block`, `order: 1`, the message fills the heading line, and its font size is the map summary font size.

The unit tests use a fake DOM without CSS layout. So the check is in the browser proof, where it reads the rendered layout, not the selector text.

| Build | Exit | Result |
|---|---|---|
| `96f8a11` (before the fix) | 1 | red: 24 PASS, 2 FAIL. Desktop: `{"display":"flex","order":"0","size":"12px","summarySize":"11px","width":386,"line":606}`. Phone: `{"display":"flex","order":"0","size":"12px","summarySize":"11px","width":340,"line":340}` |
| `9666ec3` (after the fix) | 0 | green: 26 PASS, 0 FAIL. Desktop: `{"display":"block","order":"1","size":"11px","summarySize":"11px","width":606,"line":606}`. Phone: the same with `"width":340,"line":340` |

On the phone, the message filled the line before the fix too, because it wraps. The check failed there on `display`, `order` and the font size.

In both runs, the 24 older lines of the proof are the same as in the first proof run.

New proof lines at `9666ec3`:

```text
PASS [desktop 1280px] full screen blocked: the message has its own full line in the heading, in the summary font size ({"text":"Full screen was blocked. You can still zoom and scroll the map here.","display":"block","order":"1","size":"11px","summarySize":"11px","width":606,"line":606})
PASS [phone 390px] full screen blocked: the message has its own full line in the heading, in the summary font size ({"text":"Full screen was blocked. You can still zoom and scroll the map here.","display":"block","order":"1","size":"11px","summarySize":"11px","width":340,"line":340})
26 PASS, 0 FAIL
```

### Checks at `9666ec3`

| Check | Exit | Result |
|---|---|---|
| `npm run typecheck` | 0 | no error |
| `npm test` | 0 | 437 tests, 437 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo |
| `npx tsx --test --test-name-pattern "<test 1>" tests/explore-loaded-status.test.ts` | 0 | 1 test, 1 pass, no warning |
| the same command for test 2 | 0 | 1 test, 1 pass, no warning |
| the same command for test 3 | 0 | 1 test, 1 pass, no warning |
| `npm run build` | 0 | "Build complete." The same five warnings as before the fix |
| `npx wrangler dev --config dist/server/wrangler.json --port 3218 --ip 127.0.0.1`, then the browser proof | 0 | 26 PASS, 0 FAIL (1280 px and 390 px). Wrangler was stopped by process group after each run. |

`.next`, `dist/` and `.vinext/` were deleted after the runs.

The build row in "Commands and results" now names all five warnings. The first version of this record named only one. The three saved build logs (`14b3989`, `96f8a11`, `9666ec3`) give the same five warnings.
