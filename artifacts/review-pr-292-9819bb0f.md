---
reviewer: this agent, which did not write the PR (no subagent tool; read-only review of the pinned head)
reviewed_head_sha: 9819bb0fc70741bded9fc8fff9453da5badc3292
base_main: 34d6a6e
verdict: PASS
date: 2026-12-22
---

# Review PR #292 at 9819bb0f

**Kind:** UX fix for #162 (45 commits, 36 files, +2333 / -83). Code: `components/app-provider.tsx`, `components/app-shell.tsx`, `components/catalog-state.tsx`, `components/course-graph.tsx`, `components/courses-explorer.tsx`, `components/explore-workspace.tsx`, `components/ui.tsx`, `app/globals.css`, the Explore page. The rest is tests, proof scripts, logs, screenshots and run records.

**Verdict:** PASS. No high or medium finding.

## Checked

- Intent: #162 asks for the refresh result to stay visible (not under the sticky top bar) and for less layout shift while the catalog loads. The diff removes the in-flow banner and sends the result to the shared toast. Loading boxes now hold the space of each view.
- `fetchCatalog` now depends on `announce`. `announce` is a `useCallback` with `[]` deps, so it is stable. The load effect `useEffect(() => fetchCatalog(false), [fetchCatalog])` does not run again.
- `refreshing` ref: a second refresh while one runs returns at once. The `finally` block clears the ref only for a refresh call, so the first load cannot clear it.
- `outcome`: the last refresh toast is replaced (same id as `refreshNotice`). A live Undo toast is kept through `keepUndo` (#286). A kept Undo keeps its own id, so `refreshNotice` does not take it. A failure merged under an Undo has no Try again, so its text names the menu item.
- `announce` `undoTone`: a warning leads the merged text and takes the warning tone. A later non-warning merge goes back to the tone of the Undo toast. This is correct for two merges in a row.
- Toast: two live regions (`role="status"` polite and `role="alert"`) both render with no notice, so screen readers see each region before its text. Focus moves to the same button when a kept toast changes region. Dismiss takes focus after an action only when focus is on `<body>`.
- Explore: the URL read (`useSearchParams`) moved into `FocusedCourseGraph`, which loads with `ssr: false`. So the Explore heading is in the server HTML. `?focus=` parsing is the same code as before (`parseExploreFocus` with `catalogCodeGrammar(catalog)`).
- Courses: with no catalog, the quiet placeholder renders outside the Suspense boundary. After a load failure, `CatalogState` shows the failure card as before.
- CSS: `@media (scripting: none)` hides the quiet box, so no-JS pages show the page text at once. The fixed Overview heights carry a `shortcut:` comment with the upgrade trigger.
- No change to `package.json`, the lock file, a workflow, routes, storage or secrets. No `/tmp` link or secret in the records.
- CI on the pinned head: "Typecheck, test, and build" success.
- Merge tip checks (see the run record): `npm ci`, typecheck, `npm test` (491/491), build all exit 0.

## Findings

None at high or medium. Known limits are in the PR body and in open issues: #290 (`keepUndo` merges into any action toast) and #291 (Escape and Dismiss focus). This PR does not fix #290 or #291. It lists them as follow-ups.

## Not checked

- The live proofs (`vite preview` with Playwright) were not run again. The committed logs were read.
- Safari and a real screen reader.

## Correction (past-commit review 2026-12-22 1654)

- The **Kind** line says 45 commits. #292 has 43 commits (`gh api repos/johnyuencm/CoursesPlanner/pulls/292` gives `commits: 43`; `git rev-list --count 34d6a6e..9819bb0f` gives 43). The file and line counts are correct.
- "No high or medium finding" is not true. With a catalog load that fails, the one-screen loading box shrank to the failure card, so the page text moved up into view. On Explore at 1280x800, the CLS went from 0.01 on the base to 0.10. The fix PR of the 2026-12-22 1654 review keeps the failure card in the loading box.
