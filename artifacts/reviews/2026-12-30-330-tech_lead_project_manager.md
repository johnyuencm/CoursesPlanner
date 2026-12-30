---
reviewed_head_sha: 0c61097c013fcd34b3d0dd29196756bf85c9389e
---

# Review #330: tech lead and project manager seat

- Issue: johnyuencm/CoursesPlanner#330 (body and 4 comments, 33 items).
- Branch: `claude/330-unverified-placeholder-lows`.
- Diff: `dff6587..0c61097` (code head). Branch head `91fdf71` adds only the implementer record and logs.
- Scope: 21 files, +419/-101. The base `dff6587` is equal to `origin/master` at review time.
- Implementer record: `artifacts/reviews/2026-12-30-work-lite-330-unverified-placeholder.md`.

## Verdict

**PASS-WITH-NITS.**

No blocker and no high finding. Two medium findings are about the done state of the issue, not the code.
The code is correct for the committed data. The tests pin each changed text. 19 of 20 seat mutants are killed.
The one survivor is a change with no effect on the current data (TLPM330-4).

```mermaid
flowchart LR
  A["33 items"] --> B["20 fixed in code"]
  A --> C["5 test only"]
  A --> D["1 already fixed (UA335-2, 5be66d1)"]
  A --> E["7 closed with a reason"]
  E --> F["item 13: needs the owner -> TLPM330-1"]
  E --> G["R4 cites the glossary -> TLPM330-5"]
```

## Verify (seat copy, head 0c61097)

| Command | Result | Log |
|---|---|---|
| `npm run typecheck` | exit 0 | `logs-330-tlpm/typecheck.log` |
| `npm test` | exit 0, 648 of 648 pass, 0 skipped, 0 todo | `logs-330-tlpm/test.log` |
| `npm run build` | exit 0, `Build complete.` | `logs-330-tlpm/build.log` |
| Seat mutants | 19 of 20 killed | `logs-330-tlpm/mutants.cjs`, `logs-330-tlpm/mutants.log` |

The build output (`dist`, `.vinext`, `.next`, `.cloudflare`, `next-env.d.ts`) and `tsconfig.tsbuildinfo` were deleted after the run.
After the mutant run, the seat copy is equal to the worktree (checked with `diff -rq`).
The repo `.gitignore` drops only `npm-debug.log*`, so the logs use `.log`.
No test was skipped, deleted or loosened. The changed assertions replace old texts with the new texts, and add cases.

## Seat mutants

Each mutant changes one text in one file. Then it runs one test file.

| # | Mutant | Test file | Result |
|---|---|---|---|
| M1 | `corequisiteNote` keeps a note for the same unverified text | `tests/validation.test.ts` | killed |
| M2 | `requirementIssueMessage` always uses `expressionLabel` | `tests/validation.test.ts` | killed |
| M3 | Term total drops `+ unknown` | `tests/planner-page.test.ts` | killed |
| M4 | Term total takes a placeholder 0 as known | `tests/planner-page.test.ts` | killed |
| M5 | Credits filter lets a placeholder match 0 | `tests/catalog-view.test.ts` | killed |
| M6 | Toast of a target-only path says "along the path" | `tests/planner-page.test.ts` | killed |
| M7 | Button of a target-only path says "chain" | `tests/why-blocked.test.ts` | killed |
| M8 | Picker line always uses the triangle | `tests/planner-page.test.ts` | killed |
| M9 | Picker line without its status box and region | `tests/planner-page.test.ts` | killed |
| M10 | Plan card line always uses the triangle | `tests/planner-page.test.ts` | killed |
| M11 | Mixed rail heading falls back to "Why is this blocked?" | `tests/planner-page.test.ts` | killed |
| M12 | Drawer title keeps the old words | `tests/planner-page.test.ts` | killed |
| M13 | External target reason ignores the placeholder | `tests/roadmaps-selector.test.ts` | killed |
| M14 | Short cause without `unique()` | `tests/validation.test.ts` | killed |
| M15 | Path why line drops the corequisite note | `tests/target-path.test.ts` | killed |
| M16 | `showPlanIssues` scrolls the heading, not the count line | `tests/set-target-focus.test.ts` | killed (4 fail) |
| M17 | Credits options keep the placeholder 0 | `tests/catalog-view.test.ts` | **survived** (TLPM330-4) |
| M18 | `creditsLabel` ignores the placeholder | `tests/quarter-calendar.test.ts` | killed |
| M19 | Placeholder text drifts from the check | `tests/scraper.test.ts` | killed |
| M20 | Message keeps the first reason (echo comes back) | `tests/planner-page.test.ts` | killed (3 fail) |

