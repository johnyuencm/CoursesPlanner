---
reviewed_head_sha: 7e410ac1daa8f2a992b57bb217d8961a14300862
---

# Issue #211 review: user_advocate seat

- Base: `origin/master` `7029015`. Head: `7e410ac` (last code commit `fc5ef5e`).
- Seat: detached review copy `.worktrees/seat211`.
- Scope: the student job on Explore with a screen reader, the fix round for N1 and N2, a live walk on the production runtime (`wrangler dev`).

## Verdict

**PASS-WITH-NITS.** No blocker. Two nits (N1, N2). One low note on a layout shift that is older than this change (O1).

```
student opens Explore
   |
   v
"Loading the course map" (LoadingState, role=status)   <- the only status that speaks
   |  catalog and map code land (any order)
   v
map shows; summary span inserted with text (not read on insert)
   |  ~30 ms later
   v
p.sr-only role=status: "" -> "Course map loaded."      <- one polite announcement
   |
   +-- zoom, select, re-render  -> region text node unchanged, silent
   +-- Explore -> Plan -> Explore (all cached) -> no loading state, region silent
   +-- catalog fails -> alert only; Try again -> loading -> "Course map loaded." once
```

## Commands and results

| Command (in the seat) | Result |
|---|---|
| `npm test` | 422 tests, 422 pass, 0 fail, 0 skipped |
| `npm run typecheck` | exit 0 |
| `npx tsx --test --test-name-pattern="fails" tests/explore-loaded-status.test.ts` (test 3 alone) | 0 pass, 1 fail: "after the load fails, no status region speaks", `1 !== 0` (line 139) |
| `npx tsx --test --test-name-pattern="catalog lands after" tests/explore-loaded-status.test.ts` (test 2 alone) | 0 pass, 1 fail: "the map lands" |
| `npm run build` | exit 0, "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json --port 3212 --ip 127.0.0.1` | served HTTP 200 |
| `node docs/reviews/2026-12-13-issue211-browser-proof.cjs http://127.0.0.1:3212` | 66 PASS, 0 FAIL, exit 0. Cold loads: catalog first (204/258 ms desktop, 184/223 ms phone) |
| Own Playwright walk (scratchpad `walk.cjs`), 1280 and 390 wide | see "Live walk" |
| `stress-walk.mjs` (designing-ux-mechanics), config: home = Plan, screen = Explore by nav, list = `/api/catalog` | 3 PASS, 1 FAIL (M1, older than this change, see O1) |
| Stop server | killed own PIDs 21956, 21968, 21969, 21976 and its children 21987, 21997, 22003, 22010. Port 3212 free |
| `rm -rf dist .vinext`; `git status --short` | only the untracked `node_modules` symlink |

## Fix round check

| Nit | Status | Evidence |
|---|---|---|
| TL/PM N1: stable `onLanded` | Closed | `components/explore-workspace.tsx:29` `useCallback(() => setLanded(true), [])`; passed at line 35. JSDoc "May be called more than once; keep it idempotent." in `components/course-graph.tsx:994-995`. Effect deps `[catalog, onLanded]` at line 999. |
| TL/PM N2: failure-order unit test | Closed, with a fragility (see N1 below) | Test 3 at `tests/explore-loaded-status.test.ts:128`. It passes in the full file run. It fails when it runs alone. |

### Is test 3 fragile?

Yes, a little. Tests 2 and 3 depend on test 1, because only test 1 calls `landMapCode()` (line 84). The comments at lines 111 and 131 say so. But no code makes the dependency safe.

- `node --test` runs tests in one file in order, so `npm test` is green and CI is not at risk.
- A developer who runs one test (`--test-name-pattern`, `test.only`) gets a false red with a wrong message. Test 3 says "no status region speaks" fails, because the `next/dynamic` fallback `LoadingState` still speaks. Test 2 says "the map lands" fails. Neither message says "run test 1 first".
- If someone reorders or deletes test 1, tests 2 and 3 fail for a reason that is not the product.

This is a nit, not a blocker. It needs a small fix (see N1).

## Student job: screen reader user opens Explore

| Question | Finding |
|---|---|
| Words | "Course map loaded." Short, past tense, names the thing. It matches the loading text "Loading the course map" (`components/ui.tsx:56`) and #213 on Plan. Good closure. |
| Timing | Message 30 to 35 ms after the map mounts (cold load: loading at 247 ms, message at 585 ms, 1280 wide). It comes after the map is in the DOM, so the user can move into the map at once. |
| Double announcement | None seen. The map summary `<span role="status">` (`components/course-graph.tsx:830`) is inserted with its text in one step. A live region added with text is normally not read. Only `p.sr-only` changes its text. The zoom readout (`aria-live`, line 853) is also inserted with text. Low risk: some screen reader and browser pairs read a region inserted with text. That is older behavior and not caused by this change. |
| Missing announcement | None in the cases walked: cold load, catalog first, map code first, Plan then Explore, retry. |
| Silence when no wait | Explore -> Plan -> Explore with all cached: no loading state shows, and the region stays empty. Correct: nothing to announce. |
| Failure path | The failure card is the only alert. The region stays empty. After Try again, the loading state speaks, then "Course map loaded." once. |
| Focus | Not stolen. Focus on the skip link before load stays there after load. After nav clicks, focus stays on the Explore nav link. |
| Program change | Not walked live. Code: a program change remounts the provider, so `waited` is computed again (TL/PM record). Roadmap selection does not remount `ExploreWorkspace`; `landed` stays true, so nothing repeats. |

