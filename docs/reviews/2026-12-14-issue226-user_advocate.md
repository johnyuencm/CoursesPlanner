---
reviewed_head_sha: 76e298d4733206e3311200498e914d7f3b652d58
---
# Issue 226 review: user advocate (last seat)

- Base: `af504f70`. Code head: `13da34c`. Reviewed head: `76e298d` (docs only after `13da34c`).
- Seat worktree: `.worktrees/seat226b`. A throwaway base worktree `.worktrees/seat226b-base` gave the base runs. I removed it after the runs.
- Runtime: `npm run build`, then `wrangler dev` on port 3326 (head) and port 3327 (base). Chromium from the preinstalled Playwright.
- Surface: the loading state of the planner board and the Explore map, for a sighted student and for a screen reader user.

## Verdict

**PASS-WITH-NITS.**

The change does what the student needs. A slow JS download now shows "Loading the course map" after about 300 ms, not an empty box. A fast load still shows and says nothing. The status speaks once, then "Course map loaded." speaks once.

One medium finding (U1): the visible loading heading and the screen reader heading list are now out of step. Three low findings. None makes the student stuck or loses data.

```mermaid
flowchart LR
  subgraph Head["Head: what the eye sees vs the heading list"]
    A["0-300 ms<br/>box opacity 0<br/>h2 IN heading list"] --> B["300 ms on<br/>box visible<br/>h2 OUT of heading list<br/>status spoke once"]
  end
  subgraph Base["Base"]
    C["0-300 ms<br/>empty box<br/>no h2"] --> D["300 ms on<br/>box visible<br/>h2 in heading list"]
  end
```

## Live walk

Scripts:

- `docs/reviews/2026-12-14-issue226-browser-proof.cjs` (the implementer proof) on head: **74 of 74 checks pass**.
- `docs/reviews/2026-12-14-issue226-user-walk.cjs` (this seat): samples the box, the heading list (`ariaSnapshot` of `main`) and the status regions over time. I ran it on head and on base.
- `designing-ux-mechanics` stress walk with `docs/reviews/2026-12-14-issue226-ux-walk.json`.

| Flow | 390 px | 1280 px | What the student gets (head) | Base |
|---|---|---|---|---|
| Fast load, planner | No flash. Box gone at 147 ms, peak opacity 0 | Same, 182 ms | Nothing shows, nothing speaks | Same |
| Fast load, Explore first visit | Box gone at 302 ms, peak opacity 0.01 | 301 ms, 0 | Nothing shows, nothing speaks | Same |
| Slow catalog (+3 s), planner | Text visible from about 450-700 ms | Same | Spinner, title, detail. Status speaks once. "Course map loaded." once | Same, but status text had no full stop ("Loading the course mapReading...") |
| Slow catalog, Explore | Text visible after the delay | Same | Same as planner | Same |
| JS off, planner | Text visible after 300 ms, spinner turns | Same | "Loading the course map" for ever. See U2 | Empty box for ever |
| Slow JS (+2 s per chunk) | Text fully shown at 595 ms, hydration at 2135 ms | 581 ms vs 2124 ms | Text 1.5 s before the scripts run | Empty box until hydration + 300 ms |
| Slow JS + slow catalog | Status texts in order: loading text, "Course map loaded." | Same | Each one once. No double reading | Same order |
| 4x CPU, planner (5 runs) | Most opacity in a frame 0 in 5 of 5 | 0.08 in 1 of 5 | No flash in practice | Same values |
| 4x CPU, Explore (5 runs) | 0.15-0.38 | 0.38-0.61 | A faint text box for about 100 ms, then the map. See U3 | 0.30-0.53, empty box |
| Reduced motion, planner | Box at opacity 1 by 450 ms, no fade | Same | Spinner stops after one turn (global rule) | Same timing, empty box until status |

### Stress walk (`designing-ux-mechanics/stress-walk.mjs`, 390 px, catalog held 2.5 s)

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| D1 | No empty state before the first answer | Planner board | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Planner board | PASS | CLS 0.004 |
| D1 | No empty state before the first answer | Explore map | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Explore map | FAIL | CLS 0.245 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

The Explore M1 FAIL is older than #226. Base gives the same value: CLS 0.245 at 390 px and 0.267 at 1280 px. The source is `DIV.static-page course-index` (the server "About the course map" block), not the loading box. See U4.

### Manual checklist items

| # | Result | Reason |
|---|---|---|
| D3 no spinner flash, no jump | PASS at 1x CPU. Low risk at 4x CPU (U3) | Fast loads peak at opacity 0-0.01. Planner CLS 0.004 |
| D4 error in place with retry | PASS | Proof flow "planner retry": one alert, Try again, then the loading state speaks once |
| N1, N2, N3, N4, N5, N6 | NOT TESTED | No navigation change in this diff |
| L2, L3, L4 | NOT TESTED | No layer in this diff |
| A1-A6 | NOT TESTED | No send action in this diff |
| D2, D5 | NOT TESTED | No cache or offline change in this diff |
| M2-M4 | NOT TESTED | No live data or transition change |
| M5 reduced motion | PASS | The box shows at the delay with no fade. The spinner stops |

## Findings

### U1 (medium): the loading heading is hidden from screen readers while it is visible, and readable while it is invisible

