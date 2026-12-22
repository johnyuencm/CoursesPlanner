---
reviewed_head_sha: 78f0629d3326f43e44cc706c0f7e3675165eb273
---
# Issue #162: project_manager review

- Branch: `claude/162-refresh-banner-cls`
- Head: `78f0629d3326f43e44cc706c0f7e3675165eb273`
- Base: `origin/master` `7522629`
- Seat: detached worktree `.worktrees/162-pm`, `node_modules` symlink.
- Inputs: issue #162 body and all 6 comments, `git diff 7522629...78f0629`, my own runs (below).

## Verdict

**PASS-WITH-NITS.** Each acceptance item is met with evidence that I ran myself. No high finding. #162 can close after merge. Four low findings and one merge-order note stay. Three follow-up issues are proposed.

## My runs at the head

| Command | Result |
|---|---|
| `npm test` | 477 pass, 0 fail |
| `npm run typecheck` | exit 0 |
| `npm run build` | exit 0, "Build complete." |
| `grep -c "Explore the course map" dist/server/prerendered-routes/northeastern/computer-science-mscs-sea-8b0d00dbda/explore.html` | 1 (the issue comment of 2026-12-06 saw 0 on `af68530`) |
| `vite preview` + `node docs/reviews/2026-12-21-issue162-live-proof.cjs` | 72 PASS, 0 FAIL, exit 0 |

I did not run the live proof on the base. The claim "13 PASS / 36 FAIL on base" is not verified by me. The base CLS numbers in the issue comments (Courses 0.486 to 0.558, Explore 0.245, Paths 0.558) are independent evidence that the base fails.

## Per-criterion map

| # | Acceptance item | State | Evidence |
|---|---|---|---|
| 1 | A failed refresh shows its banner in view, not under the top bar. | Met | `components/app-provider.tsx:228-235` sends the failure to the shared toast (fixed to the viewport). The page banner is gone (`components/app-shell.tsx`, old lines 106-108). Live proof, Courses scrolled 1500 px, 1280 and 390 px, mouse and keyboard: "toast 725..781 of 800, center uncovered", "toast 693..768 of 844", scrollY stays 1500. `elementFromPoint` at the toast center hits the toast, so the top bar does not cover it. |
| 2 | The banner offers a retry, or names where to retry. | Met | `app-provider.tsx:231-232` gives action "Try again", which calls `fetchCatalog(true)`. A toast with an action has no 6 s timer (`app-shell.tsx:143-147`), so the failure stays until dismissed. Live proof: "Try again sends a second refresh" (refreshes 2). Unit test `tests/app-provider.test.ts` checks the `toast-action` button and a second POST. |
| 3 | Focus goes to a sensible place after "Refresh catalog". | Met | `app-shell.tsx:97-98` focuses the menu `summary` before the refresh starts. On failure, `focusAction` moves focus to Try again only if focus did not move (`app-provider.tsx:210, 233`). Live proof: "focus SUMMARY "Local plan menu"" while it runs, "focus BUTTON "Try again"" after failure, 4 runs. Unit test covers both focus branches with a fake DOM. See L2 for the second failure. |
| 4a | Courses loads with CLS 0.1 or less. | Met | Live proof: Courses 0.0000 at 1280 and 390 px, in 3 load modes (as served, catalog 2.5 s late, scripts 1.5 s late). |
| 4b | Explore loads with CLS 0.1 or less. | Met | Live proof: Explore 0.0000 in all 6 runs. |
| 4c | Explore has an h1 in the server HTML. | Met | `app/[universityId]/[programId]/explore/page.tsx:10` drops `<Suspense fallback={null}>`. `useSearchParams` moved into `FocusedCourseGraph` (`components/course-graph.tsx:1031-1040`), which loads with `ssr: false`. Prerendered `explore.html` has the h1 (my grep: 1). Live proof Part 1 checks the served HTML for `h1 "Explore the course map"`. Unit test `tests/explore-page.test.ts` fails if any component reads the URL query in the server render. |
| 5a | Tests or browser proofs cover each item. | Met | Items 1-3: live proof Part 3 plus 3 tests in `tests/app-provider.test.ts`. Item 4: live proof Parts 1-2, `tests/catalog-placeholder.test.ts`, `tests/explore-page.test.ts`. The proof measures, it does not only assert: it reads `layout-shift` entries, box positions, `document.activeElement` and the POST count. Each CLS run also needs a "loaded" selector, so a page that never loaded cannot pass. |
| 5b | `npm test`, `npm run typecheck`, `npm run build` pass. | Met | My runs above. |

## Design alignment

- The issue comment of 2026-12-06 proposed: render `ExploreHeading` outside the Suspense. The branch used another route: it removed the Suspense and moved the URL read into the map chunk. The result is the same (h1 in server HTML), and the heading stays in its place above the selector. The "layout decision" of that comment is avoided. This is a fork of a suggestion, not of an agreed design. Acceptable.
- The CLS fix is a new mechanism: a placeholder of `min-height: 100vh` (`app/globals.css:594`, `components/catalog-state.tsx:11-27`). It pushes the page text below the fold until the view lands. See L4 for the trade-off.
- Banner to toast: the issue says "banner". The acceptance intent is "in view" and "offers a retry". The shared toast is the house component for this (`app-shell.tsx:117-176`). It reuses code and does not add a second notice system. Within scope.

## Goal alignment and scope

