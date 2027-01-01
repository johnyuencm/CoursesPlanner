---
reviewed_head_sha: 11653e384ec3fc25918226f440e4842bf3c123da
---

# User advocate review: issue #352, restore panel refusal link and plain format errors

- Seat: user advocate (last phase).
- Range: `d4ba29f7..11653e38`.
- Earlier seat: `artifacts/reviews/2027-01-01-352-tl_pm.md` (PASS-WITH-NITS). This record does not repeat its findings.
- Date: 2027-01-01.

## Verdict

**FAIL.** One medium finding blocks the main job of the ticket. The "Open that program" link has the same color as the text around it and no underline. A sighted student cannot see that it is a link. All other live checks pass.

## Student job

The student picks the wrong backup file. The student must understand what went wrong and get to a place where the restore works.

```mermaid
flowchart LR
  A[Pick file in program B] --> B{File check}
  B -- file of program A, known --> C["Refusal + link 'Open that program'"]
  C -- click or Enter --> D[Planner of program A]
  D -- pick the same file again --> E[Restored, toast with Undo]
  B -- key not in this app --> F["Refusal: this app does not have (key)"]
  B -- format error --> G["Not a plan backup that this app can read. Download a new backup..."]
  B -- larger than 1 MB --> H[Size refusal]
```

## How I tested (live)

- Seat copy at head `11653e3` (product code), `npm run build` exit 0, `npm start` (vite preview, workerd, port 3000).
- Playwright walk: `artifacts/reviews/logs-352-ua/ua-walk.cjs`. Output: `artifacts/reviews/logs-352-ua/ua-walk-output.txt`.
- Author walk `artifacts/issue-352/live-walk.cjs` run again: all 13 checks PASS.
- `designing-ux-mechanics` stress walk: config `logs-352-ua/ux-walk-config.txt` (JSON; pass it to `stress-walk.mjs`), table below and in `logs-352-ua/stress-walk.txt`.
- Phone width 390 px with root font 200%: geometry in `ua-walk-output.txt` section E. I viewed the screenshot in the seat; it is not committed.
- I stopped the server by its process ids after the walk.

## What works (live evidence)

| Step | Result |
|---|---|
| Download backup | File `course-plan-backup.json`. It names `catalogKey` and `edition 2026-2027`. Message: "Backup downloaded. This is separate from the saved-on-this-device status." |
| Wrong program, real downloaded file | Refusal text names the program key, has a link, says the plan is unchanged. |
| Keyboard | Tab from "Restore backup" goes to the link in one press. Enter opens `/<key>/planner`. |
| Screen reader tree | `status` holds text, `link "Open that program"` (`/url: /northeastern/computer-science-mscs-sea-8b0d00dbda/planner`), text. |
| After the link | Correct planner loads. The same file restores. Toast: "Backup restored and saved on this device. Undo". |
| Back button | Back returns to the planner of the first program. |
| Unknown key `nowhere/none` | "This backup is for a program that this app does not have (nowhere/none). Your current plan is unchanged." No link, no "open". |
| Format errors | Version 2, empty file, `[]`, `null`, picture bytes, bad course code: all show the plain text. No field path. Each sentence ends with a period. |
| Larger than 1 MB | "the file is larger than 1 MB." (see TLPM352-6). |
| 390 px, 200% text | No horizontal scroll (`scrollWidth 390`). The long key wraps at the hyphen. Link box 312 x 64 px, so the touch target is large. |
| Text contrast | Muted text `rgb(100,109,123)` on `rgb(244,245,247)`: 4.79:1. Passes WCAG AA for body text. |

## Findings

| Id | Severity | Finding | Evidence |
|---|---|---|---|
| UA352-1 | medium | The "Open that program" link looks like plain text. Its color is the text color and it has no underline. A sighted mouse or touch user does not see a link. Only the cursor change on hover shows it. This fails WCAG 1.4.1 (use of color): here not even color marks the link. The link is the main deliverable of the ticket, so the student value is mostly lost for sighted users. | `ua-walk-output.txt` line "B link style": `underline none`, link color = text color `rgb(100, 109, 123)`. `app/globals.css:73` `a { color: inherit; text-decoration: none; }`. The panel link in `components/plan-backup.tsx` has no class. The seat screenshot at 390 px shows "Open that program" as plain grey text. Other panels mark links (for example `.picker-other a` underline, `app/globals.css:1047`). |
| UA352-2 | low | The format-error step "Download a new backup from the program it belongs to" does not fit all cases. For a damaged file of this program, or a file from a newer app version (`version: 2`), the student is already in the right program. The text suggests a program mismatch that does not exist. | `ua-walk-output.txt` lines "D newer app (version 2)" and "D course code of another school". |
| UA352-3 | low | The unknown-key refusal gives no recovery step. The student learns what is wrong but not what to do next (for example, choose another file). Shneiderman rule "simple error handling" is only half met. | `ua-walk-output.txt` line "D unknown program". |
| UA352-4 | low | The refusal names the program only by its route key, for example `northeastern/cybersecurity-ms-429a5fa183`. The hash part is a code word for the student. The program name shows after the link opens, so the student can still check. | `ua-walk-output.txt` line "B wrong program: text". |
| UA352-5 | low | The link text "Open that program" is vague out of context. A screen reader user who lists the links hears only "Open that program", not which program. | `ua-walk-output.txt` line "B a11y". |
| UA352-6 | low | After the link opens the other planner, focus is on the page body. The student must find "Restore backup" again. The old refusal does not carry over, which is correct, but no text says "Restore the backup here now". Existed before for all route changes. | `ua-walk-output.txt` line "B after link: focus". |
| UA352-7 | low | Two format errors in a row give the same text. The live region text does not change, so a screen reader can stay silent and a sighted student sees no change. The student cannot tell that the second file was read. Existed before this change. | `ua-walk-output.txt` section D: six cases give the same text in sequence. |

