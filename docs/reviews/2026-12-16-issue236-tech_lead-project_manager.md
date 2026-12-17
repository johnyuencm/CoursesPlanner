---
reviewed_head_sha: 51405122c95b1cefdb99bdf3cee7bf99bc656116
---
# Issue 236 review: tech_lead and project_manager (combined seat)

- Issue: johnyuencm/CoursesPlanner#236 (roadmap selector: repeated failure text, server-bug text, parent errors).
- Base: `7589da54de7cacfde90fa33db2a84d51f6815c7c` (origin/master). Head: `51405122c95b1cefdb99bdf3cee7bf99bc656116`.
- Review copy: detached worktree `.worktrees/seat236`.

## Verdict

**PASS-WITH-NITS.** No high finding. No medium finding. Five low findings. Each done-when item is met.

## What the seat checked

| Check | Command or method | Result |
|---|---|---|
| Types | `npm run typecheck` | exit 0, no error |
| Unit tests | `npm test` | 460 tests, 460 pass, 0 fail, 0 skipped |
| Build | `npm run build` | "Build complete." |
| Live proof #236 | `wrangler dev` on port 8796, inspector 9296; `node docs/reviews/2026-12-16-issue236-live-proof.cjs` | exit 0, 32 PASS, 0 FAIL |
| Live proof #220 (updated) | `node docs/reviews/2026-12-13-issue220-live-proof.cjs` | 130 PASS, 0 FAIL |
| Mutants | 9 mutants on `components/roadmap-selector.tsx`, run on `tests/roadmap-retry-focus.test.ts` | 7 killed, 2 live (see below) |
| Edge probes | 2 scratch tests (deleted after the run) | see finding L1 |

The seat stopped the server by its process group. `git status` was clean after each mutant and probe.

### Mutants

| Mutant | Result |
|---|---|
| M1: no `setRetried(false)` in the University select | killed (5 fail) |
| M2: no `setRetried(false)` in the Program select | killed (3 fail) |
| M3: Retry does not set the flag | killed (6 fail) |
| M4: `onRoadmapChange` back in the `try` block | killed (1 fail, the F1 test) |
| M5: no `isCurrent` check before `roadmap = data` (line 293) | **live**, also on the full suite (460 pass) |
| M6: parent call wrapped in `try`/`catch` with `console.error` | killed (1 fail) |
| M7: no `later` on the roadmap text | killed (2 fail) |
| M8: no `later` on the lost-list text | killed (1 fail) |
| M9: Back clears the flag | **live** |

## Done-when

| Done-when item | Status | Evidence |
|---|---|---|
| A repeated failure shows a different text and adds "If this continues, try again later." | Met | `components/roadmap-selector.tsx:112-115`, `:193`, `:194`, `:197`, `:200`. Tests at `tests/roadmap-retry-focus.test.ts:114`, `:148`, `:180`, `:212`, `:236`, `:396`. |
| `onRoadmapChange` runs after the try block, or an unexpected error is logged | Met (first option) | `components/roadmap-selector.tsx:284`, `:294`, `:306`. Test at `tests/roadmap-retry-focus.test.ts:364-380`. |
| Tests cover each point | Met, with gap L3 | U1 and F1 have unit tests. U2 repeat text for a `null` answer has only the live proof. |

### U2 decision

The issue says that "Wait a minute, then retry." is a guess for a 200 answer with body `null`. The done-when does not ask to change the first text. It asks for the "If this continues" step on a repeat. Head keeps the first text (`components/roadmap-selector.tsx:36`) and adds the step on a repeat. The live proof shows the full repeat text for a `null` answer:

```
Still unable to load roadmap: The server sent an answer that could not be read. Wait a minute, then retry. If this continues, try again later. Retry loading roadmap
```

The seat accepts this as done. The two sentences in a row are a bit redundant, but they are not false.

### Back decision

Question: must Back, or a load that Retry did not start, clear `retried`?