- Where: `components/ui.tsx:93`, `components/ui.tsx:97`.
- What I saw (head, both widths): from 0 to about 450 ms the box has opacity 0, but "Loading the course map" is in the heading list. From the moment the box is visible, the heading leaves the heading list (`aria-hidden="true"`). It stays out for the whole wait. On base the heading list followed the eye: no heading while the box was empty, a heading while it was visible.
- Is F1 a real problem? Yes, and it is a little larger than F1 says. F1 says the heading "leaves" the list. In practice the list is inverted against what a sighted student sees.
- Impact on a student who navigates by headings:
  - The status speaks once at about 300 ms after hydration. On page load a screen reader often reads the page title and the first lines at that time. A polite status can be lost under that reading.
  - The student then presses H to find the course map. Head gives "Build your plan", then "How the planner works". No heading says that the map is loading. Base gave "Loading the course map".
  - The words stay in the sr-only status, so a student who reads line by line finds them. So the student is not stuck. But the quick path (heading navigation) loses the one cue.
  - A visible heading that is not exposed as a heading is a WCAG 1.3.1 (info and relationships) gap.
- The "double reading" that `aria-hidden` prevents is small. A live region that speaks once, plus a heading that the student can find later, is normal. Only a line-by-line read hears the title twice.
- Fix: do not put `aria-hidden` on the `<h2>`. Keep `aria-hidden={said}` on the detail `<p>` only. If the title twice in a line-by-line read is a concern, let the status say the detail sentence only, or the title only, so each text has one readable copy.

### U2 (low): with JS off, the planner promises a load that never comes

- Where: `components/ui.tsx:95-99`. No `<noscript>` in `app/` or `components/`.
- What I saw: after 10 s with JS off, the box says "Loading the course map", the spinner turns, and the line below says "Wait for the catalog to finish loading before restoring." It stays so for ever. Screenshot: phone width, the box is in the first screen.
- Impact: a student with JS blocked waits and gets no reason and no way out. Base showed an empty box for ever, so this is not a regression. But it is now a false statement, not a blank.
- Fix: add a `<noscript>` line in the loading box, for example "The planner needs JavaScript. Turn it on, or use the course index." with a link to the course index.

### U3 (low): a faint loading box flashes on Explore on a slow phone

- Where: `app/globals.css:344` with `components/ui.tsx:95`.
- What I saw: at 4x CPU the Explore box reached opacity 0.15-0.61 in a frame for about 100 ms, then the map replaced it (10 runs). The planner stayed at 0 in 9 of 10 runs. Base had the same opacity values, but the box was empty, so the flash was almost invisible. Now the flash shows a partial "Loading the course map".
- This is the F3 case. The prior seat measured it on the planner. In my runs it is visible on Explore.
- Impact: small. The student sees a faint text for about a tenth of a second. Nothing speaks.
- Fix: none needed for #226. A later ticket can add a minimum show time (keep the box at least 500 ms once it shows), as `designing-ux-mechanics` rule "no spinner flash" says.

### U4 (low, older than #226): Explore content jumps when the map lands

- Where: the Explore view swaps out `.static-page.course-index` (the server "About the course map" block). Not in this diff.
- What I saw: CLS 0.245 at 390 px and 0.267 at 1280 px, on head and on base with the same values. The loading box is not a shift source.
- Fix: open a separate issue. Do not change it in #226.

## Shneiderman rules and interaction design

| Rule | Note |
|---|---|
| Consistency | Planner and Explore use one `LoadingState`, one delay and the same words. PASS |
| Shortcuts for frequent users | Not affected. A return visit with a fast catalog shows nothing. PASS |
| Informative feedback | Slow JS now gets text, not an empty box. This is the main gain. With JS off the feedback is false (U2) |
| Closure | "Course map loaded." speaks once after a visible wait, and never after a fast load. PASS |
| Simple error handling | A failed load gives one alert and Try again (proof flow). Not changed. PASS |
| Easy reversal | Not applicable. The loading state has no action |
| Internal locus of control | The student cannot act during the wait, but the backup buttons stay visible and say why they wait. PASS |
| Reduce short-term memory load | The status speaks once. A screen reader user who missed it cannot find it with heading navigation (U1) |
| Clarity, hierarchy | Spinner, title, one sentence, centred in the board place. PASS |
| Accessibility | Contrast: title `--ink` `#1b2433` and detail `--muted` `#646d7b` on white, both above 4.5:1. No information by color only. The spinner is `aria-hidden`. Reduced motion respected. Heading exposure is the gap (U1) |

## Commands this seat ran

| Command | Result |
|---|---|
| `npm run build` (head seat) | exit 0, "Build complete." |
| `npm run build` (base worktree at `af504f70`) | exit 0 |
| `npx wrangler dev --config dist/server/wrangler.json --port 3326 --ip 127.0.0.1` | head server. Stopped after the runs |
| `npx wrangler dev --config dist/server/wrangler.json --port 3327 --ip 127.0.0.1` | base server. Stopped after the runs |
| `node docs/reviews/2026-12-14-issue226-browser-proof.cjs http://127.0.0.1:3326` | 74 of 74 checks pass |
| `node docs/reviews/2026-12-14-issue226-user-walk.cjs http://127.0.0.1:3326 HEAD` and `... 3327 BASE` | output summarized in the tables above |
| `node <skill>/stress-walk.mjs docs/reviews/2026-12-14-issue226-ux-walk.json` | 4 PASS, 1 FAIL (Explore M1, older than #226) |
| Layout shift source script (scratch), head and base, 390 and 1280 px | identical CLS and source on head and base |

Not checked: a real screen reader (NVDA, VoiceOver, TalkBack). The heading list comes from the Chromium accessibility tree. Browsers other than Chromium. A catalog request that hangs with no answer.
