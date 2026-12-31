---
issue: 330
role: implementer
branch: claude/330-unverified-placeholder-lows
base_sha: dff65871166c60aa74ad2dd1a112d3761964f923
code_head_sha: 0c61097c013fcd34b3d0dd29196756bf85c9389e
fix_round_1_code_head_sha: eb1244568972c41d107ee932dd7cbe4341ea648f
fix_round_2_code_head_sha: 561dea9281624944a599f36de306e155ab95e6bf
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
| Closed with a reason | 8 (TL326-6), TP335-3, TP335-4, UA335-1, UA335-3, TP337-3 |
| Moved to an owner issue | 13 (moved to #384 in fix round 1) |

No item needs a human. Item 13 is a layout choice for the owner, so it moved to the owner issue #384 (reason R2).

Fix round 1 changes some sections of this record. The section "Fix round 1" at the end lists the changes.
Fix round 2 also changes some sections. The section "Fix round 2" lists the changes.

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
| `lib/course-pages.ts` | `creditLabel` moves here. `creditsLabel` uses it. Re-export of `isPlaceholderCourse` (removed in fix round 1). |
| `lib/plan.ts` | Path card why line gives the short cause. Blocked reason for an external target. |
| `lib/catalog-view.ts` | The Credits filter keeps placeholders out |
| `scraper/parser.ts` | The placeholder uses `placeholderText` |
| `components/planner-board.tsx` | Rail heading, card icon and cause, term total, count-line scroll, spoken count |
| `components/course-dialogs.tsx` | Picker line, icon and status region. Drawer callout title. |
| `components/target-path.tsx` | Add button names the course when the path has only the target |
| `components/app-provider.tsx` | Toast for a path with only the target |
| `components/courses-explorer.tsx` | Credits options leave out placeholders |
| `components/ui.tsx` | Re-exports `creditLabel` (removed in fix round 1) |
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
| 1 | PM326-1 | Fixed | The rail heading follows the issue mix. Only unmet: `Why is this blocked?`. Only unverified: `What needs review?`. Both: `What needs attention?`. Fix round 2: under this kicker the h2 reads `Plan checks to resolve or review.` (UA330-2). | `tests/planner-page.test.ts:493` (assertion at :501) | `components/planner-board.tsx:244-246` |
| 2 | PM326-2 | Fixed | The plan card names the short cause: `Prerequisite could not be verified: graduate program admission.` The cause comes from the unverified parts of the course's own rule. | `tests/validation.test.ts:307`, `tests/planner-page.test.ts:516` | `lib/validation.ts:98-107`, `components/planner-board.tsx:148` |
| 3 | PM326-3 | Fixed | The GE 1111 path card gives the cause one time. A corequisite with the same unverified text gets no note. The reason is `Unverified requirement: X.`, not `Could not verify unverified requirement: X.` The blocked reason is `GE 1111 is not in this catalog, so the path adds no course.` A real external target gets `<code> is an external prerequisite, so the path adds no course.` | `tests/roadmaps-selector.test.ts:495` (:508, :512), `tests/validation.test.ts:151` (:169-171) | `lib/validation.ts:109-119`, `lib/validation.ts:145-151`, `lib/plan.ts:377-383` |
| 4 | TL326-3 | Fixed | A placeholder matches no credit value in the Credits filter. The options leave out the 0 of a placeholder. | `tests/catalog-view.test.ts:165` | `lib/catalog-view.ts:87-94`, `components/courses-explorer.tsx:141` |
| 5 | TL326-5 | Fixed | A term with a course of unknown credits reads `0 planned credits + unknown`. The unknown course adds 0 to the sum. | `tests/planner-page.test.ts:475` | `components/planner-board.tsx:207-210`, `:215` |
| 6 | TL326-4 | Fixed | One credit label. `creditLabel` moves to `lib/course-pages.ts`. `creditsLabel` calls it, so each credit label of a placeholder starts with `Unknown`, for example `Unknown credits` in the picker selection and `Unknown cr` in the picker list. The plan card shows the planned credits, not a credit label. Until fix round 2 it read `Unknown` with no credit word. Now it reads `Unknown credits` (UA330-1). | `tests/quarter-calendar.test.ts:260` (:264) | `lib/course-pages.ts:161-171`, `components/ui.tsx:218-219` |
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
| 13 | Map band rule | Moved to #384 | See reason R2. | none | `lib/graph.ts:482` |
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
| UA337-3 | Fixed | The rail heading has a hidden count for a screen reader: `Plan checks that need attention. 2 issues.` Since fix round 2 a mixed plan reads `Plan checks to resolve or review. 2 issues.` (UA330-2). | `tests/planner-page.test.ts:393`, `tests/set-target-focus.test.ts:452` | `components/planner-board.tsx:247-251` |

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
  In fix round 1 the coordinator moved the item to the owner issue #384, "Decide: should the course map put placeholder courses in their own band?".
- **R3 (TP335-3).** #214 kept the Audit heading `test prerequisites` on purpose.
  The test at `tests/planner-page.test.ts:63` pins that text.
- **R4 (TP335-4).** The two texts name two different things. Both are correct.
  The rail label `course not in the catalog` names a planned code that the catalog data does not have.
  The TP335-1 test ties that label to the plan check name.
  The card badge `Not in this catalog` names a placeholder course. The catalog data has it, without details.
  Fix round 1 adds the entry `Placeholder course` to `GLOSSARY.md`. The entry tells the two words apart.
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
   Fix round 1: a corequisite that is not one course gets its own Info line in the picker (TLPM330-3).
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
- The heading text has the count, for example `Plan checks that need attention. 5 issues.` Since fix round 2 this mixed plan reads `Plan checks to resolve or review. 5 issues.` (UA330-2).
- After a keyboard press, the next Tab goes to the first control after the heading.
  That is `View CS 5001` for a plan with 5 issues. EECE 5644 is a placeholder, so its issues have no action and the Tab goes to `What this audit cannot verify`.
- No page errors.

Part B checks the changed texts on the live pages at 1280x800 and 390x844. All pass:

| Surface | Text on the live page |
|---|---|
| Rail heading, mixed plan | `What needs attention?` |
| Rail heading text | `Plan checks that need attention. 2 issues.` Since fix round 2: `Plan checks to resolve or review. 2 issues.` (UA330-2) |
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
   Fixed in fix round 1 (TLPM330-3).
2. The empty picker status region adds one grid gap (0.5rem) to the dialog.
3. The Credits option change has no effect on the current data. Real 0-credit courses keep the `0` option.
   Fix round 1 adds a unit test for it (TLPM330-4).
4. Only the live check proves the picker status region. The fake DOM of the unit tests cannot render the dialog.
5. At 844x390 only the top part of the first issue shows. The top bar takes 179 px of 390 px, and only 147 px are free.
6. The 8 px gap below the top bar costs 8 px. A first issue that fits only without the gap is cut by up to 8 px.
7. The EECE 5644 placeholder shows two rail issues, prerequisite and corequisite, with the same cause text. They are two plan checks. This is older than this branch.
8. The live check ran in Chromium only (reason R6).

## Fix round 1

Input: the TL+PM review `artifacts/reviews/2026-12-30-330-tech_lead_project_manager.md` (commit `1de50f8`).
Its verdict at the code head `0c61097` is PASS-WITH-NITS. The seat killed 19 of 20 mutants. M17 survived.

New code head: `eb12445`. All logs of this round are in `artifacts/reviews/logs-330-fix1/`.

```mermaid
flowchart LR
  R["TL+PM review: PASS-WITH-NITS"] --> F1["TLPM330-1: item 13 moved to #384"]
  R --> F2["TLPM330-2: no action here"]
  R --> F3["TLPM330-3: picker Info line"]
  R --> F4["TLPM330-4: creditFilterValues and a test"]
  R --> F5["TLPM330-5: glossary entry, R4"]
  R --> F6["TLPM330-6: one import path"]
```

| Finding | Status | Change | Test | Code |
|---|---|---|---|---|
| TLPM330-1 | Done, record only | Item 13 has the status `Moved to #384`. Reason R2 names the issue. No code. | none | none |
| TLPM330-2 | No action here | The coordinator posts the reasons for the closed items as a comment on #330 at PR time. | none | none |
| TLPM330-3 | Fixed | A course with no single-course companion gets `corequisiteNote` as its own Info line in the picker selection box. A single-course corequisite keeps its callout and gets no line. A placeholder gets no line, because its corequisite text is its prerequisite text. | `tests/planner-page.test.ts:575` | `components/course-dialogs.tsx:66-67`, `:99` |
| TLPM330-4 | Fixed | `creditFilterValues` in `lib/catalog-view.ts` makes the Credits options. The explorer calls it. | `tests/catalog-view.test.ts:176` | `lib/catalog-view.ts:73-76`, `components/courses-explorer.tsx:140` |
| TLPM330-5 | Fixed | `GLOSSARY.md` has the entry `Placeholder course`, with `_Avoid_: course not in the catalog`. Reason R4 points to the entry. | none (document) | `GLOSSARY.md:32-34` |
| TLPM330-6 | Done | Six files import `isPlaceholderCourse` from `lib/placeholder-course` and `creditLabel` from `lib/course-pages`. The two re-exports are gone. No behavior change. | typecheck, `npm test` | `lib/course-pages.ts`, `components/ui.tsx`, 5 components, `tests/scraper.test.ts` |

### Commits of fix round 1

| Commit | Finding |
|---|---|
| `688372e` | TLPM330-3 |
| `65e8d40` | TLPM330-4 |
| `18d296f` | TLPM330-5 |
| `1f1fda9` | TLPM330-6 |
| `eb12445` | TLPM330-4 (stronger fixture), code head |

Diff from `0c61097` to `eb12445`, without `artifacts/`: 13 files, 67 lines added, 23 lines removed. No new dependency.

### Red and green proof of fix round 1

| Slice | Red | Green |
|---|---|---|
| TLPM330-3 | `red-tlpm330-3.log`: 1 fail. The `any` case gives no line (`any: []`). | `green-tlpm330-3.log`: 2 of 2 picker tests pass |
| TLPM330-4 | `red-tlpm330-4.log`: the test file does not load. `lib/catalog-view` has no export `creditFilterValues`. | `green-tlpm330-4.log`: 7 of 7 pass |

The first TLPM330-4 fixture had a gap. Its variable course had 1 to 4 credits, and CS 5800 also has 4.
Thus a change that drops `maxCredits` passed. `mutant-maxcredits-first-fixture.log` shows this.
Commit `eb12445` changes the variable course to 1 to 3 credits. Now the same change fails.

### Mutants of fix round 1

`mutants-fix1.sh`, `mutants-fix1.log`: 7 mutants, 7 killed.

| Mutant | Test | Result |
|---|---|---|
| M17: the Credits options keep the placeholder 0 | `tests/catalog-view.test.ts`, "TLPM330-4" | killed, 1 fail |
| The Credits options drop the highest value of a variable course | `tests/catalog-view.test.ts`, "TLPM330-4" | killed, 1 fail |
| The Credits options are not sorted | `tests/catalog-view.test.ts`, "TLPM330-4" | killed, 1 fail |
| The picker drops the corequisite line | `tests/planner-page.test.ts`, "TLPM330-3" | killed, 1 fail |
| The corequisite line gets the warning icon | `tests/planner-page.test.ts`, "TLPM330-3" | killed, 1 fail |
| A single-course corequisite also gets the line | `tests/planner-page.test.ts`, "TLPM330-3" | killed, 1 fail |
| A placeholder also gets the line (the guard in `corequisiteNote` is gone) | `tests/planner-page.test.ts`, "TLPM330-3" | killed, 1 fail |

### Verify of fix round 1

Head `eb12445`, Node 22.23.5.

| Command | Result | Log |
|---|---|---|
| `npm run typecheck` | exit 0 | `verify-typecheck.log` |
| `npm test` | exit 0, 650 of 650 pass (648 before this round) | `verify-test.log` |
| `npm run build` | exit 0, `Build complete.` | `verify-build.log` |
| Picker live check, Chromium, `vite preview` (workerd) | exit 0, 46 pass, 0 fail, 4 s | `live-picker.log`, `live-preview.log` |

The build output (`dist`, `.vinext`, `.next`, `.cloudflare`, `next-env.d.ts`, `tsconfig.tsbuildinfo`) was deleted after the live check.
The preview server was stopped. A scan of the log folder found no token, session cookie or cookie header.

### Picker live check

Command: `node artifacts/reviews/logs-330-fix1/live-picker.cjs http://127.0.0.1:8894`. It runs at 1280x800 and 390x844.
No committed catalog has a corequisite of more than one course.
Thus the script changes the catalog response in the browser: CY 5065 gets the corequisite "CY 5001 or CY 6740". The server data does not change.

| Selected course | Lines in the selection box | Status region line |
|---|---|---|
| CY 5065 (changed corequisite) | Info icon, `Corequisite checked separately: (CY 5001 OR CY 6740).` | warning triangle, `Prerequisite not met: CY 5010 (minimum grade C-).` and the tail, as in round 0 |
| CY 5200 | none | Info icon, `Prerequisite could not be verified:` and the rule, as in round 0 |
| CIS 200M (placeholder) | warning triangle, `External prerequisite. Not automatically eligible for degree credit.` No corequisite line. | Info icon, as in round 0 |
| CS 5001 (single-course corequisite) | the external line only. The callout `CS 5001 must be taken with CS 5003.` shows. | none |

The script also checks that the new line makes no sideways overflow in the selection box and the dialog body. It checks that the page has no errors.
Screenshots: `live-picker-1280x800.png`, `live-picker-390x844.png`.

### Found during the live check (not in this ticket)

1. At 390x844, with CS 5001 selected, the list of matching courses is 2 px high. The selection box takes the space, so the student cannot see the search results.
   This round adds no line for CS 5001. With the status region hidden, the list is still 2 px. Thus the round 0 status region is not the cause.
   With CY 5065 and its new line, the list is 61 px. The `INFO` lines of `live-picker.log` give the heights.
   It is a candidate for a new issue about the dialog layout.
2. A Playwright `fill` just after the dialog opens can lose its value. Key presses keep the value.
   A probe with key presses lost no value at 0, 200, 500 and 1000 ms after the open. Thus this is a test tool effect, not a product defect, as far as checked.
   The script fills again until the value stays.

### Changes to the sections above

- Front matter: the new field `fix_round_1_code_head_sha`.
- Result table and the line below it: item 13 is `Moved to an owner issue`.
- Change table: the two re-exports have the note "removed in fix round 1".
- Item 13 row: the status `Moved to #384`.
- R2 names #384. R4 points to the new glossary entry.
- Decision 3, known limits 1 and 3: each has a note about this round.

### Files in `logs-330-fix1/`

| File | Content |
|---|---|
| `red-tlpm330-3.log`, `green-tlpm330-3.log` | TLPM330-3 red and green |
| `red-tlpm330-4.log`, `green-tlpm330-4.log` | TLPM330-4 red and green |
| `mutant-maxcredits-first-fixture.log` | The first TLPM330-4 fixture lets a mutant pass. The new fixture kills it. |
| `tlpm330-6-typecheck.log`, `tlpm330-6-tests.log` | Typecheck and the related test files after the import change: exit 0, 87 of 87 pass |
| `mutants-fix1.sh`, `mutants-fix1.log` | 7 mutants, 7 killed |
| `verify-head.txt`, `verify-typecheck.log`, `verify-test.log`, `verify-build.log` | Verify at the head |
| `live-picker.cjs`, `live-picker.log`, `live-preview.log` | Picker live check script, result and preview server output |
| `live-picker-1280x800.png`, `live-picker-390x844.png` | The picker with CY 5065 and its new line |

## Fix round 2

Input: the UA review `artifacts/reviews/2026-12-30-330-user_advocate.md` (commit `41d2667`).
Its verdict at the code head `eb12445` is PASS-WITH-NITS, after a live walk.

New code head: `561dea9`. All logs of this round are in `artifacts/reviews/logs-330-fix2/`.

```mermaid
flowchart LR
  R["UA review: PASS-WITH-NITS"] --> F1["UA330-1: plan card says Unknown credits"]
  F1 --> P["Pin: planned credits of a variable course"]
  F1 --> C["Phone layout: credit text spans the title column"]
  R --> F2["UA330-2: mixed rail h2 names both kinds of issue"]
  R --> N["UA330-3, UA330-4, total-credits note: not in this round"]
```

| Finding | Status | Change | Test | Code |
|---|---|---|---|---|
| UA330-1 (low) | Fixed | The plan card of a placeholder (GE 1111) and of a code not in the catalog (ZZ 9999) now says `Unknown credits`, as the picker selection does. The card adds its credit word (`words.credits`), as for a known course (`5 credits`). | `tests/planner-page.test.ts:454` (:475, :477) | `components/planner-board.tsx:146-147` |
| UA330-1, planned credits | Fixed, test only | The plan card keeps the planned credits of a variable course: `3 credits` for DS 7995 (1 to 4 credits). Thus the card does not call `creditLabel`, because that gives the range. Before this pin, a mutant that shows the catalog credits passed all 650 tests. | `tests/planner-page.test.ts:481` | `components/planner-board.tsx:147` |
| UA330-1, phone layout | Fixed | Found during the live check of this round. Up to 620 px the credit text was in grid column 3, with the status pill. `Unknown credits` is wider than the `Planned` and `Needs review` pills, so column 3 got wider and the title column narrower. At 390 px the ZZ 9999 title went from 96 px to 60 px, and a long code such as `EECE 2150` broke into two lines. Now the credit text spans columns 2 and 3 and sits at the end of the row. | `tests/planner-page.test.ts:484` | `app/globals.css:962-963` |
| UA330-2 (low, nit) | Fixed | The kicker of a mixed plan stays `What needs attention?`. The h2 under it now reads `Plan checks to resolve or review.`, so the rail says "attention" one time. A plan with one kind of issue keeps `Plan checks that need attention.`. The app already uses the two words: `resolve the plan check issues`, `Review plan checks` and `What needs review?`. | `tests/planner-page.test.ts:512` (:539, :547, :550), `:394` (:405-406), `:79` (:96) | `components/planner-board.tsx:246-251`, `:255` |
| UA330-3, UA330-4, total-credits note | Not in this round | The coordinator files issues for these items. This round does not change them. | none | none |

The phone layout change is in its own commit, `561dea9`. You can revert it alone. Then `Unknown credits` makes the title narrower on phones again.

### Commits of fix round 2

| Commit | Finding |
|---|---|
| `d835536` | UA330-1, the card text |
| `329f0cb` | UA330-2 |
| `8ce43b8` | UA330-1, the planned credits pin (test only) |
| `561dea9` | UA330-1, the phone layout, code head |

Diff from `eb12445` to `561dea9`, without `artifacts/`: 3 files, 39 lines added, 11 lines removed. No new dependency.

### Red and green proof of fix round 2

| Slice | Red | Green |
|---|---|---|
| UA330-1, card text | `red-ua330-1.log`: 1 fail. The card gives `Unknown`, and the test wants `Unknown credits`. | `green-ua330-1.log`: 2 of 2 pass |
| UA330-2 | `red-ua330-2.log`: 3 fail. Only the h2 of the mixed plan differs. | `green-ua330-2.log`: 7 of 7 pass, with the 4 focus tests of `tests/set-target-focus.test.ts` |
| UA330-1, planned credits | Test only. `mutant-planned-credits-before-pin.log`: with the test file before the pin, the mutant passes all 650 tests. | `green-ua330-1-planned-credits.log`: the pin passes. The same mutant then fails with `1 credits`, want `3 credits`. |
| UA330-1, phone layout | `red-ua330-1-phone-column.log`: 1 fail. The phone rule puts the credit text in column 3. | `green-ua330-1-phone-column.log`: 5 of 5 pass, with the tests of `tests/css-clips.test.ts` |

### Mutants of fix round 2

`mutants-fix2.sh`, `mutants-fix2.log`: 9 mutants at `561dea9`, 9 killed.

| Mutant | Test | Result |
|---|---|---|
| The plan card drops the credit word for a placeholder (the old code) | "unknown credits on the plan card" | killed, 1 fail |
| The plan card shows the placeholder 0 credits | same | killed, 1 fail |
| The plan card shows the lowest catalog credits of a variable course | same | killed, 1 fail |
| The mixed h2 keeps the old text | the 3 rail heading tests | killed, 3 fail |
| Every h2 names the two kinds of issue | same | killed, 2 fail |
| A review-only plan counts as mixed | same | killed, 2 fail |
| An unmet-only plan counts as mixed | same | killed, 1 fail |
| The phone credit text goes back to the pill column | "credit text of a plan card does not make" | killed, 1 fail |
| The phone credit text spans the two columns but sits at their start | same | killed, 1 fail |

### Verify of fix round 2

Head `561dea9`, Node 22.23.5.

| Command | Result | Log |
|---|---|---|
| `npm run typecheck` | exit 0 | `verify-typecheck.log` |
| `npm test` | exit 0, 651 of 651 pass (650 before this round) | `verify-test.log` |
| `npm run build` | exit 0, `Build complete.` | `verify-build.log` |
| Live check, Chromium, `vite preview` (workerd) | 3 runs, each exit 0, 60 pass, 0 fail | `live-ua330.log`, `live-preview.log` |

The live check ran on a second build of the same head. The build output was deleted after the live check.
The preview server was stopped. A scan of the log folder found no token, session cookie or cookie header.

### Live check of fix round 2

Command: `node artifacts/reviews/logs-330-fix2/live-ua330.cjs http://127.0.0.1:8894`. It runs at 390x844 and 1280x800.
The script puts the plan in the browser storage on `robots.txt`. Then it opens the planner and waits for the exact cards.

| Check | 390x844 | 1280x800 |
|---|---|---|
| GE 1111 and ZZ 9999 cards | `Unknown credits` | `Unknown credits` |
| EECE 2150 and DS 7995 cards | `5 credits`, `3 credits` | same |
| Credit text inside its card, no overlap with other parts | pass | pass |
| Title width, the same as with the old text `Unknown` | GE 1111 66.9 px, ZZ 9999 96.3 px | GE 1111 82.9 px, ZZ 9999 112.3 px |
| Long code `EECE 2150` in an `Unknown credits` card | 1 line | 1 line |
| Side scroll of the page | none | none |
| Mixed rail (CY 5200 unverified, CY 5065 unmet) | `What needs attention?`, h2 `Plan checks to resolve or review.`, hidden count `2 issues.` | same |
| Review-only rail (CY 5200) | `What needs review?`, h2 `Plan checks that need attention.`, hidden count `1 issue.` | same |
| Unmet-only rail (CY 5065) | `Why is this blocked?`, h2 `Plan checks that need attention.`, hidden count `1 issue.` | same |
| `Review plan checks` on the mixed plan | focus on the h2 | same |
| Accessibility tree, mixed plan | `heading "Plan checks to resolve or review. 2 issues." [level=2]` | same |
| Page errors and console errors | none | none |

Screenshots: `live-ua330-1-card-390x844.png`, `live-ua330-1-card-1280x800.png`, `live-ua330-2-rail-390x844.png`, `live-ua330-2-rail-1280x800.png`.

The script measures the credit text with a DOM range, not only the box of its grid cell.
At 1280x800 the GE 1111 text is 95.5 px wide, and its grid cell is 82.9 px wide. The text runs 12.6 px into the empty cell at its right.
It ends 91.5 px from the right edge of the card and overlaps no other part. At 390x844 the text and its box have the same width.

Two script problems were found and fixed during the round:

1. Storage race. The first script version put the plan in the storage while a planner page was open.
   An open planner saves its own plan after hydration (`components/app-provider.tsx:394`). That save replaced the plan of the next case.
   `live-ua330-storage-race.log` shows 46 pass, 2 fail: the 1280x800 review-only case showed the mixed plan. The script now uses `robots.txt`.
2. Box measure. The first three runs at `561dea9` measured the box of the credit text, not the text. They also gave 60 pass, 0 fail.
   Above 620 px that box is the grid cell, and the text can be wider than the cell. `live-ua330.log` has the three new runs with the text measure.

### Layout measures

`measure-card.cjs` and `measure-code-wrap.cjs` measure the plan cards. For a what-if, they put the old text `Unknown` or a long code in a card. Then they put the real text back.

| Card | Before the CSS change (`8ce43b8`) | After the CSS change (`561dea9`) |
|---|---|---|
| GE 1111 at 390x844 (`Needs review` pill) | title 60 px, with `Unknown` 67 px | title 67 px with both texts |
| ZZ 9999 at 390x844 (`Planned` pill) | title 60 px, with `Unknown` 96 px | title 96 px with both texts |
| `EECE 2150` in the ZZ 9999 title, at 390x844 and 620x900 | 2 lines, with `Unknown` 1 line | 1 line with both texts |
| All four cards at 1280x800 | titles: GE 1111 83 px, ZZ 9999 112 px, EECE 2150 83 px, DS 7995 56 px | no change |

Logs: `measure-card-before-css.log`, `measure-card.log`, `measure-code-wrap-before-css.log`, `measure-code-wrap.log`.
The `its left edge shows` field of `measure-card.log` uses `elementFromPoint`. It is not reliable for a card outside the viewport, so this record does not use it.

The live check with the new checks on the `8ce43b8` build gives 59 pass, 5 fail (`live-ua330-before-css.log`).
Four fails are the title width and code line checks of GE 1111 and ZZ 9999 at 390x844.
The fifth fail is the code line of DS 7995 at 1280x800. There the credit select of a variable course takes column 3 (116 px).
That CSS and that card text did not change in this branch. Thus the script now checks the code line only in the `Unknown credits` cards.

### Found during the live check (not in this ticket)

1. At 390x844 the `Move to` select of each plan card starts 15 px left of the card and 6 px left of the term column.
   The term column has `overflow-x: hidden`, so the left edge of the select is cut. `found-move-select-390x844.png` shows it.
   The actions row ends at the right (`justify-content: flex-end`) and has 44 px touch buttons. This CSS did not change in this branch.
2. Above 620 px the credit select of a variable course sits in grid column 3 (116 px). The title of that card is then 56 px wide.
   A code with a four-letter subject and four digits can break into two lines. No variable course in the current catalogs has a four-letter subject.

Both are candidates for new issues. This round does not change them.

### Known limits of fix round 2

1. Above 620 px the text `Unknown credits` can be wider than its grid cell (see the live check). It stays inside the card. A placeholder has no credit select, so nothing else uses the cell at its right.
2. On a phone the credit text of each card now ends at the right edge of the row. Before this round it started at the left edge of the pill column.
3. The plan card does not call `creditLabel`. It builds the same words from the planned credits. The test at `tests/planner-page.test.ts:475` pins the card text and the picker text, so a change to one of them fails the test.
4. The live check ran in Chromium only (reason R6).
5. No build of master was measured. The claims about older behavior rest on the diff: the select and column rules did not change in this branch.

### Changes to the sections above

- Front matter: the new field `fix_round_2_code_head_sha`.
- Result: a line that points to this section.
- Item 1 (PM326-1): the h2 of a mixed plan.
- Item 6 (TL326-4): the claim "on every surface" was not true for the plan card until this round. The row now says so.
- UA337-3 row: the text of a mixed plan.
- Live check, part A and part B: a note on the h2 of a mixed plan.

### Files in `logs-330-fix2/`

| File | Content |
|---|---|
| `red-ua330-1.log`, `green-ua330-1.log` | UA330-1 card text, red and green |
| `red-ua330-2.log`, `green-ua330-2.log` | UA330-2, red and green |
| `mutant-planned-credits-before-pin.log` | The planned credits mutant passes all 650 tests before the pin |
| `green-ua330-1-planned-credits.log` | The pin passes. The same mutant then fails. |
| `red-ua330-1-phone-column.log`, `green-ua330-1-phone-column.log` | UA330-1 phone layout, red and green |
| `mutants-fix2.sh`, `mutants-fix2.log` | 9 mutants, 9 killed |
| `verify-head.txt`, `verify-typecheck.log`, `verify-test.log`, `verify-build.log` | Verify at the head |
| `live-ua330.cjs`, `live-ua330.log`, `live-preview.log` | Live check script, result of 3 runs and preview server output |
| `live-ua330-before-css.log` | The live check with the new checks on the `8ce43b8` build: 59 pass, 5 fail |
| `live-ua330-storage-race.log` | The first script version: 46 pass, 2 fail from the storage race |
| `live-ua330-1-card-390x844.png`, `live-ua330-1-card-1280x800.png` | The GE 1111 plan card |
| `live-ua330-2-rail-390x844.png`, `live-ua330-2-rail-1280x800.png` | The rail of the mixed plan |
| `measure-card.cjs`, `measure-card-before-css.log`, `measure-card.log` | Plan card widths before and after the CSS change |
| `measure-code-wrap.cjs`, `measure-code-wrap-before-css.log`, `measure-code-wrap.log` | Line count of a long code before and after the CSS change |
| `found-move-select-390x844.png` | The cut `Move to` select at 390x844 (not in this ticket) |