```mermaid
flowchart LR
  F["Retry fails: retried = true"] --> S["Select change: retried = false, text 'Unable ...'"]
  F --> B["Back: retried stays true"]
  B --> BL["Only the lost-list text can show without a new load"]
  F --> L["Retry lands: retried stays true"]
  L --> LL["A lost list in the new answer says 'Still unable ...'"]
```

After Back, no load starts. The only error text that can show is the lost program list (`:194`). That list did not load before, and it still did not load. So "Still unable" is true in substance. The same is true for probe A (L1). The seat decides: Back need not clear the flag. A select change must clear it, and it does. No change is required for this ticket.

### F1 decision

- `roadmap` is set only after `isCurrent` (`:293-294`). No `await` comes between `:294` and `:306`, so the request is still current at the call. Correct.
- `finally` runs `setRoadmapLoading(false)` before the parent call. Both updates come after an `await`, so React 18 batches them in one render. Old and new order give the same render. No regression.
- A parent error is now an uncaught promise rejection from `void loadRoadmap(...)` (`:335`, `:367`). The browser console reports it as "Uncaught (in promise)". The issue allows this option. The request state is already clean (`roadmapRequest.current = null`, loading false), so the next choice works.
- The status line then says "Showing the selected roadmap." while the map may not show (L4). The only parent, `components/explore-workspace.tsx:32`, passes `setRoadmap`, which does not throw. Accept.

### Focus rules (#156, #220, N2)

`retry()` (`:115`) keeps the old order: set `retrying`, focus the status line, then run. `setRetried(true)` does not move focus. The error span still has no tabindex. The focus tests at `tests/roadmap-retry-focus.test.ts:116`, `:150`, `:182`, `:214` pass. The live proof shows focus on the status line after a failed retry at 1280 px and 390 px. No regression.

## Findings

| ID | Severity | Location | Finding |
|---|---|---|---|
| L1 | low | `components/roadmap-selector.tsx:112-115`, `:194` | The flag stays set after a retry that lands. Probe A: the university list fails, Retry lands with a lost `programs.json`. The first text for that list is "Still unable to load programs for Northeastern: ... If this continues, try again later." The person never saw that cause before. The statement is true in substance (the programs never loaded), so the seat accepts it. The implementer disclosed it. |
| L2 | low | `components/roadmap-selector.tsx:117`; `tests/roadmap-retry-focus.test.ts:225-252` | Back keeps the flag, and no test pins this choice (M9 lives). Test 5 goes through Back and then a University select change, which clears the flag anyway. A later edit can change the Back rule without a red test. |
| L3 | low | `tests/roadmap-retry-focus.test.ts:285-360` | No unit test checks the repeat text for a `null` or `{}` answer (U2). The unit tests check only the first `UNREADABLE` text. The live proof covers it (32 PASS), but the live proof does not run in `npm test`. The code path is the same `later` suffix, so the risk is small. |
| L4 | low | `components/roadmap-selector.tsx:306`, `:201` | After a parent error, the status says "Showing the selected roadmap." but the map can be missing. Not reachable with the current parent. Disclosed. |
| L5 | low | `components/roadmap-selector.tsx:293`; `tests/roadmap-retry-focus.test.ts:31-43` | M5 lives on the full suite: no test sends a stale roadmap answer after a new choice. This gap was in the base too. The test fetch stub ignores the abort signal, so a test can show the race. The F1 test helper also swaps the node:test `unhandledRejection` listeners. It restores them in `t.after`, and the rejection comes before the test ends (the `settle` loop waits on timers). A change in how node:test reports rejections makes the test fail, not pass, so the risk is a red test, not a false green. |

## Not checked

- No real screen reader. No Firefox or Safari.
- `docs/reviews/2026-12-13-issue156-live-focus.cjs` is out of date since #220. It is out of scope and was not run.
- The seat did not run `docs/reviews/2026-12-14-issue224-live-proof.cjs`.
