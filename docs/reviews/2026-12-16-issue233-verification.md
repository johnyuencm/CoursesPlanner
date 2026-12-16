---
reviewed_head_sha: 8d4b285d4312c03c12be10efecc311e75430e248
---
# Issue 233 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/233` at `8d4b285` (branch `claude/233-quiet-status`, base `3420ed9`). This record is not the independent verification or review.

Commits:

- `f06c9b8` Explore map: zoom readout speaks only changes, through QuietStatus (#233)
- `a0e9bc1` Explore map: find status stays in the page, empty, before a search (#233)
- `4ab7450` Explore map: full screen status stays in the page, empty (#233)
- `8d4b285` docs: add the #233 layout and live region probe for the Explore map heading

Changed files: `components/course-graph.tsx`, `app/globals.css`, `tests/explore-loaded-status.test.ts`, `docs/reviews/2026-12-16-issue233-layout-probe.cjs` and this record.

## The problem

Three live regions in the Explore map heading mount with text. Some screen readers read a live region that mounts with text. Other screen readers do not read it (#140, #218).

| Region | Base markup | When it mounts with text |
|---|---|---|
| Zoom readout | `<span className="graph-zoom-readout" aria-live="polite">` | Each time the map lands, with "100%". The #211 live log shows it at 551 ms, together with the map summary. |
| Find status | `<span id="graph-find-status" className="graph-find-count" role="status">` | When the user types the first character of a search. |
| Full screen status | `<span className="graph-fullscreen-status" role="status">` | When full screen fails. |

So some screen readers say "100%" when the map lands. Other screen readers do not say the first find result or the full screen message.

## What changed

### One component: QuietStatus

`MapSummary` (#218, PR #240) is now `QuietStatus({ text, className, id })`. The map summary, the zoom readout, the find status and the full screen status use it. The logic is the same as in `MapSummary`. The component only gets two new props, `className` and `id`.

- At mount, the text is plain. An empty `<span role="status">` is next to it, in the same wrapper.
- Capture listeners on `document` (`pointerdown`, `keydown`, `click`, `input`, `change`) set the user-event flag (PR #240).
- Before a user event, a text change only changes the plain text.
- After a user event, the first text change moves the text into the region. The text stays in the region, so each later change speaks.

```mermaid
stateDiagram-v2
  direction LR
  state "Plain: text shows, region empty, nothing speaks" as Plain
  state "Live: the region holds the text, each change speaks" as Live
  [*] --> Plain: the map mounts
  Plain --> Plain: a text change before a user event
  Plain --> Live: the first text change after a user event
  Live --> Live: each later text change, also to empty text
```

```mermaid
flowchart LR
  H[".graph-panel-heading"] --> FF[".graph-search-wrap > .graph-find-field"]
  FF --> FC["QuietStatus span#graph-find-status.graph-find-count"]
  H --> GS["QuietStatus span.graph-summary"]
  H --> TB[".graph-view-toolbar"]
  TB --> ZR["QuietStatus span.graph-zoom-readout"]
  H --> FS["QuietStatus span.graph-fullscreen-status"]
  FC --> R1["span role=status"]
  GS --> R2["span role=status"]
  ZR --> R3["span role=status"]
  FS --> R4["span role=status"]
```

### The user-event rule for each region

| Region | What changes the text | Does a user event come first? | Base | Head |
|---|---|---|---|---|
| Map summary | Show, Find, a course click. Also the map's own effects after it lands. | Not always. The career target and the first course (#74) change it in effects. The flag keeps these changes silent (PR #240). | Not changed by this ticket | Not changed |
| Zoom readout | Zoom in, Zoom out, 100%, Fit. After a Fit, the canvas sets the zoom. | Yes. Scroll, pinch and double-click zoom are off. The canvas fits only for a new Fit request (`consumeGraphFitRequest`), and at mount there is none. | Mounts with "100%". Some screen readers say it at each landing. | "100%" is plain at mount. The first zoom change speaks. |
| Find status | Typing in `#graph-find`, and the find keys and buttons | Yes. `search` starts as "". Only `onChange` and user handlers change it. | Mounts with the first result. Only some screen readers say it. | In the page, empty. The first result is a change, so it speaks. |
| Full screen status | The Full screen button (`toggleFullscreen`) | Yes. The click comes first. The "blocked" message comes after an `await`, so the flag is already set. | Mounts with the message. Only some screen readers say it. | In the page, empty. The message is a change, so it speaks. |

"Full screen is not available in this browser." cannot show. When the browser has no full screen, the button is disabled (`disabled={!fullscreenSupported || fullscreenBusy}`).

### CSS

The visible text and the layout stay the same. The four classes `.graph-summary`, `.graph-zoom-readout`, `.graph-find-count` and `.graph-fullscreen-status` still select the wrappers. Three rules are new:

| Rule | Why |
|---|---|
| `.graph-find-count:has(> [role="status"]:empty) { margin-left: -0.5rem; }` | Before a search, the find status is an empty flex item in the find field. The field gap then adds 0.5rem. The margin cancels the gap. |
| `.graph-panel-heading .graph-zoom-readout { gap: 0; }` | The readout holds the plain text and the empty region. The 0.25rem gap from `.graph-panel-heading span` moves the text 2 px to the left. |
| `.graph-panel-heading > .graph-fullscreen-status:has(> [role="status"]:empty) { flex-basis: 0; margin-left: -1rem; }` | With no message, the status has no text. Without this rule, it takes its own line (`flex-basis: 100%`) and a 0.75rem row gap, so the heading gets 12 px taller. With the rule, it fits at the end of the summary line. |

The rules change only the size and the margin. They do not use `display: none` or `visibility: hidden`, because such a rule removes the empty region from the accessibility tree. Then the first text adds the region again, and only some screen readers say an added region.

The rule that gives the full screen status its own line now selects `.graph-panel-heading > .graph-fullscreen-status`. Before, it selected `.graph-panel-heading > span[role="status"]`. The #218 fix round kept that selector, so that a later status span also gets its own line. Now no direct child of the heading has the status role, because each status is a QuietStatus wrapper with a class. So the old selector selects nothing, and the rule names the class.

The find status keeps the id `graph-find-status` on its wrapper. The find field keeps `aria-describedby="graph-find-status"`, so its description is the result text, as before. Before a search, the description is empty. On base, the id did not exist before a search.

## Tests

`tests/explore-loaded-status.test.ts` renders the real `ExploreWorkspace` on the fake DOM (`tests/fake-dom.ts`).

- `regions()` now also counts elements that have an `aria-live` value other than "off". The zoom readout had `aria-live` and no role, so the old helper did not see it. Thus the five older tests that count the speaking regions now also fail when the zoom readout speaks at landing.
- Test 1: before the "Entire program" step, the zoom readout region already says the zoom that the user chose. So the step now counts only the regions that start to speak.
- New test 9, zoom readout: "100%" shows, the readout has one live region, and the region is empty. After Zoom in, the same region says "125%".
- New test 10, find status: `#graph-find-status` is in the page before a search, with one empty region. The user types "zzz". The same region says "No matches". The user clears the field. The status and its region stay in the page, empty.
- New test 11, full screen status: the browser rejects `requestFullscreen`. The status is in the page with one empty region. After a click on Full screen, the same region says "Full screen was blocked. You can still zoom and scroll the map here."

The find test needs one workaround. React's DOM code loads before the fake DOM. So React reads a text field as in a browser without the `input` event: it watches the field from `focusin` (with `attachEvent`), and it reads the value on `keyup`. The test adds empty `attachEvent` and `detachEvent` functions to the field. It sends `focusin`, then `input` and `keyup` for each value. The browser probe types with the real `input` event.

## Commands and results

| Command | Exit | Result |
|---|---|---|
| base `3420ed9`: `npm test` | 0 | 451 tests, 451 pass, 0 fail |
| slice 1 red (new tests, base component and CSS): `npx tsx --test --test-name-pattern="zoom readout\|#211\)\|career target\|without CS 5010" tests/explore-loaded-status.test.ts` | 1 | 6 tests, 0 pass, 6 fail. Five tests find `'100%'` among the speaking regions. Test 9 fails at "the region is in the page, empty" (`'100%' !== ''`). |
| slice 1 green at `f06c9b8`: `npx tsx --test tests/explore-loaded-status.test.ts` | 0 | 9 tests, 9 pass |
| slice 2 red (test 10 added, code of `f06c9b8`): `npx tsx --test --test-name-pattern="find status" tests/explore-loaded-status.test.ts` | 1 | 1 test, 0 pass, 1 fail: "the find status is in the page before a search" (actual `null`) |
| slice 2 green at `a0e9bc1`: the whole file | 0 | 10 tests, 10 pass |
| slice 3 red (test 11 added, code of `a0e9bc1`): `npx tsx --test --test-name-pattern="full screen status" tests/explore-loaded-status.test.ts` | 1 | 1 test, 0 pass, 1 fail: "the full screen status is in the page before a message, so its first message is a change" |
| slice 3 green at `4ab7450`: the whole file | 0 | 11 tests, 11 pass |
| head `8d4b285`: `npm run typecheck` | 0 | no error |
| head: `npm test` | 0 | 454 tests, 454 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo |
| head: `npm run build` | 0 | "Build complete." Five warnings: 3 `INEFFECTIVE_DYNAMIC_IMPORT` and 2 `MODULE_LEVEL_DIRECTIVE`. The base build gives the same five warnings. |
| `npx wrangler dev --config dist/server/wrangler.json --port 3233 --ip 127.0.0.1` | - | Served the base build and the head build in turn. Each server was stopped by process id after its runs. |
| `node docs/reviews/2026-12-16-issue233-layout-probe.cjs "$(npm root -g)" http://127.0.0.1:3233` | 0, 0 | Base and head: 12 of 12 states have the same layout. See "Browser probe". |
| `NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-14-issue218-browser-proof.cjs http://127.0.0.1:3233` | 1, 1 | Base and head: the same output, 24 PASS, 2 FAIL. See "The #218 browser proof". |

### Base versus head

| Run | Tests | Pass | Fail |
|---|---|---|---|
| base `3420ed9`: `npm test` | 451 | 451 | 0 |
| head `8d4b285`: `npm test` | 454 | 454 | 0 |
| head test file, base component and CSS: `npx tsx --test tests/explore-loaded-status.test.ts` | 11 | 3 | 8: tests 1, 2, 3, career target, no CS 5010, and the three new tests |
| head test file, head code: the same command | 11 | 11 | 0 |

The three new tests are tests 9, 10 and 11 in `tests/explore-loaded-status.test.ts`. The three #212 delay tests pass on base code too, because they do not count the speaking regions after the map lands.

## Mutation check

Each code mutant changes `components/course-graph.tsx` at `8d4b285`. Each run is `npx tsx --test tests/explore-loaded-status.test.ts` (11 tests). The script restored the file after each run, and `git status` was clean after the runs.

| Mutant | Exit | Result | Failing tests |
|---|---|---|---|
| M1: QuietStatus puts the text in the region at mount, with no plain text | 1 | 5 pass, 6 fail | 1, 2, 3, career target, no CS 5010, zoom readout |
| M2: the base find status, which mounts with the first result | 1 | 10 pass, 1 fail | find status |
| M3: the base zoom readout, `aria-live="polite"` with "100%" at mount | 1 | 5 pass, 6 fail | 1, 2, 3, career target, no CS 5010, zoom readout |
| M4: the base full screen status, which mounts with the message | 1 | 10 pass, 1 fail | full screen status |
| M5: the text never goes into the region | 1 | 6 pass, 5 fail | 1, no CS 5010, zoom readout, find status, full screen status |
| M6: no user-event flag, so the first change always speaks | 1 | 9 pass, 2 fail | career target, no CS 5010 |

M1 does not fail the find and full screen tests. The first text of these two regions is empty, so M1 also mounts them empty. M2 and M4 cover these two regions.

The fake DOM has no layout, so the browser probe checks the CSS. Each CSS mutant run adds one CSS rule to the head build (the fourth probe argument). The rule undoes one #233 rule. The table compares each run with base.

| CSS mutant | States that differ from base | Change |
|---|---|---|
| none (head as built) | 0 of 12 | - |
| C1: no margin on the empty find status | 10 of 12 | The find input is 8 px narrower in each state without a search. |
| C2: a 0.25rem gap in the zoom readout | 2 of 12 | The readout text is 2 px to the left at landing (1280 px and 390 px). |
| C3: the empty full screen status takes its own line | 10 of 12 | The heading is 12 px taller in each state without a message. |

So each CSS rule is necessary, and the probe finds its loss.

## Browser probe (Chromium, Playwright, production runtime)

`docs/reviews/2026-12-16-issue233-layout-probe.cjs` opens `/northeastern/computer-science-mscs-sea-8b0d00dbda/explore` at 1280 px and 390 px wide. It blocks requests to other hosts (0 such requests in each run). It makes `requestFullscreen` reject. It records six states: landing, Zoom in, Zoom out, find "zzz", find cleared, Full screen blocked.

The layout part has the boxes of the heading, the find field, the input, the Ctrl+F key, the find buttons, the summary, the toolbar and the readout. It also has the text boxes of the find status, the readout and the full screen status, and the page `scrollWidth`. Base and head have the same values in 12 of 12 states. Examples (1280 px / 390 px):

| Item | Value |
|---|---|
| heading height, no message | 233.33 / 436.94 |
| heading height, full screen message | 261.27 / 480.81 |
| find input width, no search | 326.55 / 198 |
| find input width, "No matches" | 304.98 / 122.05 |
| readout text box at landing | x 339.94, width 33.55 / x 78.22, width 33.55 |
| page `scrollWidth` | 1280 / 390 |

Live regions in the heading at 1280 px (390 px gives the same):

| State | Base: regions with text | Head: regions with text |
|---|---|---|
| landing | zoom readout "100%" | none. Four empty regions: find, summary, zoom, full screen. |
| Zoom in | zoom readout "125%" | zoom readout "125%", in the region that was empty |
| find "zzz" | find status "No matches", added with its text; zoom readout "100%" | find status "No matches", in the region that was empty; zoom readout "100%" |
| Full screen blocked | full screen status, added with its text; zoom readout "100%" | full screen status, in the region that was empty; zoom readout "100%" |

On head, the readout text box is the same as plain text at landing and in the region after Zoom out (x 339.94, y 486.42, width 33.55, height 15 at 1280 px). So the text does not move when it goes into the region.

## The #218 browser proof

`docs/reviews/2026-12-14-issue218-browser-proof.cjs` gives the same output on base and on head: 24 PASS, 2 FAIL. On head, the full screen line check passes: `display: block`, `order: 1`, a full line, and 11 px at both widths.

The two FAIL lines are "land: Course map loaded. speaks", at 1280 px and at 390 px. The log has no "Loading the course map" entry and no "Course map loaded." entry. Since #212, a load that ends within the 300 ms delay shows and says nothing. The local server is fast, so the map code probably lands within the delay. This branch does not change `components/explore-workspace.tsx`, and base fails in the same way.

## What this run did not check

- No real screen reader (NVDA, JAWS, VoiceOver, TalkBack). This Linux container has none. The tests and the probe check the DOM, not the speech.
- No Firefox or Safari run. The probe uses Chromium only.
- Browsers without `:has()` (Chrome before 105, Safari before 15.4, Firefox before 121) do not apply rules C1 and C3. In these browsers, the find input is 8 px narrower before a search, and the heading is 12 px taller with no full screen message. The live regions work the same. `app/globals.css` already uses `:has()` in another rule.
- The find unit test uses React's path for browsers without the `input` event (see "Tests"). The browser probe covers the real `input` event.
- "Full screen is not available in this browser." has no test. The button is disabled in that case, so the message cannot show.
- Any user event in the page sets the user-event flag, as for the map summary (PR #240). After the first user event, a text change that does not come from the user also speaks. No such change is known for the zoom readout, the find status or the full screen status.

## Possible follow-up (not changed)

- The #218 browser proof expects "Course map loaded." on each cold load. On a fast local server, the #212 delay keeps the load silent, so the two "land" checks fail on base and on head. The proof can slow the map code (for example with `page.route`), so that the load takes more than 300 ms.
