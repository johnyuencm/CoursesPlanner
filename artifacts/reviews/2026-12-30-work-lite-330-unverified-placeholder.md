---
issue: 330
role: implementer
branch: claude/330-unverified-placeholder-lows
base_sha: dff65871166c60aa74ad2dd1a112d3761964f923
code_head_sha: 0c61097c013fcd34b3d0dd29196756bf85c9389e
date: 2026-12-30
---

# Implementer record: #330 unverified and placeholder follow-ups

This record is from the implementer. It is not a review. A separate panel reviews the change.

## Goal

Issue #330 has low items from four review panels:

- Items 1 to 11 in the issue body come from the PR #326 panel.
- Items 12 to 18 in the first comment come from the PR #332 panel.
- The TP335 and UA335 items in the second comment come from the PR #335 panel.
- The TP337 and UA337 items in the third comment come from the PR #337 review.

Done when: each item is fixed, or closed with a written reason. A test pins each changed text.
`npm run typecheck`, `npm test` and `npm run build` pass.

## Result

| Status | Items |
|---|---|
| Fixed in the code | 1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 14, 15, 16, 17, 18, TP337-2, 844x390, UA337-1, UA337-2, UA337-3 |
| Fixed with a test only (the code was correct) | 7 (TL326-1, TL326-2), TP335-1, TP335-2, TP337-1 |
| Already fixed on master | UA335-2 |
| Closed with a reason | 8 (TL326-6), 13, TP335-3, TP335-4, UA335-1, UA335-3, TP337-3 |

No item needs a human, except item 13. Item 13 is a layout choice for the owner (see the item table).

## Change

The message rules are in one place, `lib/validation.ts`. Each surface calls the same helper.

```mermaid
flowchart LR
  subgraph V["lib/validation.ts"]
    RS["ruleSeverity"]
    RM["requirementIssueMessage"]
    SU["requirementIssueSummary"]
    CN["corequisiteNote"]
  end
  RS --> RM
  RM --> RAIL["Issue rail item"]
  RM --> PICK["Course picker line"]
  RS --> PICK
  SU --> CARD["Plan card line"]
  SU --> WHY["Path card why line"]
  CN --> WHY
  CN --> ELIG["getEligibility reasons"]
  subgraph P["lib/placeholder-course.ts"]
    PT["placeholderText"]
    IP["isPlaceholderCourse"]
  end
  PT --> SCR["scraper/parser.ts"]
  IP --> CL["creditLabel (lib/course-pages.ts)"]
  IP --> FIL["Credits filter"]
  IP --> TOT["Term total"]
  CL --> CARDS["Cards, pages, planner, creditsLabel"]
```

The plan check buttons now show the rail from its count line:

```mermaid
flowchart LR
  B["Review plan checks / Review audit"] --> F["focus the rail heading, preventScroll"]
  F --> M["count line: scroll-margin-top = top bar bottom + 8 px"]
  M --> S["count line: scrollIntoView, block start"]
  S --> R["Count line, heading and first issue below the top bar"]
```

| File | Change |
|---|---|
| `lib/validation.ts` | `ruleSeverity`, `requirementIssueMessage`, `requirementIssueSummary`, `corequisiteNote`. The unverified reason does not echo its headline. |
| `lib/placeholder-course.ts` (new) | `placeholderText` and `isPlaceholderCourse` share one constant |
| `lib/course-pages.ts` | `creditLabel` moves here. `creditsLabel` uses it. Re-export of `isPlaceholderCourse`. |
| `lib/plan.ts` | Path card why line gives the short cause. Blocked reason for an external target. |
| `lib/catalog-view.ts` | The Credits filter keeps placeholders out |
| `scraper/parser.ts` | The placeholder uses `placeholderText` |
| `components/planner-board.tsx` | Rail heading, card icon and cause, term total, count-line scroll, spoken count |
| `components/course-dialogs.tsx` | Picker line, icon and status region. Drawer callout title. |
| `components/target-path.tsx` | Add button names the course when the path has only the target |
| `components/app-provider.tsx` | Toast for a path with only the target |
| `components/courses-explorer.tsx` | Credits options leave out placeholders |
| `components/ui.tsx` | Re-exports `creditLabel` |
| 10 test files | New and changed tests, see the item table |

