---
reviewed_head_sha: 8cd40ec779680ca4b54f680492dfd2b9b6203dd7
---
# Issue 212 review: user_advocate seat (last seat)

- Ticket: johnyuencm/CoursesPlanner#212 (show the loading state only after about 300 ms).
- Base: `origin/master` `bc4ce64`. Code head: `46abc55`. Reviewed head: `8cd40ec` (adds records only).
- Seat: detached review copy `.worktrees/seat212`.
- Scope: the student job on Plan and Explore on fast and slow networks and devices. Perceived speed against silence. Screen-reader noise. Keyboard focus, 390 px and layout shift. A live run on the production runtime (`wrangler dev`).

## Verdict

**PASS-WITH-NITS.** No high finding. The change does the job of the issue. A fast load is now silent. A slow load still shows and says the loading state, and then says "Course map loaded." once. Two low findings (U1, U3) and one medium finding that is already tracked (U2 = TL+PM N1, #226). The Explore layout shift is older and tracked (#162).

```
                 clock starts (hydration / Explore mount)
                          |
        +-----------------+------------------+
        | lands < 300 ms                     | still waiting at 300 ms
        v                                    v
  content, silent                   "Loading the course map" (status, spoken)
  (planner 55-96 ms,                         |
   Explore 1st visit ~301 ms,                +-- lands < ~150 ms later  -> text flashes ~110 ms   (U1)
   4x CPU: no text)                          |                              then "Course map loaded."
                                             +-- lands later            -> "Course map loaded." once

  Before hydration (slow JS): server HTML = empty box, no text, until hydration + 300 ms   (U2 = N1, #226)
```

## Commands and results

| Command (in the seat) | Result |
|---|---|
| `npm run build` | exit 0, "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json --port 3213 --ip 127.0.0.1` | HTTP 200 on port 3213 |
| `node docs/reviews/2026-12-13-issue212-live-proof.cjs http://127.0.0.1:3213` | exit 0, 80 PASS, 0 FAIL |
| Own walk (scratchpad `ua212-walk.cjs`), 8 flows x 2 widths | see "Own walk" |
| Own keyboard probe (scratchpad `kb.cjs`), 1280 and 390 | see "Keyboard" |
| `stress-walk.mjs` (designing-ux-mechanics), throttle 2000 ms | 5 PASS, 1 FAIL (M1 on Explore, older, #162) |
| Stop server | killed own tree from pid 2370 (2370, 2385, 2386, 2393, 2404, 2413, 2419, 2424). Port 3213 gives no answer. |
| `rm -rf dist .vinext .wrangler`; `git status --short` | only the untracked `node_modules` symlink, then this file |

Proof notes from this run (times from the clock start):

| Flow | 1280 | 390 |
|---|---|---|
| planner fast load | 96 ms, silent | 55 ms, silent |
| Explore first visit | 301 ms, fast path, silent | 301 ms, fast path, silent |
| from Plan, map code only | 294 ms, silent | 297 ms, silent |
| back on Explore | 0 ms, silent | 0 ms, silent |
| planner at 4x CPU | 223 ms, no text, silent | 266 ms, no text, silent |
| Explore first visit at 4x CPU | 689 ms, no text, silent | 644 ms, no text, silent |

## Own walk

A `MutationObserver` logs each text change in every visible `[role=status]`, `[role=alert]` and `[aria-live]` node. A `requestAnimationFrame` loop logs the opacity of `.loading-state` and whether it has text. A `PerformanceObserver` sums the layout shift. Times are `performance.now()` from navigation.

| Flow | Width | Loading text visible | Spoken (visible live regions) | Landed | CLS | Focus after | Page width |
|---|---|---|---|---|---|---|---|
| P-net2s: planner, catalog +2 s | 1280 | 470-2239 ms | loading text, then "Course map loaded." at 2228 ms | 2239 ms | 0.027 | body | 1280/1280 |
| | 390 | 439-2208 ms | same, message at 2197 ms | 2208 ms | 0.004 | body | 390/390 |
| E-net2s: Explore, catalog +2 s and map code +2 s | 1280 | 499-2316 ms | loading text, then message at 2340 ms | 2316 ms | 0.248 | body | 1280/1280 |
| | 390 | 493-2327 ms | same, message at 2352 ms | 2327 ms | 0.245 | body | 390/390 |
| P-4x: planner, 4x CPU | 1280 | never | nothing | 618 ms | 0.027 | body | 1280/1280 |
| | 390 | never | nothing | 639 ms | 0.007 | body | 390/390 |
| E-4x: Explore first visit, 4x CPU | 1280 | never | nothing | 1045 ms (box at 338 ms) | 0.248 | body | 1280/1280 |
| | 390 | never | nothing | 1055 ms (box at 405 ms) | 0.248 | body | 390/390 |
| P-4x-net2s: planner, 4x CPU, catalog +2 s | 1280 | 776-2707 ms | loading text, then message | 2707 ms | 0.027 | body | 1280/1280 |
| | 390 | 739-2663 ms | same | 2663 ms | 0.004 | body | 390/390 |
| E-4x-net2s: Explore, 4x CPU, catalog and map code +2 s | 1280 | 715-2812 ms | loading text, then message | 2813 ms | 0.248 | body | 1280/1280 |
| | 390 | 731-2855 ms | same | 2855 ms | 0.245 | body | 390/390 |
| P-flash350: planner, catalog +350 ms | 1280 | **460-574 ms (114 ms)** | loading text, then message at 564 ms | 574 ms | 0.027 | body | 1280/1280 |
| | 390 | **463-580 ms (117 ms)** | loading text, then message at 567 ms | 580 ms | 0.004 | body | 390/390 |
| P-js2s: planner, every JS chunk +2 s | 1280 | **never** | nothing | 2178 ms | 0.027 | body | 1280/1280 |
| | 390 | **never** | nothing | 2204 ms | 0.004 | body | 390/390 |

No console errors in any flow. The loading text arrives as one commit (the observer logs 2 to 3 node changes within 2 ms: icon, heading and paragraph). That is the same as on the base.

### What the student sees in the quiet window

- 1x, slow catalog: the empty box starts its CSS fade-in about 300 ms after the server paint. The text comes 30 to 80 ms later, at box opacity 0.2 to 0.4. The text then fades in with the box. No flash of an empty box that a person can see.
- 4x CPU, Explore first visit (the case the coordinator asked about): the box mounts at 338 to 405 ms. It is still empty at opacity 0.5 at 801 to 843 ms. The map lands at 1045 to 1055 ms (about 650 to 700 ms after the box). So the student sees a faint, empty box with no border for about 250 to 400 ms, under the heading "Explore the course map". **Judgment: acceptable.** It stays under 1 s from the box mount. It is not a false statement (no "nothing here" text). It is silent, so it gives no noise. Forcing the text would flash it on the 1x first visit, which lands at about 301 ms.
- Slow JS download (P-js2s): the box fades in fully (opacity 1.0 at about 565 ms) and stays empty until the board lands at about 2.2 s. That is about 1.6 s of an empty white box with no spinner and no text. The only cue is the heading description "Your local plan remains available for backup while the catalog loads." See U2. Screenshot: scratchpad `shots/P-js2s-390-at1200.png`.

## Keyboard

Planner, catalog +2.5 s, 1280 and 390. Tab from the page start during the loading state:

- No focus stop is inside the loading state (it holds no control).
- Tab reaches "Download backup" in the backup panel.
- When the board lands, focus stays on "Download backup", and the button is visible (#147 rule still holds).
- In every walk flow, focus is not moved by the loading text or by "Course map loaded.".

## Stress walk table (designing-ux-mechanics)

Config: home = Plan (`.semester-board`), screen = Explore by the main navigation, lists = `/api/catalog` on Plan and on Explore, throttle 2000 ms, phone size.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Explore (from Plan nav) | PASS | 1 press(es) |
| D1 | No empty state before the first answer | Planner board | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Planner board | PASS | CLS 0.004 |
| D1 | No empty state before the first answer | Explore course map | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Explore course map | FAIL | CLS 0.245 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

M1 on Explore: the source is `static-page course-index` when the map replaces the loading box. The same value was measured on the base in the #211 review (O1, CLS 0.245). It is tracked in #162 ("Explore 0.236 to 0.245"). This change does not cause it.

## Manual checklist

| Item | Result | Reason |
|---|---|---|
| N1 back lands where you came from | PASS | stress walk N2 |
| N2 home in 2 presses | PASS | stress walk N2 |
| N3 flow not in history | NOT TESTED | no send flow in this change |
| N4 deep link | PASS | direct `/planner` and `/explore` URLs in every walk flow |
| N5 scroll and focus after back | NOT TESTED | this change does not touch history |
| N6 reload restores screen | PASS | each walk flow is a fresh load of the URL |
| L1 one layer | PASS | stress walk L1 |
| L2-L4 layers | NOT TESTED | no layer in this change |
| D1 no empty before answer | PASS | stress walk D1; the box never says "nothing" |
| D2 cached return visit | PASS | proof "back on Explore": map at 0 ms, silent |
| D3 no spinner flash / no jump | PARTIAL | fast loads: no spinner (PASS). Loads that end 300 to about 450 ms: text shows for about 115 ms (U1). Planner CLS 0.004-0.027 (PASS). Explore CLS 0.245 (older, #162). |
| D4 error in place with retry | PASS | proof "planner retry" and "explore retry": one alert, Try again, then one message |
| D5 offline | NOT TESTED | not in scope |
| A1-A6 actions | NOT TESTED | no action in this change (Try again is covered by D4) |
| M1-M5 motion | PASS (M5 not tested) | the only motion is the existing opacity fade (`app/globals.css:343`); no layout property animates. Reduced-motion not tested. |

## Screen-reader noise

| Case | Messages | Result |
|---|---|---|
| fast load (planner, Explore first visit, cached Explore, 4x CPU) | none | the issue goal is met |
| slow load (2 s network, 1x or 4x) | "Loading the course map", then "Course map loaded." | one start and one end, as #140, #153 and #211 ask |
| load that ends 300 to about 450 ms | the same two messages about 105 ms apart | U1: the noise the issue removes, in a smaller window |
| failure, then Try again | alert, then loading text at once, then the message | TL+PM N7, accepted |
| slow JS download | none, and no visible text | U2: silent, but also no visible sign for about 1.6 s |

## Interaction design (Shneiderman, loading surface and screen-reader surface)

- Consistency: the same `LoadingState` and the same "Course map loaded." on Plan and Explore. One clock rule for both views. Pass.
- Shortcuts for frequent users: a return visit with cache shows the map at once and says nothing. Pass.
- Informative feedback: a slow load gets visible and spoken feedback after 300 ms. A fast load needs none. A slow JS download gets no feedback for about 1.6 s (U2). Pass with U2.
- Closure: "Course map loaded." comes only when the loading text showed, so every start has one end. Pass.
- Simple error handling: the failure card is the one alert, with Try again in place. Unchanged. Pass.
- Easy reversal: not applicable (no action).
- Internal locus of control: polite regions, no focus move, no interrupt. Pass.
- Short-term memory load: at most two short messages. Pass.
- Clarity and hierarchy: the box keeps its height when its text comes (240 px planner, 220 px Explore), so nothing moves. Pass.
- Accessibility: text, not color, carries the state. No focus trap. No horizontal scroll at 390 px. Contrast of the loading text unchanged. Pass.

## Findings

| ID | Severity | Location | Finding | Fix |
|---|---|---|---|---|
| U1 | low | `components/ui.tsx:56`, `components/ui.tsx:88`, `components/planner-board.tsx:260` | No minimum show time. A load that ends just after the delay shows the loading text for about 115 ms and then says "Course map loaded." (P-flash350: text 460-574 ms at 1280, 463-580 ms at 390; message about 105 ms after the text). A screen-reader user hears two messages for a load of about 0.5 s. That is the noise the issue removes, now in a window from 300 ms to about 450 ms. A real mobile catalog fetch can land in that window. Outside the issue acceptance, which names only the delay. | Keep the loading text for at least 500 ms once it shows (the designing-ux-mechanics rule "300 ms delay, 500 ms minimum"), or record the trade-off. Add it to #226 or a new follow-up. |
| U2 | medium (tracked: TL+PM N1, #226) | `components/ui.tsx:88`, `components/planner-board.tsx:270`, `app/globals.css:343` | Measured live now. With every JS chunk +2 s, the planner shows a fully faded-in empty white box from about 565 ms to about 2.2 s (about 1.6 s), with no spinner and no text. The base showed the text in the server HTML. #226 says "Not measured live". | Do not block #212. Add these numbers to #226. The #226 fix (an `aria-hidden` server spinner with a CSS delay) covers it. |
| U3 | low (fits #226) | `app/globals.css:343`, `components/ui.tsx:69` | The CSS fade clock starts when the box enters the page (server paint). The JS clock starts at hydration. So on the planner the box fades in empty before its text: 30 to 80 ms at 1x, about 190 ms at 4x with a slow catalog (box at opacity 0.8, no text, P-4x-net2s 1280: 553-741 ms). Small visual hitch, no wrong information. | Start the fade with the text (for example, animate the text, not the box), or keep the two clocks on one start. #226 already asks for one source for the 300 ms value. |
| O1 | low (older, tracked #162) | Explore, `.static-page.course-index` | CLS 0.245 to 0.248 when the map replaces the loading box. Same as on the base (#211 review O1). | Out of scope. #162. |

No high finding. No blocker.

## Acceptance check

| AC | Live evidence (this seat) | Status |
|---|---|---|
| The loading state appears only after a short delay. A load that ends first shows and says nothing until the board lands. | Proof: 12 fast-path flows silent. Own walk: P-4x and E-4x show no text and say nothing at 1280 and 390. | Met |
| A slow load still shows and says the loading state. The #140 rule stays true. | Proof slow and retry flows pass. Own walk: 2 s network at 1x and 4x shows the text at 439 to 776 ms, into the region that was in the page, then one "Course map loaded.". | Met (U2: not before hydration, tracked in #226) |
| A test covers the fast and the slow path. `npm run typecheck`, `npm test` and `npm run build` pass. | This seat ran `npm run build` (exit 0). Typecheck and tests not run again here; the TL+PM seat and the fix round ran them (443 pass). | Met (build checked here; tests read from records) |

Job to be done: a student who opens Plan or Explore on a good connection now sees the board or map with no spinner flash and hears nothing extra. On a slow network the student still sees and hears the wait and its end. The job is done, with the U1 window and the U2 pre-hydration gap left as stated trade-offs.

## Not checked

- No real screen reader (NVDA, JAWS, VoiceOver). Speech is inferred from DOM changes in visible live regions.
- Only Chromium. No Firefox or WebKit, no real phone.
- `npm test` and `npm run typecheck` were not run again in this seat.
- No run with JavaScript off, and no run of a slow JS download on Explore (Explore is not in the server HTML).
- Reduced motion (`prefers-reduced-motion`) was not tested for the fade-in.
- A program change through the roadmap selector was not walked.
- The fast Try again case (N7) was not walked again; it is an accepted decision.