## Tech lead checks

| Check | Result | Evidence |
|---|---|---|
| Placeholder constant shared with the scraper | OK. The match is now stricter (`are unavailable in the cached department sources.`). Each committed catalog has the full text on each placeholder: 162/162, 132/132, 132/132, 162/162, 42/42, 120/120 matches. The scraper test ties the check to the scraper output and to each catalog file. | `lib/placeholder-course.ts:4`, `tests/scraper.test.ts:267` |
| Credit label merge | OK. `creditsLabel` now says `Unknown credits` for a placeholder. Pages call it only for `publicCourses`, which leave placeholders out. `components/program-summary.tsx:42` now says `Unknown credits` for a placeholder, as intended. The `maxCredits` check changes from truthy to `!== undefined`. That differs only for `maxCredits: 0` with `credits > 0`, which is not valid data. | `lib/course-pages.ts:162-171` |
| Scroll after the press | OK. Focus first, with `preventScroll`. Then the count line scrolls to `start` with a margin of top bar bottom + 8 px. `.topbar` is `position: sticky; top: 0` at all widths (`app/globals.css:137`). A content line above the top bar can only make the margin larger, so the count line goes lower, never under the top bar. The live check (Chromium) gives the positions. | `components/planner-board.tsx:229-238`, `tests/set-target-focus.test.ts:442` |
| Picker status region | OK. `useQuietStatus` keeps the region in the page, empty, and speaks from the first change after a user action. A course that is selected when the picker opens shows as plain text and is not spoken. That is the house rule for a region that mounts with text (#218). The unit test pins the empty region. Only the live check proves the speech. | `components/course-dialogs.tsx:77-80`, `:97` |
| Picker and a non-single-course corequisite | Small regression. See TLPM330-3. | `components/course-dialogs.tsx:74-76` |
| Text ripple into other surfaces | OK. No product file, README or doc outside `docs/reviews` still has the old texts. `grep` finds `Could not verify unverified` only in a code comment at `lib/validation.ts:149`. | grep |
| Error paths | OK. `blockedWhy` with no course and status `uncertain` cannot happen: a missing course gets status `locked` (`lib/plan.ts:267-269`). `showPlanIssues` returns when the rail is not in the page. | `lib/plan.ts:245`, `components/planner-board.tsx:233` |
| Data, storage, security | No change to storage, routes, trust boundaries or secrets. Rollback is a revert. | diff |

## Project manager checks

All 33 items have a row in the implementer record. Line numbers in the record match the code head (16 spot checks).

| Group | Items | Seat result |
|---|---|---|
| Body (PR #326) | 1-6, 9-11 fixed. 7a, 7b test only. 8 closed (R1). | Each fix has a pinning test. R1 is sound: the three checks read two input shapes, and `ruleSeverity` (item 16) already holds the status-to-severity rule. |
| Comment 1 (PR #332) | 12, 14-18 fixed. 13 closed (R2). | Fixes pinned. R2: see TLPM330-1. |
| Comment 2 (PR #335) | UA335-2 already fixed at `5be66d1` (ancestor of base, checked). TP335-1, TP335-2 test only. TP335-3, TP335-4, UA335-1, UA335-3 closed. | R3 is sound (the comment itself says "Kept on purpose in #214"; `tests/planner-page.test.ts:67` pins it). R5 and UA335-3 are sound (the reviewer asked for no change). R4: see TLPM330-5. |
| Comment 3 (PR #337) | TP337-1 test only. TP337-2, 844x390, UA337-1, UA337-2, UA337-3 fixed. TP337-3 closed (R6). | Live check: 822 pass, 0 fail. R6 is sound: a browser install is outside the task. Current Firefox and Safari apply `scroll-margin-top` to `scrollIntoView`. |

Done when:

- "Each item is fixed, or closed with a reason in a comment": the reasons are in the record, but not yet in a comment on #330 (TLPM330-2). Item 13 needs the owner (TLPM330-1).
- "A test pins each changed text": holds. One code change has no effect on the data and no test (TLPM330-4).
- `npm test`, `npm run typecheck`, `npm run build`: hold.

The record says that #160 and #207 stay open. That is correct: both are open, and no commit text closes them.

## Findings

### TLPM330-1 (medium): item 13 needs the owner, but closing #330 drops it

- Where: record, item 13 row and reason R2. Code: `lib/graph.ts:482`.
- The record says "No item needs a human, except item 13", and in the same table marks item 13 "Closed".
- The issue text also says that the band rule is a layout choice for the owner. So the decision is still open.
- When #330 closes, no open ticket tracks the decision.
- Fix: open one small issue, "Map band of a placeholder course: owner decision", with the text of item 13 and R2. Link it in the record and in the close comment. Mark item 13 "Moved to #N", not "Closed".

### TLPM330-2 (medium): done-when needs the reasons in a comment on #330

- Where: issue #330 "Done when", first bullet. The last comment on #330 is the claim comment.
- The reasons R1-R6 are only in the record file on the branch.
- Fix: before #330 closes, post one comment on #330. Give each closed item with its reason (R1-R6, UA335-3, UA335-2 at `5be66d1`), and link the record.

### TLPM330-3 (low): the picker no longer shows a corequisite that is not one course

- Where: `components/course-dialogs.tsx:74-76` (only the prerequisite rule), `:64` (`companion` only for `type === "course"`).
- Before: when the prerequisite was not met, the picker line added `Corequisite checked separately: ...` for any corequisite.
- Now: the picker gives a corequisite only in the `companion` callout, so only for a single course. An `any`/`all` corequisite, or a real course with an unverified corequisite, shows nothing before the add. The plan checks flag it after the add.
- Impact today: none. In the 6 committed catalogs, every non-`none`, non-`course` corequisite is a placeholder, and its text equals its prerequisite text (checked by script).
  Live Northeastern programs that are not in the repo use the same parser, so they can have one.
- Fix: in `CoursePicker`, when `!companion`, show `corequisiteNote(selectedCourse)` as its own `inline-warning` line with the Info icon, in `.picker-selection`. `corequisiteNote` already returns `null` for a placeholder. Add one picker test with a fixture course whose corequisite is `any` of two courses.

### TLPM330-4 (low): the Credits option change has no test

- Where: `components/courses-explorer.tsx:141`.
- Seat mutant M17 (drop the placeholder filter of the options) survives the whole related test file.
- The record says "no effect on the current data" (known limit 3), which is true: real 0-credit courses keep the `0` option.
- Fix: move the option list into `lib/catalog-view.ts` (for example `creditFilterValues(courses)`), call it from the explorer, and add one unit test with a fixture placeholder as the only course at its credit value.

### TLPM330-5 (low): reason R4 cites the glossary, but the glossary does not have the word

- Where: record, reason R4: "The glossary uses this word."
- `GLOSSARY.md` has no entry for a placeholder course, `Not in this catalog` or `course not in the catalog`.
- The branch adds one more surface with the placeholder words: `GE 1111 is not in this catalog, so the path adds no course.` (`lib/plan.ts:381`).
  Two near-identical words for two things is the risk that TP335-4 named.
- Fix: add a GLOSSARY entry "Placeholder course": a course that the catalog lists without details, shown as "Not in this catalog". Add "_Avoid_: course not in the catalog (that is a planned code that the catalog does not list)". Or remove the glossary claim from R4.

### TLPM330-6 (low, nit): two import paths for one function

- Where: `lib/course-pages.ts:20` re-exports `isPlaceholderCourse`; `components/ui.tsx:219` re-exports `creditLabel`.
- `lib/catalog-view.ts` and `lib/plan.ts` import from `lib/placeholder-course`. Components import from `lib/course-pages`. Both work.
- Fix (optional, later): import each function from its own module, and remove the re-exports.

## Not checked

- The live check in Firefox or WebKit (no browser in the image, as R6 says). The seat did not run the live check again. It read `logs-330/live-check.log` (822 pass, 0 fail).
- Screen reader speech of the picker region. Only the implementer live check covers it.
- The UA seat covers the visual review.
