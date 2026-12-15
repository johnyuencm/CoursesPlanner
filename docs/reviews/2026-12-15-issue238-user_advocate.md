---
reviewed_head_sha: 620e064a3eea60f09803d2f14a34aa1c7dfe79f1
base_sha: 3420ed924d08681c44dc41ff9bb2f1d559bbbece
issue: 238
seat: user_advocate (last seat)
verdict: PASS-WITH-NITS
---
# Issue 238 review: user advocate

## Verdict

**PASS-WITH-NITS.** No high or medium finding. The change solves U1, U2 and the replay part of U3 for a real student. Four low findings stay. None blocks a task, loses data or traps a user.

```text
item        student result at head                                   vs base
U1 heading  heading list has "Loading the course map" the whole wait  base: gone after 300 ms
U1 status   live region says the detail line once                     base: title + detail
U2 no JS    box says "needs JavaScript" + working course index link   base: "Loading" for ever
U3 replay   Explore box visible at ~580 ms                            base: ~885 ms (fade replayed)
U3 4x flash not fixed, tracked in #249                                same
fast load   box opacity max 0, live region empty                      same (#212 holds)
```

## How I walked it

- Build: `npm run build` at head and at base. Server: `wrangler dev` on 3438 (head) and 3439 (base).
- Browser: Playwright Chromium, 390 x 844 and 1280 x 800. JS on, JS off, reduced motion.
- Slow catalog: the walk holds `/api/catalog` for 2.5 s. A frame sampler logs box opacity and the live region text.
- Accessibility tree: CDP `Accessibility.getFullAXTree`, read at box insert and at +1.2 s.
- Script: `docs/reviews/2026-12-15-issue238-ux-walk.cjs`. Stress walk config: `docs/reviews/2026-12-15-issue238-ux-walk.json`.
- I did not use a real screen reader. The AX tree is the proxy. The human check stays on #223.

## What the student sees and hears (slow catalog)

| Flow | Width | Box in DOM | Box 50% | Box 100% | Heading list at +1.2 s | Live region |
|---|---|---|---|---|---|---|
| planner head | 390 | 109 ms | 525 ms | 643 ms | "Loading the course map", "Build your plan", ... | detail, then "Course map loaded." |
| planner base | 390 | 114 ms | 528 ms | 628 ms | "Build your plan", ... (no loading heading) | title + detail, then loaded |
| explore head | 390 | 168 ms | 582 ms | 699 ms | "Loading the course map", "Explore the course map", ... | detail, then loaded |
| explore base | 390 | 164 ms | 886 ms | 1003 ms | "Explore the course map", ... | title + detail, then loaded |
| planner head | 1280 | 53 ms | 509 ms | 626 ms | loading heading present | detail, then loaded |
| explore head | 1280 | 166 ms | 576 ms | 692 ms | loading heading present | detail, then loaded |
| planner head, reduced motion | 390 / 1280 | 46 / 58 ms | 376 / 438 ms | snap | loading heading present | detail, then loaded |

- AX static text at head: "Loading the course map" once, the detail once (visible `<p>` is hidden while the status says it). No double read.
- Explore at head now shows its box about 300 ms earlier than base. The map code swap no longer restarts the fade.
- Fast load, both pages, both widths: box max opacity 0. Live region stays empty. #212 holds.

## Try again after a failed load

| Case | Head | Base |
|---|---|---|
| Press 1.5 s after the failure, slow answer | box at full opacity in 7-10 ms | box at 0 opacity, full at 560-660 ms |
| Press at once after the failure | box continues the first fade, full at ~235-275 ms | full at ~620 ms |
| Press 1.5 s after the failure, answer in 120 ms | full box shows for ~133 ms, then the map | nothing shows for ~133 ms (blank area), then the map |
| Planner: failure card height vs box | 240 / 240 px, backup panel does not move | same |
| Explore: failure card height vs box | 230 / 220 px at 390, 224 / 220 px at 1280 | same |
| Focus after the press | `h1` of the page | same |

The box now answers a Try again press at once. That is the main user win of U3.

## Findings

### F1 (low): with JS off, the planner still says it is loading

- Where: `components/ui.tsx:117-119`, `components/planner-board.tsx:263`, `components/plan-backup.tsx:67`.
- Evidence: JS off, 390 and 1280. The box shows the turning spinner, "Loading the course map" and "Reading the official catalog and the plan saved in this browser.". Directly below is the new line "The course map needs JavaScript.". The page description says "Your local plan remains available for backup while the catalog loads.". The backup hint says "Wait for the catalog to finish loading before restoring.". Both backup buttons are disabled.
- Effect: the student reads two opposite messages in one box. The new line is correct and its link works (mouse and keyboard; it opens `/courses` with 115 courses). The other three lines are still false. U2 is fixed in part.
- Fix direction: with no JS, hide the spinner and the detail, or put the noscript line in place of them. Also give the two planner lines a no-JS form. Track it as a follow-up if not in #238.

