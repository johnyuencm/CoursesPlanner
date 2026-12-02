---
reviewed_head_sha: e640619668f0d9e175c4c54306390449897e4b3a
seat: user_advocate
phase: 2
issue: https://github.com/johnyuencm/CoursesPlanner/issues/149
verdict: PASS
---
# Issue 149 review: user_advocate (round 1)

Verdict: **PASS**. No high finding. One medium finding and four low findings. The medium finding is older than this change and affects the operator-only refresh path.

Pinned: branch `fix/149-catalog-failure-focus`, head `e640619`, product head `f8f915f`, base `5feabe7`.

## Job to be done

A student opens Courses, Explore or the planner. The catalog does not load. The student must know what happened, retry with one action, and keep their place. A keyboard or screen-reader user must not lose focus.

```mermaid
flowchart LR
  A[Page opens] --> B{Catalog loads?}
  B -- yes --> C[Content]
  B -- no --> D["Card: The course catalog did not load<br/>Check your connection, or try later.<br/>[Try again]"]
  D -- Enter on Try again --> E["Focus on page h1<br/>Loading state"]
  E -- fails --> D
  E -- loads --> C
  C -- "menu: Refresh catalog (operator only)" --> F{Refresh OK?}
  F -- no --> G["Banner (alert): The catalog did not refresh.<br/>The last loaded catalog is still in use."]
```

## What I ran (live, production runtime)

| Step | Result |
|---|---|
| `npm run build` in worktree `.worktrees/ua149` | exit 0, "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json --port 3150 --ip 127.0.0.1` | served, stopped after the run |
| `node docs/reviews/2026-12-02-issue149-browser-proof.cjs http://127.0.0.1:3150 <dir>` | 34 PASS, 0 FAIL (same as the verification record) |
| Own Playwright: banner at 390 px and 1280 px, keyboard refresh path, second refresh | see findings M1, L1, L2 |
| Own Playwright: Restore reason in outage at 390 px and 1280 px | `aria-describedby` resolves; reason visible; see below |
| Own Playwright: MutationObserver for "Wait for your saved plan" on cold load and client navigation | never painted |
| Own Playwright: double tap on Try again (Explore, 390 px) | 1 request, loading state after 50 ms |
| `stress-walk.mjs` (designing-ux-mechanics) | table below |

Not run: a real screen reader (NVDA, VoiceOver), a real phone, the base build.

## Findings

### M1 (medium): after a failed Refresh, the banner is under the sticky top bar

- Evidence: on `/courses`, `/explore` and `/planner`, `scrollY` is 0 before Refresh. It goes to 112 px while the refresh is busy, and to 171 px when the banner shows (390 px). At 1280 px it goes to 69 px.
- At 390 px the banner box is y 67-126. The sticky `.topbar` is y 0-179. `elementFromPoint` on the banner hits `.target-control`, not the banner.
- Result: a sighted student sees no failure message. The page looks unchanged. The `role="alert"` still reaches screen readers.
- Scope: `components/app-shell.tsx` layout and `fetchCatalog` are not changed by this diff, so this is probably older than #149. I did not confirm on the base build.
- Impact is small in production: `refreshAvailable` is true only with a refresh token (`app/api/catalog/route.ts:111`). Students do not see Refresh.

### L1 (low): the banner gives no next step

- Text: "The catalog did not refresh. The last loaded catalog is still in use."
- For the person who can see this banner (an operator with a token), "still in use" is enough. It says that nothing is lost.
- The only retry is in the Local plan menu ("Refresh catalog"). The banner does not say so, and has no action button. The storage banner next to it has "Retry save", so the two banners are not consistent.
- A second failed refresh shows the same text. Only the remount of the alert shows that a new attempt happened.

### L2 (low): focus goes to `<body>` after Refresh catalog

- Keyboard path: focus "Local plan menu", Enter, focus "Refresh catalog", Enter. The menu closes. `document.activeElement` is `BODY`.
- Older than #149 (the menu code is not changed). Escape on the open menu returns focus to the summary correctly.

### L3 (low): layout shift when the catalog lands is still above 0.1

- `stress-walk.mjs` M1: Courses CLS 0.558, Explore CLS 0.245. The verification record reports base 0.675 and 0.321, so the change makes it smaller. It does not make it zero.

