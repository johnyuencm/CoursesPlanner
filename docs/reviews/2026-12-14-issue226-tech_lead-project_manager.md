---
reviewed_head_sha: 13da34c0d49deea4eb30d04c478603e26690c512
---
# Issue 226 review: tech_lead + project_manager (one seat)

- Base: `af504f70`. Head: `13da34c0`. Diff: `git diff af504f70..13da34c0`.
- Seat worktree: `.worktrees/seat226a` (detached at head).
- Scope: `components/ui.tsx`, `app/globals.css`, two comment edits, `tests/fake-dom.ts`, three test files, the verification record and the browser proof script.

## Verdict

**PASS-WITH-NITS.** No high or medium finding. Three low findings. None blocks the merge.

```mermaid
flowchart LR
  A["Server HTML<br/>box with text, opacity 0"] -->|"CSS fade-in, inline delay from LOADING_DELAY"| B["Text shows"]
  H["Hydration"] --> T["useSlowLoad timer<br/>LOADING_DELAY"] --> S["sr-only status says text"] --> X["Visible text gets aria-hidden"]
  F["Content lands first"] --> R["Box removed<br/>nothing shows, nothing speaks (#212)"]
```

## Acceptance items

| Item | Result | Evidence |
|---|---|---|
| N1: the server HTML has the loading text, shown after a CSS delay | Met | `components/ui.tsx:94-100`. `tests/planner-page.test.ts` checks the HTML has `style="animation-delay:300ms"`, the `<h2>` and the `<p>`. Browser proof: JS off and slow JS flows. |
| N1: a fast load still shows and says nothing | Met | Planner and Explore "within the delay" tests check that the box goes before the delay and that no status speaks. Browser proof fast-load flows: peak opacity 0. |
| N6: one source for 300 ms | Met | `LOADING_DELAY` feeds the timer (`components/ui.tsx:70`) and the inline `animationDelay` (`components/ui.tsx:94`). The CSS rule has no time value (`app/globals.css:344`). A test fails on any time value in a `.loading-state` rule. |
| N6: fake timers, not real waits | Met | `createFakeClock` in `tests/fake-dom.ts:129-149`. All delay waits are `tick(...)`. The real waits that stay wait for the React scheduler or the module loader, not the delay. The record says so. |
| N6: Explore tests 4-6 pass alone | Met | I ran each one alone with `--test-name-pattern`: 1 pass each. |
| typecheck, `npm test`, build | Not run by this seat | The orchestrator runs them. The record gives exit 0 for each. |

## Regression check: #212 and #140

- #212 (no flash on a fast load): holds. The box is removed before its fade-in starts. The `shown` gate and `useSlowLoad` do not change. The "same render" and "just after the map lands" tests still pass, and mutant MD below proves they guard the gate.
- #140 (status region starts empty): holds. The new `<p class="sr-only" role="status">` is in the server HTML and is empty. The planner-page test checks that no status region has content before the delay.
- Reduced motion: the global rule sets only `animation-duration` (`app/globals.css:958`). The inline delay and `fill: both` stay, so the box still waits 300 ms.
- Hydration: `aria-hidden` is `undefined` on the server and at hydration (`slow` is false). No mismatch.

## ARIA decision: `aria-hidden` on the visible text after the status speaks

This is correct and acceptable.

- Before the status speaks, the visible `<h2>` and `<p>` are readable. A user with no JS can read them.
- After the status speaks, the same words stay in the DOM in the sr-only status region. A virtual-cursor user still finds the text at the same place. A sighted screen reader user sees the text and hears the same words. Nothing is lost.
- The visible text holds no focusable element, so `aria-hidden` cannot hide a focus target.
- A later re-render: `slow` never goes back to false. A box that mounts again (Try again, Explore fallback to map loading) mounts with `aria-hidden` set and the status filled. Base had the same mount-with-text status, so this is not new.
- One small cost: the heading leaves the heading list after 300 ms. See F1.

## 4x CPU decision (the implementer's open question)

Accept the behavior.

- #212 wants no flash for a load that ends within 300 ms of real time. At 4x CPU the box lives 458-897 ms. That is not a fast load. A loading sign after 300 ms of real waiting is what #212 allows.
- Base showed the same box for about the same time, but empty. Head shows the text. That is better than an empty box.
- The status stays silent because long tasks hold the JS timer. Then "Course map loaded." also stays silent. That pair is consistent: no half message.
- Cost: on the planner, the box can reach about 0.21-0.48 opacity for 47-106 ms and then go. This is a short partial fade, and base had it too. See F3.

