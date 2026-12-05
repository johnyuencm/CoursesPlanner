---
reviewed_head_sha: a7a8910004972c7d871618bc59c525ce0b7b1dbb
base: 5feabe7
issue: https://github.com/johnyuencm/CoursesPlanner/issues/149
seat: tech_lead
phase: 1
round: 1
verdict: PASS
---

# Issue 149 review: tech_lead, round 1

Verdict: **PASS**. No high findings. Two medium findings and four low findings.

## Scope inspected

- Diff `5feabe7...a7a8910` (14 files, +286/-20), all 8 commits.
- Source: `components/catalog-state.tsx`, `components/courses-explorer.tsx`, `app/[universityId]/[programId]/courses/page.tsx`, `components/course-graph.tsx`, `components/explore-heading.tsx`, `components/explore-workspace.tsx`, `app/[universityId]/[programId]/explore/page.tsx`, `components/app-shell.tsx`, `components/app-provider.tsx` (fetch and error path), `app/api/catalog/route.ts` (error bodies), `components/plan-backup.tsx`, `lib/plan.ts:747-765`.
- Tests: `tests/catalog-retry-focus.test.ts`, `tests/explore-page.test.ts`, `tests/app-provider.test.ts`, `tests/planner-page.test.ts`.
- Proof scripts: `docs/reviews/2026-12-02-issue149-browser-proof.cjs`, `docs/reviews/2026-12-02-issue149-load-shifts.cjs`.

```mermaid
flowchart LR
  F[Catalog fails] --> C[CatalogState card]
  C -->|Try again click| H["main h1: tabIndex=-1, focus()"]
  H --> L[LoadingState, h1 stays]
  L -->|fails| C2[Card again, focus stays on h1]
  L -->|loads| V[Loaded view, h1 must be the same node]
```

## Focus handling

- Focus moves only in the `retry` click handler (`components/catalog-state.tsx:15-24`). First load never moves focus. No focus steal.
- `tabIndex = -1` is set before `focus()`. The h1 stays out of the Tab order. Mutation M6 (remove `tabIndex = -1`) fails 5 tests.
- Courses: the h1 is now outside `Suspense` (`components/courses-explorer.tsx:176-181`). It does not depend on the catalog. It stays in every state.
- Explore: `GraphWorkspace` returns `<><ExploreHeading /><CatalogState /></>` without a catalog (`components/course-graph.tsx:688`). The loaded return also starts with `<ExploreHeading />` (`:744`). React keeps the same `<header>` and `<h1>` node at child index 0. The logic is correct.
- `CatalogState` keeps one `document.querySelector("main h1")`. Each page has one h1 in `main`. The app-shell header is outside `main`.

## SSR and hydration

- Courses: I rendered `CoursesPage` with `renderToStaticMarkup` (scratch test, deleted). The HTML starts with `<header class="page-heading"><div><h1>Courses</h1>`. The h1 is in server HTML now.
- `program` is a string prop from the server snapshot. Server and client render the same text. No hydration mismatch risk.
- Explore: `app/[universityId]/[programId]/explore/page.tsx:11` wraps `ExploreWorkspace` in `<Suspense fallback={null}>`. The server HTML has no Explore h1. The implementer names this as a known risk. See L1.

## Banner and console

- `components/app-provider.tsx:213` logs the raw error once per failed request. `components/app-shell.tsx:108` only renders text. No duplicate log.
- `tests/app-provider.test.ts` (new test) uses a 503 HTML body. It checks the plain sentence, the absence of the raw `SyntaxError` text, and the console entry. Mutation M4 (restore the raw text) fails it.

## Restore reason

- `components/plan-backup.tsx:62-68` now has one reason for each `false` branch of `canRestorePlanBackup` (`lib/plan.ts:755-765`). I checked the truth table: every disabled state has a reason. Every enabled state has none.
- `tests/planner-page.test.ts` covers all 8 states of `hydrated` x catalog x busy. Mutation M5 fails it.

## Mutation checks

