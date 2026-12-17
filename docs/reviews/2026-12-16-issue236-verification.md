---
reviewed_head_sha: 5706897052e2deea6a82ea13479667b5ac2d2372
---
# Issue 236 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/236` at `5706897` (branch `claude/236-roadmap-retry-text`, base `7589da5`). This record is not the independent verification or review.

Commits:

- `078e4a0` fix(roadmap-selector): a failed roadmap retry says "Still unable" and the next step (#236 U1, U2)
- `30586d1` fix(roadmap-selector): a failed programs retry says "Still unable" (#236 U1, U2)
- `86717ff` fix(roadmap-selector): a failed list retry says "Still unable" (#236 U1, U2)
- `3c74253` fix(roadmap-selector): a lost program list after a retry says "Still unable" (#236 U1)
- `7833110` fix(roadmap-selector): call onRoadmapChange after the try block (#236 F1)
- `91e9ad2` docs(reviews): the #220 live proof expects the "Still unable" text after a failed retry (#236)
- `5706897` docs(reviews): add the #236 live proof for the "Still unable" text and the select reset

Changed files: `components/roadmap-selector.tsx`, `tests/roadmap-retry-focus.test.ts`, `docs/reviews/2026-12-13-issue220-live-proof.cjs`, `docs/reviews/2026-12-16-issue236-live-proof.cjs` and this record.

## The problem

Issue #236 has three low items from the #224 review. U1 and U2 come from `docs/reviews/2026-12-14-issue224-user_advocate.md`. F1 comes from `docs/reviews/2026-12-14-issue224-tech_lead-project_manager.md`. All three are in `components/roadmap-selector.tsx`.

| Item | Base behavior |
|---|---|
| U1 | A retry that fails again shows the same text as the first failure. "Loading…" shows only for a moment. So a student can think that Retry did nothing. |
| U2 | A 200 answer with body `null`, or with a wrong shape, gives "Wait a minute, then retry.". This answer comes from a server bug, so a wait may not help. |
| F1 | `loadRoadmap` calls `onRoadmapChange` in the `try` block. So an error in the parent goes to the `catch` block. The status line then shows the unreadable-answer text, and nothing logs the error. |

## What changed

### The text of a repeated failure (U1, U2)

`RoadmapSelectorView` has a new state, the `retried` flag. A Retry button sets it. A change in the University select or in the Program select clears it, because a new choice is a new request, not a retry. The Back button does not change the flag, because Back starts no load.

```mermaid
stateDiagram-v2
  direction LR
  state "First text: Unable to load ..." as First
  state "Repeat text: Still unable to load ... If this continues, try again later." as Repeat
  [*] --> First
  First --> Repeat: a Retry button
  Repeat --> Repeat: a Retry button
  Repeat --> First: a change in a select
```

When the flag is set, each error text of the status line starts with "Still unable". It ends with "If this continues, try again later.". All four error texts use the flag: the university list, the lost program list, the program list and the roadmap. Example for the roadmap:

| Step | Text on base | Text on head |
|---|---|---|
| First failure | Unable to load roadmap: Could not reach the server. Check your connection and retry. Retry loading roadmap | The same |
| A retry fails | The same as the first failure | Still unable to load roadmap: Could not reach the server. Check your connection and retry. If this continues, try again later. Retry loading roadmap |
| A new choice in a select fails | The same as the first failure | The first-failure text again |

The first-failure text does not change. For a 200 answer with body `null`, the first failure still says "Wait a minute, then retry.". A second failure adds "If this continues, try again later.". This gives the next step when a wait does not help (U2), as the issue asks.

Each load keeps its own error state (`error`, `listErrors`, `programsError`, `roadmapError`). The flag changes only the words around the error.

The focus rules stay the same. The `retry()` helper still sets `retrying` and moves focus to the status line before the load starts (#156, #220, review 2026-12-14 N2). Now it also sets `retried`. The error span still has no tabindex.

### The parent callback (F1)

`loadRoadmap` now keeps the answer in a local variable. It calls `onRoadmapChange` after the `try`/`catch`/`finally` block. It calls it only when the answer of the current request arrived. So an error in the parent is not a load error:

- The status line says "Showing the selected roadmap.".
- The error stays an uncaught promise rejection, and the browser shows it in its console.

The issue allows this choice: "`onRoadmapChange` runs after the try block, or an unexpected error is logged". The current parent, `components/explore-workspace.tsx`, passes `setRoadmap`. `setRoadmap` does not throw.

### The live proof scripts

- `docs/reviews/2026-12-13-issue220-live-proof.cjs` checked the old text after a failed retry. Now it expects the "Still unable" text. Its focus helper cut the text at 120 characters. The new texts have up to 175 characters, so the helper now keeps 240.
- `docs/reviews/2026-12-16-issue236-live-proof.cjs` is new. It runs two flows at 1280 px and 390 px: the program list with no network, and the roadmap with a 200 answer with body `null`. Each flow checks the first failure, a failed retry, the focus and the horizontal scroll. Then it checks that a new choice in the select fails with the first-failure text, and that a last retry lands.

## Tests

`tests/roadmap-retry-focus.test.ts` renders the real `RoadmapSelector` on the fake DOM (`tests/fake-dom.ts`). The tests stub `fetch` at the system boundary. The real `/api/roadmaps` handler answers from a temporary published copy. The test numbers below are the order in this file.

- Tests 1, 2, 3, 4 and 13: a retry fails. Now they expect "Still unable" and "If this continues, try again later.". Test 1 now compares the whole text (`assert.equal`, not `assert.match`).
- New test 5: only a retry that fails again says "Still unable". A roadmap load fails, and a retry fails with "Still unable". A new choice in the Program select then fails with "Unable". A retry fails with "Still unable" again. Back and a new choice in the University select then fail with "Unable".
- New test 12 (F1): the parent callback throws a `TypeError` for the roadmap. The status says "Showing the selected roadmap.". The error is an uncaught rejection. `console.error` gets no call.

The F1 test needs one helper. The node:test runner has its own `unhandledRejection` listener. That listener fails the test, also when the test adds its own listener. A scratch test showed this. So `unhandledRejections(t)` removes the runner's listeners for this one test, and puts them back in `t.after`.

## Commands and results

The slice runs use `npx tsx --test tests/roadmap-retry-focus.test.ts tests/roadmaps-selector.test.ts` (the two selector files). The test numbers are the order in the head file. Before test 12 was added, test 13 had the number 12.

| Command | Exit | Result |
|---|---|---|
| base `7589da5`: `npm test` | 0 | 458 tests, 458 pass, 0 fail |
| slice 1 red (test 4 changed, test 5 new, base code) | 1 | Tests 4 and 5 fail. |
| slice 1, roadmap text without the Program select reset | 1 | Tests 5, 10 and 11 fail: the flag stays set after a new choice. |
| slice 1 green at `078e4a0` | 0 | 33 tests, 33 pass |
| slice 2 red (test 3 changed, code of `078e4a0`) | 1 | Test 3 fails. |
| slice 2, programs text without the University select reset | 1 | Tests 5, 6, 8, 10 and 11 fail. |
| slice 2 green at `30586d1` | 0 | 33 tests, 33 pass |
| slice 3a red (tests 1 and 13 changed, code of `30586d1`) | 1 | Tests 1 and 13 fail. |
| slice 3a green at `86717ff` | 0 | 33 tests, 33 pass |
| slice 3b red (test 2 changed, code of `86717ff`) | 1 | Test 2 fails. |
| slice 3b green at `3c74253` | 0 | 33 tests, 33 pass |
| slice 4 red (test 12 new, code of `3c74253`) | 1 | Test 12 fails. The status says "Unable to load roadmap: The server sent an answer that could not be read. Wait a minute, then retry. Retry loading roadmap". |
| slice 4 green at `7833110` | 0 | 34 tests, 34 pass, in each of 5 runs |
| head `5706897`: `npm run typecheck` | 0 | no error |
| head: `npm test` | 0 | 460 tests, 460 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo |
| head: `npm run build` | 0 | "Build complete." Five warnings: 3 `INEFFECTIVE_DYNAMIC_IMPORT` and 2 `MODULE_LEVEL_DIRECTIVE`. The base build gives the same five warnings. |

### Base versus head

| Run | Tests | Pass | Fail |
|---|---|---|---|
| base `7589da5`: `npm test` | 458 | 458 | 0 |
| head `5706897`: `npm test` | 460 | 460 | 0 |
| head test file, base component: `npx tsx --test tests/roadmap-retry-focus.test.ts` | 15 | 8 | 7: tests 1, 2, 3, 4, 5, 12 and 13 |
| head test file, head code: the same command | 15 | 15 | 0 |

The two new tests are tests 5 and 12 in `tests/roadmap-retry-focus.test.ts`.

## Mutation check

Each mutant changes `components/roadmap-selector.tsx` at `7833110`. Each run uses the two selector files (34 tests). The script restored the file after each run, and `git status` was clean after the runs.

| Mutant | Result | Failing tests |
|---|---|---|
| M1: no reset in the Program select | 31 pass, 3 fail | 5, 10, 11 |
| M2: no reset in the University select | 29 pass, 5 fail | 5, 6, 8, 10, 11 |
| M3: no "If this continues, try again later." (`later = ""`) | 28 pass, 6 fail | 1, 2, 3, 4, 5, 13 |
| M4: the parent callback is back in the `try` block | 33 pass, 1 fail | 12 |
| M5: a Retry button does not set the flag | 28 pass, 6 fail | 1, 2, 3, 4, 5, 13 |

The tests kill all five mutants.

## Live proof (Chromium, Playwright, production runtime)

The server is `node_modules/.bin/wrangler dev --config dist/server/wrangler.json --port 3236 --ip 127.0.0.1 --inspector-port 9336`. It served three builds in turn: head (`7833110`), base component (`7589da5`), and a mutant with no reset in either select. The commits after `7833110` change only `docs/reviews/`. Inspector port 9236 was in use by a server of another session, so the runs used 9336. Each server was stopped by its process group id, with 0 processes left. Then `rm -rf dist .vinext .wrangler` removed the build output before the next build.

Each script runs as `NODE_PATH="$(npm root -g)" node <script> http://127.0.0.1:3236`.

| Script | Build | Exit | Result |
|---|---|---|---|
| `2026-12-13-issue220-live-proof.cjs` of base | head | 1 | 106 PASS, 24 FAIL. Only two checks fail: the text after the retry fails, and the focus text. They fail for 6 flows at 2 widths. |
| `2026-12-13-issue220-live-proof.cjs` of `91e9ad2` | head | 0 | 130 PASS, 0 FAIL |
| `2026-12-14-issue224-live-proof.cjs` | head | 0 | 80 PASS, 0 FAIL |
| `2026-12-16-issue236-live-proof.cjs` | head | 0 | 32 PASS, 0 FAIL |
| `2026-12-16-issue236-live-proof.cjs` | base component | 1 | 28 PASS, 4 FAIL: "after the retry fails" in each flow at each width |
| `2026-12-16-issue236-live-proof.cjs` | mutant, no select reset | 1 | 28 PASS, 4 FAIL: "after a new choice fails" in each flow at each width |

On head, the #236 proof also shows:

- Focus stays on the status line after a failed retry, at both widths.
- The longer text wraps at 390 px. The page has no horizontal scroll (0 px).
- Each flow makes four requests: the first load, the retry, the new choice and the last retry.
- No page errors.

## What this run did not check

- No real screen reader (NVDA, JAWS, VoiceOver, TalkBack). The tests and the live proofs check the DOM text and the focus, not the speech.
- No Firefox or Safari run. The live proofs use Chromium only.
- A third and later failure shows the same text as the second failure. The issue's example accepts this. Each retry still changes the status line, from "Loading…" to the error text.
- Back does not clear the flag. After a failed roadmap retry and Back, a lost program list of another university starts with "Still unable". No fixture covers this case.
- A failed university list retry can land with a lost program list. Then the first text for that university starts with "Still unable".
- The F1 choice leaves a parent error uncaught. The status line then says "Showing the selected roadmap.", but the parent may not show the map. The browser console shows the error. `console.error` gets no call.
- The F1 test depends on how node:test reports an unhandled rejection: a process listener. If a later Node version changes this, the helper may not keep the runner from failing the test. The test then fails, so the change is visible.
- The live proof does not cover F1, because the parent on the real page cannot throw.
- `docs/reviews/2026-12-13-issue156-live-focus.cjs` still expects "Failed to fetch" and the old texts. It was out of date before this ticket (since #220), and the #220 script replaces it. This run did not change or run it.
