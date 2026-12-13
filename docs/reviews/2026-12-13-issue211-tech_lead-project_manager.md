---
reviewed_head_sha: dffc0aa1ba08769c41dc65eefcf5e13f33997fd9
---

# Issue #211 review: tech_lead + project_manager seat

- Base: `origin/master` `7029015`
- Head: `dffc0aa` (detached seat `.worktrees/seat211`)
- Scope: `components/explore-workspace.tsx`, `components/course-graph.tsx`, `tests/explore-loaded-status.test.ts`, the verification record and the proof script.

## Verdict

**PASS-WITH-NITS.** No blocker. Two nits. Neither nit stops the merge.

## Commands and results

| Command (in the seat) | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm test` | 421 tests, 421 pass, 0 fail, 0 skipped |
| `npm run build` | exit 0, "Build complete." Then `dist/` and `.vinext/` deleted. |
| Mutant M1: guard `useState(!catalog)` (ignores map code) | new test fails (1 fail) |
| Mutant M2: region text `landed && "..."` (no `waited`) | new test fails (1 fail) |
| Mutant M3: `onLanded` fires without a catalog | new test fails (1 fail) |
| Mutant M4: guard `useState(true)` (always speak) | new test fails (1 fail) |
| Revert after each mutant: `git checkout -- .` | tree clean |
| Trial merge with `claude/153-board-loaded-live` (`8f356b1`), `--no-commit --no-ff` | no conflict |
| `npm run typecheck` on the trial merge | exit 0 |
| `npm test` on the trial merge | 422 tests, 422 pass, 0 fail |
| `git merge --abort` | HEAD `dffc0aa`, tree clean (only the untracked `node_modules` symlink) |

New dependencies: none. `package.json` and the lock file do not change.

## Guard analysis

```
mount ExploreWorkspace
  waited = !catalog || !mapCodeLoaded      (read once, at mount)
        |
        +-- catalog first, map code later  -> waited=true  -> map mounts -> effect -> landed -> "Course map loaded."
        +-- map code first, catalog later  -> waited=true  -> catalog set -> effect -> landed -> "Course map loaded."
        +-- both here at mount             -> waited=false -> map shows at once -> region stays empty
        +-- catalog fails                  -> CatalogState alert, region empty (landed=false)
               Try again -> LoadingState -> catalog set -> landed -> "Course map loaded."
```

- Catalog first: correct. Unit test 1 and proof flow "catalog first" / "from Plan" cover it. Mutant M1 proves the test needs `mapCodeLoaded`.
- Map code first: correct. Unit test 2 and proof flow "load" cover it.
- Both cached: correct. Unit test 1 ("next visit") and proof flow "page change" cover it. Mutant M2 proves it.
- Failure and Try again: correct by code. `GraphWorkspace` returns `CatalogState` while `!catalog` (`components/course-graph.tsx:692`), and `CourseGraph` calls `onLanded` only when `catalog` is set (`components/course-graph.tsx:998`). The browser proof "retry" flow covers it. No unit test covers it (see N2).
- The provider never sets `catalog` back to `null` after a load (`components/app-provider.tsx:218`). So a `waited` value read once at mount does not go stale in one view. A program change remounts the provider, so its catalog is `null` again and the message is correct there.
- #140 rule: the new region is empty while the catalog or the map code loads. Only `LoadingState` (`components/ui.tsx:56`) speaks. The roadmap selector status is inside a closed `details`. Both unit tests assert exactly one speaking region during the load.

## Module state, SSR and hydration

- `mapCodeLoaded` is set only in the loader `.then`. With `ssr: false`, the server does not load the map code. If a server runtime did run the loader, the flag would stay `true` across requests. The effect is still nil: on the server `catalog` is `null` (the provider loads it in an effect), so `waited` is `true` in all cases.
- The region text depends on `landed`, which is `false` on the first render on both sides. So the server HTML and the first client render are the same (an empty `<p>`). No hydration mismatch.
- Only `explore-workspace.tsx` imports `course-graph` (grep of `app/`, `components/`, `lib/`). So no other path can load the map module and leave the flag wrong.

## Inline `onLanded` effect

- `onLanded={() => setLanded(true)}` is a new function on each render. So the effect in `CourseGraph` runs again after each `ExploreWorkspace` render.
- Each run calls `setLanded(true)` with the same value. React bails out and does not render the children again, so no loop occurs. The zoom step in unit test 1 proves the text node stays the same.
- The cost is one extra no-op effect per render. See N1.

## Tests

- The test uses the real `AppProvider`, the real `ExploreWorkspace` and the real `next/dynamic`. It stubs only `fetch` (system boundary), the React Flow canvas (needs layout) and the time when the map code lands.
- It asserts node identity (`loadedRegion() === region`). This proves that the region was in the page, empty, before its text changed.
- Four mutants all fail the test. The test is strong.
- No test was skipped, deleted or loosened. Test count goes from 419 to 421.

## Findings

| ID | Level | Location | Finding | Fix |
|---|---|---|---|---|
| N1 | nit | `components/explore-workspace.tsx:33`, `components/course-graph.tsx:998` | The inline `onLanded` arrow makes the effect run after each Explore render. It is a no-op, but a future `onLanded` that is not idempotent would fire many times. The prop doc does not say "may be called more than once". | Wrap the callback in `useCallback`, or add "may be called more than once; keep it idempotent" to the JSDoc at `components/course-graph.tsx:994`. |
| N2 | nit | `tests/explore-loaded-status.test.ts` | The failure and Try again order has no unit test. Only the browser proof (`retry` flow, verification record lines 152 to 157) covers it. | Add a third case: the first catalog request rejects, then Try again answers. Assert silence before, one message after. |

No blocker (B) findings.

## Acceptance table (#211)

| # | Acceptance item | Code | Evidence | Status |
|---|---|---|---|---|
| 1 | When the map lands after a load, one polite live region says so once ("Course map loaded."). | `explore-workspace.tsx:32` (`role="status"`, polite by default) | Unit tests 1 and 2; proof flows load, catalog first, cold load, from Plan, retry | Met |
| 2 | The region is in the page, empty, before its text changes. It does not repeat on later renders. | Region outside the dynamic map code, `explore-workspace.tsx:32` | Node identity asserts; zoom step keeps the same text node; next visit stays silent | Met |
| 3 | #140: only one status region speaks while the catalog loads. | Region empty until `landed` | Unit tests assert 1 speaking region in both orders; proof "retry" asserts it during reload | Met |
| 4 | A test covers it. `typecheck`, `test`, `build` pass. | `tests/explore-loaded-status.test.ts` | Seat run: typecheck 0, 421/421, build 0 | Met |
| - | Reuse the #153 pattern. | Same `<p className="sr-only" role="status">`, same words "...loaded." | Trial merge with #153: clean, 422/422 | Met. The region is in the one return of `ExploreWorkspace`, not in the two returns of `GraphWorkspace`. This is correct here, because the map code can land after the catalog. |

## Done-state

The implementer's claims match what this seat saw: 421 pass, build passes, no new dependency, clean merge with #153. The done-state is honest. The two nits are optional hardening.
