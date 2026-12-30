---
reviewed_head_sha: eb1244568972c41d107ee932dd7cbe4341ea648f
---

# Review #330: user advocate seat

- Issue: johnyuencm/CoursesPlanner#330. Branch `claude/330-unverified-placeholder-lows`.
- Diff: `dff6587..eb12445` (code head after fix round 1).
- TL+PM gave PASS-WITH-NITS at `0c61097`. Fix round 1 handled TLPM330-1 to TLPM330-6.
- Item 13 is the owner issue #384. This seat does not raise it again.

## Verdict

**PASS-WITH-NITS.**

The student can now tell "blocked", "needs review" and "unknown" apart on each walked surface.
Each cause shows one time per card. The rail heading follows the issue mix. A screen reader hears the count.
No finding is high or medium against the branch. The branch does not make the 2 px picker list worse.

```mermaid
flowchart LR
  P["Student plans CY 5200 + CY 5065"] --> R["Rail: What needs attention? 2 issues"]
  R --> C1["CY 5200 card: Info icon, short cause, advisor step"]
  R --> C2["CY 5065 card: triangle, Prerequisite not met"]
  T["Target CY 5200"] --> PC["Path card: short cause, long rule one time"]
  PC --> ADD["Add CY 5200 to plan"] --> TOAST["Toast: CY 5200 added to your plan"]
  ADD -.-> F["Focus falls to BODY (UA330-3, pre-existing)"]
```

## How the walk ran

| Step | Value |
|---|---|
| Build | `npm run build` in the seat copy, exit 0 (`logs-330-ua/build-branch.log`) |
| Server | `npx vite preview --port 8931 --strictPort` (workerd). Base build on port 8932, run one at a time (two previews collide on inspector port 9229). |
| Browser | Playwright Chromium, preinstalled. deviceScaleFactor 1. 1280x800 and 390x844. Off-origin requests aborted. |
| Data | Plans seeded in `localStorage` (`coursesplanner:v2:<catalog>:plan`, `course-target`), as the implementer live check does. |
| Scripts | `logs-330-ua/ua-walk.cjs`, `ua-explorer.cjs`, `ua-manual.cjs`, `ua-d1-probe.cjs`, `ux-walk.json` |
| Logs | `walk-branch.log`, `walk-base.log`, `walk-explorer.log`, `manual.log`, `d1-probe.log`, `stress-walk/stress-walk.md` |
| Cleanup | Servers stopped by PID. `dist .vinext .next .cloudflare next-env.d.ts` and the base copy deleted. |

## Live walk results

All lines are from `walk-branch.log` unless noted. Screenshot names are in `logs-330-ua/`.

| # | Walk step | Seen | Result | Screenshot |
|---|---|---|---|---|
| 1 | Mixed rail (CY 5200 + CY 5065, Cybersecurity MS) | kicker `What needs attention?`; heading a11y name `Plan checks that need attention. 2 issues.` | OK | `branch-rail-mixed-*-top.png` |
| 2 | Review-only rail (CY 5200) | `What needs review?`; `... 1 issue.` | OK | `branch-rail-review-only-*-top.png` |
| 3 | Blocked rail (CY 5065) | `Why is this blocked?`; `... 1 issue.` | OK | `branch-rail-blocked-*-top.png` |
| 4 | Press `Review plan checks`, 1280x800 | focus `#plan-issue-heading`; count line 73..92 below top bar 65 (mixed: 97..116, page end reached); first issue in view | OK | `branch-rail-*-1280x800-after-press.png` |
| 5 | Press `Review plan checks`, 390x844 | focus on heading; count 186..205 below top bar 179; first issue 271..507 in view | OK | `branch-rail-*-390x844-after-press.png` |
| 6 | Plan card line | CY 5200: Info icon, `Prerequisite could not be verified: graduate program admission. Suggested: confirm it with your advisor.` CY 5065: triangle, `Prerequisite not met.` | OK | `branch-rail-mixed-1280x800-top.png` |
| 7 | GE 1111 path card (Data Science MS PTL) | cause count 1; `GE 1111 is not in this catalog, so the path adds no course.` | OK | `branch-path-GE1111-*.png` |
| 8 | CY 5200 path card | short cause in the why line; long OR rule one time, in the node detail | OK | `branch-path-CY5200-*.png` |
| 9 | Explorer Credits filter | options `Any, 0, 1, 3, 4, 5, Variable` credits; no extra entry from placeholders | OK | `branch-explorer-GE1111-*.png` |
| 10 | Explorer placeholder card | GE 1111 card: `Needs review`, `Not in this catalog`, `Unknown credits` (`walk-explorer.log`) | OK | `branch-explorer-GE1111-card-*.png` |
| 11 | Term total (GE 1111 + CS 6954) | `0 planned credits + unknown`; plan cards `Unknown` and `0 credits` | OK, see UA330-1 | `branch-term-total-*.png` |
| 12 | `Add CY 5200 to plan` | button names the course; toast `CY 5200 added to your plan. Review the plan checks for prerequisites and corequisites.`; card in plan | OK, see UA330-3 | `branch-toast-CY5200-*.png` |
| 13 | Picker CY 5200 / CY 5065 / CIS 200M | lines in `.picker-status [role=status]`; Info icon for review, triangle for unmet; tail `resolve the plan check issues` | OK | `branch-picker-*.png` |
| 14 | Picker status region before a selection | in the page, empty (0 px) | OK | `branch-picker-CS5001-*.png` |
| 15 | No page errors | none logged in any step | OK | - |