Diff of code and tests: 21 files, 419 lines added, 101 lines removed. No new dependency.

## Commits

| Commit | Items |
|---|---|
| `6e26ead` | PM326-1 |
| `1f02f6d` | PM326-2 |
| `df7b2f0` | UA326-1 |
| `3581d1e` | PM326-3, UA326-3 |
| `9821826` | item 12 |
| `a51e46d` | PM326-3 |
| `3baedca` | TP332-1, UA332-1 |
| `abd45f4` | TP332-1, TP332-3, UA332-1, UA332-2, UA332-3 |
| `ce3758e` | TP332-2 |
| `2c4f18d` | UA326-2 |
| `94353c5` | TL326-4 |
| `38f6fda` | TL326-3 |
| `ec6dc9c` | TL326-5 |
| `42f06c6` | TL326-1, TL326-2 (tests) |
| `f94b609` | TP335-1 (test) |
| `ed7e79b` | TP337-1 (test) |
| `c48cba3` | TP337-2, 844x390, UA337-1, UA337-2 |
| `0db9e0b` | UA337-3 |
| `0c61097` | TP335-2 (test), code head |

## Item table

Line numbers are at the code head `0c61097`.

### Issue body (PR #326 panel)

| # | Item | Status | Fix | Test | Code |
|---|---|---|---|---|---|
| 1 | PM326-1 | Fixed | The rail heading follows the issue mix. Only unmet: `Why is this blocked?`. Only unverified: `What needs review?`. Both: `What needs attention?`. | `tests/planner-page.test.ts:493` (assertion at :501) | `components/planner-board.tsx:244-246` |
| 2 | PM326-2 | Fixed | The plan card names the short cause: `Prerequisite could not be verified: graduate program admission.` The cause comes from the unverified parts of the course's own rule. | `tests/validation.test.ts:307`, `tests/planner-page.test.ts:516` | `lib/validation.ts:98-107`, `components/planner-board.tsx:148` |
| 3 | PM326-3 | Fixed | The GE 1111 path card gives the cause one time. A corequisite with the same unverified text gets no note. The reason is `Unverified requirement: X.`, not `Could not verify unverified requirement: X.` The blocked reason is `GE 1111 is not in this catalog, so the path adds no course.` A real external target gets `<code> is an external prerequisite, so the path adds no course.` | `tests/roadmaps-selector.test.ts:495` (:508, :512), `tests/validation.test.ts:151` (:169-171) | `lib/validation.ts:109-119`, `lib/validation.ts:145-151`, `lib/plan.ts:377-383` |
| 4 | TL326-3 | Fixed | A placeholder matches no credit value in the Credits filter. The options leave out the 0 of a placeholder. | `tests/catalog-view.test.ts:165` | `lib/catalog-view.ts:87-94`, `components/courses-explorer.tsx:141` |
| 5 | TL326-5 | Fixed | A term with a course of unknown credits reads `0 planned credits + unknown`. The unknown course adds 0 to the sum. | `tests/planner-page.test.ts:475` | `components/planner-board.tsx:207-210`, `:215` |
| 6 | TL326-4 | Fixed | One credit label. `creditLabel` moves to `lib/course-pages.ts`. `creditsLabel` calls it, so a placeholder reads `Unknown credits` on every surface. | `tests/quarter-calendar.test.ts:260` (:264) | `lib/course-pages.ts:161-171`, `components/ui.tsx:218-219` |
| 7a | TL326-1 | Fixed, test only | The test pins the kind guard of `nextStep`: a code not in the catalog gets no advisor step, on both tiers. | `tests/planner-page.test.ts:410` | `components/planner-board.tsx:66-68` |
| 7b | TL326-2 | Fixed, test only | The test pins the roadmap plan of the inspector route. On a roadmap, the earliest take term ignores the student plan. | `tests/roadmaps-selector.test.ts:573` | `components/course-graph.tsx:724` |
| 8 | TL326-6 (optional) | Closed | See reason R1. | none | `components/planner-board.tsx:67`, `components/target-path.tsx:104`, `:345` |
| 9 | UA326-3 | Fixed | The CY 5200 review path card gives the long OR rule one time, in the node detail. The why line gives only the short cause. | `tests/why-blocked.test.ts:87`, `tests/why-blocked.test.ts:104` (:126), `tests/target-path.test.ts:441` | `lib/plan.ts:245-250` |
| 10 | UA326-1 | Fixed | The plan card line uses the Info icon for a review item and the warning triangle for an unmet rule, as the rail does. | `tests/planner-page.test.ts:434` (:444) | `components/planner-board.tsx:148` |
| 11 | UA326-2 | Fixed | A path with only the target: the button reads `Add CY 5200 to plan`. The toast reads `CY 5200 added to your plan. Review the plan checks for prerequisites and corequisites.` | `tests/planner-page.test.ts:163`, `tests/why-blocked.test.ts:104` (:123) | `components/target-path.tsx:169-170`, `components/app-provider.tsx:170-172` |