## Live walk

Own walk, MutationObserver on every `[role=status]`, `[role=alert]` and `[aria-live]` node, times from page start.

1280 wide, cold load on Explore:

```
 247 ms INSERTED status.roadmap-selector-status  "Loading universities…"   (inside closed details: silent)
 247 ms INSERTED status.loading-state            "Loading the course map…"
 362 ms status.roadmap-selector-status           "Select a university…"    (hidden)
 551 ms INSERTED status (map summary)            "8 courses. 8 relationships. Selected CS 5010, 6 in focus."
 551 ms INSERTED span.graph-zoom-readout          "100%"
 585 ms status.sr-only                            "Course map loaded."
```

390 wide, cold load: same order, message at 519 ms.

| Flow | 1280 | 390 |
|---|---|---|
| Cold load: message once | yes (585 ms) | yes (519 ms) |
| Explore -> Plan -> Explore: region | empty, silent | empty, silent |
| Plan (cold) -> Explore by nav: message once | yes (412 ms) | yes (385 ms) |
| Sideways scroll (`scrollWidth/clientWidth`) | 1280/1280 | 390/390 |
| Console errors | none | none |
| Focus moved by the message | no | no |

### Stress walk table (designing-ux-mechanics)

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Explore (from Plan nav) | PASS | 1 press(es) |
| D1 | No empty state before the first answer | Explore course map | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Explore course map | FAIL | CLS 0.245 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

M1 cause: a PerformanceObserver `layout-shift` probe names one source, `DIV.static-page course-index`, when the map replaces the loading card. The new region is `position: absolute`, 1x1 (proof check #144), and does not move. This change does not touch the loading card, the map or the course index. So M1 is older than #211 (see O1).

### Manual checklist

| Item | Result | Reason |
|---|---|---|
| N1 back lands where you came from | PASS | Explore -> Plan -> back: stress walk N2, 1 press |
| N2 home in 2 presses | PASS | stress walk |
| N3 flow not in history | NOT TESTED | no send flow in this change |
| N4 deep link | PASS | direct `/explore` URL loads the map and the message |
| N5 scroll and focus after back | NOT TESTED | not in scope of a live-region change |
| N6 reload restores screen | PASS | reload on `/explore` (cold load flow) |
| L1 one layer | PASS | stress walk |
| L2-L4 layers | NOT TESTED | no layer in this change |
| D1 no empty before answer | PASS | stress walk, and loading state seen in every flow |
| D2 cached return visit | PASS | Explore -> Plan -> Explore shows the map at once |
| D3 no spinner flash / no jump | FAIL (older) | CLS 0.245 from `.course-index`, see O1 |
| D4 error in place with retry | PASS | proof flow "retry": failure card, Try again |
| D5 offline | NOT TESTED | not in scope |
| A1-A6 actions | NOT TESTED | no action in this change |
| M1-M5 motion | NOT TESTED | no motion in this change; layout shift covered by D3 |

## Interaction design (Shneiderman, screen reader surface)

- Consistency: same words and same `p.sr-only role=status` as Plan (#213). Pass.
- Shortcuts for frequent users: a return visit with cache is silent, so no noise. Pass.
- Informative feedback: the user hears the start (loading) and the end (loaded). Pass.
- Closure: "Course map loaded." closes the loading state. Pass.
- Simple error handling: the failure is one alert with Try again. Pass.
- Easy reversal: not applicable (no action).
- Internal locus of control: polite, no focus move, no interrupt. Pass.
- Short-term memory: one short message. Pass.
- Clarity and hierarchy: no visual change. Accessibility: information is in text, not color; keyboard focus not moved. Pass.

## Findings

| ID | Level | Location | Finding | Fix |
|---|---|---|---|---|
| N1 | nit (low) | `tests/explore-loaded-status.test.ts:110`, `:128` (dependency on line 84) | Tests 2 and 3 pass only when test 1 runs first, because only test 1 lands the map code. Alone, test 3 fails "no status region speaks" (`1 !== 0`) and test 2 fails "the map lands". The message misleads a developer. | At the start of tests 2 and 3, call `landMapCode()` (resolving a resolved promise does nothing) and wait until the map code is loaded before the asserts. Or add a first assert that fails with "run the whole file: test 1 lands the map code". |
| N2 | nit (low) | `components/course-graph.tsx:830` | The map summary `<span role="status">` is inserted with text at the same time as the new message. Chrome walk shows only the new region changes text, so most screen readers say one message. Some pairs may read the inserted summary too. Older behavior, not caused by #211. | No change needed for #211. If a real screen reader test shows a double read, keep the summary span in the DOM empty before the map lands, or make it non-live on first render. |
| O1 | low (older than #211) | Explore page, `.static-page.course-index` | CLS 0.245 when the map replaces the loading card (stress walk M1). The course index under the map moves down. Not caused by this change. | Out of scope. Open a separate ticket: give the loading card the map's height, or reserve the map height. |

No blocker (B) findings.

## Not checked

- No real screen reader (NVDA, JAWS, VoiceOver) was run. Speech is inferred from DOM changes and the accessibility tree.
- Program change through the roadmap selector and a failed map code chunk load were not walked live.