## Mutation check (this seat)

Throwaway worktree `.worktrees/mut-226-a` at head, removed after. Each mutant ran the three test files.

| Mutant | Change | Result |
|---|---|---|
| MA | `useSlowLoad` cleanup does not clear the timer | Killed: 1 fail (planner "within the delay": the timer is still pending) |
| MB | Visible text always `aria-hidden` (`said = true`) | Killed: 2 fail (planner test 1, planner-page HTML test) |
| MC | `createFakeClock.tick` runs every pending timer, also future ones | Killed: 5 fail (both "1 ms before the delay" checks and both "within the delay" tests) |
| MD | `LoadingState` sets `shown` at once, with no `slow` gate | Killed: 5 fail (all #212 "says nothing" tests) |

The implementer's M1-M6 cover the delay source, the CSS delay, the delay value, the aria-hidden switch, the server text and the status gate. With MA-MD, the tests catch each product change in this diff.

## `createFakeClock` soundness

- Timers run in time order, ties in id order (`Map` keeps insertion order, `Array.prototype.sort` is stable).
- A timer set inside a running timer gets `at = now + ms` with `now` at the running timer's time. So a nested 0 ms timer runs in the same `tick` if it is due. Correct.
- `clearTimeout` deletes from `pending`, so a stopped timer never runs. `tick` ends with `now = end`.
- It replaces only `window.setTimeout` on the fake window object, not the Node global. React's scheduler and the test helpers keep real timers. `t.after` puts the real timers back.
- Limits, acceptable for these tests: no `setInterval`, extra arguments are dropped, and every other app timer on the fake window also waits for `tick`.

## Record honesty

- The record matches the diff and what I ran: 29 of 29 pass in the three files, and each Explore test 4-6 passes alone.
- It says what it did not check: no real screen reader, Chromium only, the remount fade restarts (older than this change), and the real waits that stay.
- It states the 4x CPU numbers for base and head, and it leaves the decision to the panel. This review makes that decision above.
- The test "the loading text never comes into the page" became "never comes into a status region" in both "same render" tests. This is a narrower assert, but the record and the test comment give the reason: the visible text is now always in the DOM, and its showing follows the CSS clock, which a fake DOM cannot run. The browser proof covers the visible side. I accept it. It is not a loosened test to turn red into green.

## Findings

### F1 (low): the heading leaves the heading list after the status speaks

- Where: `components/ui.tsx:97`.
- What: `aria-hidden` on the `<h2>` removes "Loading the course map" from heading navigation after 300 ms. Base kept the heading inside the status region.
- Impact: small. The page `h1` stays. The words stay in the sr-only status.
- Fix (optional): keep as is, or put `aria-hidden` only on the detail `<p>` and leave the status text as the detail only. No change is needed for this ticket.

### F2 (low): planner "within the delay" test takes the first pending timer as the delay

- Where: `tests/planner-loaded-status.test.ts:99`.
- What: `const [delay] = clock.pending.keys();` trusts insertion order. If a future effect sets a timer before `useSlowLoad`, the test checks the wrong timer and can pass while the delay timer leaks.
- Fix: select the timer whose `at` is `LOADING_DELAY` (300), or assert that `clock.pending.size` is 1 before the read.

### F3 (low, informational): a short partial fade at 4x CPU

- Where: `app/globals.css:344` with `components/ui.tsx:94`.
- What: when long tasks hold the JS work past 300 ms, the CSS fade can start and the content then replaces the box after 47-106 ms (planner). Base had the same with an empty box.
- Fix: none for this ticket. If a later ticket wants it, a minimum show time (show at least about 500 ms once shown) is the usual pattern. Do not add it here.

## Commands this seat ran

| Command | Result |
|---|---|
| `npx tsx --test tests/planner-loaded-status.test.ts tests/explore-loaded-status.test.ts tests/planner-page.test.ts` | 29 tests, 29 pass, 0 fail |
| Each Explore test 4, 5, 6 alone (`--test-name-pattern`) | 1 pass each |
| Mutants MA-MD in `.worktrees/mut-226-a` | All 4 killed. Worktree removed. |

Not run by this seat: `npm test`, `npm run typecheck`, `npm run build`, the browser proof. The orchestrator owns the full test run.