### First comment (PR #332 panel)

| # | Item | Status | Fix | Test | Code |
|---|---|---|---|---|---|
| 12 | Placeholder text in one place | Fixed | `placeholderText` and `isPlaceholderCourse` share the constant `PLACEHOLDER_MARK`. The scraper calls `placeholderText`. | `tests/scraper.test.ts:267` | `lib/placeholder-course.ts:3-14`, `scraper/parser.ts:525`, `lib/course-pages.ts:19-20` |
| 13 | Map band rule | Closed | See reason R2. | none | `lib/graph.ts:482` |
| 14 | TP332-1, UA332-1 | Fixed | The rail and the picker use one message builder, `requirementIssueMessage`. The words do not echo. The picker line has only the prerequisite rule. The picker gives a single-course corequisite in its own callout. | `tests/planner-page.test.ts:542` (:564), `tests/planner-page.test.ts:79` (:90), `tests/validation.test.ts:151` | `lib/validation.ts:81-90`, `components/course-dialogs.tsx:74-80` |
| 15 | TP332-2 | Fixed | The drawer callout title uses the rail headline: `Prerequisite not met` or `Prerequisite could not be verified`. | `tests/planner-page.test.ts:575` | `components/course-dialogs.tsx:43` |
| 16 | TP332-3 | Fixed | `ruleSeverity` holds the rule "locked is an error, else a warning". The picker and both rail checks call it. | `tests/planner-page.test.ts:542` (:565), `tests/planner-page.test.ts:434` | `lib/validation.ts:76-79`, `:481`, `:495`, `components/course-dialogs.tsx:79` |
| 17 | UA332-2 | Fixed | The picker line ends `resolve the plan check issues` (`audit issues` on the Audit tier), not `warnings`. The icon follows the severity, as in the rail. | `tests/planner-page.test.ts:63` (:71), `tests/planner-page.test.ts:542` (:565) | `components/course-dialogs.tsx:79` |
| 18 | UA332-3 | Fixed | The picker line is in a status region. The region is in the page, empty, before the student selects a course. | `tests/planner-page.test.ts:542` (:547) | `components/course-dialogs.tsx:77-80`, `:97` |

### Second comment (PR #335 panel)

