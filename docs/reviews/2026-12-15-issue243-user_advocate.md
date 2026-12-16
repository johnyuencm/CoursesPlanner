---
ticket: "johnyuencm/CoursesPlanner#243"
seat: user_advocate
base_sha: 3420ed924d08681c44dc41ff9bb2f1d559bbbece
reviewed_head_sha: 2a2fed94795937091f57bcc03c9c40eaa312eee7
date: 2026-12-15
verdict: PASS-WITH-NITS
---

# #243 review: user advocate

## Verdict

PASS-WITH-NITS. The change does the job for the student. No high or medium finding.

- A keyboard student keeps their place after "Set as target". On base, focus goes to BODY. In the course dialog, focus on base even leaves the dialog.
- The button keeps one width (101 px) in both states. The card does not move after the press.
- Wrapped footers now read left to right.
- Two low findings are about what the student hears and where they change the target later. Both are older than #243.

```mermaid
flowchart LR
  A["Card: Set as target"] -- "Enter / click / tap" --> B["Same button: Current target<br/>green text, aria-disabled"]
  B -- "Enter or Space again" --> B
  B -- Tab --> C["Next card title"]
  B -- "Shift+Tab" --> D["Add to Plan, same card"]
  B -. "change target later" .-> E["Top bar: My Target field"]
  B -. "clear target" .-> F["Clear target on /planner and /explore"]
```

## How I walked it

- Runtime: `npm run build`, then `npx wrangler dev --config dist/server/wrangler.json --port 3443`. Base 3420ed9 ran on port 3444 from a temporary worktree (removed after).
- Script: `docs/reviews/2026-12-15-issue243-ux-walk.cjs` (Playwright, Chromium). It prints what a student sees, and the Chrome accessibility node of the focused element (CDP `Accessibility.getPartialAXTree`).
- I did not use a real screen reader (NVDA, VoiceOver). The "heard" column is the Chrome accessibility tree, not speech.

## Live results

### A. Keyboard only, /courses, 1280 px

| Step | Head 2a2fed9 | Base 3420ed9 |
|---|---|---|
| Tabs from the top to the first "Set as target" | 41 (card CS 5010) | 41 |
| After Enter: focus | BUTTON "Current target", focus ring 2 px solid, in card CS 5010 | BODY, no focus ring |
| After Enter: accessibility node | `button "Current target" disabled=true focused=true` | no focused node |
| Top bar "My Target" | CS 5010 | CS 5010 |
| Live region text | "96 courses" (no target message) | same |
| Enter and Space again | nothing happens, target stays CS 5010 | n/a |
| Next Tab | CS 5011 title button (next card) | CS 5011 title button |
| Shift+Tab | back to "Current target" | "Add to Plan" of CS 5010 |
| Cursor on "Current target" | default | n/a (span) |

### B. Course dialog, 1280 px, keyboard

| Step | Head | Base |
|---|---|---|
| Tabs inside the dialog to "Set as target" | 11 | 11 |
| After Enter: focus | "Current target", inside the dialog | BODY, outside the dialog |
| Escape | dialog closes, focus returns to the CS 5010 title button | same |
| Card behind the dialog | "Details Add to Plan Current target" | same |

### C. Explore inspector, 1280 px, keyboard

Head: after Enter, focus stays on `button "Current target" disabled=true`. One "Clear target" button shows in the path card. No page errors.

### D. Change the target later

| Width | "My Target" field in top bar | Type "CS 5800" + Enter | "Clear target" on /planner | on /explore |
|---|---|---|---|---|
| 390 | visible, 67 px wide | stored CS 5800 | visible | visible |
| 1280 | visible, 140 px wide | stored CS 5800 | visible | visible |
| 1440 | visible, 140 px wide | stored CS 5800 | visible | visible |

### E. Mouse and touch (second card)

| Width | Input | Width before / after | Height | Footer rows | Focus ring after press | Contrast of "Current target" |
|---|---|---|---|---|---|---|
| 390 | mouse | 101 / 101 px | 44 px | 1 | no | 5.56:1 |
| 390 | touch | 101 / 101 px | 44 px | 1 | no | 5.56:1 |
| 1280 | mouse | 101 / 101 px | 24 px | 3 | no | 5.56:1 |
| 1280 | touch | 101 / 101 px | 44 px | 3 | no | 5.56:1 |
| 1440 | mouse | 101 / 101 px | 24 px | 2 | no | 5.56:1 |
| 1440 | touch | 101 / 101 px | 44 px | 2 | no | 5.56:1 |

Footer positions after a press (left, top in px, from the footer box):

