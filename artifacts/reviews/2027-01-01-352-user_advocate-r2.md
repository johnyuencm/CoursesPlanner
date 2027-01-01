---
reviewed_head_sha: 962dbf97bcf88bcd4cbf3bff2695327ec6f57a88
---

# User advocate review, round 2: issue #352, restore panel

- Seat: user advocate (recheck after fix round 1).
- Fix range: `ba102b4..962dbf9`. Round 1 record: `artifacts/reviews/2027-01-01-352-user_advocate.md` (FAIL, head `11653e3`).
- Date: 2027-01-01.

## Verdict

**PASS-WITH-NITS.** The medium finding UA352-1 is fixed and I checked it live. UA352-2, UA352-3, UA352-5 and TLPM352-1 are fixed. I found no new regression. The open items are low and deferred.

## How I tested (live)

- Seat copy at head `962dbf9`. `npm run build`: exit 0. `npm test`: 660 pass, 0 fail, 0 skipped.
- `npm start` (vite preview, workerd, port 3000). I stopped vite and workerd by process id after the walk.
- Playwright walk: `artifacts/reviews/logs-352-ua-r2/ua-walk-r2.cjs`. Output: `logs-352-ua-r2/ua-walk-r2-output.txt`.
- Author walk `artifacts/issue-352/live-walk.cjs`: all checks PASS on this head.
- Stress walk: same config as round 1 (`logs-352-ua/ux-walk-config.txt`). Table in `logs-352-ua-r2/stress-walk-r2.txt`.

```mermaid
flowchart LR
  A[Wrong file in program B] --> B["Refusal + red underlined link 'Open the planner of (key)'"]
  B -- mouse, Enter or tap --> C[Planner of program A]
  C -- same file --> D[Restored, toast with Undo]
  C -- Back --> A
```

## Fix check

| Finding (round 1) | Fix claim | Live result | Status |
|---|---|---|---|
| UA352-1 medium: link looks like text | `text-link`, underline, red-dark, focus ring | Class `text-link`, `underline`, color `rgb(165, 13, 37)`, weight 600. Contrast 7.17:1 on `rgb(244, 245, 247)`. Tab gives `:focus-visible` with `solid 2px rgb(29, 78, 216)`. Underline also at 390 px and 200% text. Mouse click, Enter and tap all open the planner. | Fixed |
| UA352-5 low: vague link name | "Open the planner of <key>" | Tree: `link "Open the planner of northeastern/computer-science-mscs-sea-8b0d00dbda"`. | Fixed |
| UA352-2 low: step suggests wrong program | "Choose another backup file, or download a new backup from the program it belongs to." | Version 2, empty, `null`, picture bytes, bad course code, bad catalog key: all show this text. The first step fits a damaged file of this program. | Fixed |
| UA352-3 low: unknown key has no step | ends "Choose another backup file." | "...does not have (nowhere/none). Choose another backup file. Your current plan is unchanged." No link. | Fixed |
| TLPM352-1 low: Download error raw | "This plan has data that this app cannot put in a backup file." | Not reached live: an in-memory plan that fails the check cannot be made from the UI. Component test `tests/plan-backup-restore.test.ts:99` and unit test `tests/plan.test.ts:286` assert the text. The normal Download still works: "Backup downloaded. This is separate from the saved-on-this-device status." | Fixed (test evidence) |

## Regression check

| Area | Result |
|---|---|
| Mouse | Hover keeps the underline. Cursor `pointer`. Click opens `/<key>/planner`. Restore there succeeds. Back returns. |
| Keyboard | One Tab from "Restore backup" reaches the link. Focus ring shows. Enter opens the planner. |
| Screen reader tree | `status` holds text, link, text. The reason no longer repeats the key, so the key is read once, in the link. |
| 390 px, 200% text | No horizontal scroll (`scrollWidth 390`). The link wraps over 3 lines inside the panel (boxes 24 to 364 px). Each line box is 29 px high. |
| Link size in sentence | Font size 12 px, the same as the text around it. `display: inline`, so it flows in the sentence. |
| Text rules | No field path. Each sentence ends with a period, in all 8 failure cases. |
| Data safety | Author walk: "the saved data of this device is unchanged after the 6 refusals" PASS. |

## Findings (round 2)

| Id | Severity | Finding | Evidence |
|---|---|---|---|
| UA352-8 | low | At phone width the link is `display: inline`, so the touch target is the line box, 29 px high at 200% text and less at normal text. The phone rule `.text-link { min-height: var(--touch) }` (`app/globals.css:1014`) has no effect on an inline element. The link is long (3 lines at 200%), so the total target is large. A tap worked live. | `ua-walk-r2-output.txt` line "E 390px + 200% text: geometry": `linkLineBoxes` height 29. Line "E tap on link at 390px": URL changed. |
| UA352-9 | low | The link text holds the route key with a hash, for example `northeastern/cybersecurity-ms-429a5fa183`. This is UA352-4 moved into the link. A screen reader reads the hash as part of the link name. | `ua-walk-r2-output.txt` line "B a11y". |

Still open from round 1, deferred: UA352-4 (key with a hash), UA352-6 (focus on body after the link), UA352-7 (same text twice gives no new feedback). I saw UA352-7 again in this walk: my first run cleared the panel text by hand, and the same message did not come back. The walk now loads the page again for each case.

## Shneiderman rules (changes since round 1)

| Rule | Note |
|---|---|
| Consistency | The link now uses the house `text-link` look. |
| Informative feedback | Each failure has a reason and a step. UA352-7 stays. |
| Simple error handling | All three refusal kinds now give one step. |
| Visual hierarchy | The link stands out by color, weight and underline. |
| Accessibility | Not by color alone: PASS (underline). Contrast 7.17:1: PASS. Focus ring: PASS. Link name: PASS, with the hash (UA352-9). |

## Stress walk (designing-ux-mechanics)

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Planner of the other program (the link target) | PASS | 2 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

2 PASS, 0 FAIL. The manual checklist results of round 1 stay the same. D4 is now PASS without limits.

## Weak points

| Weak point | Finding | When |
|---|---|---|
| Inline link on phone has a short line box | UA352-8 | later |
| Key with a hash in the link text | UA352-9, UA352-4 | later |
| Focus on body after the link | UA352-6 | later |
| Same error twice gives no new feedback | UA352-7 | later |
| Download error text not seen live, only in tests | TLPM352-1 | later |
| No manual screen reader run (NVDA or VoiceOver) | method | later |
| Stress walk cannot choose a file | method | later |

No row needs a fix before merge.

## Problem solved?

Yes. A student who picks the wrong backup now sees a clear, visible link to the right planner. The link works with mouse, keyboard and touch. Format errors and unknown programs use plain words and give a step.