| Item | Status | Fix | Test | Code |
|---|---|---|---|---|
| UA335-2 (medium) | Already fixed | Fixed at `5be66d1` ("fix(planner): plan check buttons center the rail heading (#336)"). This branch keeps the focus move and changes the scroll for TP337-2. | `tests/set-target-focus.test.ts:442` | `components/planner-board.tsx:229-238` |
| TP335-1 | Fixed, test only | The test ties each rail label to its plan check name in the singular. | `tests/validation.test.ts:444` | `lib/validation.ts:312-326` |
| TP335-2 | Fixed, test only | A guard test: each Audit-tier description has `a degree audit.` in its first 160 characters. A longer program name now fails the test before the text ships. | `tests/planner-page.test.ts:143` | `app/[universityId]/[programId]/planner/page.tsx:13-18` |
| TP335-3 | Closed | See reason R3. | `tests/planner-page.test.ts:63` | `components/planner-board.tsx:368` |
| TP335-4 | Closed | See reason R4. | none | `lib/validation.ts:324`, `components/course-card.tsx:23` |
| UA335-1 | Closed | See reason R5. | none | `components/planner-board.tsx:368` |
| UA335-3 | Closed (kept) | The note asks to keep the Tab order. The order stays. The live check shows the next Tab after the press goes to the first control after the heading (`View CS 5001`). | `live-check.log` | none |

### Third comment (PR #337 review)

| Item | Status | Fix | Test | Code |
|---|---|---|---|---|
| TP337-1 | Fixed, test only | The test checks that the focus makes no scroll (`preventScroll`). | `tests/set-target-focus.test.ts:465` | `components/planner-board.tsx:231` |
| TP337-2 | Fixed | The press scrolls the count line to the top, 8 px below the sticky top bar. `scroll-margin-top` comes from the bottom of the top bar. | `tests/set-target-focus.test.ts:442` | `components/planner-board.tsx:229-238` |
| TP337-3 | Closed | See reason R6. | none | none |
| 844x390 | Fixed (limit) | The count line and the heading show below the top bar. The top part of the first issue shows. Only 147 px are free, so no scroll position fits all three. See known limit 5. | `live-check.log` | `components/planner-board.tsx:229-238` |
| UA337-1 | Fixed | At 375x667 and 360x800, the long first issue of EECE 2150 and EECE 5644 shows in full. | `live-check.log` | `components/planner-board.tsx:229-238` |
| UA337-2 | Fixed | At 844x390, the count line shows at 186..205 px, below the top bar (179 px). | `live-check.log` | `components/planner-board.tsx:229-238` |
| UA337-3 | Fixed | The rail heading has a hidden count for a screen reader: `Plan checks that need attention. 2 issues.` | `tests/planner-page.test.ts:393`, `tests/set-target-focus.test.ts:452` | `components/planner-board.tsx:247-251` |

### Reasons for the closed items

- **R1 (TL326-6, optional).** The three checks read different inputs.
  `nextStep` reads the severity and kind of a plan issue.
  `target-path.tsx:104` and `:345` read the eligibility of a chain preview.
  One helper would need two input shapes, so it would grow the diff and not remove a rule.
  `ruleSeverity` (item 16) already holds the rule from a status to a severity.
  The TL326-1 test pins the planner guard.
- **R2 (item 13).** The band choice is a layout choice for the owner. The issue says this.
  A band change also moves the real external courses, for example EECE 2150, on the map.
  The owner must decide. No code changes.
- **R3 (TP335-3).** #214 kept the Audit heading `test prerequisites` on purpose.
  The test at `tests/planner-page.test.ts:63` pins that text.
- **R4 (TP335-4).** The two texts name two different things. Both are correct.
  The rail label `course not in the catalog` names a planned code that the catalog data does not have.
  The TP335-1 test ties that label to the plan check name.
  The card badge `Not in this catalog` names a placeholder course. The catalog data has it, without details. The glossary uses this word.
- **R5 (UA335-1).** The Map heading wraps to two lines at 1280 px. The reviewer says that it reads well. No change.
- **R6 (TP337-3).** The live check ran in Chromium only. The image has no Firefox or WebKit, and the task does not let me install browsers.
  Risk: an engine that ignores `scroll-margin-top` for `scrollIntoView` puts the count line under the top bar.
  The focus still goes to the heading.

### Overlap with the two related open issues

Items 2, 3 and 9 overlap two related open issues. The overlap is fixed in one place, the message helpers in `lib/validation.ts`.
This branch does not do the rest of those issues. The rail still gives the whole nested rule in one line.
No commit or text of this branch closes those issues.

## Decisions

