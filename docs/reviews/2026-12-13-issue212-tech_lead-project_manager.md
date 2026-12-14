---
reviewed_head_sha: bfd648742062e2c96d1d77751c77c7f9e2271c1f
---
# Issue 212 review: tech_lead + project_manager (combined seat)

- Ticket: johnyuencm/CoursesPlanner#212 (loading state only after about 300 ms).
- Base: `bc4ce64` (origin/master). Code head: `ba2fa95`. Reviewed head: `bfd6487` (adds records only).
- Diff: `components/ui.tsx`, `components/planner-board.tsx`, `components/explore-workspace.tsx`, 4 test files, 2 records.

## Verdict

**PASS-WITH-NITS.** No blocker. Every acceptance item has code and test evidence. The nits below do not block the merge. N1 is the only medium item. It is a product trade-off that the issue itself causes, so record it or open a follow-up.

## Design as reviewed

```mermaid
flowchart LR
  V["View (planner board / Explore)\nuseSlowLoad(waiting)"] -->|SlowLoadContext| L1["LoadingState #1\n(fallback / first try)"]
  V -->|SlowLoadContext| L2["LoadingState #2\n(map's own / after Try again)"]
  L1 -->|"effect: slow -> setShown(true)"| V
  L2 -->|"effect: slow -> setShown(true)"| V
  V --> S["role=status\ncontent && shown -> 'Course map loaded.'"]
```

- One clock per view. A remounted `LoadingState` reads it, so it does not wait again.
- `shown` is set only by a passive effect in a committed `LoadingState` with `slow` true. So the view speaks "Course map loaded." only when the loading text was in the DOM.

## Gates (run by this seat at `bfd6487`)

| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` | 0 | no error |
| `npm test` | 0 | 443 pass, 0 fail |
| `npm run build` | 0 | "Build complete." Then `dist/` and `.vinext/` deleted. |

The seat is clean after the run (`git status`: only the `node_modules` symlink).

## Correctness checks (tech_lead)

| Item | Result | Evidence |
|---|---|---|
| Timer cleanup on unmount and when the wait ends | OK | `components/ui.tsx:67-71`: the layout effect clears the timer in the commit that sets `waiting` false, and on unmount. |
| StrictMode double effects | OK | Setup, cleanup, setup clears the first timer and starts a second one. `setShown(true)` is idempotent. |
| Timer fires after content is ready (same render, or the gap before `onLanded`) | OK | `slow` turns true, but no `LoadingState` commits, so `shown` stays false. Tests: planner 4, Explore 5 and 6. |
| `waiting` flips true again | Not reachable today | `slow` and `shown` never reset (`ui.tsx:60`). The catalog never goes back to null (`app-provider.tsx:181-218`). `landed` never goes back to false. See N5. |
| Context default with no provider | OK, but dead code | `ui.tsx:79-82`: `LoadingState` uses its own clock. No caller renders `LoadingState` outside a provider today (`catalog-state.tsx:14` is reached only from the planner board and from `course-graph.tsx:692` inside Explore; `quiet` callers render no `LoadingState`). See N3. |
| SSR and hydration | OK | `useState(false)` on server and client, so the server HTML and the first client render match. React 19.3.1 gives no `useLayoutEffect` server warning. `tests/planner-page.test.ts:149-158` pins the empty region in the server HTML. |
| #140 rule (region in the page, empty, before its text) | OK | `ui.tsx:86` always renders the `role="status"` element. Tests compare the node identity before and after the delay. |
| Is the context needed? | Yes for Explore | The `dynamic()` `loading` fallback is module-level (`explore-workspace.tsx:15`). It cannot take props from the view. For the planner, a prop through `CatalogState` would also work. One mechanism for both views is the simpler choice. |
| Retired `mapCodeLoaded` module flag | Good | The base used a module-level mutable flag (`bc4ce64:components/explore-workspace.tsx:16`). The head removes it. Less hidden state. |

## Mutation runs (this seat)

The four touched test files ran on each mutant. Each mutant was reverted with `git checkout -- components`. Baseline: 30 pass, 0 fail.

| Mutant | Result |
|---|---|
| MC: `setShown(true)` on mount, not on `slow` | killed (5 fail) |
| ME: `LoadingState` always uses its own clock | killed (8 fail) |
| MF: Explore clock on `!catalog`, not `!landed` | killed (6 fail) |
| MG: `LOADING_DELAY = 50` | killed (7 fail) |
| MH: `LOADING_DELAY = 1000` | killed (8 fail) |
| MA: no `clearTimeout` in the cleanup | killed only by accident: a timer outlives `tests/planner-load-focus.test.ts` and throws after the test ends. No assertion catches it. |
| MB: `useEffect` in place of `useLayoutEffect` | **survives** |
| MD: effect deps `[]` in place of `[waiting]` | **survives** |

MB and MD survive because the `shown` gate makes them neutral today. They are not bugs. See N4.

The implementer's mutants M0 to M7 (verification record) match the kills above for the overlapping cases.

## Findings

No B (blocker) findings.

### N1 (medium): the planner server HTML no longer shows the loading text while the JavaScript downloads

- Where: `components/ui.tsx:86`, `components/planner-board.tsx:260`, `tests/planner-page.test.ts:149-158`.
- What: the base sent "Loading the course map" and the spinner in the server HTML. The head sends an empty region. The clock starts only after hydration. On a slow network or with no JavaScript, a sighted user sees the heading and a faint empty box (the CSS fade-in at 300 ms) until hydration plus 300 ms. The heading description ("... while the catalog loads.") is the only cue.
- Why not a blocker: the issue asks for the delay, and a JavaScript clock cannot start before hydration. The loading state still shows on a slow load, only later. No live run measured a slow JavaScript download (see "Not checked").
- Fix: accept and record the trade-off in the PR, or open a follow-up. One option for that follow-up: render the visual spinner in the server HTML with a CSS-delayed reveal and `aria-hidden`, and keep the spoken text on the JavaScript clock.

### N2 (low): at 4x CPU the first Explore visit shows no loading text

- Where: `components/explore-workspace.tsx:26,33`; verification record "Risks and limits".
- Judgment: this does not break the #140 rule or AC 2. The text is lost only when the update that sets `slow` renders after the map code is ready. Then that render is also the landing render (the context change re-renders `CourseGraph`). So the extra wait is only the map render time (about 0.15 to 0.2 s at 4x). The total stays under about 0.7 s. To force the text there would flash it for one frame. When the catalog or the map code is still missing at the delay end, nothing can render the map, so the text shows. The live proof shows this for catalog +1.5 s and map code +1 s at 1x.
- Fix: none needed. Keep the risk line in the PR body.

### N3 (low): the own-clock branch of `LoadingState` is dead and untested

- Where: `components/ui.tsx:80-82`.
- What: every `LoadingState` today renders under a provider. The fallback clock runs two `useState` calls and one layout effect per mount for no caller. No test mounts `LoadingState` with no provider.
- Fix: add one small test for the no-provider path, or drop the branch and make the context required.

### N4 (low): the timer comment overclaims, and the layout effect and deps are not pinned by tests

- Where: `components/ui.tsx:66` ("so the timer cannot fire after the content landed").
- What: the timer can fire, and queue `setSlow(true)`, after the content render starts and before the commit. Correctness comes from the `shown` gate, not from the layout effect. Mutants MB and MD survive.
- Fix: reword the comment to say that the `shown` gate keeps the result correct and the cleanup only stops a stray timer. Or add an assertion that no timer is pending after the content lands.

### N5 (low): `useSlowLoad` is one wait per mount; it never resets

- Where: `components/ui.tsx:58-73`.
- What: if a future caller sets `waiting` true again after it was false, `slow` is still true, so the text shows at once with no delay. No path does this today. The doc comment says "Then it stays true", but it does not say "one wait per mount".
- Fix: add "one wait per mount" to the doc comment.

### N6 (low): test cost and fragility

- Where: `tests/planner-loaded-status.test.ts:15`, `tests/explore-loaded-status.test.ts:47`, and the `FakeElement.prototype.insertBefore` patches in planner test 4 and Explore tests 5 and 6.
- What: real 150 ms and 350 ms waits add about 3 s to `npm test`. The `insertBefore` patches and the `IS_REACT_ACT_ENVIRONMENT` toggles depend on how React schedules work. A React upgrade can break them with no product change. Explore tests 4 to 6 depend on test 1 having loaded the map code (the pattern is from before this change).
- Fix: none required now. If they break after a React upgrade, read them as test-harness breaks first.

### N7 (low, product): a fast Try again still gives two messages

- Where: `components/planner-board.tsx:260`, `components/explore-workspace.tsx:26`.
- What: after a failure, the clock has run, so Try again shows the text at once. A retry that ends in 50 ms then says "Loading the course map" and "Course map loaded.". This is intended (the user pressed a button and needs feedback), and tests pin it. It is outside the AC "fast load", which is about the first load.
- Fix: none. Keep it as a stated decision.

## Acceptance (project_manager)

| AC | Code | Evidence | Status |
|---|---|---|---|
| The loading state appears only after a short delay (300 ms). A load that ends first shows and says nothing until the board lands. | `ui.tsx:56,63-73,86`; `planner-board.tsx:260-261`; `explore-workspace.tsx:26,33` | Tests: planner 2 and 4, Explore 4, 5, 6, `planner-page.test.ts:149`. Live proof: planner fast load and Explore first visit silent. Mutants MC, MG kill. | Met |
| A slow load still shows and says the loading state. The #140 rule stays true. | same; region always rendered (`ui.tsx:86`) | Tests: planner 1 and 3, Explore 1, 2, 3 (node identity before and after the delay). Live proof: catalog +1.5 s and map code +1 s show the text after 300 ms and say "Course map loaded." once. Mutants ME, MF, MH kill. | Met, with N1 (later on a slow JS download) and N2 (4x CPU, sub-0.7 s) |
| A test covers the fast and the slow path. `npm run typecheck`, `npm test` and `npm run build` pass. | 4 test files | This seat: typecheck 0, 443/443 pass, build 0. | Met |

Done-state honesty: the verification record says it is the implementer run, not the review. Its numbers match this seat (443 pass). It states the 4x CPU risk and the Chromium-only limit. No claim in it is false as far as this seat checked.

Scope: the change touches only the loading state, the two views that own a wait, and their tests. `course-graph.tsx` is unchanged. No unrelated edits.

## Not checked

- No live browser run by this seat. The live proof (`docs/reviews/2026-12-13-issue212-live-proof.cjs`) was read, not run.
- No run with a throttled network for the JavaScript download (N1), and no run at 4x CPU with a slow catalog.
- Firefox and WebKit. No real screen reader.
- The CSS fade-in delay (`app/globals.css:343`, 300 ms) and `LOADING_DELAY` (`ui.tsx:56`) are two copies of one number. No test pins them equal.