| | 1280 px | 1440 px |
|---|---|---|
| Base | Details 0,9 / Add to Plan 0,48 / Current target 0,88 | Details 0,9, Add to Plan **114**,9 / Current target 0,48 |
| Head | Details 0,9 / Add to Plan 0,48 / Current target 0,88 | Details 0,9, Add to Plan **66**,9 / Current target 0,48 |

At 1440 px, head puts "Add to Plan" next to "Details". The eye goes left to right, then down. The row count is the same as base. The 3-row footer at 1280 px is the same as base. Issue #246 tracks it (L2).

## Stress walk (designing-ux-mechanics)

Config: home `/courses` (ready `.course-card-footer`); screen 1 opens the course dialog and presses `.modal-footer .target-button`; screen 2 opens Explore from a card and presses `.inspector-actions .target-button`.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Course dialog after Set as target | PASS | 0 press(es) |
| N2 | Back (system) reaches home within 2 presses | Explore inspector after Set as target | PASS | 1 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

3 PASS, 0 FAIL.

### Manual checklist

| # | Result | Note |
|---|---|---|
| N1 | PASS | Back from Explore returns to /courses. |
| N2 | PASS | See table. |
| N3 | NOT TESTED | No form submit in this change. |
| N4-N6 | NOT TESTED | No navigation change in this change. |
| L1 | PASS | One dialog at most. |
| L2 | PASS | Escape closes the dialog. Not changed by #243. |
| L3 | PASS | Focus stays in the dialog after the press (base: it left the dialog). Escape returns focus to the title button. |
| L4 | PASS | No confirm dialog. Setting a target is cheap and replaceable. |
| D1-D5 | NOT TESTED | No data loading in this change. The catalog is static. |
| A1 | PASS | The label changes in the same frame (300 ms wait showed the new state; no network). |
| A2 | PASS | Enter and Space again on "Current target" do nothing. A second tap is a no-op. |
| A3-A5 | NOT TESTED | Local state only, no send. |
| A6 | PASS | Cheap action, a single press is correct. |
| M1 | PASS | The card height and button width do not change after the press. |
| M2-M5 | NOT TESTED | No motion in this change. |

## Shneiderman rules

| Rule | Note |
|---|---|
| Consistency | One component in 3 places (card, dialog, inspector). All 3 keep focus and show the same green "Current target". PASS. |
| Shortcuts | Enter and Space work. The "My Target" field also takes a typed code. PASS. |
| Informative feedback | Sighted: the label turns green "Current target" and the top bar updates. Screen reader: the focused name changes. No live message (UA-L2). |
| Closure | The press ends in a clear state. PASS. |
| Simple error handling | A second press is a no-op, not an error. PASS. |
| Easy reversal | Not on the card. "My Target" field and "Clear target" exist (UA-L1). |
| Internal locus of control | Focus stays where the student put it. PASS. This is the main gain. |
| Short-term memory | The student does not need to find their place again. PASS. |
| Clarity, hierarchy | The left-packed footer reads well. "Current target" looks like a status, not a button. PASS. |
| Accessibility | Contrast 5.56:1. Focus ring on keyboard focus only. State has text and an icon, not color only. Target size 24 px (mouse) and 44 px (touch). PASS. |

## Findings

### Low

**UA-L1. The card does not tell the student how to change the target.** `components/target-path.tsx:350-356`.
- Evidence: after the press, the button is aria-disabled with no hint. The accessibility node is `button "Current target" disabled=true`. NVDA says "unavailable", VoiceOver says "dimmed". A student can read "unavailable" as "this course is not offered".
- The way to change it is the "My Target" field in the top bar, or "Clear target" on /planner and /explore (walk D). The card does not point there.
- Older than #243: on base the card shows a plain span with no hint.
- Fix idea: give the button an `aria-describedby` hint, such as "Change it in My Target at the top". A visible tooltip is optional.

**UA-L2. No spoken confirmation when the target changes.** `components/app-provider.tsx:309-313`.
- Evidence: `setCourseTargetCode` does not call `announce`. The live region text stays "96 courses" after the press (walk A).
- The name of the focused button changes. Chrome sends a name-change event, but some screen readers do not speak it. I did not test a real screen reader.
- Older than #243.
- Fix idea: call the existing `announce` with a short message, such as "CS 5010 is your target." The same message can hold the UA-L1 hint.

## Zero high and medium findings: reason

ack_zero_findings_reason: The live walk on the production runtime shows the keyboard, mouse and touch flows work at 390, 1280 and 1440 px. Focus stays on the button in the card, dialog and inspector. No layout shift. No regression against base. The two low items are older than #243.

## Not checked

- A real screen reader (NVDA, JAWS, VoiceOver). The accessibility tree only.
- Widths other than 390, 1280 and 1440 px. The live proof covers 15 widths.
- Safari and Firefox.
