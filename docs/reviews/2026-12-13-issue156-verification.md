---
reviewed_head_sha: a12ce6e5b504b4c89e8e033cffc908b87ff0aef1
---
# Issue 156 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/156-retry-focus`.
The branch is `claude/156-retry-focus`. The base is `7029015` (`origin/master`).
The code head is `a12ce6e`. The sections before "Fix round (TL+PM nits)" cover the code head `e421897`.
This record is not an independent review.

## What changed

Each retry button in the status line of the roadmap selector went away while its load ran. So focus dropped to `<body>`.
"Back to the current program" had the same problem: it goes away when it resets the selector.
Now each of these buttons moves focus to a control that stays, before the button goes away.

```mermaid
flowchart LR
  R["Retry button"] -- "Enter or click" --> S["Status line, tabindex -1: Loading …"]
  S -- "load fails" --> E["Error text, tabindex -1"]
  S -- "load lands" --> F["University select or Program select"]
  E -- "Tab" --> R
  B["Back to the current program"] -- "Enter or click" --> U["University select"]
```

- `components/roadmap-selector.tsx`: one `retry` helper wraps all four retry buttons. A layout effect moves focus when `busy` ends. It does nothing if the person moved focus during the load.
- `components/roadmap-selector.tsx`: a `back` helper moves focus to the University select, then calls `onReset()`. The University select is the next control for a new choice.
- `lib/catalog.ts`: `validateDiscoveredPrograms` names the field that failed, for example `programs[3].status is invalid` or `universityId is invalid`.
- `lib/catalog.ts`: the validator checks the registry fields (`universityId`, `university`, `adapter`, `sourceUrl`) before the programs. A changed top-level field no longer shows as an error of `programs[0]`.
- `lib/roadmap-reader.ts`: `readPrograms` gives the registry values to the validator. The old message "Discovered programs do not match the university registry" is gone.
- `tests/fake-dom.ts`: a new `dispatch(type)` method sends an event. `click()` uses it. The new tests send "change" to a select with it.

## Buttons that go away on click

A search of `components/roadmap-selector.tsx` found five buttons. All five go away when they are used, and all five now move focus first.