## 2 px picker list (CS 5001, 390x844): branch vs master

| Build | List height (content) | Selection box | Modal body (content) |
|---|---|---|---|
| master `dff6587` | **2 px** (119 px) | 259 px | 546 px (554 px) |
| branch `eb12445` | **2 px** (119 px) | 259 px | 546 px (562 px) |
| master, 1280x800 | 121 px | 143 px | 505 px |
| branch, 1280x800 | 121 px | 143 px | 513 px |

The bug is the same on master. The branch does not make the list smaller.
The branch adds 8 px of body content: the empty `.picker-status` box is one more grid row with the 0.5rem gap (`course-dialogs.tsx:100`, `globals.css:402`).
That 8 px does not change the list height. See UA330-4 for the pre-existing defect.
Evidence: `walk-base.log`, `walk-branch.log`, `base-picker-CS5001-390x844.png`, `branch-picker-CS5001-390x844.png`.

## Findings

### UA330-1 (low): the plan card says "Unknown", other surfaces say "Unknown credits"

- Where: `components/planner-board.tsx:146`.
- Walk step 11: plan card credits `["Unknown","0 credits"]`. Explorer card and picker say `Unknown credits` (step 10, 13).
- The record says TL326-4 gives `Unknown credits` "on every surface". The plan card is the surface the student looks at most.
- A bare `Unknown` under a `Not in this catalog` badge can read as "unknown course", not "unknown credits".
- Fix: render `creditLabel(course)` plus the credit word on the plan card, as the explorer does. Add one assertion in `tests/planner-page.test.ts`.

### UA330-2 (low, nit): the mixed rail says "attention" two times

- Where: `components/planner-board.tsx:247` and `:252`.
- Walk step 1: kicker `What needs attention?` above heading `Plan checks that need attention.`
- The two lines repeat one word. The kicker adds no new fact for the mixed case.
- Fix (optional): keep the kicker, and change the heading to `Plan checks to resolve or review.` for the mixed case only. Or keep as is. No user is blocked.

### UA330-3 (low, pre-existing): focus falls to the page after "Add CY 5200 to plan"

- Where: `components/target-path.tsx:166-170`. The form unmounts when `preview.canApply` turns false.
- Walk step 12 and `manual.log`: after the click, `document.activeElement` is `BODY`, at 1280x800 and 390x844.
- A keyboard or screen-reader user loses the place. The toast is a status region, so speech is OK.
- The branch only changes the button text. Master has the same unmount (same code path). Not caused by this branch.
- Fix: after the apply, move focus to the path card heading or the `Open in Plan` link. Track it in a follow-up issue.

### UA330-4 (medium, pre-existing, not caused by the branch): the picker list collapses to 2 px

- Where: `app/globals.css:427` (`.picker-results`), inside the `.picker-body` grid (`:402`) in a scrolling `.modal-body`.
- Walk: 390x844, Cybersecurity MS, search `CS 5001`, select it. The list is 2 px high on master and on the branch.
- The student cannot see or change the search results until the selection is cleared. The search field looks like it found nothing.
- Fix: give `.picker-results` a floor, for example `min-height: 7.5rem` (two rows) or `flex-shrink: 0`. Open a new issue; it is outside #330.

## Stress walk (designing-ux-mechanics)

`node stress-walk.mjs logs-330-ua/ux-walk.json --out logs-330-ua/stress-walk`, branch build, 390x844:

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Add course dialog | PASS | 0 press(es) |
| N2 | Back (system) reaches home within 2 presses | Add course dialog, CY 5200 selected | PASS | 0 press(es) |
| N2 | Back (system) reaches home within 2 presses | Courses explorer | PASS | 1 press(es) |
| D1 | No empty state before the first answer | Plan check rail (catalog) | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Plan check rail (catalog) | PASS | CLS 0.056 |
| D1 | No empty state before the first answer | Courses explorer (catalog) | FAIL | ".empty-state" visible while loading |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Courses explorer (catalog) | PASS | CLS 0.000 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

