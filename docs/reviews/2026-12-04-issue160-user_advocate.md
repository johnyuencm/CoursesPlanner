---
reviewed_head_sha: 281008fd7c56b1e00d6ddd51c505f15fca18a078
base: fa449d5
issue: 160
seat: user_advocate
round: 1
date: 2026-12-04
verdict: PASS
---

# Issue 160 review: user_advocate, round 1

Verdict: **PASS**. No high finding. No medium finding. Four low findings.
One low finding (L1) comes from this diff. The data issue #165 causes it, and only EECE 2150 has it.
The other three are older than #160.

## Student job

The student must see why a course is blocked and what to take next.

```mermaid
flowchart LR
  A[Add course dialog<br/>flat rule] --> P[Plan issue<br/>headline: flat rule.]
  P -->|earlier term exists| S[Suggested: add X to term<br/>Apply]
  P -->|first term, or no addable course| V[View X buttons<br/>one per alternative]
  P --> D[Course drawer<br/>flat rule + ANY/ALL tree]
  D --> G[Graph<br/>catalog rule: flat label]
```

## Live walk

Server: `vite dev --port 3161` (vinext, the `dev:vinext` script on another port) in worktree `.worktrees/ua160` at `281008f`.
Driver: Playwright Chromium 1.63, 390 px and 1280 px. I stopped the server after the walk.
Each case: a new browser context, add the course with the Add course dialog, then read the issue rail, the plan card, the course drawer and the graph.

