---
reviewed_head_sha: aa24f35cbd1ad096849d4e29357b7ec327c69cf4
---
# Issue 224 review: user advocate (last seat)

Base: `af504f7` (master). Head: `aa24f35`. Code head: `71f9dd4`.
This is an independent review. The reviewer did not write the change.
Scope: the experience of a student when a roadmap selector load fails, and the Retry button.

## Verdict

**PASS-WITH-NITS.** The student sees plain text with one instruction and no blame. Retry works by mouse, Enter and Space at 390 px and 1280 px. Focus is correct. Nothing clips. Two low findings. Neither blocks the merge.

## How the walk ran

- Runtime: production build (`npm run build`), then `npx wrangler dev --config dist/server/wrangler.json --port 3324 --ip 127.0.0.1`.
- Browser: Playwright Chromium, viewport 390 x 844 and 1280 x 800.
- Script: `docs/reviews/2026-12-14-issue224-user_advocate-walk.cjs`, plus a short keyboard-only focus ring check.
- Failures made with `page.route`: network drop (`route.abort("failed")`), HTML 502 page (unreadable answer), and a 200 with body `null`.
- Loads tested: the university list and the roadmap. Each failure ran once at each width.
- Retry: mouse click on the university list, Enter on the roadmap, Space on a roadmap retry that fails a second time.
- Unit test: `npx tsx --test tests/roadmap-retry-focus.test.ts`. Result: 11 pass, 0 fail, 0 skipped.

```mermaid
flowchart LR
  A[Load fails] --> B["Status: Unable to load X: reason. + Retry button"]
  B -->|mouse / Enter / Space| C[Focus to status line, Loading X...]
  C -->|server answers| D[Focus to the select, normal status]
  C -->|fails again| E[Focus stays on status line, same error text]
  E -->|Tab| B
```

## What the student sees (live)

| Failure | Text in the status line (390 px and 1280 px, same) |
|---|---|
| Network drop | `Unable to load roadmap: Could not reach the server. Check your connection and retry.` + `Retry loading roadmap` |
| HTML 502 | `Unable to load roadmap: The server sent an answer that could not be read. Wait a minute, then retry.` + `Retry loading roadmap` |
| 200 with body `null` | Same as HTML 502. Not the network text. |

The university list gives the same texts with the noun "universities". No case shows engine text such as `Failed to fetch` or `not valid JSON`. No case shows "Retry later".

## Live measurements

| Check | 390 px | 1280 px |
|---|---|---|
| Retry button box | 142 x 44 px (roadmap), 160 x 44 px (universities) | 142 x 24 px, 160 x 24 px |
| Retry inside the viewport | yes | yes |
| Status text clipped | no | no |
| Horizontal scroll | 0 px | 0 px |
| Focus during the retry load | status line (`div.roadmap-selector-status`) | same |
| Focus after a good retry | `#roadmap-program` (roadmap), `#roadmap-university` (universities) | same |
| Focus after a second failure | status line; one Tab reaches `Retry loading ...` | same |
| Focus ring on Retry after Tab | `solid 2px rgb(29, 78, 216)`, `:focus-visible` true | same |
| Error colour | `rgb(155, 41, 51)` on white, about 7.5:1 | same |
| Page errors | 0 in 16 walks | 0 |

Note: when a script calls `.focus()` on Retry after a mouse click, Chromium does not show the ring. That is the browser `:focus-visible` rule, not a defect. Real keyboard focus (Tab) shows the ring.

## Wording, for a student

- Plain words. No error codes. No blame: the text says "the server", not "you".
- One instruction each: "Check your connection and retry" or "Wait a minute, then retry". Each agrees with the Retry button next to it. U1 of #224 is fixed.
- The two texts now tell two different stories correctly. A student on a bad connection checks the connection. A student who got a bad answer waits. U2 of #224 is fixed.
- The button name says what it does: `Retry loading roadmap`. A screen reader user hears the object, not only "Retry".

## Shneiderman rules

| Rule | Result |
|---|---|
| Consistency | Same pattern for universities, programs and roadmap: "Unable to load X: reason." + "Retry loading X". |
| Shortcuts | Enter and Space work on Retry. Tab from the status line reaches Retry in one step. |
| Informative feedback | Good for the first failure. A second failure looks the same as the first (see U1). |
| Closure | A good retry ends with focus on the select and a normal status line. |
| Simple error handling | One clear reason and one action. The 24 px and 44 px targets meet WCAG 2.5.8. |
| Easy reversal | "Back to the current program" stays visible during an error. The student can leave the selector. Retry is safe to repeat. |
| Internal locus of control | Nothing retries by itself. The student decides when to retry. |
| Short-term memory | The reason and the action stay on screen next to the button. |
| Accessibility | Status line is `role="status"` `aria-live="polite"`. Error is shown by text ("Unable to load"), not by colour only. Contrast passes. |

## Findings

### U1 (low): a second failure gives no sign that the retry ran

- Where: `components/roadmap-selector.tsx:175`, `:179`, `:182` (the error text is the same each time).
- What: live, a retry that fails again shows the exact same text. "Loading roadmap…" shows only for a very short time. A sighted student who looks away can think the button did nothing. The live region does read the text again, so screen reader users get feedback.
- Fix: optional. On a repeated failure, add a short word such as "Still unable to load roadmap: ..." or show the time of the last try.

### U2 (low): "Wait a minute" is a guess for a 200 with body null

- Where: `components/roadmap-selector.tsx:36`.
- What: a 200 with body `null` is a server bug. Waiting a minute may not help, so a student can retry many times with no result. The current API cannot send this answer, so the risk today is very small.
- Fix: optional. If the API can ever send it, add a second line after a repeated failure, for example "If this continues, try again later."

## Not tested

- Real screen reader output (NVDA, VoiceOver). The walk checked the ARIA roles and the focus moves only.
- The program list failure on the live build. The implementer proof covers it (`docs/reviews/2026-12-14-issue224-live-proof.cjs`), and it uses the same code path.
- Touch on a real phone. The 44 px rule was measured in Chromium at 390 px.

## Agreement with earlier seats

The live walk matches the implementer record and the tech lead and project manager review. It does not contradict F1 to F4. F3 (taller line box) is not visible: at 1280 px the status line is 24 px high, the same as the Retry button.
