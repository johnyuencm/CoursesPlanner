---
reviewed_head_sha: 81445b089d454cfdf676a9625d11149b00fcf6f3
base_sha: 3420ed924d08681c44dc41ff9bb2f1d559bbbece
issue: 238
seats: tech_lead + project_manager (combined, 2-seat review)
verdict: PASS-WITH-NITS
---
# Issue 238 review: tech_lead and project_manager

Range: `git diff 3420ed9..81445b0`. Product code: `components/ui.tsx` only. Tests: 3 files. Docs: the live proof and the verification record.

## Verdict

**PASS-WITH-NITS.** No high finding. The code is correct for U1, U2, U3 (replay part) and F2. One medium finding is about tracking, not code. Do it before #238 closes.

```text
#238 item   code            unit test       live proof        state
U1          ui.tsx:118,122  yes (M1, M3)    yes               done; human SR check has no real tracker (F-PM1)
U2          ui.tsx:121      yes (M4)        yes               done
U3 replay   ui.tsx:101-107  no  (M2 lives)  yes (M2 killed)   done
U3 4x flash -               -               info only         open, moved to #249
F2          test:111        n/a             n/a               done
U4          -               -               -                 out of scope (#162)
```

## What I ran

| Command | Result |
|---|---|
| `npm test` at head | 452 tests, 452 pass, 0 fail |
| `npm run typecheck` at head | exit 0, no error |
| `npm run build` + `wrangler dev --port 3338` + `node docs/reviews/2026-12-15-issue238-live-proof.cjs http://127.0.0.1:3338 1` | 56 of 56 pass. Try again 6-10 ms to full opacity. Late map code 0 drops |
| Same proof on mutant M2 build | 50 of 56 pass. 6 fails: 4 Try again (536-538 ms), 2 late map code (1 drop) |

The server was stopped after each run. `dist/`, `.vinext/` and `.next/` were deleted. The worktree is clean except the `node_modules` symlink.

## Mutants

Each mutant ran against `tests/planner-loaded-status.test.ts`, `tests/explore-loaded-status.test.ts` and `tests/planner-page.test.ts` (32 tests).

| Mutant | Change | Caught by |
|---|---|---|
| M1 | Put `aria-hidden={said}` back on the `<h2>` | 1 fail: planner slow load test, "a screen reader can read the loading heading" |
| M2 | Remove `animation.startTime = fade.current` | 0 unit fails. Live proof: 6 fails |
| M3 | Status says heading + detail again | 5 fails (3 Explore, 2 planner) |
| M4 | Remove the `<noscript>` line | 1 fail: the new noscript test in `planner-page.test.ts` |
| M5 | Never hide the visible detail | 1 fail: planner slow load test |

## Tech lead checks

### U3 Web Animations code (`components/ui.tsx:101-107`)

- No animation, or no `getAnimations` (old browser, test DOM): `?.()` and `?? []` give `undefined`, and the effect returns early. Safe.
- No view clock (context default): `fade` is `undefined`. The effect returns early. Each box fades in on its own. Safe.
- SSR: layout effects do not run on the server. `useLayoutEffect` already exists in `useSlowLoad`. React 19 gives no server warning.
- Order: React runs the layout cleanup of a deleted function component before it removes the host node. So the cleanup reads a live `startTime`. The M2 live run proves the sync is the cause of the fix.
- First box removed before its first frame: `startTime` is still `null`, so `??=` stores nothing. The next box gets its own full delay. This is the correct fallback.
- `getAnimations()` without `subtree` returns only the box animation. The spinner animation is on a child, so it is not taken.
- Reduced motion (`app/globals.css:961-963`): the duration is 0.01 ms, the delay stays 300 ms. The sync works the same. A replacing box snaps to visible. Correct.
- Strict Mode double effect: the first cleanup stores `null` or a value with `??=`, the second run sets the same value. No change in behaviour.
- New wait resets the time? No. `fade` lives for the whole mount. Both callers (`planner-board.tsx:260` `useSlowLoad(!catalog)`, `explore-workspace.tsx:26` `useSlowLoad(!landed)`) have one wait per mount: the failure card keeps `catalog` null, so Try again is the same wait. The `shortcut:` comment at `components/ui.tsx:70` records the limit. This matches `slow` and `shown`, which also never reset. Accepted.
- Memory: one number for each mount. No leak.