| Surface | CY 5200 (Map, cybersecurity-ms) | DADS 7305 (Audit, mscs-sea) | EECE 2150 (Map, data-science-ms-ptl) |
|---|---|---|---|
| Add course dialog | flat OR, 5 alternatives, one sentence | flat OR, 13 alternatives, one sentence | two-level AND/OR, one sentence, 5 copies of the #165 leftover |
| Plan issue (rail) | `Prerequisite could not be verified: (CS 2550 (minimum grade D-) OR ... OR unverified requirement: graduate program admission).` 209 chars | `Prerequisite not met: (CS 5100 (minimum grade C) OR ... OR IE 7615 (minimum grade C)).` 402 chars | `Prerequisite not met: ((GE 1111 ... ) AND ... AND unverified requirement: with a minimum grade of D-).` 662 chars |
| Buttons, course in first term | View x4 | View x13 | View x9 |
| Buttons, course in second term | `Suggested: add CY 5010 to Fall 2026.` Apply, View dependency | `Suggested: add CS 5100 to Fall 2026.` Apply, View dependency | View x9 (no addable alternative) |
| After Apply | issue list empty | issue list empty | n/a |
| Course drawer | same flat sentence, code links, unverified note one time | same flat sentence, plus `ANY of the following (OR)` tree | same flat sentence, plus 5 identical notes (#165) |
| Graph `catalog rule:` | same flat label | same flat label | `Not in this catalog. Named as a prerequisite by EECE 3468.` (finding L2) |
| Horizontal page scroll at 390 px | no | no | no |
| Page errors | 0 | 0 | 0 |

The texts are the same at 390 px and 1280 px.
At 390 px the EECE 2150 issue is about 13 lines. The DADS 7305 issue is about 9 lines. Both wrap, and nothing is cut.
The 390 px issue rail heights are 1564, 1796 and 1835 px, because the rail sits above the next-courses list.

## Before and after (same data, `getEligibility` at base and head)

| Course, history | Base reason chars | Head reason chars |
|---|---:|---:|
| CY 5200, none | 812 | 209 |
| DADS 7305, none | 3650 | 416 |
| EECE 2150, none | 4349 | 656 |
| EECE 2150, GE 1111 + MATH 2341 + PHYS 1175 | 2938 | 947 |
| EECE 2150, also EECE 2140 | 2887 | 896 |

No page reads worse than before. Every text is shorter. Each text states the rule one time.

## Questions from the dispatch

1. **Is the flat text readable and actionable?** Yes for CY 5200 and DADS 7305. A student reads one list and sees "OR". The planner gives one next step ("Suggested: add X ... Apply") when an earlier term exists. Apply cleared the issue live on both.
2. **Does the student still know which option is closest when an OR is unmet?** In current data, all unmet OR alternatives are single courses or an unverified text, except EECE 2150. No single-course alternative is closer than another, so the base "Missing X. Missing Y." text gave no more help. The Suggested fix prefers a course that the program can add (CY 5010 for CY 5200). The one loss is L1 (EECE 2150).
3. **Are "View X" buttons enough?** Enough to act, but not to choose. Thirteen same-weight buttons for DADS 7305 do not say which one to take. The Suggested fix covers this when it shows. In the first term it does not show (older, finding L4).
4. **Is 662 chars acceptable?** Yes, for now. About 275 of the 662 chars are the five #165 leftovers. Without them the text is about 380 chars, near DADS 7305. A disclosure would only hide bad data.

## Findings

| # | Sev | Finding | Evidence |
|---|---|---|---|
| L1 | low | An AND alternative that is partly met shows only the OR label, with no reason. EECE 2150 with MATH 2341 completed says `Requires one of the alternatives in ((MATH 2341 ... AND unverified requirement: with a minimum grade of D-) OR (MATH 315M ...))`. The student can read this as "MATH 2341 does not count". Base said `Could not verify unverified requirement: with a minimum grade of D-` inside 2938 chars of noise. Scan: EECE 2150 is the only course in 5 catalogs with an AND inside an OR. Its AND parts are only the #165 leftover. #165 removes the case. | `lib/validation.ts:119-120`; tsx compare in this review |
| L2 | low, older | The graph says EECE 2150 is `Not in this catalog`, but the planner and drawer show its full rule, and the graph draws an `EECE 2140 → EECE 2150` AND line. The two surfaces disagree for an external course that has rule data. Not changed by this diff. | `components/course-graph.tsx:130-133` |
| L3 | low, older | The plan card says `Prerequisites not met.` and the pill says `Prereq unmet` for CY 5200. The rail issue says `Prerequisite could not be verified` (warning). | `components/planner-board.tsx:124,129` |
| L4 | low, older | In the first term, no Suggested fix shows. The student gets 13 same-weight `View X` buttons for DADS 7305 and no hint which to take. Also `(minimum grade C)` repeats 13 times (234 of 416 chars). | `lib/plan.ts:483-484`; live walk |

## Interaction design (Shneiderman, copy-only change)

| Rule | Note |
|---|---|
| Consistency | Improved. Dialog, issue, drawer and graph now use one flat label. L2 and L3 are older gaps. |
| Shortcuts | Not changed. Apply is a one-click fix. |
| Informative feedback | Improved. The rule shows one time. L1 is a small loss in one course. |
| Closure | Apply removes the issue, and the count goes to "No blocking issues". |
| Simple error handling | Not changed. The text says what is missing. The Suggested fix says what to do when it shows. |
| Easy reversal | Not changed. Apply has no Undo button. The Remove button on each course still works. |
| Internal locus of control | Not changed. Apply is optional. "You can still add this course" stays. |
| Short-term memory load | Much better: 4349 to 656 chars for EECE 2150, 3650 to 416 for DADS 7305. |
| Clarity, hierarchy, accessibility | Text only. Headline stays bold, severity icon stays. No new color-only meaning. No horizontal scroll at 390 px. |

## UX mechanics (designing-ux-mechanics)

`stress-walk.mjs` against the live dev server. Config: home = Map planner `cybersecurity-ms-429a5fa183/planner`, screen = Add course dialog with CY 5200 selected.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Add course dialog (Map, CY 5200 selected) | PASS | 0 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

2 PASS, 0 FAIL.

Manual checklist items (L2-L4, D2, D4, D5, A3-A6, M2-M5, N4-N6): **NOT TESTED**. Reason: the diff changes only requirement text in `lib/validation.ts`, `lib/requirement-logic.ts` and one graph label. It does not change navigation, layers, loading, sending, undo or failure states. N3, D1 and A2 are not affected for the same reason.

## Not done

- Path "why" texts (`components/target-path.tsx`): not walked live. They use the same `getEligibility` reasons that I checked in the dialog and drawer.
- Production build (`npm run build` and `npm start`): not run. The walk used vinext dev, the production renderer stack.