### F2 (low): a fast Try again shows the full box for the whole short wait

- Where: `components/ui.tsx:101-107` (the fade start sync).
- Evidence: answer in 120 ms after Try again: the full box shows for ~133 ms, then the map. Instant answer: the full box shows for 1-2 frames (0-17 ms). Base showed a blank area for the same time.
- Effect: not false information, and better than the blank area of base. But it breaks the house rule "once shown, keep it at least 500 ms" (no spinner flash). A student on a fast link sees a short flicker: failure card, box, map.
- Fix direction: the minimum show time of #249 also covers this flow. Add the Try again case to #249.

### F3 (low): the loading heading is in the heading list while nobody can see it

- Where: `components/ui.tsx:118`.
- Evidence: on every load the h2 is in the AX tree from box insert (~50-170 ms) to 50% opacity (~380-580 ms). On a fast load the box goes before it ever shows, but the heading was in the list for that time. This was the first bullet of U1. The chosen fix keeps it.
- Effect: a screen reader user who presses H in the first half second can hear "Loading the course map" that a sighted student never sees. Short window, no task blocked.
- Fix direction: accept and record it, or hide the box from the AX tree until the delay ends (keep the server HTML readable with no JS).

### F4 (low): the noscript link is set off by color and weight only, and the line spacing jumps at 390

- Where: `components/ui.tsx:121`, `app/globals.css:181,955`.
- Evidence: `.text-link` has no underline until hover. At 390, `min-height: var(--touch)` makes the link 44 px high inside the sentence. The gap between "Turn on" and "JavaScript, or use the" is larger than the other line gap (screenshot in the walk).
- Effect: cosmetic. The link is red and bold, so it is not color alone. WCAG 1.4.1 is met by the weight.
- Fix direction: optional. An underline for inline text links would help all such links. Do not change the design system only for this.

### Seen, not in scope (same on base)

- Explore with JS off has no `h1` and no line that the map needs JavaScript. The page simply has no map. Follow-up candidate next to F1.
- Explore CLS 0.245 at 390 (stress walk M1 FAIL). This is U4, tracked in #162.
- Explore Try again: failure card 230 px vs box 220 px at 390. Content below moves 10 px up.

## Stress walk (designing-ux-mechanics)

`node <skill>/stress-walk.mjs docs/reviews/2026-12-15-issue238-ux-walk.json` against head, 2500 ms throttle:

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Explore | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Courses | PASS | 1 press(es) |
| D1 | No empty state before the first answer | Planner catalog | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Planner catalog | PASS | CLS 0.004 |
| D1 | No empty state before the first answer | Explore catalog | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Explore catalog | FAIL | CLS 0.245 (pre-existing, #162) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

No send action changed, so A1 and A2 have no target. No FAIL on N2, N3, L1, D1 or A2.

### Manual checklist

| # | Result | Note |
|---|---|---|
| N1 | PASS | Back from Explore and Courses lands on the planner |
| N3 | NOT TESTED | No submit flow in this change |
| N4-N6 | NOT TESTED | Routing not changed |
| L2-L4 | NOT TESTED | No layer in this change |
| D2 | NOT TESTED | No cache layer in this change |
| D3 | FAIL (low) | Fast Try again flashes the full box (F2). Fast first load: PASS, no box |
| D4 | PASS | Failure card in place: "The course catalog did not load", Try again, backup kept |
| D5 | NOT TESTED | Offline not in scope |
| A1 | PASS | Try again: box in 7-10 ms |
| A3-A6 | NOT TESTED | No send action |
| M1 | FAIL (pre-existing) | Explore CLS, #162 |
| M2-M4 | NOT TESTED | No live data or route motion change |
| M5 | PASS | Reduced motion: box snaps in at ~380-440 ms, no fade |

## Shneiderman rules

| Rule | Note |
|---|---|
| Consistency | Planner and Explore use one box, one delay and one status text. PASS |
| Shortcuts | Heading navigation (H) now finds the loading box. PASS |
| Informative feedback | Try again answers in under 10 ms. A slow load shows text at ~500 ms. PASS |
| Closure | "Course map loaded." ends the wait in the live region. PASS |
| Simple error handling | Failure card says what failed and gives Try again. No-JS line gives a way out (F1: other lines still say "loading"). PASS-WITH-NITS |
| Easy reversal | Not relevant; no action to undo |
| Locus of control | No blocking prompt; the student can leave by the nav at any time. PASS |
| Short-term memory | The status is one sentence. The heading stays, so a late listener can find it. PASS |
| Clarity / hierarchy | Box: spinner, h2, detail, noscript line. Clear. With no JS the h2 contradicts the line (F1) |
| Accessibility | No information by color alone (link is bold). Noscript text `rgb(100,109,123)` on a near-white box, about 5:1. Keyboard Enter opens the link. PASS |

## Cleanup

Both servers stopped. `dist/`, `.vinext/`, `.next/` and `.wrangler/` deleted in both worktrees. The base worktree `seat238b` was removed.