### U1 double read (`components/ui.tsx:118-122`)

- Before the delay: the h2 and the visible detail are readable. The status is empty and silent.
- After the delay: the h2 is readable, the visible detail is `aria-hidden`, the status holds the detail. Each text has one readable copy. The live proof checks the Chromium tree for this.
- The live region changes one time (empty to detail). It does not change again during the wait, so it speaks once.

### U2 noscript in a client component (`components/ui.tsx:121`)

- React DOM treats `noscript` as text content (`shouldSetTextContent` in `react-dom-client`). It does not hydrate the children, so no hydration mismatch occurs. The live proof sees no console error.
- With JS on, a box that mounts on the client gets an empty `noscript`. The browser does not show it.
- `useRoutes()` needs the app provider. Every caller of `LoadingState` is under the provider.

### F2 (`tests/planner-loaded-status.test.ts:111`)

- The test finds the timer with `timer.at === 300`. If none is found, `delay` is `undefined`, and the assert at line 121 fails (`delay !== undefined`). So the test cannot pass by accident.

## Findings

| ID | Severity | Seat | Where | Finding | Fix |
|---|---|---|---|---|---|
| F-PM1 | medium | PM | `docs/reviews/2026-12-15-issue238-verification.md:183` | The U1 "done when" needs a screen reader check. The record says it "stays in #223". #223 checks the roadmap selector error only. Its procedure does not include the loading box. So the check has no real tracker after #238 closes. | Add a loading box procedure to #223 (or to #249) before #238 closes: slow catalog, press H, the heading is found; the status detail is read once. |
| F-TL1 | low | TL | `components/ui.tsx:101-107` | No `npm test` guards the U3 sync. Mutant M2 passes all unit tests. Only the live proof catches it, and CI does not run the live proof. | Optional: give `FakeElement` a `getAnimations` stub with a writable `startTime`, and assert that a replacing box gets the stored start time. |
| F-PM2 | low | PM | `docs/reviews/2026-12-15-issue238-verification.md:184-186` | The record says the 4x flash and the false backup text stay open, but it does not name #249. #249 tracks both. | Add "Tracked in #249" to the "Not done" list, or say it in the PR body. |
| F-TL2 | low | TL | `components/ui.tsx:122` | The polite status now says only "Reading the official catalog and the plan saved in this browser." A user who does not move to the heading hears no word "loading". The text still tells that a load runs. | No change now. Let the human screen reader check (F-PM1) decide. |

No skipped, disabled or loosened test. The changed asserts are stricter: `includes` became `equal` on the exact status text.

## Project manager checks

- U1: done in code and in the Chromium tree. The human screen reader part is honestly called deferred, but its tracker is wrong (F-PM1).
- U2: done. The line, the link and the course index work with JS off (live proof). The false backup text is honestly named as a side item and is in #249.
- U3: honestly called "partly done". The replay fix is done and proved. The 4x minimum show time is not done. The record gives the reason (3 components must change, and the content comes later) and the data (head and base are the same within noise). #249 holds it with a "done when". So the open item has its follow-up issue.
- U3 trade-off (a replacing box before 300 ms shows 300 ms after the first box) is stated. It is the wanted behaviour: one fade-in for each wait.
- F2: done.
- U4: out of scope, #162 tracks it.
- Evidence: I reproduced `npm test` 452/452, typecheck and the live proof 56/56. The base 32/48 claim matches the M2 result for the U3 checks.

## Done-state

#238 can close when F-PM1 is done (a tracker change, no code). F-TL1, F-PM2 and F-TL2 do not block.
