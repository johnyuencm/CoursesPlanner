---
reviewed_head_sha: 01385b2cbf8dd3c31b39930d57a6f49bc3c7d899
---
# Issue 255 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/255` (branch `claude/255-quiet-find-count`, base `1462b09`). This record is not the independent verification or review.

- First round: at `644798a`.
- Fix round: at `4814fe2`, after the tech lead and project manager review (PASS-WITH-NITS, `docs/reviews/2026-12-20-issue255-tech_lead-project_manager.md`). It fixes the review findings L1 and L2. See "Fix round: review L1 and L2".
- Second fix round: at `01385b2`, after the user advocate review (PASS-WITH-NITS, `docs/reviews/2026-12-20-issue255-user_advocate.md`). It fixes the review finding M1. See "Second fix round: user advocate M1".

Commits, first round:

- `58fdc0d` fix(explore): speak the find result once the typing stops (#255)
- `c6ee855` fix(roadmaps): keep the selector status silent at mount (#255)
- `83bddc4` fix(roadmaps): keep retry focus on the status region of the line (#255, #220)
- `33c572d` docs(explore): say exactly when the find status speaks (#255)
- `7b471f9` test(live): add the #255 live proof for the find status and the selector status
- `644798a` test(live): let the #236 proof find the status region in the status line (#255)
- `dc8c098` docs(reviews): add the #255 implementer verification record

Review: `261c570` docs(reviews): add the #255 tech lead and project manager review.

Commits, fix round:

- `851e3d0` fix(find): speak a new position at once; only typing waits (#255)
- `5c550e7` docs(ui): name the remount limit of the quiet status move (#255)
- `4814fe2` test(live): check that Enter speaks the new position at once (#255)
- `d96bc4e` docs(reviews): record the #255 fix round for review L1 and L2

Review: `7933eeb` docs(reviews): record the #255 user advocate review.

Commits, second fix round:

- `e09ff84` fix(roadmaps): speak a load error at page load (#255, UA review M1)
- `01385b2` test(live): check that a list error at page load speaks (#255, UA review M1)

Changed files: `components/course-graph.tsx`, `components/ui.tsx`, `components/roadmap-selector.tsx`, `app/globals.css`, `tests/explore-loaded-status.test.ts`, `tests/roadmap-retry-focus.test.ts`, `tests/fake-dom.ts` (fix round), `docs/reviews/2026-12-20-issue255-live-proof.cjs` (new), `docs/reviews/2026-12-16-issue236-live-proof.cjs`, the two review records and this record.

## The problem

Issue #255 has two findings from the #233 user review.

**U1. The find status speaks a count for each key.** The find status is a live region (#233). On base, its text changes for each key, and each change speaks. The #233 speech probe (`docs/reviews/2026-12-16-issue233-ua-probe.cjs`) gives this log on the base build:

| Step | Base: the find status says |
|---|---|
| type "c" | "0 of 141" |
| type "s" | "0 of 106" |
| type "5" | "0 of 31" |
| Enter (next match) | "1 of 31" |
| type "zzzz" | "No matches" |

On the screen, "0 of 141" means 141 matches and no current match. Spoken, "0 of 141" can sound like "no result".

**U2. The roadmap selector status mounts with text.** On base, the status line is a live region: `<div class="roadmap-selector-status" role="status" aria-live="polite" tabindex="-1">`. It mounts with "Loading universities…". Some screen readers read a live region that mounts with text (#140, #218, #233). The probe logs these live region changes when Explore lands on base:

- `mount:roadmap-selector-status:"Loading universities…"`
- `change:roadmap-selector-status:"Select a university to browse its ready programs."`

On Explore, the selector is a closed disclosure (`<details>`) at mount. The base tests ignored live regions in a closed disclosure. Their comment says that a closed disclosure hides its content from a screen reader. This run did not check what a screen reader says there. The fix does not depend on it: the status region is empty at mount, open or closed.

## What changed

### U1: the find status (`components/course-graph.tsx`, `app/globals.css`)

The wrapper `span#graph-find-status.graph-find-count` now has two parts:

- `<span aria-hidden="true">`: the count on the screen. The text is the same as on base. It changes for each key.
- `QuietStatus` with the class `sr-only`: the spoken text. Its status region is off the screen.

The spoken text (`findSaid`) is a new text:

| Search state | Count on the screen (not changed) | Spoken text |
|---|---|---|
| no search | "" | "" |
| no match | "No matches" | "No match in 142 courses" (the number of courses in the map) |
| matches, no current match | "0 of 31" | "31 matches" ("1 match" for one match) |
| a current match | "1 of 31" | "1 of 31" |

The spoken text follows a settled search (fix round, review L1):

- The search settles when its text stays the same for 500 ms (`FIND_SETTLE_MS`). Each change of the search text starts the 500 ms again. `settledSearch` holds the settled search.
- While the search is not settled, `settledFind` keeps its last text. So the region does not speak.
- While the search is settled, `settledFind` gets each new spoken text at once. Enter, Shift+Enter, the arrow keys in the field and the find buttons change only the position. So the new position speaks at once.
- Enter, the arrow keys and the find buttons also settle the search at once (`cycle` sets `settledSearch`). So Enter right after a key speaks at once.
- A cleared search settles at once. The region is empty again, and the next search speaks when its typing stops.

The QuietStatus region gets `settledFind`. So the region is in the page, empty, before a search (#233). It speaks only the result of a settled search.

```mermaid
sequenceDiagram
  participant P as Person
  participant S as Count on the screen
  participant T as 500 ms timer
  participant R as Status region (sr-only)
  P->>S: types c: 0 of 141
  S->>T: search c: start
  P->>S: types s, 100 ms later: 0 of 106
  S->>T: search cs: start again
  P->>S: types 5, 100 ms later: 0 of 31
  S->>T: search cs5: start again
  T->>R: no change for 500 ms: 31 matches
  Note over R: The region speaks one time.
  P->>S: Enter: 1 of 31
  S->>R: the same search: 1 of 31, at once
```

The id `graph-find-status` stays on the wrapper. The find field keeps `aria-describedby="graph-find-status"`. The browser does not use the `aria-hidden` part in the description. So the description of the find field is the spoken text. The live proof reads the description from the Chromium accessibility tree.

CSS: on base, the rule `.graph-find-count:has(> [role="status"]:empty)` gives the empty find status a negative margin. The status region is not a direct child now. So the rule is now `.graph-find-count:has(> [aria-hidden="true"]:empty)`. Before a search, the margin cancels the gap in the find field, as on base.

### U2: the status line of the roadmap selector (`components/roadmap-selector.tsx`, `components/ui.tsx`)

- `QuietStatus` moves from `components/course-graph.tsx` to `components/ui.tsx`. Review 2026-12-17 0131 (C2, `artifacts/reviews/2026-12-17-0131-past-commits-review.md`) asked for this move when #255 adds a second caller.
- The QuietStatus rule is now a hook, `useQuietStatus(text)`. The hook gives `[plain, spoken]`. `QuietStatus` uses the hook, so the four map statuses work as before.
- The hook compares the words of the text (`wordsOf`), not the text value. The selector text is elements, for example a span with a Retry button. A new element with the same words is not a change.
- `StatusLine` is new in `components/roadmap-selector.tsx`. The status line (`div.roadmap-selector-status`) shows the plain text. It has no live role now. A `div` with `role="status"` and `tabIndex={-1}` in the line holds the spoken text.
- A retry moves focus to that status region (the `statusLine` ref). #220 put focus on the live region itself. Chrome gives the focused status node an empty name, so only the live region reads the text.
- An error text goes into the status region with no user event (second fix round, `e09ff84`). See "Second fix round: user advocate M1".

```mermaid
flowchart LR
  subgraph Base
    B1["div.roadmap-selector-status, role=status, aria-live=polite, tabindex=-1, retry focus target"] --> B2["the text, also at mount"]
  end
  subgraph Head
    H1["div.roadmap-selector-status, no live role"] --> H2["plain text: at mount, and each change before a user event, except an error"]
    H1 --> H3["div role=status tabindex=-1, retry focus target"]
    H3 --> H4["spoken text: from the first change after a user event, or from the first error"]
  end
```

The first fix (`c6ee855`) kept the focus target on the line, with no role. The #220 live proof then failed 36 checks: 3 focus checks in 6 flows at 2 widths. Focus went to `DIV[tabindex=-1]`, and CDP gave it the role `generic` with an empty name. `83bddc4` moves the focus target to the status region in the line. Then the #220 proof gives 130 PASS, 0 FAIL.

### Live proof scripts

- `docs/reviews/2026-12-20-issue255-live-proof.cjs` is new. See "Browser checks".
- `docs/reviews/2026-12-16-issue236-live-proof.cjs` compared the focused element with the literal `"DIV.roadmap-selector-status"`. On the #255 head, focus is on the status region in the line, so 4 checks failed. The check now finds the live region of the status line in both structures. It gives 32 PASS, 0 FAIL on base and on head.
- Fix round (`4814fe2`): the #255 live proof also presses Enter. See "Fix round: review L1 and L2".
- Second fix round (`01385b2`): the #255 live proof also loads Explore with the first university list request cut off. See "Second fix round: user advocate M1".

## Fix round: review L1 and L2

The review record is `docs/reviews/2026-12-20-issue255-tech_lead-project_manager.md`. It found no High and no Medium finding.

**L1 (Low). The 500 ms settle also delayed the position after Enter, Shift+Enter and the find buttons.** The review probe heard "1 of 106" 600 ms after Enter. Three presses 300 ms apart spoke only the last position.

- `851e3d0` keys the settle on the search text, not on the spoken text (see "U1" above). The settled search is React state, because a render must not read a ref.
- A change of the position alone now speaks at once. Typing still waits for the settle. The burst test and the #233 test pass with no change.
- New test: "Enter and the find buttons speak the new position at once: only typing waits for the settle (#255)". See "Tests".
- The #255 live proof (`4814fe2`) measures the time from each Enter to the speech. See "Browser checks".

**L2 (Low). The text of the selector line remounts when it moves into the region.** When the first change moves the text from the line into the region, React mounts new nodes. Focus on the old Retry button would go to `body`. No path does this now: a retry moves focus to the region before the text changes.

- The nodes cannot stay at the same tree position with a small, safe change. The plain text must be outside the region until the first change (#255). The region must be the retry focus target (#220). Thus the text must move to a new parent.
- `5c550e7` adds a `shortcut:` comment at the move in `useQuietStatus` (`components/ui.tsx`). It names the limit, and when to fix it.

**L3 (Low).** The stale #156 live proof is now issue CP#278. This round does not change it.

## Second fix round: user advocate M1

The review record is `docs/reviews/2026-12-20-issue255-user_advocate.md`. It found no High finding and one Medium finding (M1). Its L1, L2 and L3 are now issue CP#279. This round does not change them.

**M1 (Medium). A university list error at page load was silent.** The panel showed "Unable to load universities: … Retry loading universities", but no live region got text. On base, the error was a change in the status region, so it spoke.

- Cause: `useQuietStatus` kept each text plain until the person acted. A load error at page load comes with no user event.
- `e09ff84` gives `useQuietStatus` a second argument, `failed`. With `failed`, a change goes into the status region also before the person acts.
- `StatusLine` sets `failed` when its text is the error span (`span.roadmap-selector-error`). Each error text of the line, and only an error text, has this class. So the rule covers all four errors: the university list, a lost program list, the programs and the roadmap.
- "Loading universities…" at mount stays plain and silent (#255). A retry still moves focus to the status region (#220).
- The error moves into the region before React commits it. So in this flow, the Retry button is never outside the region, and the L2 limit does not apply.
- Size: `components/ui.tsx` and `components/roadmap-selector.tsx`, 10 lines added and 6 removed. Five of the added lines are comments.

New tests in `tests/roadmap-retry-focus.test.ts`, with no user event:

- "a load error at page load speaks with no user event: an error is news, not a quiet status". At mount, the line shows "Loading universities…", and the region is empty. The first list request fails. Then the region says `Unable to load universities: Could not reach the server. Check your connection and retry. Retry loading universities`, and the line shows the text once.
- "a list that lands at page load with a lost program list speaks the error with no user event too". The region says `Unable to load programs for Northeastern: The program list (programs.json) is missing. Retry loading programs`.

| Step | Command | Exit | Result |
|---|---|---|---|
| M1 red at `7933eeb` | `npx tsx --test tests/roadmap-retry-focus.test.ts` | 1 | 21 tests, 19 pass, 2 fail. Both new tests: expected the error text, actual `''`. |
| M1 green at `e09ff84` | `npx tsx --test tests/roadmap-retry-focus.test.ts` | 0 | 21 tests, 21 pass |
| head `01385b2` | `npm run typecheck` | 0 | no error |
| head `01385b2` | `npm test` | 0 | 470 tests, 470 pass, 0 fail (`duration_ms` 14231) |
| head `01385b2` | `npm run build` | 0 | "Build complete." The same five warnings as base. |

Mutants at `e09ff84`. Each changes one line. The run restored the file with `git checkout`, and `git status` was clean after.

| Mutant | Exit | Result | Failing tests and message |
|---|---|---|---|
| M9: an error waits for a user event, as before this round (`components/ui.tsx`: the condition `userActed \|\| failed` back to `userActed`) | 1 | 21 tests, 19 pass, 2 fail | both new tests: expected the error text, actual `''` |
| M10: each text counts as an error (`components/roadmap-selector.tsx`: `const failed = true;`) | 1 | 21 tests, 20 pass, 1 fail | #255 selector test, "the region stays silent: the person did not cause the change": expected `''`, actual `'Select a university to browse its ready programs.'` |

Production runtime (port 3255, inspector 9255). The run stopped each server by its task id. The second build used `components/ui.tsx` and `components/roadmap-selector.tsx` of `7933eeb` with the head files.

| Script | Code of `7933eeb` | Head `01385b2` |
|---|---|---|
| `docs/reviews/2026-12-20-issue255-live-proof.cjs` | exit 1: 52 PASS, 4 FAIL. At each width, the selector region got no text. So "the selector region says the error once" and "the status line shows the text once" failed. | exit 0: 56 PASS, 0 FAIL |
| `docs/reviews/2026-12-13-issue220-live-proof.cjs` | not run | exit 0: 130 PASS, 0 FAIL |
| `docs/reviews/2026-12-16-issue236-live-proof.cjs` | not run | exit 0: 32 PASS, 0 FAIL |

The #255 live proof adds four checks at each width (28 checks for each width). It cuts off the first university list request, as on a lost connection. Then it checks that:

- the selector region says the error once, with no user event: "Unable to load universities: Could not reach the server. Check your connection and retry. Retry loading universities";
- "Loading universities…" at mount does not speak;
- the status line shows the text once;
- the page has no errors.

Not checked in this round:

- A lost program list in the published data now speaks at each Explore landing. Base did the same. The data has no lost program list now, so the landing checks of the #255 proof pass.
- The panel opens in an effect after the error shows. So the region gets the error while the `<details>` can still be closed. Base has the same order. A real screen reader was not used (see "What this run did not check").
- The #224 and #156 proofs, the #233 probe and a base build did not run.

## Tests

`tests/explore-loaded-status.test.ts` renders the real `ExploreWorkspace` on the fake DOM (`tests/fake-dom.ts`).

- On base, the helper `speaking()` skipped live regions in a closed `<details>` (the `hidden` helper). This run removes `hidden`. So the six tests that count the speaking regions at landing now also fail when the roadmap selector region has text. These tests guard U2 on the Explore page.
- New helpers: `findField()` (the find field and a `type` function), `shownCount()` (the count on the screen) and `FIND_SETTLES = 500`.
- The #233 find test now waits 500 ms after "zzz". Then the region says `No match in ${catalog.courses.length} courses`, and the screen shows "No matches". The parent of the region has the class `sr-only`.
- New #255 find test: a burst of "c", "cs" and "cs5", with 100 ms between the keys. After each key, the region is empty, and the screen shows a new count. 1 ms before the 500 ms end, the region is still empty. At 500 ms, it says "31 matches" (the number comes from the screen). Then the test types "zzz". The screen shows "No matches" at once, and the region still says "31 matches". After 500 ms, the region says "No match in 142 courses".
- New Enter test (fix round, L1): the test types "cs5" and waits 500 ms. The region says "31 matches". Enter: the region says "1 of 31" at once, and the screen shows the same. A second Enter: "2 of 31". The Next match button: "3 of 31". Then the test types "cs". The region keeps "3 of 31". Enter at once: the region says the new position ("1 of" a number) at once, the same as the screen. 500 ms later, the region has not changed.
- The fake DOM has no `scrollIntoView` and no `requestAnimationFrame`. A new position calls both, so the Enter test stubs them.
- `tests/fake-dom.ts`: `dispatch(type, fields)` puts the fields on the event, for example `{ key: "Enter" }`.
- `findField()` gives the find field a value tracker. React's DOM code reads a text field on keydown and on keyup. In a browser, React tracks the value, so a key that keeps the value is not a change. The fake DOM has no value that React can track. Without the tracker, each keydown was a change, and the change set the position back to "no current match". The tracker keeps the value of the last change, as React's tracker does.

`tests/roadmap-retry-focus.test.ts` renders the real `RoadmapSelector`.

- The four retry focus tests (#156, #220, #236) find the status region in the status line. Focus must be on that region while the load runs and after a failed retry (9 asserts).
- The N2 test (review 2026-12-14 0131): the person first chooses a university. This change moves the text into the region. A click focuses the region. When the load ends, focus stays on the region.
- New #255 selector test: at mount, the line shows "Loading universities…". The line has one live region, and the region is empty. When the list lands, the region stays empty. After the person chooses a university, the region says "Loading programs…", and the line shows the text one time. Then the region says "5 ready programs. Other programs are still being crawled."

## Commands and results

| Step | Command | Exit | Result |
|---|---|---|---|
| base `1462b09` | `npm test` | 0 | 465 tests, 465 pass, 0 fail |
| U1 red: new find tests, base code | `npx tsx --test --test-name-pattern="find status" tests/explore-loaded-status.test.ts` | 1 | 2 tests, 0 pass, 2 fail. #233 test: expected `'No match in 142 courses'`, actual `'No matches'`. #255 test, after "c": expected `''`, actual `'0 of 141'`. |
| U1 green at `58fdc0d` | `npx tsx --test tests/explore-loaded-status.test.ts` | 0 | 12 tests, 12 pass |
| U2 red: new selector test, code of `58fdc0d` (base selector) | `npx tsx --test tests/roadmap-retry-focus.test.ts` | 1 | 19 tests, 18 pass, 1 fail: expected `''`, actual `'Loading universities…'` |
| U2 green at `c6ee855` | `npx tsx --test tests/explore-loaded-status.test.ts tests/roadmap-retry-focus.test.ts tests/roadmaps-selector.test.ts` | 0 | 50 tests, 50 pass |
| page guard: head tests, base `components/roadmap-selector.tsx` | `npx tsx --test tests/explore-loaded-status.test.ts` | 1 | 12 tests, 6 pass, 6 fail: the three #211 tests, the first #212 test, career target, no CS 5010. The same at `7b471f9`. |
| focus target red: tests of `83bddc4`, code of `c6ee855` | `npx tsx --test tests/roadmap-retry-focus.test.ts` | 1 | 19 tests, 14 pass, 5 fail: the four retry focus tests and N2 |
| focus target green at `83bddc4` | the three files of the U2 green step | 0 | 50 tests, 50 pass |
| head `644798a` | `npm run typecheck` | 0 | no error |
| head `644798a` | `npm test` | 0 | 467 tests, 467 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo (`duration_ms` 16045) |
| head `644798a` | `npm run build` | 0 | "Build complete." Five warnings: 3 `INEFFECTIVE_DYNAMIC_IMPORT` and 2 `MODULE_LEVEL_DIRECTIVE`. The base build gives the same five warnings. |

`7b471f9` gave the same typecheck, test and build results. `644798a` changes only the #236 proof script. After each build, the run deleted `dist`, `.vinext`, `.next` and `.wrangler`.

Fix round:

| Step | Command | Exit | Result |
|---|---|---|---|
| L1 red: the Enter test, `components/course-graph.tsx` of `261c570` | `npx tsx --test tests/explore-loaded-status.test.ts` | 1 | 13 tests, 12 pass, 1 fail. Enter test: "Enter speaks the new position at once, with no wait", expected `'1 of 31'`, actual `'31 matches'`. A debug run of the same code: after Enter, the screen shows "1 of 31" at once. The region says "1 of 31" only 500 ms later. |
| L1 green at `851e3d0` | `npx tsx --test tests/explore-loaded-status.test.ts` | 0 | 13 tests, 13 pass |
| `851e3d0` | `npm run typecheck`, `npm test` | 0, 0 | no error; 468 tests, 468 pass, 0 fail (`duration_ms` 16474) |
| head `4814fe2` | `npm run typecheck` | 0 | no error |
| head `4814fe2` | `npm test` | 0 | 468 tests, 468 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo (`duration_ms` 16587) |
| code of `5c550e7` | `npm run build` | 0 | "Build complete." The same five warnings as base: 3 `INEFFECTIVE_DYNAMIC_IMPORT` and 2 `MODULE_LEVEL_DIRECTIVE`. |

`4814fe2` changes only the #255 proof script, so the build of `5c550e7` is the build of the head code.

Two earlier runs of the Enter test failed for other causes:

- The first red run stopped with `ReferenceError: requestAnimationFrame is not defined`. The fake DOM had no `requestAnimationFrame`.
- The first run with the fix also failed. Enter did not move the position in the fake DOM, and the screen stayed at "0 of 31". The cause was the missing value tracker.

The red step in the table is with the stubs and the tracker.

### Base versus head

| Run | Tests | Pass | Fail |
|---|---|---|---|
| base `1462b09`: `npm test` | 465 | 465 | 0 |
| head `644798a`: `npm test` | 467 | 467 | 0 |
| head `4814fe2`: `npm test` | 468 | 468 | 0 |
| head `01385b2`: `npm test` | 470 | 470 | 0 |

The five new tests are the #255 find test and the Enter test in `tests/explore-loaded-status.test.ts`, and the #255 selector test and the two load error tests in `tests/roadmap-retry-focus.test.ts`.

## Mutation check

Each code mutant changes one file at `4814fe2` (fix round). A script ran the test file, then restored the file with `git checkout`. `git status` was clean after the runs. In the first round, M1 to M5 ran at `644798a` and at `83bddc4`. The Enter test did not exist then. Apart from the Enter test, the failing tests were the same.

| Mutant | Test file | Exit | Result | Failing tests and message |
|---|---|---|---|---|
| M1: the region gets `findSaid` at once, with no settle (`components/course-graph.tsx`) | `tests/explore-loaded-status.test.ts` | 1 | 13 tests, 11 pass, 2 fail | #255 find test, after "c": expected `''`, actual `'141 matches'`. Enter test, "a key does not speak at once": expected `'3 of 31'`, actual `'106 matches'`. |
| M2: a search with no match says "No matches" (`components/course-graph.tsx`) | `tests/explore-loaded-status.test.ts` | 1 | 13 tests, 11 pass, 2 fail | #233 and #255 find tests: expected `'No match in 142 courses'`, actual `'No matches'` |
| M3: the base `components/roadmap-selector.tsx`, a line that is a live region with text at mount | `tests/roadmap-retry-focus.test.ts` | 1 | 19 tests, 18 pass, 1 fail | #255 selector test: expected `''`, actual `'Loading universities…'` |
| M4: `wordsOf` does not read the children of elements (`components/ui.tsx`) | `tests/roadmap-retry-focus.test.ts` | 1 | 19 tests, 18 pass, 1 fail | #255 selector test: expected `'Loading programs…'`, actual `''` |
| M5: the retry focus target is the line, not its status region, as in `c6ee855` (`components/roadmap-selector.tsx`) | `tests/roadmap-retry-focus.test.ts` | 1 | 19 tests, 14 pass, 5 fail | the four retry focus tests and N2, for example `focus moves to the status line, not to DIV "Loading universities…"` |
| M6 (L1): the settle keys on the spoken text, so a new position also waits, as before the fix round (`components/course-graph.tsx`) | `tests/explore-loaded-status.test.ts` | 1 | 13 tests, 12 pass, 1 fail | Enter test, "Enter speaks the new position at once, with no wait": expected `'1 of 31'`, actual `'31 matches'` |
| M7 (L1): Enter and the find buttons do not settle the search (`components/course-graph.tsx`) | `tests/explore-loaded-status.test.ts` | 1 | 13 tests, 12 pass, 1 fail | Enter test, "Enter right after a key speaks the new position at once": actual `'3 of 31'` |
| M8 (L1): a cleared search does not settle at once (`components/course-graph.tsx`) | `tests/explore-loaded-status.test.ts` | 1 | 13 tests, 12 pass, 1 fail | #233 find test, "the find status is empty again": expected `''`, actual `'No match in 142 courses'` |

In the first round, M3 also failed 6 of 12 tests in `tests/explore-loaded-status.test.ts` (the "page guard" step). The fix round ran M3 on `tests/roadmap-retry-focus.test.ts` only.

The exact edits:

- M1 replaces `<QuietStatus className="sr-only" text={settledFind} />` with `<QuietStatus className="sr-only" text={findSaid} />`.
- M2 replaces `` `No match in ${courses.length} courses` `` with `"No matches"`.
- M3 replaces the file with `git show 1462b09:components/roadmap-selector.tsx`.
- M4 replaces `isValidElement<{ children?: ReactNode }>(node) ? wordsOf(node.props.children) : "";` with `"";`.
- M5 replaces `<div className="roadmap-selector-status">{plain}<div ref={ref} tabIndex={-1} role="status">{spoken}</div></div>` with `<div ref={ref} tabIndex={-1} className="roadmap-selector-status">{plain}<div role="status">{spoken}</div></div>`.
- M6 replaces, in the timer effect, `setSettledSearch(search)` with `setSettledSearch(findSaid)` and the dependency `[search]` with `[findSaid]`. In the next rule, it replaces `search === settledSearch` with `findSaid === settledSearch`.
- M7 removes `setSettledSearch(search);` from `cycle`.
- M8 removes the line `if (!findSaid && settledSearch !== search) setSettledSearch(search);`.

The fake DOM has no layout, so the live proof checks the CSS rule.

| CSS mutant | Run | Exit | Result |
|---|---|---|---|
| C1: the base selector `.graph-find-count:has(> [role="status"]:empty)` | build, then the #255 live proof | 1 | 38 PASS, 2 FAIL: "before a search, the find input is as wide as with no find status". The input is 318.55 px, not 326.55 px, at 1280 px. It is 190 px, not 198 px, at 390 px. The margin is `0px`. |

## Browser checks (Chromium, Playwright, production runtime)

### Fix round

The run used port 3255 for the server and 9255 for the inspector. It built the head code, ran the proofs, and stopped the server by its task id. Then it built `components/course-graph.tsx` of `261c570` with the other head files, and ran the #255 proof again. The other source files of that build differ from `261c570` in one comment line only, in `components/ui.tsx`.

| Script | Code before L1 (`261c570`) | Head `4814fe2` |
|---|---|---|
| `docs/reviews/2026-12-20-issue255-live-proof.cjs`, with the L1 checks of `4814fe2` | exit 1: 42 PASS, 6 FAIL. At each width, three Enter presses 300 ms apart spoke no position in 900 ms. Enter right after a key spoke "1 of 106" 535 ms (1280 px) and 534 ms (390 px) after the Enter. | exit 0: 48 PASS, 0 FAIL |
| `docs/reviews/2026-12-13-issue220-live-proof.cjs` | not run | exit 0: 130 PASS, 0 FAIL |
| `docs/reviews/2026-12-16-issue236-live-proof.cjs` | not run | exit 0: 32 PASS, 0 FAIL |
| `docs/reviews/2026-12-16-issue233-ua-probe.cjs` | not run | Only the Enter step differs from the first-round head log. See the probe table below. |

The #255 live proof on head adds these checks at each width (24 checks for each width):

- Three Enter presses, 300 ms apart, after the settled "cs5" search: the region says "1 of 31", "2 of 31" and "3 of 31". The time from each Enter to its speech is 41, 36 and 35 ms at 1280 px, and 56, 66 and 32 ms at 390 px.
- Enter right after the keys "cs": the region speaks one time, "1 of 106", the same as the screen. This is 35 ms (1280 px) and 29 ms (390 px) after the Enter. The timer of the last key does not speak again.
- The burst still speaks one time, "31 matches", 511 ms (1280 px) and 516 ms (390 px) after the last key.

### First round

Each run used `npm run build`, then `WRANGLER_SEND_METRICS=false npx wrangler dev --config dist/server/wrangler.json --port <port> --ip 127.0.0.1 --inspector-port <port>`. For base, the run checked out the four base source files, built them, then restored the head files. The run stopped each server by its task id. Each proof opens `/northeastern/computer-science-mscs-sea-8b0d00dbda/explore` at 1280 px and 390 px.

| Script | Base `1462b09` | Head |
|---|---|---|
| `docs/reviews/2026-12-20-issue255-live-proof.cjs` | exit 1: 6 PASS, 8 FAIL. The status line is a live region. It has no empty status region. The selector region gets text at landing. Then the run stops, because base has no `aria-hidden` part. | exit 0: 40 PASS, 0 FAIL |
| `docs/reviews/2026-12-13-issue220-live-proof.cjs` | exit 0: 130 PASS, 0 FAIL | exit 0: 130 PASS, 0 FAIL |
| `docs/reviews/2026-12-16-issue236-live-proof.cjs`, as changed by `644798a` | exit 0: 32 PASS, 0 FAIL | exit 0: 32 PASS, 0 FAIL |
| `docs/reviews/2026-12-16-issue236-live-proof.cjs`, before `644798a` | exit 0: 32 PASS, 0 FAIL | exit 1 on the `83bddc4` build: 28 PASS, 4 FAIL, the focus check (see "Live proof scripts") |
| `docs/reviews/2026-12-14-issue224-live-proof.cjs` | not run | exit 0: 80 PASS, 0 FAIL |
| `docs/reviews/2026-12-13-issue156-live-focus.cjs` | exit 1: 48 PASS, 10 FAIL | exit 1: 48 PASS, 10 FAIL. The 10 FAIL lines have the same text on base and on head. |

"Head" is the build of the `644798a` code, except where the table names `83bddc4`. The code of `83bddc4` and `644798a` differs only in one comment line.

The #255 live proof on head, at each width (20 checks in the first round):

- Landing: no live region gets text. The status line has no live role. It has one status region, and the region is empty.
- Before a search, the find input is as wide as with the find status hidden: 326.55 px at 1280 px and 198 px at 390 px. The margin is `-8px`.
- The proof types "cs5" with 100 ms between the keys. Just after the burst, the screen shows "0 of 31", and the region is empty.
- The region speaks one time, "31 matches". This is 511 ms (1280 px) and 515 ms (390 px) after the last key.
- In the Chromium accessibility tree, the description of the find field is "31 matches".
- "zzz": the screen shows "No matches" at once. The region speaks one time, "No match in 142 courses". The description is the same text. The page has no horizontal scroll.
- During a search, the find status has no negative margin (`0px`). Escape clears the find status at once.
- After the person chooses a university, the selector region says "Loading programs…", then "5 ready programs. Other programs are still being crawled." The line shows the text one time. The page has no errors.

The #233 speech probe gives the same log at 1280 px and at 390 px:

| Step | Base: live region changes | Head: live region changes |
|---|---|---|
| landing | selector status: mount "Loading universities…", then "Select a university to browse its ready programs." | none |
| Zoom in, Zoom out, 100%, Fit | the zoom readout | the same as base |
| type "c", "s", "5" | "0 of 141", "0 of 106", "0 of 31" | none. The screen shows the same counts as base. |
| Enter (next match) | "1 of 31", and the map summary "8 courses. 10 relationships. Selected CS 5004, 8 in focus." | First round: the map summary only. The probe starts the next step before 500 ms, so "1 of 31" did not settle. Fix round: "1 of 31" and the map summary, as on base. |
| type "zzzz" | "No matches" | "No match in 142 courses" |
| clear search | none | none |
| Full screen (blocked), two times | the full screen status | the same as base |

The head log is the same on the `83bddc4` build and on the `644798a` build. On the fix round build, only the Enter step differs. In each step, the heading height and the page `scrollWidth` are the same on base and head, also on the fix round build. The heading is 233 px high at 1280 px and 437 px at 390 px, or 261 px and 481 px with the full screen message.

## What this run did not check

- No real screen reader (NVDA, JAWS, VoiceOver, TalkBack). This Linux container has none. The tests and the proofs check the DOM and the Chromium accessibility tree, not the speech.
- No Firefox or Safari run. The proofs use Chromium only.
- What a screen reader says for a live region in a closed `<details>` (see "The problem").
- Browsers without `:has()` do not apply the margin rule. In these browsers, the find input is 8 px narrower before a search. Base has the same limit.
- A click on a result in the list does not settle the search. Within 500 ms after a key, its position waits for the settle. After the settle, it speaks at once.
- Each press of Enter or of an arrow key in the find field speaks its position at once. A held arrow key thus speaks a position for each key repeat. On base, each press also spoke at once.
- The L2 limit has no test. No current path moves focus out of the old Retry button (see the review record).
- The Enter test gives the find field a value tracker with the internal React field name `_valueTracker`. If React changes this name, a keydown is a change again, and the Enter test fails. It cannot pass in error.
- The fix round did not run the #224 and #156 proofs, or a base build. Their first-round results are above.
- `wordsOf` reads only the children of elements. A `shortcut:` comment in `components/ui.tsx` names this limit. A status text with a component that renders its own words does not show a change. The selector text has only plain elements now.
- Any user event in the page sets the user-event flag of the selector status, as for the map statuses (PR #240). After that, a change that the person did not cause also speaks. An example: the person types in the find field before the university list lands.
- The #224 proof did not run on base.

## Not changed

- `docs/reviews/2026-12-13-issue156-live-focus.cjs` gives the same 10 FAIL lines on base and on head. It expects the focus targets and the texts from before #220. The #236 records say that it is out of date since #220, and that the #220 proof replaces it. This ticket does not change it. Review L3 made it issue CP#278.
