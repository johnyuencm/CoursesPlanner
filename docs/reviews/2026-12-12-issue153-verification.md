---
reviewed_head_sha: 74736fb7daf83e7f0b361710751d02668136f85f
---
# Issue 153 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/153-board-loaded-live` at `74736fb` (branch `claude/153-board-loaded-live`, base `7029015`). This record is not the independent verification or review.

## What changed

`components/planner-board.tsx` renders one polite status region (`<p className="sr-only" role="status">`) in both returns of `PlannerBoard`, right after the page heading. React keeps the same DOM node when the board lands. So the region is in the page, silent, before its text changes.

```mermaid
stateDiagram-v2
  direction LR
  state "Loading: region empty, the loading state speaks" as Loading
  state "Failed: region empty, the failure alert speaks" as Failed
  state "Board landed: region says Course map loaded." as Landed
  state "Page change: new board, region empty" as Revisit
  [*] --> Loading: board mounts without the catalog
  Loading --> Failed: request fails
  Failed --> Loading: Try again
  Loading --> Landed: catalog loads
  Landed --> Landed: later render, no DOM change
  [*] --> Revisit: board mounts with the catalog
```

- The text is "Course map loaded.". It pairs with the loading state "Loading the course map".
- The text stays after the load. A later render sets the same text, so React does not change the DOM, and the message does not repeat.
- A board that mounts with the catalog already loaded (a page change) keeps the region empty.
- The toast is not used. The toast is visible, and a new toast replaces a toast with Undo. "Reset local plan" is in the menu while the catalog loads.

## Commands and results

| Command | Exit | Result |
|---|---|---|
| `npm ci` | 0 | dependencies installed |
| `npx tsx --test tests/planner-loaded-status.test.ts` on the base `components/planner-board.tsx` | 1 | red: 0 pass, 1 fail, "one status region says that the board loaded" (actual `[]`) |
| `npm run typecheck` | 0 | no error |
| `npm test` | 0 | 420 pass, 0 fail (base `7029015`: 419 pass, 0 fail) |
| `npm run build` | 0 | "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json --port 3153 --ip 127.0.0.1` | - | production build served on port 3153, stopped after the run |
| `node docs/reviews/2026-12-12-issue153-browser-proof.cjs http://127.0.0.1:3153` | 0 | 16 PASS, 0 FAIL |
| the same proof against a build of base `7029015` on port 3154 | 1 | `locator.textContent: Timeout 30000ms exceeded`, waiting for `main p.sr-only[role="status"]` |

## Mutation check of the new test

| Mutant in `components/planner-board.tsx` | Result | Failed assertion |
|---|---|---|
| no mount guard: `{catalog && "Course map loaded."}` | fail | "the new board has the region, and it is silent" |
| region in the loaded return only | fail | "the region was in the page, silent, before its text changed, so a screen reader hears the change" |

## Browser proof output (Chromium, Playwright, 1280 px, program `computer-science-mscs-sea-8b0d00dbda`)

The proof delays or fails `/api/catalog` with `page.route`. A `MutationObserver` logs each DOM change inside a status region before the page scripts run.

```text
PASS load: while the catalog loads, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
PASS load: while the catalog loads, the region is in the page and silent (count 1, text "")
PASS load: after the board lands, the region says the message ("Course map loaded.")
PASS load: the region is the same node as before the load, so it was in the page before its text changed
PASS load: after the board lands, only one status region speaks (["Course map loaded."])
PASS load: the accessibility tree has one status with the message (- status: Course map loaded.)
PASS load: the region is visually hidden and takes no layout space (#144) (absolute, 1x1)
PASS load: the region changed once, to the message (["Course map loaded."])
PASS render: after Add semester, the region did not change again (columns 5 -> 6, changes ["Course map loaded."])
PASS page change: back on Plan, a new board has the region, and it is silent ({"text":"","marked":false})
PASS page change: no status region speaks ([])
PASS retry: after the load fails, the region is silent and no status speaks ([])
PASS retry: the failure card is the one alert that speaks (["The course catalog did not loadCheck your connection, or try later. Try again"])
PASS retry: while the catalog loads again, only the loading state speaks (#140) (["Loading the course mapReading the official catalog and the p"])
PASS retry: after the board lands, the same region says the message ("Course map loaded.")
PASS retry: the region changed once, to the message (["Course map loaded."])
16 PASS, 0 FAIL
```

## Status regions with text, base and branch (catalog delayed 1.5 s)

```text
base 7029015: while loading ["Loading the course mapReading the official catalog and the p"]; after the board lands []
branch 74736fb: while loading ["Loading the course mapReading the official catalog and the p"]; after the board lands ["Course map loaded."]
```

## Acceptance map

- AC1, one polite region says that the board landed: proof rows "load: after the board lands", "the accessibility tree has one status with the message" and "retry: after the board lands". Test: `tests/planner-loaded-status.test.ts`.
- AC2, said once per load: proof rows "the region changed once" (load and retry), "render: after Add semester" and "page change". Test steps: Add semester, then a new board under the same provider.
- AC3, the #140 rule: proof rows "only the loading state speaks (#140)" (load and retry). Tests: the #140 guard in `tests/planner-page.test.ts` (unchanged, passes) and the first assertion of the new test.
- AC4, a test, typecheck, test and build: the table above.

## Notes

- Not run: a real screen reader (NVDA, JAWS, VoiceOver), a real phone and a layout-shift measurement. The region is absolute and 1x1 px (proof row #144).
- Explore (`components/course-graph.tsx`) also removes its loading state when the map lands, and no region says so. This change does not cover Explore, because #153 names the planner only.
- The page has a second, empty alert: the framework's route announcer (`<next-route-announcer>`). It is silent until a page change. The proof counts only alerts with text.
