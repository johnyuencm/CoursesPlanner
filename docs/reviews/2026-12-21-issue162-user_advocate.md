---
reviewed_head_sha: 33309f89380b307d6bb5d34805614b0e1a41d1c5
prior_reviewed_head_sha: 576639455b53bb98ac47c30ab6b3d0d56f01a941
---

# Issue #162: user advocate review

Seat: user_advocate (runs last). Branch `claude/162-refresh-banner-cls`.
Runtime: production build (`npm run build`), `vite preview` (workerd) on port 8881, Playwright Chromium.
I did not edit product files.

## Verdict

**PASS-WITH-NITS.**

The job is done. A refresh result shows in view, in plain words. A failure offers "Try again", and focus lands on it.
An Undo is never lost. The four load pages do not jump (CLS 0.000).
One medium nit: a failure that merges into a live Undo toast looks like a success (green, check icon, polite region).

## Job to be done

```
press "Refresh catalog" ──► focus: plan menu button (menu closes)
        │
        ├─ works ──► green toast, role=status, gone after 6 s
        ├─ fails ──► amber toast, role=alert, focus on "Try again" (no timer)
        │              └─ Try again ─► 2nd fail: focus on new "Try again"
        │                           └─ works: green toast, focus on "Dismiss notification"
        └─ fails while Undo toast live ──► "<fail msg> <undo msg>" + Undo kept
                                           GREEN, check icon, role=status   (M1)
```

Note: only operators see "Refresh catalog". It needs a token (`app/api/catalog/route.ts`). Students never meet the toast.
The "never lose an Undo" part applies to any user on the Plan page during an operator refresh.

## Findings

### M1 (medium): a merged refresh failure wears the success style and the polite region

- Screen: Plan, 1280x800 and 390x844. A refresh fails while "Fall 2026 removed. Course history is unchanged." with Undo shows.
- Live result: text "The catalog did not refresh. The last loaded catalog is still in use. Fall 2026 removed. Course history is unchanged."
  Class `toast` (not `toast-warning`), background `rgb(233, 245, 237)` (green), check icon, region `status`. The `alert` region is empty.
- Cause: `components/app-provider.tsx:211` spreads `kept` and drops `options.tone`. The merged toast keeps the Undo toast's success tone.
- Effect: the icon and colour say "success". Only the words say "failure". A sighted user who scans gets a false signal.
  A screen reader user gets the failure politely, while a plain failure is an alert. That is not consistent.
- The merged toast also names no retry route. The code comment (`app-provider.tsx:258`) says to use the plan menu, but the user is not told.
- The Undo itself works: Undo restores the term, toast "Fall 2026 is back.", focus on "Dismiss notification".
- Not the same as TL L5 (that is the reverse case: a success hint in a warning style).
- Screenshot: `docs/reviews/2026-12-21-issue162-ua-merged-failure-undo-390.png`.

### L1 (low): Overview at 390 px still moves 41 px if the user scrolls during load

- Screen: Overview, 390x844, catalog 4 s late. The user scrolls 600 px during load.
- Page text top: 557 -> 598 when the catalog lands. Courses and Paths at both sizes, and Overview at 1280: 0 px.
- Cause: the fixed heights in `app/globals.css:604-606` (`50rem` at 620 px and less) are an estimate. The code marks this as a `shortcut:`.
- CLS with no scroll is 0.000, so the issue criterion holds. This is a residual edge case.

### L2 (low): a scrolled-down user sees an empty gap while the catalog loads

- Screen: Courses, 1280x800, scrolled 480 px during a slow load. The spinner box is above the fold. The window shows only a blank area above "Course index".
- It does not look like an error, and it lasts only for the load. A user who does not scroll sees the spinner box at the top (lsTop 181 px at 1280, 330 px at 390).
- Screenshot: `docs/reviews/2026-12-21-issue162-ua-courses-loading-scrolled-1280.png`.

### Older behaviour, not in this diff (for the record only)

- Escape does not dismiss the toast. "Dismiss notification" then sends focus to `<body>`. The `Toast` dismiss code is unchanged by #162.

## Evidence