Notes on the table:

- **D1 Courses explorer FAIL is a false positive of the config.** `d1-probe.log`: the `.empty-state` element is `empty-state loading-state` with text `Loading the course catalog ...`. The app shows a loading state, not an empty state. Manual result: PASS.
- **N2 for the dialog reads 0 presses** because the home selector stays visible under the modal. `manual.log` checks the real behavior: browser back closes the dialog and stays on `/planner`. Manual result: PASS.
- No send API exists (the plan is local). A2 is checked by hand below.

## Checklist (manual items)

| # | Result | Evidence |
|---|---|---|
| N1 | PASS | Back from the explorer returns to the planner (stress walk N2). |
| N2 | PASS | Stress walk and `manual.log`. |
| N3 | PASS | `Add CY 5200 to plan` stays on the planner. No form enters history. |
| N4 | NOT TESTED | No notification or deep link in this change. |
| N5 | NOT TESTED | Not changed by this diff. |
| N6 | PASS | Plan and target restore from `localStorage` after reload (every walk step reloads). |
| L1 | PASS | Stress walk. |
| L2 | PASS | Escape, close button and browser back each close the dialog (`manual.log`). |
| L3 | PASS | Focus goes to `Close dialog` on open, back to `Add course` on close (`manual.log`). |
| L4 | PASS | No new confirm dialog. |
| D1 | PASS | Stress walk plus `d1-probe.log`. |
| D2 | NOT TESTED | Not changed by this diff. |
| D3 | PASS | CLS 0.056 and 0.000. |
| D4 | NOT TESTED | No new error path. |
| D5 | NOT TESTED | Not changed by this diff. |
| A1 | PASS | The add shows the card and the toast in under 500 ms (local action). |
| A2 | PASS | Double click on `Add CY 5200 to plan`: plan has `["CY 5200"]` one time, 1 card, 1 toast (`manual.log`). |
| A3 | NOT TESTED | No network send. |
| A4 | NOT TESTED | No optimistic server call. |
| A5 | NOT TESTED | No network send. |
| A6 | PASS | No costly action added. |
| M1 | PASS | Stress walk. |
| M2 | PASS | The rail count changes in place (walk steps 1 to 3). |
| M3 | NOT TESTED | No new transition. |
| M4 | NOT TESTED | No new animation. |
| M5 | NOT TESTED | Reduced motion was checked by the implementer (`logs-330/live-check.log`), not by this seat. |

No FAIL on N2, N3, L1, D1 or A2.

## Shneiderman rules

| Rule | Note |
|---|---|
| Consistency | One message builder for rail, picker and card. Info icon = review, triangle = unmet, on each surface. Gap: UA330-1. |
| Shortcuts | `Review plan checks` jumps to the rail count line; keyboard focus lands on the heading. |
| Informative feedback | Card names the short cause. Toast names the course. Term total says `+ unknown`. |
| Closure | The toast confirms the add and names the next step (review the plan checks). |
| Simple error handling | Each cause comes with a next step: `confirm it with your advisor`, or a `View <code>` link. |
| Easy reversal | The added course has its remove control on the card. No undo in the toast (pre-existing pattern). |
| Internal locus of control | The picker says `You can still add this course`. The student decides. |
| Short-term memory load | The cause shows one time per card. The long OR rule shows one time. |
| Clarity | Rail heading follows the issue mix. Small nit: UA330-2. |
| Visual hierarchy | Count line, heading and first issue show together after the press, at both sizes. |
| Accessibility | Icons pair with words, so no meaning is by color or icon alone. The heading name has the count. The picker line is in a status region. Gap: UA330-3 (focus after add). |

## Observed, outside the scope of #330

- `Total credits in plan` reads `0` while the plan holds CY 5200 and CY 5065 with issues (`branch-rail-mixed-1280x800-top.png`). `validatePlanV2` counts only valid planned courses (`lib/requirements-v2.ts:534`). The term header counts all of them. This is not changed by the branch. A student can read the two totals as a conflict. Consider a follow-up.

## Not checked

- Firefox and Safari. Only Chromium is installed.
- A real screen reader. The accessible name and status regions were read from the DOM and the a11y tree.
- The Audit tier wording (`Review audit`). The implementer live check covers it.
