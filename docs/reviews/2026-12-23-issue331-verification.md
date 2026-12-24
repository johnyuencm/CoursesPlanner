# Issue 331 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/331`.
The branch is `claude/331-explore-fast-load`. The base is `34ec0f2` (`origin/master`).
The code head is `9953117`. The commit that adds this record changes only `docs/`.
This record is not an independent review.

## Cause and fix

```mermaid
flowchart LR
  A["hydrate: box of the server HTML"] --> B["base: next/dynamic mounts a new Suspense fallback"]
  B --> C["React holds the map until 300 ms later"]
  C --> D["the box shows"]
  A --> E["head: effect imports the map code"]
  E --> F["map renders from state: no hold"]
```

## Exit codes (code head)

| Command | Exit |
|---|---|
| `npm ci` | 0 |
| `npm run typecheck` | 0 |
| `npm test` (555 tests, 555 pass) | 0 |
| `npm run build` | 0 |

These are all the steps of `.github/workflows/ci.yml`.

## Red first

| Test | Result without the fix |
|---|---|
| `explore-map-reveal.test.ts` | fail: React set a 200 ms timer |
| TL327-2, two planner tests | fail |
| UA327-2 planner test | fail |
| TL327-3, two tests | pass: they cover behaviour that was correct |
| `explore-map-code-fails.test.ts` | fail when the `throw` of the load error is removed |

## Production runtime (`npm run build`, then `vite preview`)

#238 proof (`2026-12-15-issue238-live-proof.cjs`, 5 runs at 4x CPU):

| Build | Run 1 | Run 2 |
|---|---|---|
| base `34ec0f2` (1 run at 4x CPU) | 50 of 56 | 50 of 56 |
| head | 56 of 56 | 56 of 56 |

The 6 base failures were the same in each run, at both widths:

- "explore fast load: no loading box showed (#212)": most opacity 1.
- "explore, late map code" (2 checks): 3 boxes, opacity `[0,1,1]`.

On the head, the fast load has most opacity 0 at both widths in the 2 runs.
The late map code case has 2 boxes, opacity `[1,1]`.

The base and head runs above are from this worktree on the same machine.
The head runs used code head `a6be47e` or its parent tree. The later commits change only `tests/`.

#249 walk W4 and W5 (`2026-12-23-issue249-live-walk.cjs`, 2 runs): 110 of 110 checks pass in each run.

W4, Explore. Times are from the fade-in start of the last box, in ms:

| Run | Width | Content | Branch |
|---|---|---|---|
| 1 | 390 px | +8 | "slower than the delay", KNOWN straddle, opacity 0 |
| 1 | 1280 px | -32 | within the delay, no box |
| 2 | 390 px | -149 | within the delay, no box |
| 2 | 1280 px | -161 | within the delay, no box |

In the straddle load, a long task covered the fade-in start. No frame showed the box.

W5, Explore at 4x CPU, 5 runs for each width and run:

| Run | 390 px box time (ms) | 1280 px box time (ms) | Most opacity | Drops |
|---|---|---|---|---|
| 1 | 750 to 786 | 715 to 758 | 1 | 0 |
| 2 | 716 to 730 | 700 to 783 | 1 | 0 |

## Low items

| Item | Result |
|---|---|
| TL327-2 backup panel | Fixed. `PlanBackup` takes `held`. |
| TL327-3 untested paths | Fixed with tests. |
| TL327-4 no `@media (scripting)` | Not fixed. See below. |
| UA327-2 silent box | Fixed. `useBoxHold` sets `slow` when it holds. |

TL327-4 reason: it needs an old browser and JavaScript off.
The noscript text is still on the page and is still true.
No task is blocked.
A fix needs a second style path in a `noscript` element, also for the #162 rule.

## Limits

- The UA327-2 fix has unit proof only. No screen reader check ran.
- A box that shows but does not hold can still be silent before the 300 ms status clock ends.
