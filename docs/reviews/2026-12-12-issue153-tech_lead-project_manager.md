---
reviewed_head_sha: 0962024502e1bff5f4f2e056790e67e622db28f3
---
# Issue 153 review: tech_lead and project_manager (one seat)

Verdict: **PASS-WITH-NITS**. No blocker. No high or medium finding.

Seat: detached checkout `.worktrees/seat153` at `0962024`. Base: `7029015` (merge-base with `origin/master`).

## Scope of the diff

```text
components/planner-board.tsx                       |   6 +
docs/reviews/2026-12-12-issue153-browser-proof.cjs | 133 +
docs/reviews/2026-12-12-issue153-verification.md   |  94 +
tests/planner-loaded-status.test.ts                |  61 +
```

Product code changes only in `74736fb`. `git diff --stat 74736fb HEAD` shows only the two docs files.

## Commands and results (run by this seat)

| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` | 0 | `tsc --noEmit`, no error |
| `npm test` | 0 | `# tests 420`, `# pass 420`, `# fail 0`, `# skipped 0`, `# todo 0` |
| `npm run build` | not run | Not needed. The diff adds no import, no config and no route. The implementer record shows exit 0. |
| Browser proof | not run | No server started. This seat trusts the test and the code reading. |

## Mutation check (this seat, on `tests/planner-loaded-status.test.ts`)

Each mutant was applied to `components/planner-board.tsx`, then reverted with `git checkout`. `git status` was clean after (only the untracked `node_modules` symlink).

| Mutant | Result |
|---|---|
| M1: no mount guard, `{catalog && "Course map loaded."}` | killed (1 fail) |
| M2: region removed from the loading return | killed (1 fail) |
| M3 (new, not in the implementer record): `key={catalog ? "a" : "b"}` on the region, so React mounts a new node when the board lands | killed (1 fail) |

M3 proves that the test catches a lost DOM node. A new node that mounts with text often is not announced. So the node-identity assertion is load-bearing.

## Correctness

```text
mount (catalog null)        catalog lands             later render        page change (same provider)
waitedForCatalog = true --> text "Course map loaded." --> same text node --> new board: waited = false
region empty, loading       loading state removed     no DOM mutation      region empty, silent
state speaks
```

1. `role="status"` gives implicit `aria-live="polite"` and `aria-atomic="true"` (WAI-ARIA 1.2, status role). The region is polite. Good.
2. Node identity: both returns are a fragment. `PageHeading` is child 0 and `{loadedStatus}` is child 1 in both (`components/planner-board.tsx:265`, `:324`). Same type at the same index, no key. React keeps the same `<p>`. The test asserts `beforeLoad.some((e) => e === loaded)`. Mutant M3 confirms the check.
3. `useState(!catalog)` (`components/planner-board.tsx:260`): the initializer runs at mount only. Strict mode calls it twice with the same input, so the value is the same. No effect is used, so a double effect run cannot repeat the text.
4. Repeat on later renders: the text is the same string, so React makes no DOM mutation. The test checks the same text node after Add semester.
5. Can `catalog` go back to `null` after the load? No. `components/app-provider.tsx:209-228`: `fetchCatalog` sets the catalog only on success, and a refresh keeps the old catalog while it runs. `catalogKey` is fixed for one provider (`components/app-provider.tsx:178`). So "once per load" holds.
6. Failure, then Try again: the region stays empty while the failure alert shows (`catalog` is null). When the retry lands, the region speaks once. This is a real load, so one message is correct.
7. Page change with the catalog loaded: the new board mounts with `catalog`, so `waitedForCatalog` is false and the region stays silent. The loading state did not show, so there is no loss to report. This matches the issue: "When the board lands after a load".
8. `.sr-only` exists in `app/globals.css:83` (absolute, hidden). No layout shift (#144).

## Conflict with other status regions

- While loading: the loading state (`components/ui.tsx:56`) speaks. The new region is empty. The test asserts exactly one status region with text. The #140 guard test still passes.
- After the load: the loading state is gone. Only the new region has text. `PlanBackup` keeps its own `role="status"` (`components/plan-backup.tsx:154`), empty unless the user acts. The toast in `components/app-shell.tsx:167` is not used. No double announcement found.

## Findings

| ID | Severity | Where | Finding | Fix |
|---|---|---|---|---|
| TL-L1 | low | `components/planner-board.tsx:261` | The text "Course map loaded." stays in the page after the load. A screen-reader user who reads the page in browse mode meets it after the heading. It is short and true, so the cost is small. | Optional: clear the text after a short delay, or accept it. Not required by #153. |
| TL-L2 | low | `components/app-provider.tsx:143` | When a new provider mounts (for example, a change of program and back), the catalog comes from the module cache after one effect. The loading state flashes and the region then says "Course map loaded.". The loading state also spoke, so the pair is consistent. | None needed. Record only. |
| PM-L1 | low | `docs/reviews/2026-12-12-issue153-verification.md:2` | `reviewed_head_sha` is `74736fb`, not the branch head `0962024`. The product code is the same at both, because `0962024` adds only docs. | Optional: note that `0962024` is docs only, or update the SHA. |
| PM-L2 | low | `tests/planner-loaded-status.test.ts` | The test does not cover the failure-then-retry path. The browser proof covers it (rows "retry: ..."). | Optional. Not required by #153. |

## Acceptance (project_manager)

| Acceptance item | Met | Evidence |
|---|---|---|
| One polite live region says so in short text | yes | `role="status"` (implicit polite), text "Course map loaded."; test assertion "one status region says that the board loaded" |
| Said once per load, no repeat on later renders | yes | Same text node after Add semester; silent on a page change; mutant M1 killed |
| #140 rule: only one status region speaks while loading | yes | First test assertion; #140 guard in `tests/planner-page.test.ts` passes |
| A test; typecheck, test, build pass | yes, build by record | New test red on base (record), 420/420 pass here, typecheck exit 0; build exit 0 per implementer record only |

The verification record matches what this seat saw: the diff, the 420-pass count, the two mutants and the acceptance map. The record says honestly that no real screen reader was used.

## Not checked

- No real screen reader (NVDA, JAWS, VoiceOver). The live-region claim rests on the ARIA spec and on DOM mutation evidence.
- `npm run build` and the browser proof were not run again by this seat.
