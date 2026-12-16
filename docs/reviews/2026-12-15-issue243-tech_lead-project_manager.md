---
ticket: "johnyuencm/CoursesPlanner#243"
seats: [tech_lead, project_manager]
base_sha: 3420ed924d08681c44dc41ff9bb2f1d559bbbece
reviewed_head_sha: 3a132a11f875ea899014659e19504ec665d7d4bb
date: 2026-12-15
verdict: PASS-WITH-NITS
---

# #243 review: tech_lead and project_manager (combined seat)

## Verdict

PASS-WITH-NITS. The fix is correct and the evidence is real. No high finding.
One medium finding is about the done-state of L2, not about the code.

```mermaid
flowchart LR
  A["button: Set as target"] -- Enter --> B["same button: Current target<br/>aria-disabled=true, no onClick"]
  B --> C["focus stays on the button"]
  C -- Tab --> D["next card"]
  B --> E["width kept by hidden ::after label"]
```

## What I checked

| Check | Result |
|---|---|
| `git diff 3420ed9..3a132a1` | 6 files: `components/target-path.tsx`, `app/globals.css`, 1 new test, 3 records |
| `npm test` (head) | 452 pass, 0 fail |
| `npm run typecheck` (head) | clean |
| Live proof on head, port 3343 | 345 PASS, 0 FAIL (exit 0). Same as the record. |
| Chrome AX tree (CDP `Accessibility.getFullAXTree`), 1280 px, after a press | 1 button `"Current target"` with `disabled`, 17 buttons `"Set as target"`. The hidden `::after` text is not in any name. |
| `textContent` and `innerText` of the pressed button | Both `"Current target"`. No leak of `data-other`. |
| Enter, then Space, on "Current target" | Target stays `CS 5010`. Focus stays on the button. Nothing happens. |
| Other callers of `SetAsTargetButton` | `components/course-card.tsx:82` (compact), `components/course-dialogs.tsx:47` (dialog footer), `components/course-graph.tsx:988` (Explore inspector). I opened the dialog and the inspector live. Both show a transparent "Current target" button with `aria-disabled="true"`, no border, no background. |
| CSS specificity | `.target-button[aria-disabled="true"]:hover` (0,3,0) comes after `.button-secondary:hover:not(:disabled)` (0,3,0), so it wins. `.text-button:hover` (0,2,0) loses. Correct. |

## Mutants

| Mutant | Unit test | Live proof |
|---|---|---|
| A. Current state returns the old `<span className="status-label">` (base shape) | FAIL: `focus stays on the card, not on BODY` | not run (same shape as base: record shows base 120 FAIL) |
| B. Keep the button, drop `aria-disabled` | FAIL | not run |
| C. Add `disabled={current}` next to `aria-disabled` | **PASS (not caught)** | FAIL in 30 of 30 runs: focus goes to BODY |
| D. Keep a click handler on the current state (`setCourseTargetCode(null)`) | **PASS (not caught)** | not caught: the proof never presses "Current target" |
| E. Drop `justify-content: flex-start` on `.course-card-footer` | no CSS unit test | FAIL in 30 of 30 runs: "packs its controls one gap apart" |

C and E ran together in one build: 285 PASS, 60 FAIL. Each mutant failed its own check in all 30 runs.

## Findings

### Medium

**PM-M1. L2 has no tracking issue.** `docs/reviews/2026-12-15-issue243-verification.md:214-217`.
The record puts L2 out of scope. No open issue holds it (I listed the latest 15 issues).
If the PR closes #243, L2 is lost.
Fix: open a follow-up issue for L2 (3 narrow columns, 1181 to about 1358 px). Link it in the record and in the PR body.

### Low

**TL-L1. The unit test does not catch a `disabled` button.** `tests/set-target-focus.test.ts:46`.
`tests/fake-dom.ts` keeps focus on a disabled element, but Chromium moves focus to BODY. Mutant C passes the unit test.
Only the live proof catches it, and the proof is not in `npm test`.
Fix: also assert `control.hasAttribute("disabled") === false` in the unit test.

**TL-L2. No check presses "Current target" a second time.** `tests/set-target-focus.test.ts:38`, `components/target-path.tsx:355-356`.
Mutant D (a handler that clears the target) passes the unit test and the proof. The head is correct: my live check shows Enter and Space do nothing.
Fix: in the unit test, click the control again and assert it still says "Current target" with `aria-disabled="true"`.

**TL-L3. The Explore inspector now centers "Current target".** `components/course-graph.tsx:988`, `app/globals.css:169,790`.
`.inspector-actions` is a grid, so the button is 286 px wide at 1280 px. `.button` has `justify-content: center`.
On the base, the span showed the text at the left. The dialog footer looks correct.
The record "Limits" names only the card footer changes, and the proof covers only `/courses`.
Fix: add one line to the record "Limits" for the dialog and the inspector. Optional: keep the text at the left in the inspector.

## Acceptance (project_manager)

| Item | Status | Evidence |
|---|---|---|
| M1: focus after "Set as target" | Done | One `<button>` in both states (`components/target-path.tsx:351-364`). Unit test fails on the base shape (mutant A). Live proof: focus stays and the next Tab goes to the next card. |
| L1: wrapped footer reads left to right | Done | `app/globals.css:294`. Proof check fails without it (mutant E). |
| L3: no reflow after the press | Done | Label stack at `app/globals.css:191-196`. Proof check "keeps each target control width and each card height" passes in 30 of 30 runs. |
| L4: proof covers all 5 footer states | Done | `docs/reviews/2026-12-15-issue243-live-proof.cjs` seeds Completed, Waived, In your plan, Add to Plan, Current target. I ran it: 345 PASS. |
| L5: record text | Done | `docs/reviews/2026-12-15-issue235-verification.md` "Limits" now gives the base numbers and a correction line. |
| L2: 3-column card | Out of scope, stated | Not tracked (PM-M1). |

Honest done-state: the record claims match what I ran (452 tests, 345/0 proof, base test fails).
I did not rerun the base proof (225/120). I did not use a real screen reader, Firefox or Safari.