All mutations were reverted. `git status` showed only the `node_modules` symlink after each run.

| ID | Mutation | Result |
|----|----------|--------|
| M1 | Courses h1 back inside `Explorer` (after the catalog check) | `catalog-retry-focus` Courses FAILS |
| M2 | Explore `!catalog` returns `<CatalogState />` only | Explore focus test and `explore-page` test FAIL |
| M3 | `dynamic` fallback back to `<LoadingState />` only | `explore-page` test FAILS |
| M4 | Banner shows `${app.catalogError} ...` again | `app-provider` refresh test FAILS |
| M5 | `!hydrated` reason set to `null` | `planner-page` reason test FAILS |
| M6 | Remove `heading.tabIndex = -1` | 5 focus tests FAIL |
| M7 | Add `<div hidden />` before `<ExploreHeading />` in the loaded return | **all 377 tests PASS** (see M-1) |

## Findings

### Medium

**M-1. The "h1 stays when the catalog lands" rule has no `npm test` guard.**
`components/course-graph.tsx:687-688` says React keeps the h1 and focus when the catalog lands. `tests/catalog-retry-focus.test.ts:58-61` stops after the second failure. It never lets the retry succeed. Mutation M7 moves the loaded heading to child index 1. React then mounts a new h1, and focus drops to `<body>` after a good retry. All 377 tests still pass. Only the browser proof script checks this (`docs/reviews/2026-12-02-issue149-browser-proof.cjs:52-55`). That script does not run in `npm test`. The success path is the most common path after Try again.

**M-2. The browser proof results are not committed.**
The handoff claims 34/34 checks at 1280 and 390 px, and CLS 0.321 -> 0.248 (Explore) and 0.675 -> 0.486 (Courses). No committed record holds this output, the screenshots, or the server and build SHA. Only the two scripts are committed. A later reader cannot check the claims. AGENTS.md rule 5 asks for committed verification records.

### Low

**L1. Explore has no h1 in server HTML.** `app/[universityId]/[programId]/explore/page.tsx:11` uses `fallback={null}`. The heading and the loading block arrive after hydration and push down the static text. CLS stays at 0.248 (Explore) and 0.486 (Courses, with an 800 ms delay). This is not a regression. It is outside the #149 acceptance. Track it in a follow-up issue.

**L2. The banner now hides plain 4xx reasons of a failed refresh.** `app/api/catalog/route.ts` sends plain text for 4xx (for example "Catalog refresh is not authorized." and "Cross-site catalog refresh refused."). `components/app-shell.tsx:108` now drops them, and they go to the console only. The acceptance asks for this. The impact is small, because Refresh shows only when `refreshAvailable` is true.

**L3. The proof scripts are fragile as committed files.**
- `docs/reviews/2026-12-02-issue149-browser-proof.cjs:5` and `...-load-shifts.cjs:3` `require("playwright")`. `playwright` is not in `package.json`. The scripts need a global install and a matching `NODE_PATH`.
- `browser-proof.cjs:8` hardcodes the program slug `/northeastern/computer-science-mscs-sea-8b0d00dbda`.
- `browser-proof.cjs:7` does not check its arguments. Without `<screenshot dir>`, screenshots go to `undefined/...` and the run exits 2.
- The port is an argument (`3149` only in the comment). That part is correct.
The placement in `docs/reviews/` is acceptable as dated evidence. It is not a maintained tool.

**L4. The Courses description now comes from the server snapshot.** `app/[universityId]/[programId]/courses/page.tsx:23` passes `catalog.program`. Before, the text came from the live catalog. After a refresh that renames a program, the text stays old until reload. The risk is negligible.

**L5. Old review docs cite `tests/planner-retry-focus.test.ts`.** Three `.md` files name the old path. They are dated records. Do not rewrite them. A new reader can follow the rename with `git log --follow`.

## Security and operations

- No new trust boundary, secret, or network call. The proof scripts only route requests inside the test browser.
- Rollback is a plain revert. No data or storage format changes.