| Run | Command or method | Result |
|---|---|---|
| Implementer live proof | `NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-21-issue162-live-proof.cjs http://127.0.0.1:8881` | 89 PASS, 0 FAIL |
| My walk (scratch script, same route mocks as the proof) | success, failure, Try again, Undo merge, late catalog, aria snapshots | below |
| Scroll during load | wheel 600 px at 1.2 s, catalog 4 s late | Overview 390: 41 px; others 0 px |
| Stress walk | `stress-walk.mjs` with a config for Overview, Courses, Explore, Paths | 12 PASS, 0 FAIL |

My walk, key lines:

- Success, keyboard, 1280: focus `SUMMARY Local plan menu` while busy. Toast in `status`, green. Gone after 7 s. Focus stays on the menu button.
- Failure, keyboard, 390, scrolled 1500 px: toast `toast toast-warning` in `alert`, focus `BUTTON Try again`. Still there after 8 s (no timer).
  Aria snapshot: `alert: text "The catalog did not refresh. …", button "Try again", button "Dismiss notification"`.
- Try again then works: green toast in `status`, focus `BUTTON Dismiss notification`. Focus is not lost.
- Refresh success during Undo: "Catalog cache rebuilt. … Fall 2026 removed. Course history is unchanged." with Undo kept.
- Late catalog (4 s), mid-load: Overview box 336 px at 1280 and 800 px at 390; Courses, Explore and Paths box = one window.
  Box heading "Loading the course catalog" (Overview, Courses, Paths) or "Loading the course map" (Explore). Box opacity 1.
- JS off (proof part 4): Overview, Courses and Paths hide the box (`@media (scripting: none)`, `app/globals.css:599`). Page text at y 193 to 342. Explore shows the "needs JavaScript" line.

### Stress walk table (`designing-ux-mechanics/stress-walk.mjs`, phone size, API throttled 2500 ms)

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Courses | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Explore | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Paths | PASS | 1 press(es) |
| D1 | No empty state before the first answer | Overview | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Overview | PASS | CLS 0.000 |
| D1 | No empty state before the first answer | Courses | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Courses | PASS | CLS 0.000 |
| D1 | No empty state before the first answer | Explore | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Explore | PASS | CLS 0.000 |
| D1 | No empty state before the first answer | Paths | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Paths | PASS | CLS 0.000 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

The config has no `sends`. The preview server says `refreshAvailable: false`, and the script cannot mock it. My walk and the proof cover A1/A2 for Refresh.

### Manual checklist items

| # | Result | Note |
|---|---|---|
| N1 | PASS | Back from Courses, Explore, Paths lands on Overview (stress walk). |
| N3 | NOT TESTED | Refresh opens no form and pushes no history. |
| N4–N6 | NOT TESTED | Not changed by #162. |
| L2 | PASS (menu), FAIL (toast, older) | Escape closes the plan menu and focuses its button (from code, `components/app-shell.tsx:94`; not walked live). Escape (walked live) does not dismiss the toast (not in this diff). |
| L3 | PASS | Menu closes, focus goes to its summary (`components/app-shell.tsx:97-98`). |
| L4 | PASS | No confirm for Refresh. Undo kept instead of a confirm. |
| D2, D5 | NOT TESTED | Not changed by #162. |
| D3 | PASS | No jump on fast or slow load (CLS 0.000). Spinner keeps its existing delay. L1 above is the scroll edge case. |
| D4 | PASS | Refresh failure says what failed and that the old catalog stays, with Try again. M1: the merged case has no retry hint. |
| A1 | PASS | Menu button and "Loading…" busy label at once; focus moves at once. |
| A2 | PASS | 2 presses of Try again send 1 refresh (proof, 4 runs). |
| A3 | PASS | Failed refresh keeps the last catalog and the plan. |
| A4 | N/A | Refresh is not optimistic. |
| A5 | NOT TESTED | Leaving mid-refresh: not walked. |
| A6 | N/A | Refresh is cheap and safe. |
| M1 | PASS (1 nit) | See L1. |
| M2–M5 | NOT TESTED | No motion change in this diff. |

## Shneiderman's rules