### L4 (low): the new Restore reason is not seen live

- "Wait for your saved plan to finish loading before restoring." never painted in my runs. On a cold load the SSR HTML shows "Wait for the catalog to finish loading before restoring." first, then hydration finishes before the catalog. On client navigation the provider stays hydrated.
- The branch is a safe fallback. Only `tests/planner-page.test.ts` covers it. No user harm.

## Restore reason: visible and tied to the button

| Width | Disabled | `aria-describedby` target text | Visible | Gap under button | In first viewport |
|---|---|---|---|---|---|
| 390 px | yes | "Review the current plan and confirm before restoring." | yes | 12 px | no (below the summary; one scroll) |
| 1280 px | yes | same | yes | 12 px | yes |

After the student ticks the review box, Restore is enabled and `aria-describedby` is removed. The SSR HTML also ties the catalog-loading reason with `aria-describedby`.

## Plain words

- Failure card: "The course catalog did not load" / "Check your connection, or try later." / "Try again". Plain, says what failed and what to do. No raw error in the page (proof rows "no raw error").
- Banner: plain, no raw error, raw error in the console. See L1 for the next step.
- Restore reasons: each starts with the action the student must do ("Wait for", "Review").

## Stress walk (`stress-walk.mjs`, 390 px, throttle 2500 ms)

Config: home `/courses`, screens Explore and Planner from the main nav, three catalog lists. The `empty` selector is `.empty-state:not(.loading-state)`, because `LoadingState` shares the `.empty-state` class. A first run with plain `.empty-state` gave two false D1 FAILs on the loading state.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Explore | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Planner | PASS | 1 press(es) |
| D1 | No empty state before the first answer | Courses catalog | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Courses catalog | FAIL | CLS 0.558 |
| D1 | No empty state before the first answer | Explore catalog | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Explore catalog | FAIL | CLS 0.245 |
| D1 | No empty state before the first answer | Planner catalog | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Planner catalog | PASS | CLS 0.004 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

No FAIL on N2, N3, L1, D1 or A2.

## Manual checklist

| # | Result | Note |
|---|---|---|
| N1 | PASS | Back from Explore and Planner lands on Courses |
| N2 | PASS | stress walk |
| N3 | NOT TESTED | no submit flow in this change |
| N4 | NOT TESTED | no deep link in this change |
| N5 | NOT TESTED | not in scope |
| N6 | PASS | each page URL reloads to the same page (proof script uses direct URLs) |
| L1 | PASS | stress walk |
| L2 | PASS | Escape closes the Local plan menu |
| L3 | PASS | Escape returns focus to "Local plan menu"; see L2 finding for the item click |
| L4 | PASS | no confirm dialog added; Restore uses Undo toast |
| D1 | PASS | stress walk |
| D2 | NOT TESTED | not in scope |
| D3 | FAIL (low) | layout jump, finding L3 |
| D4 | PASS | failure card is in place, plain, with Try again |
| D5 | NOT TESTED | offline mode not walked; 503 used |
| A1 | PASS | loading state 50 ms after Try again |
| A2 | PASS | double tap on Try again sends 1 request |
| A3 | NOT TESTED | no form input |
| A4 | NOT TESTED | no optimistic action |
| A5 | NOT TESTED | not in scope |
| A6 | NOT TESTED | not in scope |
| M1-M5 | NOT TESTED | no motion change |

## Interaction design (Shneiderman)

- Consistency: the three pages now share one flow (heading stays, focus on h1). The two banners differ (L1).
- Shortcuts: Enter on Try again; Tab from the heading reaches Try again (proof rows).
- Informative feedback: loading state in 50 ms; alert role on card and banner. Banner hidden visually (M1).
- Closure: content replaces the card, focus stays on the heading.
- Simple error handling: plain sentence and one retry button.
- Easy reversal: Restore keeps its Undo toast; no new irreversible action.
- Internal locus of control: focus does not jump on its own after a load.
- Short-term memory load: the Restore reason is next to the button, not in a tooltip.
- Clarity and hierarchy: heading first, card second; Courses keeps its description during failure.
- Accessibility: banner text rgb(116,73,13) on rgb(251,241,221), about 7:1. Icon plus text, not color alone. Keyboard path works. No horizontal scroll at 390 px (`scrollWidth` 390).
