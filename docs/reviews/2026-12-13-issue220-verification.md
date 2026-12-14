---
reviewed_head_sha: 75f352f8c0d26b6da5cb50c4e114e9850f215e30
---
# Issue 220 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/220-retry-copy-role`.
The branch is `claude/220-retry-copy-role`. The base is `bc4ce64` (`origin/master`).
The code head is `75f352f`. The sections before "Fix round (TL+PM N1)" cover the code head `a187a95`.
Commits `7116e41` and `a614ef2` change only the live proof script.
This record is not an independent review.

## What changed

The three items come from the #156 user advocate review (`docs/reviews/2026-12-13-issue156-user_advocate.md`, U1 to U3).
All code changes are in `components/roadmap-selector.tsx`. All test changes are in `tests/roadmap-retry-focus.test.ts`.

```mermaid
flowchart LR
  R["Retry loading programs"] -- "Enter or click" --> S["Status line (role status, tabindex -1): Loading programs…"]
  S -- "retry fails" --> E["Same status line, focus stays: Unable to load programs: … Retry loading programs"]
  S -- "load lands" --> F["University select or Program select"]
  E -- "Tab" --> R
```

| Item | Commit | Change |
|---|---|---|
| U3 | `1435134` | A new helper `loadErrorText` gives the error text of the three loads. When `fetch` rejects with a `TypeError`, the text is "Could not reach the server. Check your connection and retry." A reason from the server (`{ error }` in the JSON answer) stays as it is. |
| U2 | `cbb4d1d` | The error text is not a focus target now. The four error spans have no `tabindex`. When a retry fails, focus stays on the status line (`role="status"`, `tabIndex={-1}`). Its live region reads the error once. Tab goes on to the Retry button. When the load lands, focus moves to the select, as in #156. |
| U1 | `a187a95` | The loading text, the error message and the button label of the list load use one noun, `listNoun`. It is "programs" when the university list is on screen, and "universities" before the list first lands. |
| Proof | `7116e41` | `docs/reviews/2026-12-13-issue220-live-proof.cjs`, adapted from the #156 script. |

## Why these choices

