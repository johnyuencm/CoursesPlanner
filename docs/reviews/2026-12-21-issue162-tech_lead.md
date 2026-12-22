---
reviewed_head_sha: 78f0629d3326f43e44cc706c0f7e3675165eb273
---

# Issue #162 tech_lead review

- Branch: `claude/162-refresh-banner-cls`
- Base: `origin/master` 7522629. Head: 78f0629.
- Diff: `git diff 7522629...78f0629` (14 files, +533/-47).
- Seat: detached worktree `.worktrees/162-tl`.

## Verdict

**PASS-WITH-NITS.** No high finding. Two medium findings. Fix them in this PR, or open a ticket for each before merge.

```
Refresh pressed ──> focus to <summary> ──> request (seconds)
                                             │
             user removes a course ──> Undo toast (stays until replaced)
                                             │
                    request ends ──> announce(outcome) ──> REPLACES Undo toast   (M1)
```

## What I ran

| Check | Result |
|-------|--------|
| `npm test` at head | 477 / 477 pass |
| `npm run typecheck` at head | pass |
| `npm run build` at head | pass. Prerendered `explore.html` has `<h1>Explore the course map`. `courses.html` and `pathways.html` have `quiet-placeholder`. |
| Live proof, `vite preview` on 8871 | 72 PASS / 0 FAIL (I reproduced the implementer's numbers) |
| Scratch merge head + PR #286 (5ee0636), `git merge` in a temp worktree | merge clean; `npm test` 484 / 484; typecheck pass |
| Tall-viewport CLS, base and head built, catalog 2.5 s late | see M2 |
| 4 mutants | see "Test quality" |

The temp worktrees are removed. `dist`, `.next`, `.vinext` and `.wrangler` are deleted.

## Findings

### M1 (medium): a refresh outcome toast replaces a live Undo toast

- Where: `components/app-provider.tsx:218-235` calls `announce(...)` for each refresh outcome. `announce` (`components/app-provider.tsx:196-201`) replaces the one notice.
- Before: the outcome was a page banner (`components/app-shell.tsx`, removed lines). The banner and the toast were separate, so an Undo stayed.
- Now: a refresh takes seconds. The user can make a plan change while it runs (remove a term, reset, mark a course completed). That change shows an Undo toast. Undo toasts have no timer (`components/app-shell.tsx:117-119`). When the refresh ends, the success, cooldown or failure toast replaces the Undo toast. The user loses the only way to reverse the change.
- The same happens when an operator presses Refresh while an Undo is live. That case is a deliberate act, but the async case is not.
- Cross-PR (#286): the merge does not fix this. Refresh outcomes do not pass `keepUndo`, so they still replace Undo.
- Scope limit: Refresh shows only with a server token (`app/api/catalog/route.ts`), so only operators reach this. The loss is still an irreversible plan change for that user.
- Fix: do not replace a live action toast with a refresh outcome. For example, pass `keepUndo` after #286 lands, or skip the success toast when `notice.action` is live. Add a unit test: Undo toast live, refresh ends, Undo still present.

### M2 (medium): the 100vh quiet placeholder makes Overview shift more on tall windows

- Where: `components/catalog-state.tsx:25` renders `.board-placeholder.quiet-placeholder` (100vh, `app/globals.css:594`) for Overview (`components/overview.tsx:22`).
- Cause: the Overview view is shorter than one tall screen. When it lands, the page text moves up by the difference.
- Evidence: the live proof with only the viewport sizes changed (catalog 2.5 s late), base 7522629 and head 78f0629 both built and served by `vite preview`:

| Page | Viewport | Base CLS | Head CLS |
|------|----------|----------|----------|
| Overview | 768x1024 | 0.311 | 0.109 |
| Overview | 1280x1440 | 0.133 | **0.300** |
| Overview | 1920x1080 | 0.062 | 0.079 |
| Courses | 768 / 1280x1440 / 1920 | 0.674 / 0.555 / 0.349 | 0 / 0 / 0 |
| Explore | 768 / 1280x1440 / 1920 | 0.399 / 0.267 / 0.216 | 0 / 0 / 0 |
| Paths | 768 / 1280x1440 / 1920 | 0.620 / 0.269 / 0.136 | 0 / 0.031 / 0 |

- Courses, Explore and Paths are much better everywhere I measured. The acceptance covers only Courses and Explore, so M2 does not block the issue.
- But Overview at 1280x1440 more than doubles (0.133 to 0.300). The implementer reports only 768x1024 (0.109), where head is better than base. The PR body must not say Overview is neutral or better.
- Fix: size the Overview placeholder to the Overview view, not 100vh, or do not use the 100vh placeholder on Overview. Else, open a ticket with these numbers.

### L1 (low): Try again stays active while its refresh runs

- Where: `components/app-provider.tsx:231` `action: { label: "Try again", run: () => void fetchCatalog(true) }`.
- The Refresh button is `disabled={app.catalogBusy}` (`components/app-shell.tsx:98`). The toast action has no such guard. Each press sends one more POST. The first request to end sets `catalogBusy` false while others still run. Responses can land out of order.
- The server cooldown limits the harm. Fix: ignore `run` while busy, or hide the action while busy.

### L2 (low): the refresh failure is now polite, not an alert

- Before: the failure banner had `role="alert"`. Now the toast region is `role="status" aria-live="polite"` (`components/app-shell.tsx:166`).
- When focus moves to Try again, a screen reader says "Try again, button". It may say the failure text only later, or not at all if it is busy. Consider `aria-describedby` from the action to the message, or an assertive region for warnings.

### L3 (low): the Refresh focus move has no unit test

- Mutant: remove `menuRef.current?.querySelector("summary")?.focus();` from `components/app-shell.tsx:98`. `npm test` stays green.
- Only the live proof catches it ("while it runs, focus is on the plan menu button"). The live proof is not part of `npm test`.

### L4 (low): a dead branch in the Courses explorer

- `components/courses-explorer.tsx:75` `if (!catalog) return <CatalogState quiet />;` can no longer run. `CoursesExplorer` mounts `Explorer` only when `catalog` is set (`components/courses-explorer.tsx:182`). Remove it, or keep it with a comment.

### L5 (low, cross-PR cosmetic): a target hint can wear the warning style

- After merge with #286: a failure toast with Try again is live. The user sets a target. `keepUndo` merges on any live `action`, not only Undo. The result is "X is your target. The catalog did not refresh. …" with the warning icon, and Try again kept.
- No action is lost. The success hint shows as a warning. Note it on #286, or limit `keepUndo` to `undoesPlanChange` notices.

## Cross-PR #286 answer

```
#286 keepUndo hint  + live Try again toast ──> merged text, Try again kept   (L5, cosmetic)
#162 refresh outcome + live Undo toast     ──> Undo replaced, lost           (M1)
```

- Text merge: clean. Tests and typecheck: pass (484 / 484).
- Is a user action lost? Yes, Undo, in the M1 case. Try again is never lost.

## Areas checked with no finding

- **Removed banner callers:** `catalogMessage` has no other reader (`grep` over `components`, `app`, `lib`, `tests`). The storage banner stays.
- **Every `announce` caller:** the signature does not change. Only the two refresh paths are new callers.
- **Stale Try again after a program change:** `AppProvider` has `key={key}` (`app/[universityId]/[programId]/layout.tsx:27`). A program change remounts the provider, so an old toast cannot refresh the wrong catalog.
- **Focus logic:** the click moves focus to `<summary>` before the button is disabled and before the menu closes. `focused` is read before the `await`, so the "did focus move" check is sound. After a second failure, focus ends on Dismiss, not Try again (effect order). It stays in the toast, which is acceptable.
- **Suspense removal and `useSearchParams`:** `FocusedCourseGraph` is the only URL reader. It loads with `ssr: false`, so the prerender never calls it. Build log shows Explore as static, and the HTML has the h1. Client focus from `?focus=` behaves as before: the same parse, the same catalog grammar.
- **Hydration:** server and first client render both have `catalog === null`, so both render the placeholder. No mismatch.
- **No JS:** `@media (scripting: none)` hides only the quiet placeholder. The live proof confirms page text in the first screen with JS off. Explore keeps its `<noscript>` line.
- **Security:** no new trust boundary. The raw error still goes only to `console.error`. No user input reaches markup.
- **Performance:** no new network calls. One extra dynamic import wrapper (`.then((graph) => graph.FocusedCourseGraph)`), same chunk.

## Test quality

| Mutant | Change | `npm test` result |
|--------|--------|-------------------|
| 1 | `focusAction: true` always | fails (killed) |
| 2 | Courses: placeholder back inside `<Suspense fallback={null}>` | fails (killed) |
| 3 | Remove the `<summary>` focus on Refresh | passes (survived, L3) |
| 4 | Explore: `<Suspense>` back around `ExploreWorkspace` | passes; equivalent mutant, because no child reads the URL now, so nothing suspends |

- The new tests use real `fetch` stubs at the system boundary and a fake DOM for `activeElement`. They assert on behavior, not on mocks.
- No test was skipped, deleted or loosened. The old banner test is rewritten for the toast, with stronger checks (Try again, second refresh, no duplicate text).
- `tests/catalog-placeholder.test.ts:58-61` greps the CSS text. It proves the rule exists, not its effect. The live proof covers the effect.