| Button | Why it goes away | Focus goes to | Fix commit |
|---|---|---|---|
| Retry loading universities (universities error) | the load starts, so the error text goes | status line, then error text or University select | `bb75026` |
| Retry loading universities (lost program list, #186) | the load starts, so the error text goes | status line, then error text or University select | `d60d04d` |
| Retry loading programs | the load starts, so the error text goes | status line, then error text or Program select | `0d3ab40` |
| Retry loading roadmap | the load starts, so the error text goes | status line, then error text or Program select | `d97e623` |
| Back to the current program | the reset clears the university, so the button goes | University select | `e421897` |

The other controls stay in the page when they are used:

- The `summary` toggle stays. It only opens or closes the panel.
- The University select stays. When it changes to "Current program (default)", the Program select goes, but focus is on the University select.
- The Program select stays when it changes. A load disables a select only when focus is not on that select. The University select loads only at start and after a retry. The Program select loads only after a University choice or a retry.

## Acceptance map

| Item (issue body, 2026-12-07 comment and coordinator request) | Status | Proof |
|---|---|---|
| After "Retry loading universities", focus moves to the selector, or to the error text when the retry fails again. | Done | Tests 1 and 2. Live flows 1 and 2. |
| A schema error names the field that failed, plus the file path. | Done | Tests 5, 6 and 7. |
| Tests cover both. `npm run typecheck`, `npm test` and `npm run build` pass. | Done | Commands table. |
| M1: line 142 (list error retry, #186) and line 141 (universities error retry) unmount the button. | Done | Line 141: test 1. Line 142: test 2. |
| The same pattern on "Retry loading programs" and "Retry loading roadmap". | Done | Tests 3 and 4. Live flows 3 and 4. |
| "Back to the current program" removes itself, so focus drops to `<body>`. | Done | Test 8. Live flow 5. |
| Find every other button in the selector that removes itself on click. | Done | None is left. See "Buttons that go away on click". |
| L2: the retry gives the same text and no sign that it ran. | Partly | Focus moves to "Loading universities…", then to the error text. A screen reader reads both, so the person knows that the retry ran. The label and the message text did not change. |

The issue example `programs[3].title` uses a field that the schema does not have. The messages use the real field names, such as `name` and `status`.

## Commands and results

| Command | Code | Exit | Result |
|---|---|---|---|
| `npm ci` | `7029015` | 0 | installed |
| `npm test` | `7029015` | 0 | 419 pass, 0 fail |
| `npm run typecheck` | `e421897` | 0 | no error |
| `npm test` | `e421897` | 0 | 427 pass, 0 fail, 0 cancelled, 0 skipped (8 new tests) |
| `npm run build` | `e421897` | 0 | "Build complete." (a fresh build: `dist/` and `.vinext/` removed first) |
| `npx wrangler dev --config dist/server/wrangler.json --port 3156 --ip 127.0.0.1` | `e421897` | - | served the build, stopped by PID after the run |
| `NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-13-issue156-live-focus.cjs http://127.0.0.1:3156 <shots dir>` | `e421897` | 0 | 58 PASS, 0 FAIL |
| The same script on port 3157, on a build of `bd6362c` (no Back fix) | `bd6362c` | 1 | 4 FAIL, 54 PASS |
| The script at `ebaa9d4` (no Back flow) on port 3157, on a build with the base `components/roadmap-selector.tsx` | base component | 1 | 24 FAIL, 24 PASS |
| `rm -rf dist .vinext` | - | 0 | build output removed after each run |

## Red test proof

Each new test failed first, then passed after its fix.
Each red run used the component or validator code from just before the fix commit for that test.

| # | Test | Red result on the old code | Fix commit |
|---|---|---|---|
| 1 | after Retry loading universities, focus moves to the status line while the list loads, to the error text when the retry fails, and to the University select when the list lands (#156) | `focus moves to the status line, not to BODY "…"` | `bb75026` |
| 2 | after Retry loading universities for a lost program list, focus moves to the status line, to the error text while the file is lost, and to the University select when it is back (#156) | `focus moves to the status line, not to BODY "…"` | `d60d04d` |
| 3 | after Retry loading programs, focus moves to the status line while the programs load, to the error text when the retry fails, and to the Program select when they land (#156) | `focus moves to the status line, not to BODY "…"` | `0d3ab40` |
| 4 | after Retry loading roadmap, focus moves to the status line while the roadmap loads, to the error text when the retry fails, and to the Program select when it lands (#156) | `focus moves to the status line, not to BODY "…"` | `d97e623` |
| 5 | a program list error names the index and the field of the bad program (#156) | expected `programs[1] must be an object`, got `Discovered programs contain a duplicate or invalid program id: second-ms` | `9b0d787` |
| 6 | a program list error names the top-level field (#156) | expected `universityId is invalid`, got `Discovered programs universityId is invalid` | `9ac2555` |
| 7 | a bad field in programs.json is named, with the file path, in the CLI and the build (#156) | expected `Program list is invalid: data/catalogs/northeastern/programs.json: universityId does not match the university registry`, got `Program list is invalid: data/catalogs/northeastern/programs.json: programs[0].universityId does not match universityId` | `cf32530` |
| 8 | after Back to the current program, focus moves to the University select, also when Back cancels a load (#156) | `focus moves to the University select, not to BODY "…"` | `e421897` |

Tests 1 to 4 and test 8 are in `tests/roadmap-retry-focus.test.ts`. Tests 5 and 6 are in `tests/roadmaps.test.ts`. Test 7 is in `tests/snapshot-manifest.test.ts`.

Test 7 also ran on the base `lib/catalog.ts` and `lib/roadmap-reader.ts`. Its first case shows the L5 problem from the issue:

- Base: `Program list is invalid: data/catalogs/northeastern/programs.json: Discovered program is invalid: cybersecurity-ms-429a5fa183`
- Now: `Program list is invalid: data/catalogs/northeastern/programs.json: programs[3].status is invalid`

## Live results

- Runtime: the `vite build` output, served by `wrangler dev` (workerd), as in production.
- Browser: headless Chromium through Playwright, at 1280 x 800 and 390 x 844.
- Page: `/northeastern/computer-science-mscs-sea-8b0d00dbda/explore`.
- No request leaves `127.0.0.1`.

In each retry flow, the script changes one kind of `/api/roadmaps` request:

- The first request fails. The second request fails after 1.5 s. Later requests pass after 0.8 s.
- Flows 1, 3 and 4 drop the request, so the browser gets a network error.
- Flow 2 changes the list answer to the server answer for a lost `programs.json`. A check against the real handler gave the same JSON, except `updatedAt`.

Flow 5 presses Back after a roadmap shows. Then it presses Back while the programs load. The script holds that programs request for 1.5 s, so the reset cancels it.

Each flow focuses the button and presses Enter, as a keyboard user does.

Output at `e421897`:

```text
PASS Retry loading universities (list did not load) at 1280 px: while it loads, focus is on the status line (DIV[tabindex=-1] focus-visible "Loading universities…")
PASS Retry loading universities (list did not load) at 1280 px: after the retry fails, focus is on the error text (SPAN[tabindex=-1] focus-visible "Unable to load universities: Failed to fetch Retry loading universities")
PASS Retry loading universities (list did not load) at 1280 px: Tab from the error text reaches the Retry button (BUTTON[tabindex=null] focus-visible "Retry loading universities")
PASS Retry loading universities (list did not load) at 1280 px: after the load lands, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Retry loading universities (list did not load) at 1280 px: no horizontal scroll (0 px)
PASS Retry loading universities (list did not load) at 1280 px: no page errors
PASS Retry loading universities (program list lost) at 1280 px: while it loads, focus is on the status line (DIV[tabindex=-1] focus-visible "Loading universities…")
PASS Retry loading universities (program list lost) at 1280 px: after the retry fails, focus is on the error text (SPAN[tabindex=-1] focus-visible "Unable to load programs for Northeastern: The program list (programs.json) is missing. Retry loading universities")
PASS Retry loading universities (program list lost) at 1280 px: Tab from the error text reaches the Retry button (BUTTON[tabindex=null] focus-visible "Retry loading universities")
PASS Retry loading universities (program list lost) at 1280 px: after the load lands, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Retry loading universities (program list lost) at 1280 px: no horizontal scroll (0 px)
PASS Retry loading universities (program list lost) at 1280 px: no page errors
PASS Retry loading programs at 1280 px: while it loads, focus is on the status line (DIV[tabindex=-1] focus-visible "Loading programs…")
PASS Retry loading programs at 1280 px: after the retry fails, focus is on the error text (SPAN[tabindex=-1] focus-visible "Unable to load programs: Failed to fetch Retry loading programs")
PASS Retry loading programs at 1280 px: Tab from the error text reaches the Retry button (BUTTON[tabindex=null] focus-visible "Retry loading programs")
PASS Retry loading programs at 1280 px: after the load lands, focus is on #roadmap-program (SELECT#roadmap-program[tabindex=null] focus-visible "Choose a ready programComputer Science, MSCS (Boston) (Ready)Computer Science, MSCS (Seattle) (Ready)Computer Science, M")
PASS Retry loading programs at 1280 px: no horizontal scroll (0 px)
PASS Retry loading programs at 1280 px: no page errors
PASS Retry loading roadmap at 1280 px: while it loads, focus is on the status line (DIV[tabindex=-1] focus-visible "Loading roadmap…")
PASS Retry loading roadmap at 1280 px: after the retry fails, focus is on the error text (SPAN[tabindex=-1] focus-visible "Unable to load roadmap: Failed to fetch Retry loading roadmap")
PASS Retry loading roadmap at 1280 px: Tab from the error text reaches the Retry button (BUTTON[tabindex=null] focus-visible "Retry loading roadmap")
PASS Retry loading roadmap at 1280 px: after the load lands, focus is on #roadmap-program (SELECT#roadmap-program[tabindex=null] focus-visible "Choose a ready programComputer Science, MSCS (Boston) (Ready)Computer Science, MSCS (Seattle) (Ready)Computer Science, M")
PASS Retry loading roadmap at 1280 px: no horizontal scroll (0 px)
PASS Retry loading roadmap at 1280 px: no page errors
PASS Back to the current program at 1280 px: after Back, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Back to the current program at 1280 px: the Back button is gone
PASS Back to the current program at 1280 px: after Back while the programs load, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Back to the current program at 1280 px: no horizontal scroll (0 px)
PASS Back to the current program at 1280 px: no page errors
PASS Retry loading universities (list did not load) at 390 px: while it loads, focus is on the status line (DIV[tabindex=-1] focus-visible "Loading universities…")
PASS Retry loading universities (list did not load) at 390 px: after the retry fails, focus is on the error text (SPAN[tabindex=-1] focus-visible "Unable to load universities: Failed to fetch Retry loading universities")
PASS Retry loading universities (list did not load) at 390 px: Tab from the error text reaches the Retry button (BUTTON[tabindex=null] focus-visible "Retry loading universities")
PASS Retry loading universities (list did not load) at 390 px: after the load lands, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Retry loading universities (list did not load) at 390 px: no horizontal scroll (0 px)
PASS Retry loading universities (list did not load) at 390 px: no page errors
PASS Retry loading universities (program list lost) at 390 px: while it loads, focus is on the status line (DIV[tabindex=-1] focus-visible "Loading universities…")
PASS Retry loading universities (program list lost) at 390 px: after the retry fails, focus is on the error text (SPAN[tabindex=-1] focus-visible "Unable to load programs for Northeastern: The program list (programs.json) is missing. Retry loading universities")
PASS Retry loading universities (program list lost) at 390 px: Tab from the error text reaches the Retry button (BUTTON[tabindex=null] focus-visible "Retry loading universities")
PASS Retry loading universities (program list lost) at 390 px: after the load lands, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Retry loading universities (program list lost) at 390 px: no horizontal scroll (0 px)
PASS Retry loading universities (program list lost) at 390 px: no page errors
PASS Retry loading programs at 390 px: while it loads, focus is on the status line (DIV[tabindex=-1] focus-visible "Loading programs…")
PASS Retry loading programs at 390 px: after the retry fails, focus is on the error text (SPAN[tabindex=-1] focus-visible "Unable to load programs: Failed to fetch Retry loading programs")
PASS Retry loading programs at 390 px: Tab from the error text reaches the Retry button (BUTTON[tabindex=null] focus-visible "Retry loading programs")
PASS Retry loading programs at 390 px: after the load lands, focus is on #roadmap-program (SELECT#roadmap-program[tabindex=null] focus-visible "Choose a ready programComputer Science, MSCS (Boston) (Ready)Computer Science, MSCS (Seattle) (Ready)Computer Science, M")
PASS Retry loading programs at 390 px: no horizontal scroll (0 px)
PASS Retry loading programs at 390 px: no page errors
PASS Retry loading roadmap at 390 px: while it loads, focus is on the status line (DIV[tabindex=-1] focus-visible "Loading roadmap…")
PASS Retry loading roadmap at 390 px: after the retry fails, focus is on the error text (SPAN[tabindex=-1] focus-visible "Unable to load roadmap: Failed to fetch Retry loading roadmap")
PASS Retry loading roadmap at 390 px: Tab from the error text reaches the Retry button (BUTTON[tabindex=null] focus-visible "Retry loading roadmap")
PASS Retry loading roadmap at 390 px: after the load lands, focus is on #roadmap-program (SELECT#roadmap-program[tabindex=null] focus-visible "Choose a ready programComputer Science, MSCS (Boston) (Ready)Computer Science, MSCS (Seattle) (Ready)Computer Science, M")
PASS Retry loading roadmap at 390 px: no horizontal scroll (0 px)
PASS Retry loading roadmap at 390 px: no page errors
PASS Back to the current program at 390 px: after Back, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Back to the current program at 390 px: the Back button is gone
PASS Back to the current program at 390 px: after Back while the programs load, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Back to the current program at 390 px: no horizontal scroll (0 px)
PASS Back to the current program at 390 px: no page errors
```

The build of `bd6362c` (before the Back fix) fails only the Back focus checks. All retry checks pass on it. Its FAIL lines (text shortened):

```text
FAIL Back to the current program at 1280 px: after Back, focus is on #roadmap-university (BODY[tabindex=null] "Skip to contentCourse MapNo…")
FAIL Back to the current program at 1280 px: after Back while the programs load, focus is on #roadmap-university (BODY[tabindex=null] "Skip to contentCourse MapNo…")
FAIL Back to the current program at 390 px: after Back, focus is on #roadmap-university (BODY[tabindex=null] "Skip to contentCourse MapNo…")
FAIL Back to the current program at 390 px: after Back while the programs load, focus is on #roadmap-university (BODY[tabindex=null] "Skip to contentCourse MapNo…")
```

The build with the base component fails every focus check of the retry flows, with focus on `BODY`. That run used the script at `ebaa9d4`, before the Back flow. The first lines (text shortened):

```text
FAIL Retry loading universities (list did not load) at 1280 px: while it loads, focus is on the status line (BODY[tabindex=null] "Skip to contentCourse MapNo…")
FAIL Retry loading universities (list did not load) at 1280 px: after the retry fails, focus is on the error text (BODY[tabindex=null] "Skip to contentCourse MapNo…")
FAIL Retry loading universities (list did not load) at 1280 px: after the load lands, focus is on #roadmap-university (BODY[tabindex=null] "Skip to contentCourse MapNo…")
```

The Tab check of the retry flows also passes on the base build. Chrome keeps its Tab start point where the removed button was.
So the Tab check only shows that the Retry button comes just after the error text.
The three focus checks in each retry flow separate the fix from the base.

The script saved 28 screenshots to the session scratchpad. The repo keeps no screenshots under `docs/reviews/`, so they are not committed.
A visual check showed a focus ring on the status line (1280 px), the error text (390 px), the Program select (390 px) and the University select after Back (390 px).

## Findings and risks

- Risk: a retry can land with no selectable university and no list error. Then the selector renders nothing, and focus drops to `<body>`. The current published data cannot cause this.
- The crawler (`catalog-service/roadmaps.ts`) also calls `validateDiscoveredPrograms`. Its error texts lose the "Discovered programs" prefix. No code or test compares these texts.
- Back moves focus before the reset. So a screen reader can read the University select with its old value first. The status line then reads "Select a university to browse its ready programs."
- Note: the earlier focus tests in `tests/catalog-retry-focus.test.ts` wait inside `act`, and each takes about 1.2 s. The new tests wait outside `act` and take about 0.1 s. This change did not touch the earlier tests.

## Fix round (TL+PM nits)

The TL+PM review (`docs/reviews/2026-12-13-issue156-tech_lead-project_manager.md`) gave PASS-WITH-NITS at `c53c3fc`.
This round fixes the four nits, with one commit for each nit. The code head is now `a12ce6e`.

| Nit | Commit | Change |
|---|---|---|
| N1 | `a37f981` | `tests/snapshot-manifest.test.ts`: three new cases change `university`, `adapter` and `sourceUrl` in `programs.json`. Each case expects `<field> does not match the university registry` in the CLI and the build. |
| N2 | `88412cb` | `components/roadmap-selector.tsx`: the button of the program list error says "Retry loading programs", the same word as the message. It still calls `onRetryUniversities`. The universities error keeps "Retry loading universities". Two tests, flow 2 of the live proof and one test comment use the new label. |
| N3 | `d5da226` | `components/roadmap-selector.tsx`: a `shortcut:` comment names the focus limit when the selector renders `null`. |
| N4 | `a12ce6e` | `catalog-service/roadmaps.ts`: both crawler calls of the validator add `programs.json: ` before the message. `lib/catalog.ts` did not change. A new test in `tests/roadmaps.test.ts` reads the reason in the crawl status. |

### Commands and results (fix round)

| Command | Code | Exit | Result |
|---|---|---|---|
| `npm run typecheck` | `a12ce6e` | 0 | no error |
| `npm test` | `a12ce6e` | 0 | 428 pass, 0 fail, 0 cancelled, 0 skipped. N4 adds one test. N1 adds cases to an existing test. |
| `npm run build` | `a12ce6e` | 0 | "Build complete." (a fresh build: `dist/` and `.vinext/` removed first). Two warnings (proxy, Vite config), as before. |
| `npx wrangler dev --config dist/server/wrangler.json --port 3156 --ip 127.0.0.1` | `a12ce6e` | - | served the build, stopped by task id after the run |
| `NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-13-issue156-live-focus.cjs http://127.0.0.1:3156 <shots dir>` | `a12ce6e` | 0 | 58 PASS, 0 FAIL |
| `rm -rf dist .vinext` | - | 0 | build output removed. `git status` shows no change. |

### N1 mutants

Each mutant removes one field from the registry object at `lib/roadmap-reader.ts:134`.
After each run, `git checkout -- lib/roadmap-reader.ts` reverted the mutant.

| Mutant | Result | Failure of the new case |
|---|---|---|
| remove `university` | killed | the error is `programs[0].university does not match university` |
| remove `adapter` | killed | `Missing expected rejection: adapter does not match the university registry` |
| remove `sourceUrl` | killed | `Missing expected rejection: sourceUrl does not match the university registry` |

Two cases now kill review mutant 2, which removes `adapter` and `sourceUrl` together.

### Red test proof (fix round)

Each test failed on the code before its fix commit, then passed.

| Nit | Test | Red result on the old code |
|---|---|---|
| N2 | after Retry loading programs for a lost program list, focus moves to the status line, to the error text while the file is lost, and to the University select when it is back (#156) | expected `… is missing. Retry loading programs`, got `… is missing. Retry loading universities` |
| N2 | a lost program list keeps the selector on screen: it opens by itself and gives the cause (#186) | the markup did not match `<button[^>]*>Retry loading programs<` |
| N4 | a discovery error names programs.json and the field that failed (#156) | expected `programs.json: programs[1].id is a duplicate`, got `programs[1].id is a duplicate` |

### Live results (fix round)

All 58 checks pass. Flow 2 has the new label in its name and in its checks.
Each other line is the same as the output at `e421897`. A `diff` of the two outputs, with the label changed, is empty.
Flow 2 at 1280 px:

```text
PASS Retry loading programs (program list lost) at 1280 px: while it loads, focus is on the status line (DIV[tabindex=-1] focus-visible "Loading universities…")
PASS Retry loading programs (program list lost) at 1280 px: after the retry fails, focus is on the error text (SPAN[tabindex=-1] focus-visible "Unable to load programs for Northeastern: The program list (programs.json) is missing. Retry loading programs")
PASS Retry loading programs (program list lost) at 1280 px: Tab from the error text reaches the Retry button (BUTTON[tabindex=null] focus-visible "Retry loading programs")
PASS Retry loading programs (program list lost) at 1280 px: after the load lands, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Retry loading programs (program list lost) at 1280 px: no horizontal scroll (0 px)
PASS Retry loading programs (program list lost) at 1280 px: no page errors
```

A visual check of the 390 px screenshot shows "Retry loading programs" under the program list error, with a focus ring on the error text.

### Acceptance update

| Item | Status | Proof |
|---|---|---|
| L2: the label says "universities", but the message is about the programs of one university. | Done | N2: the two N2 tests above, and live flow 2 |

### Limits

- N4: no test reaches the persist call (`catalog-service/roadmaps.ts:148`). With the real adapter, the list is valid there, because `readPrograms` or the discovery call checked it first. So a mutant that removes the prefix at that call survives. Both calls use the same helper, and the discovery test covers the helper.
- N4: the test input uses adapter behavior. `courseLeafProgramLinks` removes duplicate links before it removes the query. So a sitemap with a URL and the same URL plus `?print=1` gives one program twice, and discovery fails. This round does not change the adapter.
- N4: the prefix is the file name `programs.json`, as the review asked, not the full path. The crawl status file is per university, so its reason has the university context. The CLI message from the persist call does not name the university.