No high finding. No data loss: each refusal keeps the plan (author walk check "the saved data of this device is unchanged after the 6 refusals" PASS).

## Shneiderman rules

| Rule | Note |
|---|---|
| Consistency | All restore failures use one pattern: "Backup could not be restored: ... Your current plan is unchanged." Good. The link does not use the look of other app links (UA352-1). |
| Shortcuts for frequent users | One click or Enter from the refusal to the right planner. Good. |
| Informative feedback | Each failure shows text in the panel. Same text twice gives no visible change (UA352-7). |
| Closure | Restore ends with a toast. Refusal ends with "Your current plan is unchanged." Good. |
| Simple error handling | Known program: clear step and link. Format error: one step, not always right (UA352-2). Unknown key: no step (UA352-3). |
| Easy reversal | Refusals change nothing. Restore has Undo in the toast. Back returns to the first program. Good. |
| Internal locus of control | No dialog, no forced move. The student chooses to follow the link. Good. |
| Reduced memory load | The student must pick the same file again after the link (browser limit). The text says "then restore the backup there". Acceptable. |
| Clarity and plain words | Field paths are gone. Route key with a hash stays (UA352-4). |
| Visual hierarchy | Link is not visible as a link (UA352-1). |
| Accessibility | Keyboard: PASS. Screen reader tree: PASS, with vague link name (UA352-5). Information not by color alone: FAIL (UA352-1). Contrast 4.79:1: PASS. |

## Stress walk (designing-ux-mechanics)

The walk cannot choose a file, so it covers the link target route, not the restore itself. The Playwright walk above covers the restore.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Planner of the other program (the link target) | PASS | 2 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

2 PASS, 0 FAIL.

## Manual checklist

| # | Result | Reason |
|---|---|---|
| N1 | PASS | Back from the linked planner returns to the first planner. |
| N2 | PASS | Stress walk. |
| N3 | NOT TESTED | No send flow. Restore is local and has no form in history. |
| N4 | PASS | Direct URL `/<key>/planner` loads the planner. |
| N5 | NOT TESTED | No list or scroll change in this ticket. |
| N6 | PASS | The link target is a real URL. Reload loads the same planner. |
| L1 | PASS | Stress walk. No layer opens on refusal. |
| L2 | NOT TESTED | This change opens no layer. |
| L3 | NOT TESTED | This change opens no layer. |
| L4 | PASS | No confirm dialog. Restore uses the Undo toast. |
| D1 | NOT TESTED | No list in this change. |
| D2 | NOT TESTED | Not in scope. |
| D3 | PASS | 390 px walk: the message wraps in place. No horizontal scroll. |
| D4 | PASS | Each error is in the panel and says what to do, with UA352-2 and UA352-3 limits. |
| D5 | NOT TESTED | Restore is local. Offline does not change it. |
| A1 | PASS | The button shows "Reading backup…" while it reads (existing code). |
| A2 | PASS | `reading.current` stops a second read (existing code). No network send. |
| A3 | PASS | A refusal keeps the plan. The student can pick another file at once. |
| A4 | NOT TESTED | No optimistic result. |
| A5 | NOT TESTED | Not in scope. |
| A6 | NOT TESTED | No costly action. |
| M1 to M5 | NOT TESTED | No live data or motion in this change. |

## Weak points

| Weak point | Finding | When |
|---|---|---|
| Link not visible as a link | UA352-1 | now |
| Format-error step suggests the wrong program for damaged or newer files | UA352-2 | later |
| Unknown key has no recovery step | UA352-3 | later |
| Program shown as a route key with a hash | UA352-4 | later |
| Vague link name for screen reader link lists | UA352-5 | later |
| Focus on body after the link | UA352-6 | later |
| Same error twice gives no new feedback | UA352-7 | later |
| Stress walk cannot choose a file | method | later |
| No manual screen reader run (NVDA or VoiceOver) | method | later |

## Problem solved?

Partly. The plain words for format errors solve problem 2 of the issue. The unknown-key text solves the "cannot open" part of problem 1. The link works for keyboard and screen reader users. For sighted mouse and touch users, the link is invisible, so problem 1 is not solved for most students until UA352-1 is fixed.