1. The plan card and the path card why line give the short cause. The rail and the node detail give the whole rule.
   Thus the student sees the cause first, and the rule one time.
2. The short cause names each unverified part of the course's own rule.
   It can also name a part of an alternative that the student already met.
   This is exact while no rule has two unverified texts. A `shortcut:` comment at `lib/validation.ts:104` records this limit.
3. The picker line has only the prerequisite rule. The plan checks flag a corequisite after the add.
4. The count line goes to the top, not the heading. Thus the student sees the count and the heading together.
   The 8 px gap keeps the count line clear of the top bar edge.
5. The focus stays on the heading. Thus the next Tab goes to the first control after the heading (UA335-3).

## Red and green proof

All logs are in `artifacts/reviews/logs-330/`.

Each code slice was red, then green, in the session. The red runs were not saved one by one.
Two replays give the red evidence now:

1. **Branch tests on the base code** (`red-tests-on-base-code.log`).
   The code files (`components/`, `lib/`, `scraper/`) were restored from `dff6587`, with the branch tests in place. Then the tree was restored from HEAD.
   Result: 611 tests ran, 21 fail, exit 1.
   `tests/scraper.test.ts` and `tests/validation.test.ts` fail as whole files, because they import new exports.
   The failing tests cover items 1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 14, 15, 16, 17, 18, TP337-2 and UA337-3.
2. **Mutants** (`mutants.sh`, `mutants.log`). Each mutant changes one line. Its test must fail.

| Mutant | Test | Result |
|---|---|---|
| TL326-1: drop the kind guard of `nextStep` | `tests/planner-page.test.ts`, "TL326-1" | killed, 1 fail |
| TL326-2: the inspector route reads the student plan on a roadmap | `tests/roadmaps-selector.test.ts`, "TL326-2" | killed, 1 fail |
| TP335-1: rename one plan check name and not its label | `tests/validation.test.ts`, "TP335-1" | killed, 1 fail |
| TP335-2: a longer Audit description | `tests/planner-page.test.ts`, "TP335-2" | killed, 1 fail |
| TP337-1: the focus scrolls the page | `tests/set-target-focus.test.ts` | killed, 4 fail |
| TP337-2: the base scroll (center the heading) | `tests/set-target-focus.test.ts` | killed, 4 fail |
| TP337-2: no 8 px gap below the top bar | `tests/set-target-focus.test.ts` | killed, 4 fail |
| UA337-3: no spoken count | `tests/planner-page.test.ts`, "UA337-3" | killed, 1 fail |

## Verify

Head `0c61097`, Node 22.23.5. GitHub Actions is blocked by billing, so this local run is the CI.

| Command | Result | Log |
|---|---|---|
| `npm run typecheck` | exit 0 | `verify-typecheck.log` |
| `npm test` | exit 0, 648 of 648 pass (base 636 of 636, `baseline-test.log`) | `verify-test.log` |
| `npm run build` | exit 0, `Build complete.` | `verify-build.log` |
| Live check, Chromium, `vite preview` (workerd) | exit 0, 822 pass, 0 fail, 186 s | `live-check.log`, `live-preview.log` |
| Changed texts at the head | exit 0 | `texts-after.log` |

The build output (`dist`, `.vinext`, `.next`, `.cloudflare`, `next-env.d.ts`) was deleted after the live check. The preview server was stopped.

## Live check

The check ran on the production runtime: `npm run build`, then `npx vite preview --port 8894 --strictPort`.
Command: `node artifacts/reviews/logs-330/live-check.cjs http://127.0.0.1:8894`. The steps are at the top of the script.

Part A presses "Review plan checks" or "Review audit", by keyboard and by click.
It runs at 8 sizes: 390x844, 390x844 with reduced motion, 844x390, 375x667, 360x800, 1000x800, 1280x800 and 1280x700.
It uses 6 plan shapes, and at 1000 px and wider also with the rail scrolled to its end.

