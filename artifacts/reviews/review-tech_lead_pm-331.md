---
reviewed_head_sha: 34bfb44aceedf1d4989f5bf2496fbe203d772165
base_sha: 34ec0f2ec951d476459be046db83a8f25455a0b3
issue: 331
seats: tech_lead, project_manager
round: 1
verdict_tech_lead: PASS
verdict_project_manager: PASS
---

# Review of issue #331: Explore fast load shows no loading box

One combined seat wrote both roles, so there was no debate between two seats.
No high or medium code finding. One step stays open before the issue closes (PM-1).

## Own runs (head 34bfb44, Node 22.24.0, shared 4-CPU machine)

| Command | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm test` | exit 0, 555 of 555 pass, 0 skipped |
| `npm run build` | exit 0 |
| #238 proof on `vite preview`, run 1 and run 2 | 56 of 56 in each |
| #249 walk on `vite preview`, run 1 and run 2 | 110 of 110 in each, 0 KNOWN lines |

The base runs on master come from the implementer record. I did not build master again.

## project_manager: acceptance map

| Done when | State | Evidence |
|---|---|---|
| #212 "explore fast load" passes at both widths in 2 runs | met | Both runs pass at 390 px and 1280 px, most opacity 0. |
| W4 takes the "within the delay" branch for Explore | met | 4 of 4 loads. Content came 87 to 142 ms before the fade-in start, showings `[]`. |
| W5: Explore at 4x CPU holds its box at opacity 1 with 0 drops | met | 20 of 20 loads: most opacity 1, 0 drops, box 730 to 1027 ms. |
| Each low item fixed, or closed with a reason in a comment | partial | TL327-2, TL327-3, UA327-2 are done in code and tests. TL327-4 has its reason only in the record. The issue has no such comment yet (PM-1). |
| `npm test`, `typecheck`, `build` pass | met | Table above. |

Low items:

- TL327-2: met. `components/planner-board.tsx:297`, `components/plan-backup.tsx:48-58`. Tests fail when `held` is removed.
- TL327-3: met. (a) pending `startTime`, (b) Explore hold after Try again, and the throttle that `act` hides (`tests/explore-map-reveal.test.ts`). The record says honestly that (a) and (b) passed before the fix.
- UA327-2: met as the comment words it ("a held box that shows also gives its status text"). `components/ui.tsx:108`. The test fails when `setSlow` is removed. No screen reader check ran, and the record says so.
- TL327-4: the reason for leaving it holds. It needs JavaScript off and a browser with no `@media (scripting)`. The noscript line and its course index link still show, so no task is blocked.

Scope: the diff stays on the ticket. The 300 ms / 500 ms house rule did not change. #265 is fixed for the Explore map only, and the journal entry says so.

## tech_lead

Checked:

- Architecture: an effect-driven `import()` replaces `next/dynamic` in one view. The map chunk is still separate: the "late map code" proof delays it and passes.
- Server HTML still has the Explore heading and the loading box. The JS-off checks pass.
- Error path: I aborted the map chunk on the built app. The page showed "This page couldn't load", and the console had "The course map code did not load" with its cause. Nothing is silent. `vinext/dist/shims/dynamic.js` shows that `next/dynamic` in an App Router tree also sends the error to the nearest boundary.
- Navigation: planner to Explore and back 3 times, then Back, gave no error. `?focus=CS 5010` still reaches the map.
- Unmount: the `mounted` flag stops a late state update. A failed import that lands after unmount is still logged.
- Security and rollback: no new trust boundary, data or storage change. A revert is enough.

Mutants (explore tests, planner status tests, retry focus test):

| Mutant | Result |
|---|---|
| No `setSlow` in `useBoxHold` | 1 fail |
| No `held` prop on `PlanBackup` | 2 fail |
| `catalogBusy` ignores `held` | 2 fail |
| `catalogAvailable` ignores `held` | 1 fail |
| Load error not thrown | 1 fail |
| Base `explore-workspace.tsx` | 2 fail |
| No module cache of the map view | all 39 pass (TL-1) |

## Findings

### high

None.

### medium

None.

### low

- PM-1 (open step, not a code defect): post the TL327-4 reason as a comment on #331 before it closes. The fourth "Done when" item asks for that. The reason must also say that in such a browser the loading words still show beside the noscript line. That is what TL327-4 reports, and the record's reason ("the noscript text is still on the page and is still true") does not say it.
- TL-1: no test covers "a later visit shows the map in its first render" (`components/explore-workspace.tsx:13-19`). The tests pass with the cache removed.
- TL-2: `tests/explore-map-reveal.test.ts:33` finds React timers by the file name `react-dom-client` in the stack. If a React upgrade renames that file, the test passes with no check. Today it fails on the base view, so it works now.
- PM-2: `docs/JOURNAL.md` has no index line for `docs/journal/entries/2026-12-23-issue331-explore-fast-load.md`. `docs/README.md:17` says that the index lists every entry.

## Notes, no action needed

- The implementer's walk had 1 of 4 Explore loads just past the delay (+8 ms, opacity 0). My 4 loads had a margin of 87 ms or more. The margin depends on the machine, so a slow load can still show the box, as the house rule intends.
- A box that showed for 500 ms or more can stay silent until the 300 ms status clock ends. The record names this limit.