- U1: `onRetryUniversities` reloads the university list, and with it the program list of each university. Before the list first lands, the page load and "Retry loading universities" start it. After the list lands, only "Retry loading programs" (the program list error, #186) starts it.
- U1: so the noun comes from the list, and no new state is necessary. A `shortcut:` comment names the limit: if another control reloads the list, keep the pressed noun in state.
- U1: the error message and the button also use the noun. Without that, a program list retry that does not reach the server gives "Unable to load universities: …" and "Retry loading universities". Live flow 3 shows this on the base build. Test 6 kills a mutant that has the noun only in the loading text.
- U2: the issue gives two options. A focus move to the span, with any role, adds a focus announcement to the live region announcement. So the text can be read two times. When focus stays on the status line, only the live region reads the text.
- U2: Chrome gives the focused status node an empty name. ARIA computes the name of `status` from the author only, so the text is not a name.
- U3: `app/api/catalog/route.ts` (`isServiceUnreachable`) uses the same rule: a `TypeError` from `fetch` means that the service is not reachable.

## Acceptance map

| Item (issue #220) | Status | Proof |
|---|---|---|
| U1: the feedback noun matches the button that the person pressed. | Done | Tests 2 and 6. Live flows 2 and 3. |
| U2: the focused error has a role that permits a name, or focus stays on the status line. | Done: focus stays on the status line | Tests 1 to 4. The accessibility check in live flows 1 to 5. |
| U2: test once with NVDA or VoiceOver that the error text is read once. | Not done: needs a human | This cloud session has no screen reader. See "Screen reader". |
| U3: a network failure shows a plain message, not "Failed to fetch". A server reason stays. | Done | Tests 1, 3, 4 and 5. Live flows 1, 3, 4 and 5. |
| Tests for each change. `npm test`, `npm run typecheck` and `npm run build` pass. | Done | "Commands and results". |

## Commands and results

| Command | Code | Exit | Result |
|---|---|---|---|
| `npm ci` | `bc4ce64` | 0 | installed (node v22.23.5, npm 10.9.9) |
| `npm test` | `bc4ce64` | 0 | 437 pass, 0 fail |
| `npm run typecheck` | `bc4ce64` | 0 | no error |
| `npm run typecheck` | `a187a95` | 0 | no error |
| `npm test` | `a187a95` | 0 | 439 pass, 0 fail, 0 cancelled, 0 skipped (2 new tests) |
| `rm -rf dist .vinext && npm run build` | `a187a95` | 0 | "Build complete." Two warnings (proxy, Vite config), as in #156. |
| `npx wrangler dev --config dist/server/wrangler.json --port 3220 --ip 127.0.0.1` | `a187a95` | - | served the build. Stopped by its own process group after the run. |
| `NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-13-issue220-live-proof.cjs http://127.0.0.1:3220 <shots dir>` | `a187a95` | 0 | 110 PASS, 0 FAIL (script at `7116e41`) |
| `git archive bc4ce64` into the session scratchpad, `node_modules` as hard links, `npm run build` | `bc4ce64` | 0 | "Build complete." |
| The same script on port 3221, on the base build | `bc4ce64` | 1 | 70 PASS, 40 FAIL |
| `rm -rf dist .vinext .wrangler` | - | 0 | build output and wrangler state removed. `git status` shows no change. |

## Red test proof

Each slice started with a failing test on the code before its fix commit. Then the fix made it pass.

| Slice | Test | Red result on the old code | Fix commit |
|---|---|---|---|
| U3 | 5. a network failure gives a plain message, not the browser text, and a server answer keeps its reason (#220) | expected `Unable to load universities: Could not reach the server. Check your connection and retry. Retry loading universities`, got `Unable to load universities: Failed to fetch Retry loading universities` | `1435134` |
| U2 | 1 to 4. the #156 focus tests, now "stays there when the retry fails" | `the error text takes no focus`: expected `null`, got `'-1'` | `cbb4d1d` |
| U1 | 2. after Retry loading programs for a lost program list, focus moves to the status line, stays there while the file is lost, and moves to the University select when it is back (#156, #220) | expected `Loading programs…`, got `Loading universities…` | `a187a95` |
| U1 | 6. after Retry loading programs for a lost program list, the status says programs, also when the retry does not reach the server (#220) | expected `Loading programs…`, got `Loading universities…` | `a187a95` |

All tests are in `tests/roadmap-retry-focus.test.ts`. Test 7 (Back, #156) did not change.
These #156 expectations changed on purpose, because the intended behavior changed:

- Tests 1, 3 and 4: the error text is the plain message, not "Failed to fetch".
- Tests 1 to 4: after a failed retry, focus is on the status line, not on the error text.
- Test 2: after "Retry loading programs", the loading text is "Loading programs…".

### Mutants

Each mutant changed `components/roadmap-selector.tsx`. A scratch copy restored the file after each run.

| Mutant | Result | Failure |
|---|---|---|
| `loadErrorText` maps each `Error` to the plain message, not only a `TypeError` | killed | test 5: the server reason is lost |
| the layout effect does not check `errorText.current` | killed | tests 1 to 4: focus moves to a select after a failed retry |
| `listNoun` only in the loading text | killed | test 6: `Unable to load universities: …` after "Retry loading programs" |
| `listNoun` is always "programs" | killed | tests 1 and 5, and the `Retry loading universities` markup test in `tests/roadmaps-selector.test.ts` |

One mutant is equivalent: the old effect (focus to the error span) with no `tabindex` on the span.
`focus()` on a span with no `tabindex` does nothing in Chrome and in the fake DOM. So focus stays on the status line.
The new effect states the intent in code.

## Live results

- Runtime: the `vite build` output, served by `wrangler dev` (workerd), as in production.
- Browser: headless Chromium 158 through Playwright 1.63, at 1280 x 800 and 390 x 844.
- Page: `/northeastern/computer-science-mscs-sea-8b0d00dbda/explore`.
- No request leaves `127.0.0.1`.

Each retry flow changes one kind of `/api/roadmaps` request. The first request gets answer 1. The second request gets answer 2 after 1.5 s. Later requests pass after 0.8 s.

| # | Flow | Answer 1 | Answer 2 |
|---|---|---|---|
| 1 | Retry loading universities (list did not load) | network drop | network drop |
| 2 | Retry loading programs (program list lost) | lost `programs.json` | lost `programs.json` |
| 3 | Retry loading programs (program list lost, then no network) | lost `programs.json` | network drop |
| 4 | Retry loading programs | network drop | network drop |
| 5 | Retry loading roadmap | network drop | network drop |
| 6 | Back to the current program (#156) | - | - |

A network drop is `route.abort("failed")`. Then `fetch` rejects with a `TypeError`, as when the connection is lost.
The lost `programs.json` answer is the server answer for that case (#186).
Each flow focuses the button and presses Enter, as a keyboard user does.

Each retry flow checks these items:

1. The first error text.
2. The status text after the person presses the Retry button (U1).
3. Focus on the status line while the load runs (#156).
4. The error text after the retry fails, with no "Failed to fetch" (U3).
5. Focus on the status line after the retry fails (U2).
6. The Chrome accessibility tree (CDP `Accessibility.getFullAXTree`), from the selector `details` node down (U2). The walk must reach the status node. The focused node must have the role `status`. No `generic` node may have a name. The error text must have no `tabindex`.
7. Tab from the status line reaches the Retry button.
8. Focus on the select after the load lands (#156).
9. No horizontal scroll.
10. No page errors.

Output at `a187a95`, 1280 px. The 390 px lines are the same, except the width. A `diff` of the two blocks, with the width changed, is empty.

```text
PASS Retry loading universities (list did not load) at 1280 px: the first failure says "Unable to load universities: Could not reach the server. Check your connection and retry." (Unable to load universities: Could not reach the server. Check your connection and retry. Retry loading universities)
PASS Retry loading universities (list did not load) at 1280 px: after "Retry loading universities", the status says "Loading universities…" (Loading universities…)
PASS Retry loading universities (list did not load) at 1280 px: while it loads, focus is on the status line (DIV[tabindex=-1][role=status] focus-visible "Loading universities…")
PASS Retry loading universities (list did not load) at 1280 px: after the retry fails, the status says "Unable to load universities: Could not reach the server. Check your connection and retry." and "Retry loading universities" (Unable to load universities: Could not reach the server. Check your connection and retry. Retry loading universities)
PASS Retry loading universities (list did not load) at 1280 px: after the retry fails, focus stays on the status line (DIV[tabindex=-1][role=status] focus-visible "Unable to load universities: Could not reach the server. Check your connection and retry. Retry loading universities")
PASS Retry loading universities (list did not load) at 1280 px: accessibility tree: focus on a status node, no generic node with a name, error text without tabindex (selector with status line true; focus status ""; named generics []; error tabindex null)
PASS Retry loading universities (list did not load) at 1280 px: Tab from the status line reaches "Retry loading universities" (BUTTON[tabindex=null] focus-visible "Retry loading universities")
PASS Retry loading universities (list did not load) at 1280 px: after the load lands, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Retry loading universities (list did not load) at 1280 px: no horizontal scroll (0 px)
PASS Retry loading universities (list did not load) at 1280 px: no page errors
PASS Retry loading programs (program list lost) at 1280 px: the first failure says "Unable to load programs for Northeastern: The program list (programs.json) is missing." (Unable to load programs for Northeastern: The program list (programs.json) is missing. Retry loading programs)
PASS Retry loading programs (program list lost) at 1280 px: after "Retry loading programs", the status says "Loading programs…" (Loading programs…)
PASS Retry loading programs (program list lost) at 1280 px: while it loads, focus is on the status line (DIV[tabindex=-1][role=status] focus-visible "Loading programs…")
PASS Retry loading programs (program list lost) at 1280 px: after the retry fails, the status says "Unable to load programs for Northeastern: The program list (programs.json) is missing." and "Retry loading programs" (Unable to load programs for Northeastern: The program list (programs.json) is missing. Retry loading programs)
PASS Retry loading programs (program list lost) at 1280 px: after the retry fails, focus stays on the status line (DIV[tabindex=-1][role=status] focus-visible "Unable to load programs for Northeastern: The program list (programs.json) is missing. Retry loading programs")
PASS Retry loading programs (program list lost) at 1280 px: accessibility tree: focus on a status node, no generic node with a name, error text without tabindex (selector with status line true; focus status ""; named generics []; error tabindex null)
PASS Retry loading programs (program list lost) at 1280 px: Tab from the status line reaches "Retry loading programs" (BUTTON[tabindex=null] focus-visible "Retry loading programs")
PASS Retry loading programs (program list lost) at 1280 px: after the load lands, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Retry loading programs (program list lost) at 1280 px: no horizontal scroll (0 px)
PASS Retry loading programs (program list lost) at 1280 px: no page errors
PASS Retry loading programs (program list lost, then no network) at 1280 px: the first failure says "Unable to load programs for Northeastern: The program list (programs.json) is missing." (Unable to load programs for Northeastern: The program list (programs.json) is missing. Retry loading programs)
PASS Retry loading programs (program list lost, then no network) at 1280 px: after "Retry loading programs", the status says "Loading programs…" (Loading programs…)
PASS Retry loading programs (program list lost, then no network) at 1280 px: while it loads, focus is on the status line (DIV[tabindex=-1][role=status] focus-visible "Loading programs…")
PASS Retry loading programs (program list lost, then no network) at 1280 px: after the retry fails, the status says "Unable to load programs: Could not reach the server. Check your connection and retry." and "Retry loading programs" (Unable to load programs: Could not reach the server. Check your connection and retry. Retry loading programs)
PASS Retry loading programs (program list lost, then no network) at 1280 px: after the retry fails, focus stays on the status line (DIV[tabindex=-1][role=status] focus-visible "Unable to load programs: Could not reach the server. Check your connection and retry. Retry loading programs")
PASS Retry loading programs (program list lost, then no network) at 1280 px: accessibility tree: focus on a status node, no generic node with a name, error text without tabindex (selector with status line true; focus status ""; named generics []; error tabindex null)
PASS Retry loading programs (program list lost, then no network) at 1280 px: Tab from the status line reaches "Retry loading programs" (BUTTON[tabindex=null] focus-visible "Retry loading programs")
PASS Retry loading programs (program list lost, then no network) at 1280 px: after the load lands, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Retry loading programs (program list lost, then no network) at 1280 px: no horizontal scroll (0 px)
PASS Retry loading programs (program list lost, then no network) at 1280 px: no page errors
PASS Retry loading programs at 1280 px: the first failure says "Unable to load programs: Could not reach the server. Check your connection and retry." (Unable to load programs: Could not reach the server. Check your connection and retry. Retry loading programs)
PASS Retry loading programs at 1280 px: after "Retry loading programs", the status says "Loading programs…" (Loading programs…)
PASS Retry loading programs at 1280 px: while it loads, focus is on the status line (DIV[tabindex=-1][role=status] focus-visible "Loading programs…")
PASS Retry loading programs at 1280 px: after the retry fails, the status says "Unable to load programs: Could not reach the server. Check your connection and retry." and "Retry loading programs" (Unable to load programs: Could not reach the server. Check your connection and retry. Retry loading programs)
PASS Retry loading programs at 1280 px: after the retry fails, focus stays on the status line (DIV[tabindex=-1][role=status] focus-visible "Unable to load programs: Could not reach the server. Check your connection and retry. Retry loading programs")
PASS Retry loading programs at 1280 px: accessibility tree: focus on a status node, no generic node with a name, error text without tabindex (selector with status line true; focus status ""; named generics []; error tabindex null)
PASS Retry loading programs at 1280 px: Tab from the status line reaches "Retry loading programs" (BUTTON[tabindex=null] focus-visible "Retry loading programs")
PASS Retry loading programs at 1280 px: after the load lands, focus is on #roadmap-program (SELECT#roadmap-program[tabindex=null] focus-visible "Choose a ready programComputer Science, MSCS (Boston) (Ready)Computer Science, MSCS (Seattle) (Ready)Computer Science, M")
PASS Retry loading programs at 1280 px: no horizontal scroll (0 px)
PASS Retry loading programs at 1280 px: no page errors
PASS Retry loading roadmap at 1280 px: the first failure says "Unable to load roadmap: Could not reach the server. Check your connection and retry." (Unable to load roadmap: Could not reach the server. Check your connection and retry. Retry loading roadmap)
PASS Retry loading roadmap at 1280 px: after "Retry loading roadmap", the status says "Loading roadmap…" (Loading roadmap…)
PASS Retry loading roadmap at 1280 px: while it loads, focus is on the status line (DIV[tabindex=-1][role=status] focus-visible "Loading roadmap…")
PASS Retry loading roadmap at 1280 px: after the retry fails, the status says "Unable to load roadmap: Could not reach the server. Check your connection and retry." and "Retry loading roadmap" (Unable to load roadmap: Could not reach the server. Check your connection and retry. Retry loading roadmap)
PASS Retry loading roadmap at 1280 px: after the retry fails, focus stays on the status line (DIV[tabindex=-1][role=status] focus-visible "Unable to load roadmap: Could not reach the server. Check your connection and retry. Retry loading roadmap")
PASS Retry loading roadmap at 1280 px: accessibility tree: focus on a status node, no generic node with a name, error text without tabindex (selector with status line true; focus status ""; named generics []; error tabindex null)
PASS Retry loading roadmap at 1280 px: Tab from the status line reaches "Retry loading roadmap" (BUTTON[tabindex=null] focus-visible "Retry loading roadmap")
PASS Retry loading roadmap at 1280 px: after the load lands, focus is on #roadmap-program (SELECT#roadmap-program[tabindex=null] focus-visible "Choose a ready programComputer Science, MSCS (Boston) (Ready)Computer Science, MSCS (Seattle) (Ready)Computer Science, M")
PASS Retry loading roadmap at 1280 px: no horizontal scroll (0 px)
PASS Retry loading roadmap at 1280 px: no page errors
PASS Back to the current program at 1280 px: after Back, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Back to the current program at 1280 px: the Back button is gone
PASS Back to the current program at 1280 px: after Back while the programs load, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Back to the current program at 1280 px: no horizontal scroll (0 px)
PASS Back to the current program at 1280 px: no page errors
```

The base build fails 20 checks at each width. Its 390 px FAIL lines are the same as its 1280 px lines, except the width.
Its FAIL lines at 1280 px (text shortened):

```text
FAIL Retry loading universities (list did not load) at 1280 px: the first failure says "Unable to load universities: Could not reach the server. Check your connection and retry." (Unable to load universities: Failed to fetch Retry loading universities)
FAIL Retry loading universities (list did not load) at 1280 px: after the retry fails, the status says "Unable to load universities: Could not reach the server. Check your connection and retry." and "Retry loading universities" (Unable to load universities: Failed to fetch Retry loading universities)
FAIL Retry loading universities (list did not load) at 1280 px: after the retry fails, focus stays on the status line (SPAN[tabindex=-1] focus-visible "Unable to load universities: Failed to fetch Retry loading universities")
FAIL Retry loading universities (list did not load) at 1280 px: accessibility tree: focus on a status node, no generic node with a name, error text without tabindex (selector with status line true; focus generic "Unable to load universities: Failed to fetch Retry loading univ…)
FAIL Retry loading programs (program list lost) at 1280 px: after "Retry loading programs", the status says "Loading programs…" (Loading universities…)
FAIL Retry loading programs (program list lost) at 1280 px: after the retry fails, focus stays on the status line (SPAN[tabindex=-1] focus-visible "Unable to load programs for Northeastern: The program list (programs.json) is…)
FAIL Retry loading programs (program list lost) at 1280 px: accessibility tree: focus on a status node, no generic node with a name, error text without tabindex (selector with status line true; focus generic "Unable to load programs for Northeastern: The program list (pro…)
FAIL Retry loading programs (program list lost, then no network) at 1280 px: after "Retry loading programs", the status says "Loading programs…" (Loading universities…)
FAIL Retry loading programs (program list lost, then no network) at 1280 px: after the retry fails, the status says "Unable to load programs: Could not reach the server. Check your connection and retry." and "Retry loading programs" (Unable to load universities: Failed to fetch Retry loading universities)
FAIL Retry loading programs (program list lost, then no network) at 1280 px: after the retry fails, focus stays on the status line (SPAN[tabindex=-1] focus-visible "Unable to load universities: Failed to fetch Retry loading universities")
FAIL Retry loading programs (program list lost, then no network) at 1280 px: accessibility tree: focus on a status node, no generic node with a name, error text without tabindex (selector with status line true; focus generic "Unable to load universities: Failed to fetch Retry loading univ…)
FAIL Retry loading programs (program list lost, then no network) at 1280 px: Tab from the status line reaches "Retry loading programs" (BUTTON[tabindex=null] focus-visible "Retry loading universities")
FAIL Retry loading programs at 1280 px: the first failure says "Unable to load programs: Could not reach the server. Check your connection and retry." (Unable to load programs: Failed to fetch Retry loading programs)
FAIL Retry loading programs at 1280 px: after the retry fails, the status says "Unable to load programs: Could not reach the server. Check your connection and retry." and "Retry loading programs" (Unable to load programs: Failed to fetch Retry loading programs)
FAIL Retry loading programs at 1280 px: after the retry fails, focus stays on the status line (SPAN[tabindex=-1] focus-visible "Unable to load programs: Failed to fetch Retry loading programs")
FAIL Retry loading programs at 1280 px: accessibility tree: focus on a status node, no generic node with a name, error text without tabindex (selector with status line true; focus generic "Unable to load programs: Failed to fetch Retry loading programs…)
FAIL Retry loading roadmap at 1280 px: the first failure says "Unable to load roadmap: Could not reach the server. Check your connection and retry." (Unable to load roadmap: Failed to fetch Retry loading roadmap)
FAIL Retry loading roadmap at 1280 px: after the retry fails, the status says "Unable to load roadmap: Could not reach the server. Check your connection and retry." and "Retry loading roadmap" (Unable to load roadmap: Failed to fetch Retry loading roadmap)
FAIL Retry loading roadmap at 1280 px: after the retry fails, focus stays on the status line (SPAN[tabindex=-1] focus-visible "Unable to load roadmap: Failed to fetch Retry loading roadmap")
FAIL Retry loading roadmap at 1280 px: accessibility tree: focus on a status node, no generic node with a name, error text without tabindex (selector with status line true; focus generic "Unable to load roadmap: Failed to fetch Retry loading roadmap";…)
```

The accessibility line of flow 1 in full shows the U2 problem: the focused node is a `generic` node with the error text as its name.

```text
FAIL Retry loading universities (list did not load) at 1280 px: accessibility tree: focus on a status node, no generic node with a name, error text without tabindex (selector with status line true; focus generic "Unable to load universities: Failed to fetch Retry loading universities"; named generics ["Unable to load universities: Failed to fetch Retry loading universities"]; error tabindex -1)
```

On the base build, all Back checks and all "while it loads" checks pass. #220 did not change them.

The head run saved 30 screenshots to the session scratchpad. The repo keeps no screenshots under `docs/reviews/`, so they are not committed.
A visual check of two screenshots showed this:

- 1280 px, flow 1, after the failed retry: a focus ring on the status line. The plain message and "Retry loading universities" are on one line.
- 390 px, flow 3, after the failed retry: a focus ring on the status line. The message wraps to two lines, and "Retry loading programs" is under it. No text is cut.

## Screen reader

This cloud session has no screen reader. NVDA and VoiceOver were not tested, so the speech output is not proven.
The issue asks for one test with NVDA or VoiceOver. A human must do it.
The checks above show the structure that a screen reader gets:

- The error text is in the polite live region only. It is not a focus target.
- Focus does not move when the retry fails. So no focus announcement repeats the error text.
- The focused node is a `status` node with no name. The named `generic` node is gone.

Procedure for the human test:

1. Open the Explore page. Open "Other university roadmaps".
2. In the browser developer tools, set the network to offline.
3. Choose Northeastern in the University select. The program load fails.
4. Move to "Retry loading programs" with Tab. Press Enter.
5. Make sure that the screen reader reads "Unable to load programs: Could not reach the server. Check your connection and retry." one time only.

## Findings and risks

- Risk: an answer that is not JSON makes `response.json()` throw a `SyntaxError`. An example is an HTML error page from Cloudflare, such as a 502 or a CPU limit page. The selector then shows the raw parse text, for example `Unexpected token '<' …`. #220 does not cover this case. The catalog had the same problem and fixed it in #145 (`tests/planner-page.test.ts`). Suggested follow-up: map a `SyntaxError` in `loadErrorText` to a plain sentence.
- Risk: `loadErrorText` reads each `TypeError` as a network failure. In each `try` block, only `fetch`, `response.json()` and the `onRoadmapChange` prop can throw. A bug in `onRoadmapChange` would show the network sentence. Before #220, it showed the raw `TypeError` text.
- Limit: `listNoun` comes from the list, not from the pressed button. This is correct while only the two Retry buttons reload the list. The `shortcut:` comment in the code says when to keep the pressed noun in state.
- Limit (from #156, not changed): while a load runs, focus is on the status line, and the live region also reads "Loading …". A screen reader can read the loading text two times. Only a real screen reader test can show this.
- Scope check: no other screen shows the raw `Failed to fetch` text. The catalog banner (`components/app-shell.tsx`) and the planner card already use plain words (#145, #149). In other test files, "Failed to fetch" is test input for the catalog provider.

## Fix round (TL+PM N1)

The TL+PM review (`docs/reviews/2026-12-13-issue220-tech_lead-project_manager.md`) gave PASS-WITH-NITS at `595f4b8`.
This round fixes N1 only. N2 is about the PR text for the screen reader item, so it needs no code change.
The code head is now `75f352f`.

| Nit | Commit | Change |
|---|---|---|
| N1 | `75f352f` | `components/roadmap-selector.tsx`: `loadErrorText` maps a `SyntaxError` to "The server sent an answer that could not be read. Retry later." A Cloudflare error page (a 502, or a Worker over its CPU limit) is HTML, so `response.json()` throws this error. Network failures and server reasons keep their texts. |
| N1 | `75f352f` | `tests/roadmap-retry-focus.test.ts`: `settle` can answer a request with an HTML 502 page. A new test checks the message, then the retry. |
| N1 | `a614ef2` | `docs/reviews/2026-12-13-issue220-live-proof.cjs`: flow 6 answers the list request with an HTML 502. The text checks also reject the JSON parser text. |

Wording: no #145 text fits this case. The catalog card (`components/catalog-state.tsx`) shows one fixed sentence for each failure: "Check your connection, or try later."
The selector gives a cause and an action, as in its network message. The text is the one that the TL+PM review suggests.
Its action "Retry later" agrees with the #145 words "try later" and with the Retry button after it.

### Commands and results (fix round)

| Command | Code | Exit | Result |
|---|---|---|---|
| `git pull --ff-only origin claude/220-retry-copy-role` | `29f379a` | 0 | already up to date |
| `npx tsx --test tests/roadmap-retry-focus.test.ts` | `29f379a` component, new test | 1 | 7 pass, 1 fail: the new test |
| `npx tsx --test tests/roadmap-retry-focus.test.ts tests/roadmaps-selector.test.ts tests/explore-loaded-status.test.ts` | `75f352f` | 0 | 30 pass, 0 fail |
| `npm run typecheck` | `75f352f` | 0 | no error |
| `npm test` | `75f352f` | 0 | 440 pass, 0 fail, 0 cancelled, 0 skipped (1 new test) |
| `rm -rf dist .vinext && npm run build` | `75f352f` | 0 | "Build complete." Two warnings (proxy, Vite config), as before. |
| `npx wrangler dev --config dist/server/wrangler.json --port 3220 --ip 127.0.0.1` | `75f352f` | - | served the build. Stopped by its own process group after the run. |
| `NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-13-issue220-live-proof.cjs http://127.0.0.1:3220 <shots dir>` | `75f352f` | 0 | 130 PASS, 0 FAIL (script at `a614ef2`) |
| The same script on port 3221, on a build of `29f379a` (`git archive` into the session scratchpad) | `29f379a` | 1 | 124 PASS, 6 FAIL, all in flow 6 |
| `rm -rf dist .vinext .wrangler` | - | 0 | build output and wrangler state removed. `git status` shows no change. |

### Red test proof (fix round)

| Test | Red result on the old code |
|---|---|
| an answer that is not JSON, such as an HTML error page, gives a plain message, not the parser text (#220) | expected `Unable to load universities: The server sent an answer that could not be read. Retry later. Retry loading universities`, got `Unable to load universities: Unexpected token '<', "<!DOCTYPE "... is not valid JSON Retry loading universities` |

The new test is test 6 in `tests/roadmap-retry-focus.test.ts`. The old test 6 is now test 7, and the Back test is now test 8.
The sections before this round use the old numbers.

### Mutants (fix round)

Each mutant changed `components/roadmap-selector.tsx`. A scratch copy restored the file after each run.

| Mutant | Result | Failure |
|---|---|---|
| a `SyntaxError` gets the network text | killed | the new test: `Unable to load universities: Could not reach the server. …` |
| each `Error` gets the new text, not only a `SyntaxError` | killed | test 5: the server reason is lost (`Unable to load programs: The server sent an answer that could not be read. …`) |

### Live results (fix round)

Flow 6 answers the first and the second list request with status 502, `content-type: text/html` and an HTML body. Later requests pass.
The lines of flows 1 to 5 and of Back are the same as at `a187a95`. A `diff` of the two outputs, without flow 6, is empty.
The 390 px lines are the same as the 1280 px lines, except the width.

Flow 6 at `75f352f`, 1280 px:

```text
PASS Retry loading universities (HTML error page) at 1280 px: the first failure says "Unable to load universities: The server sent an answer that could not be read. Retry later." (Unable to load universities: The server sent an answer that could not be read. Retry later. Retry loading universities)
PASS Retry loading universities (HTML error page) at 1280 px: after "Retry loading universities", the status says "Loading universities…" (Loading universities…)
PASS Retry loading universities (HTML error page) at 1280 px: while it loads, focus is on the status line (DIV[tabindex=-1][role=status] focus-visible "Loading universities…")
PASS Retry loading universities (HTML error page) at 1280 px: after the retry fails, the status says "Unable to load universities: The server sent an answer that could not be read. Retry later." and "Retry loading universities" (Unable to load universities: The server sent an answer that could not be read. Retry later. Retry loading universities)
PASS Retry loading universities (HTML error page) at 1280 px: after the retry fails, focus stays on the status line (DIV[tabindex=-1][role=status] focus-visible "Unable to load universities: The server sent an answer that could not be read. Retry later. Retry loading universities")
PASS Retry loading universities (HTML error page) at 1280 px: accessibility tree: focus on a status node, no generic node with a name, error text without tabindex (selector with status line true; focus status ""; named generics []; error tabindex null)
PASS Retry loading universities (HTML error page) at 1280 px: Tab from the status line reaches "Retry loading universities" (BUTTON[tabindex=null] focus-visible "Retry loading universities")
PASS Retry loading universities (HTML error page) at 1280 px: after the load lands, focus is on #roadmap-university (SELECT#roadmap-university[tabindex=null] focus-visible "Current program (default)MIT (Unverified)Stanford (Unverified)Carnegie Mellon (Unverified)UC Berkeley (Unverified)UIUC (")
PASS Retry loading universities (HTML error page) at 1280 px: no horizontal scroll (0 px)
PASS Retry loading universities (HTML error page) at 1280 px: no page errors
```

On the build of `29f379a`, flow 6 fails 3 checks at each width. The FAIL lines at 1280 px (text shortened):

```text
FAIL Retry loading universities (HTML error page) at 1280 px: the first failure says "Unable to load universities: The server sent an answer that could not be read. Retry later." (Unable to load universities: Unexpected token '<', "<!DOCTYPE "... is not valid JSON Retry loading universitie…)
FAIL Retry loading universities (HTML error page) at 1280 px: after the retry fails, the status says "Unable to load universities: The server sent an answer that could not be read. Retry later." and "Retry loading universities" (Unable to load universities: Unexpected token '<', "<!DOCTYPE "... is not valid JSON Retry loading universitie…)
FAIL Retry loading universities (HTML error page) at 1280 px: after the retry fails, focus stays on the status line (DIV[tabindex=-1][role=status] focus-visible "Unable to load universities: Unexpected token '<', "<!DOCTYPE "..…)
```

The third check fails on its text part only. Focus is on the status line, but the status line shows the parser text.

A visual check of the 390 px screenshot of flow 6 after the failed retry showed a focus ring on the status line.
The message wraps to two lines, and "Retry loading universities" is under it. No text is cut.

### Acceptance and risk update

| Item | Status | Proof |
|---|---|---|
| N1: an answer that is not JSON shows a plain message, not the parser text. | Done | The new test, 2 killed mutants, live flow 6. |
| N2: the PR says that the screen reader speech is not tested. | Open for the PR author | No code change. See the TL+PM record. |

- This round fixes the first risk in "Findings and risks" (an answer that is not JSON).
- The second risk now has a sibling: `loadErrorText` reads each `SyntaxError` as an answer that the page cannot read. In each `try` block, only `response.json()` and the `onRoadmapChange` prop can throw one.