| Size | Plan | Count line | Top bar | First issue | Result |
|---|---|---|---|---|---|
| 390x844 | Map, 5 issues | 186..205 | 179 | 271..401 | in full |
| 390x844 | EECE 2150 (long first issue) | 186..205 | 179 | 271..549 | in full |
| 375x667 | EECE 5644 (long first issue) | 202..221 | 195 | 288..411 | in full (cut 73 px before) |
| 375x667 | EECE 2150 (long first issue) | 186..205 | 179 | 271..549 | in full (cut 51 px before) |
| 360x800 | EECE 2150 (long first issue) | 187..205 | 179 | 272..565 | in full |
| 844x390 | Map, 5 issues | 186..205 | 179 | 271..385, free space to 326 | top part |
| 1280x800 | Map, 5 issues | 97..116 | 65 | 182..292 | in full |

Part A also checks each time:

- Focus goes to the rail heading. A keyboard press shows the focus ring.
- The heading text has the count, for example `Plan checks that need attention. 5 issues.`
- After a keyboard press, the next Tab goes to the first control after the heading.
  That is `View CS 5001` for a plan with 5 issues. EECE 5644 is a placeholder, so its issues have no action and the Tab goes to `What this audit cannot verify`.
- No page errors.

Part B checks the changed texts on the live pages at 1280x800 and 390x844. All pass:

| Surface | Text on the live page |
|---|---|
| Rail heading, mixed plan | `What needs attention?` |
| Rail heading text | `Plan checks that need attention. 2 issues.` |
| CY 5200 plan card | Info icon, `Prerequisite could not be verified: graduate program admission. Suggested: confirm it with your advisor.` |
| CY 5065 plan card | warning triangle, `Prerequisite not met.` |
| CY 5200 drawer callout | `Prerequisite could not be verified` |
| Picker | status region in the page and empty before a selection, then the CY 5200, CY 5065 and CIS 200M lines with the Info, triangle and Info icons |
| CY 5200 path card | short cause in the why line, long rule one time, button `Add CY 5200 to plan` |
| CY 5200 toast | `CY 5200 added to your plan. Review the plan checks for prerequisites and corequisites.` |
| Term total with GE 1111 and CS 6954 | `0 planned credits + unknown` |
| GE 1111 path card | cause one time, `GE 1111 is not in this catalog, so the path adds no course.` |
| Explorer, Credits 0 | only real 0-credit courses: CS 6954, CS 6955, CS 6964, CS 6965, EEAM 6954, EEAM 6955, EEAM 6964, EEAM 6965 |

## Files in the log folder

| File | Content |
|---|---|
| `baseline-test.log` | `npm test` on the base, 636 of 636 pass |
| `verify-typecheck.log`, `verify-test.log`, `verify-build.log` | Verify at the head |
| `red-tests-on-base-code.log` | Branch tests on the base code, 21 fail |
| `mutants.sh`, `mutants.log` | 8 mutants, 8 killed |
| `live-check.cjs`, `live-check.log`, `live-preview.log` | Live check script, result and preview server output |
| `texts.tsx`, `texts-after.log` | Prints the changed path card texts. The log is the output at the head. |
| `picker-dump.tsx`, `drawer-dump.tsx` | Print the picker and drawer HTML for one course. Used to read the texts during the work. |

A scan of the log folder found no token, session cookie or cookie header.

## Known limits

1. The picker does not show a corequisite that is not a single course. No course in the current data has one. The plan checks flag it after the add.
2. The empty picker status region adds one grid gap (0.5rem) to the dialog.
3. The Credits option change has no effect on the current data. Real 0-credit courses keep the `0` option.
4. Only the live check proves the picker status region. The fake DOM of the unit tests cannot render the dialog.
5. At 844x390 only the top part of the first issue shows. The top bar takes 179 px of 390 px, and only 147 px are free.
6. The 8 px gap below the top bar costs 8 px. A first issue that fits only without the gap is cut by up to 8 px.
7. The EECE 5644 placeholder shows two rail issues, prerequisite and corequisite, with the same cause text. They are two plan checks. This is older than this branch.
8. The live check ran in Chromium only (reason R6).
