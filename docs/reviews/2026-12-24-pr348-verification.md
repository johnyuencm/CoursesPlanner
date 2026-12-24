# PR 348 verification (implementer run)

The pull-tickets implementer ran these checks in the worktree `.worktrees/tp-348`.
The branch is `claude/review-fixes-2026-12-24-1340`. The PR base is `323f9a0e`.
The PR head was `446bad22`. This run added `42ab334b` (test only) and `dd9e2d5c` (fix and test).
The code head is `dd9e2d5c`. The commit that adds this record changes only `docs/`.
This record is not an independent review. The two-phase review panel runs after it.

## What the PR changes

PR #348 fixes finding L2 of `artifacts/reviews/2026-12-24-1340-past-commits-review.md` (PR #347).
The map code can land between the first render of an Explore view and its effect.
Before the PR, the effect then returned with no state update, so the view stayed on the loading box.

```mermaid
flowchart TD
  R["first render: useState initializer"] -->|"mapView set (later visit)"| M["map in the first render"]
  R -->|"mapView null"| B["loading box"]
  M --> E1["effect: keep the state (dd9e2d5c)"]
  B --> E2["effect"]
  E2 -->|"mapView set: the code landed after the render"| F["setLoaded(view) (446bad22)"]
  E2 -->|"mapView null"| I["import course-graph"]
  I -->|"view mounted"| S["setLoaded(view)"]
  I -->|"view gone"| C["mapView = view only"]
  F --> MAP["map"]
  S --> MAP
```

## What this run added

| Commit | Change | Reason |
|---|---|---|
| `42ab334b` | The late-effect test mounts a later view with `flushSync`. Its first commit must show the map. | At `446bad22`, mutant M3 (the initializer ignores the loaded code) passed all 598 tests. Before the PR, 17 tests covered the initializer. The new effect hid a broken initializer from all of them. |
| `dd9e2d5c` | The effect keeps the state of the first render: `setLoaded((previous) => previous ?? { view })`. The test wraps the later view in a `Profiler` and expects one commit. | At `446bad22`, the effect set a new state object on each later visit. React then rendered the view and the map a second time. A probe counted 2 map renders within 100 ms. Now it is 1. |

The fix keeps the path that L2 needs: a view whose state is still null takes the code in its effect (mutants M0 and M1).

## Exit codes (code head `dd9e2d5c`)

| Command | Exit |
|---|---|
| `npm ci` | 0 |
| `npm run typecheck` (and `npx tsc --noEmit --incremental false`) | 0 |
| `npm test` (598 tests, 598 pass) | 0 |
| `npm run build` (no SecurityFatalError) | 0 |
| Live walk (34 of 34 checks) | 0 |

These are all the steps of `.github/workflows/ci.yml`, with Node v24.24.0 and npm 10.9.9.
The same chain also passed at `446bad22` and at `42ab334b`.
`git merge-tree` against `origin/master` (`41acba80`) shows no conflict. The suite did not run on the merged tree.
Log: `docs/reviews/2026-12-24-pr348-verify-head.log`.

## Red first

| Slice | Commit | Result without the change |
|---|---|---|
| 1. A later view shows the map in its first render | `42ab334b` | The behavior was there. Mutant M3 fails the new assertion: 2 !== 3. |
| 2. A later view renders once | `dd9e2d5c` | Fail: actual `[ 'mount', 'update' ]`, expected `[ 'mount' ]`. |

## Mutants

Log: `docs/reviews/2026-12-24-pr348-mutant.log`. 5 of 5 mutants fail at least one test (full suite).

| Mutant | Tests that fail | Assertion |
|---|---|---|
| M0: the effect before the PR (early return) | 1 | the shown view shows the map too |
| M1: a state update that keeps a null state | 1 | the shown view shows the map too |
| M2: the importing view does not take the code | 3 | #211 status, late effect, no React timer |
| M3: the initializer ignores the loaded code | 1 | a later view shows the map in its first render |
| M4: a new state object on each later visit (`446bad22`) | 1 | a later view renders once |

## Production runtime (`npm run build`, then `vite preview`)

Walk: `docs/reviews/2026-12-24-pr348-live-walk.cjs`. Log: `docs/reviews/2026-12-24-pr348-live-walk.log`.
Chromium 158, at 390 x 844 (touch) and 1280 x 800. 34 of 34 checks pass.
The walk holds the map code (the chunk with the map text) to control when it lands.

| Step | Input | Result at both sizes |
|---|---|---|
| 1 | First visit, map code held 2 s | Loading box, then the map replaces it. The status says "Course map loaded.". The tab loads the code once. |
| 2 | Pointer: Plan. Keyboard: Enter on Explore | The map shows with no loading box. The status stays empty. No new code load. |
| 3 | New tab: hold the code, open Explore, leave (pointer), come back (keyboard) | The code lands before the return, at the return, 25 ms or 100 ms after it, or after the box shows again. The map shows each time and no box stays. |

The last run of step 3 also proves the box watch: it sees the loading box of a return with no map code.
No page errors or console errors. The server ran in its own process group and was stopped after the walk.

## Known limits

- The walk cannot show which order React used in the runs of step 3. The test makes the late-effect order with a hidden `Activity`.
- In the app, the late-effect order needs the code to land between the first render of a view and its effect. `next.config.ts` does not turn on `cacheComponents`, so the vinext router keeps no hidden `Activity` of a route.
- The `Profiler` check waits 100 ms. The slow-load timer of the later view starts 300 ms after its mount, so it does not add a commit in that time.