| Rule | Note |
|---|---|
| Consistency | Refresh now uses the shared toast, like Undo and saves. Break: the merged failure uses the success style (M1). |
| Shortcuts | Try again in the toast saves a trip back to the menu. Focus lands on it, so Enter retries. |
| Informative feedback | "Loading…" on the button, then a toast with a clear result. Good. |
| Closure | Success toast leaves after 6 s. Failure toast stays until Try again or Dismiss. |
| Simple error handling | The failure names the state ("last loaded catalog is still in use") and the retry. |
| Easy reversal | An Undo is never lost to a refresh toast. Verified live. |
| Locus of control | Focus moves only if the user did not move it during the refresh. The page does not scroll. |
| Memory load | The failure toast carries its own retry. The merged toast does not (M1). |

Clarity and hierarchy: the toast sits bottom right (desktop) or above the tab bar (phone), not covered (390 px: 693..768 of 844).
Accessibility: amber `rgb(116,73,13)` on `rgb(251,241,221)` and green `rgb(23,95,56)` on `rgb(233,245,237)` are both dark on light, well above 4.5:1.
Each state has text, not colour only, except the M1 icon mismatch. Keyboard path works from menu to Try again.
I did not run a real screen reader (NVDA, VoiceOver). Roles and focus come from the DOM and Playwright aria snapshots.

## Not checked

- A real screen reader. Live-region speech of the merged text is inferred, not heard.
- Leaving the page while a refresh runs.
- Browsers other than Chromium.

## Re-check at 33309f8

Head `33309f89380b307d6bb5d34805614b0e1a41d1c5`. Fix diff: `git diff b907cfd 33309f8` (`components/app-provider.tsx`, `components/app-shell.tsx`, `app/globals.css`).
Runtime: fresh build in a new seat copy, `vite preview` on port 8881, Chromium. The text above is the review at 5766394, kept as it was.

### Verdict at 33309f8

**PASS.** M1 and L1 are fixed and verified live. L2 stays as an accepted low nit (cosmetic, only during the load). It does not block.

| Finding | Verdict | Evidence |
|---|---|---|
| M1 merged failure looks like success | **Fixed** | See below. 6 runs: 1280 and 390, with focus on nothing, Undo, or Dismiss. |
| L1 Overview moves 41 px at 390 when scrolled during load | **Fixed** | 557 -> 557 (0 px) at 390x844. Also 0 px at 1280x800 and 768x1024. |
| L2 empty gap when scrolled during load | Open, accepted (low) | Not changed in this round. No new evidence needed. |
| Escape on toast, Dismiss focus to `<body>` | Older, not in #162 | Not changed. |

### M1 evidence (Plan page, refresh fails 1500 ms late, a term removed during the refresh)

- Class `toast toast-warning`, triangle icon (`lucide-triangle-alert`), region `alert`. `status` region empty (alert 1, status 0).
- Text: "The catalog did not refresh. The last loaded catalog is still in use. Use Refresh catalog in the Local plan menu to try again. Fall 2026 removed. Course history is unchanged."
- Action stays "Undo". No Try again.
- Aria snapshot (1280 and 390): `alert: text "The catalog did not refresh. …", button "Undo", button "Dismiss notification"`.
- Focus on Undo before the failure: focus stays on `BUTTON Undo` after the move to the alert region. Enter on it restores the term.
- Focus on Dismiss before the failure: focus stays on `BUTTON Dismiss notification`.
- Focus elsewhere (`<body>`): focus does not move into the toast. That is correct, it does not steal focus.
- After Undo (all 6 runs): term restored (1 match), toast "Fall 2026 is back." green in `status`, focus `BUTTON Dismiss notification`.
- Screenshot: `docs/reviews/2026-12-21-issue162-ua-recheck-merged-failure-undo-390.png`.

### Regression checks

- Lone failure, Courses, 390: `toast toast-warning`, `alert`, action "Try again", focus `BUTTON Try again`. No retry sentence added (good: the button is there).
- Success during Undo, Plan, 1280: plain `toast`, check icon, `status`, text "Catalog cache rebuilt. … Fall 2026 removed. …", Undo kept.
- Implementer live proof on this build: `NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-21-issue162-live-proof.cjs http://127.0.0.1:8881` gives 96 PASS, 0 FAIL. This includes Overview CLS at 5 sizes with `overflow-anchor: none`.

### Usability note (no finding)

The merged toast is long: 4 sentences at 390 px. It is still readable and not covered. The failure leads, the Undo context ends it, and Undo is one press away.