- Every changed product file serves an acceptance item. No side quest.
- Paths and Overview also get the placeholder. They are not in the acceptance, but the 2026-12-05 and 2026-12-20 comments name Paths 0.558, and they share the cause (`CatalogState quiet`). Live proof: Paths 0.0000 in all 6 runs; Overview worst 0.0694 (1280 px, late catalog or late scripts). This is the cheapest fix of the shared cause, not gold-plating.
- The no-JS rule `@media (scripting: none) { .quiet-placeholder { display: none; } }` prevents a regression of #238. It is needed, not extra.
- No TODO, no mocked product behavior, no deleted tests. The #149 refresh test was rewritten for the toast, not deleted (`tests/app-provider.test.ts`).

## Findings

| ID | Sev | Finding | Evidence | Fix |
|---|---|---|---|---|
| L1 | low | The refresh failure is now polite, not an alert. The old banner had `role="alert"`. The toast region has `role="status" aria-live="polite"`. When focus moves to Try again, a screen reader hears the button. The message comes through the polite region. | `app-shell.tsx:165`; base `app-shell.tsx` old line 108 | Accept for #162 (issue M1 is about sighted users). Track in follow-up F3. |
| L2 | low | After the second failure (Try again pressed), focus goes to "Dismiss notification", not to Try again. A keyboard user needs Shift+Tab to retry again. The proof only checks "focus stays in the toast". | Live proof line "focus BUTTON "Dismiss notification""; `app-shell.tsx:141, 149-151` (the `focusNext` effect runs after the `focusAction` effect) | Accept; focus is not lost. Track in F3. |
| L3 | low | The live proof result is not committed. Only the script is in the diff. The claim "72 PASS on head, 13/36 on base" has no committed log. | `git diff --stat 7522629...78f0629` | Commit the head and base proof output (for example a verification `.md`) before merge. This review records my head re-run: 72 PASS, 0 FAIL. |
| L4 | low | Trade-off not named in a user-facing place: while the catalog loads, a one-screen placeholder hides the readable page text below the fold on Overview, Courses and Paths. The box is silent for screen readers. The text is in the DOM, so screen readers and crawlers still reach it. Named only in code comments. | `globals.css:594`; `catalog-state.tsx:16-26` | Name the trade-off in the PR body. No code change. |

No high or medium finding.

## Deferred items and where they are named

| Item | Named in | State |
|---|---|---|
| Overview CLS 0.109 at 768x1024, late catalog | Live proof header, lines 15-16 | Not in acceptance. Needs follow-up F1. |
| #149 browser proof checks `.global-banner.warning` | Not named | Out of date. That script now fails at `banner.waitFor()`. Needs follow-up F2 or a one-line note. |
| 100vh placeholder silent for screen readers | `catalog-state.tsx:16` | By design (#140: quiet views do not announce). See L4. |
| Polite toast, focus on Dismiss after second failure | Not named | L1, L2. Follow-up F3. |

## Risk surface

- **Merge order with PR #286** (`claude/247-target-hint-announce`, open). Both PRs edit `components/app-provider.tsx`. #286 moves the `stale` and `liveNotice` block above `announce` and adds a `shown` ref. #162 removes `catalogMessage` from the `contextValue` lines next to that block, and adds `announce` to the `fetchCatalog` dependencies. Expect a text conflict near the `contextValue` `useMemo`. Resolve with #286's moved block plus #162's removal of `catalogMessage`. After the merge, run `npm test`, `npm run typecheck` and both live proofs. Behavior: a refresh failure does not use `keepUndo`, so it replaces a live Undo toast. That is the current rule for every notice, so no new risk.
- `focused` is read before the `await` (`app-provider.tsx:210`). This is correct because the menu button gets focus first (`app-shell.tsx:98`).
- A failed initial load still shows the in-place failure card (`catalog-state.tsx`), not the toast (`app-provider.tsx:228` checks `refresh`). Correct split.
- Production has no refresh token, so students never see this toast (issue body). Operator-only risk.

## Proposed follow-up issues (not created)

- **F1. "Overview moves 0.109 at 768x1024 when the catalog is late"**
  Body: At 768x1024 the loaded Overview view is shorter than one screen. The `min-height: 100vh` placeholder then collapses, and the page text moves up into view. CLS 0.109 with `/api/catalog` 2.5 s late (`docs/reviews/2026-12-21-issue162-live-proof.cjs`, header). Acceptance: Overview CLS 0.1 or less at 768x1024, 1280x800 and 390x844 in the three proof load modes.
- **F2. "Retire or update the #149 browser proof: it checks the removed refresh banner"**
  Body: `docs/reviews/2026-12-02-issue149-browser-proof.cjs:77` waits for `.global-banner.warning`. #162 moved the refresh outcome into the toast, so the script now fails. Acceptance: the script checks `.toast.toast-warning`, or its header says that the #162 live proof replaces its refresh part.
- **F3. "Failed catalog refresh: announce as an alert, and keep focus on Try again after a second failure"**
  Body: The toast region is `role="status"` (polite). The old banner was `role="alert"`. After Try again fails, focus goes to "Dismiss notification". Acceptance: a screen reader hears the failure at once, and focus is on Try again after each failure in which focus did not move.

## Debate notes for tech_lead

- I rank L1 and L2 low because acceptance item 3 says "a sensible place", and focus stays in the toast. If tech_lead or user_advocate shows that a screen reader does not speak the message when focus lands on Try again, raise L1 to medium.
- Not checked by me: the base live proof run, real screen reader output, Safari and Firefox.
