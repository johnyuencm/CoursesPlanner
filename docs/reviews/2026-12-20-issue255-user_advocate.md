---
reviewed_head_shas: [d96bc4ef380e421b95d7999cfec46e73bc0e3c09, 2f71fde7b84f3437ce388f322d47234d45501d20]
---

# Issue 255 review: user advocate (last seat)

- Base: `1462b095b393b0e3e4e99a04a802fc99158efb0d` (master).
- Head: `d96bc4ef380e421b95d7999cfec46e73bc0e3c09`.
- Review copy: `.worktrees/255-ua`, detached at head.
- Runtime: production build (`npm run build`), `wrangler dev` on port 3275, Playwright Chromium at 1280 px and 390 px, deviceScaleFactor 1.
- Verdict: **PASS-WITH-NITS**. No High finding. One Medium finding (M1). Three Low findings.

## Users and job

```
screen-reader user  --types-->  find field  --500 ms quiet-->  "31 matches" / "No match in 142 courses"
                    --Enter / arrows / Prev-Next-->  "1 of 31" (at once) + map summary (selected course)
sighted user        --types-->  visible count per key ("0 of 31", "No matches"), no change from base
keyboard user       --Ctrl+F--> field --Tab--> Previous > Next > hit list (no trap)
selector            mount: silent | person changes university: "Loading programs…" then result
                    retry: focus to status region | success: focus to program select
```

Job: find a course on the map by code or title, step through the matches, and hear where you are. The change does this job better than base. A burst of keys now speaks once. A zero result says "No match", not "0 of N".

## Live evidence

### Issue live proof

`NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-20-issue255-live-proof.cjs http://127.0.0.1:3275`: **48 PASS, 0 FAIL** (24 per width). No page errors.

### Own walk (live region text log, both widths gave the same result)

| Action | Find region | Other regions |
|---|---|---|
| Land on Explore | nothing | nothing ("Course map loaded." and selector are silent) |
| Ctrl+F from page | nothing; focus on `#graph-find` | nothing |
| Burst "data", 120 ms per key | "1 of 13" once, after the burst (auto-locate) | summary: "2 courses. 1 relationship. Selected CS 5200, 2 in focus." |
| Add a space, same count | nothing | nothing |
| Clear | "" | nothing |
| Slow typing "alg", 700 ms per key | "127 matches", "68 matches", "5 matches" | nothing |
| Enter x3, Shift+Enter | "1 of 5", "2 of 5", "3 of 5", "2 of 5" at once | summary speaks the selected course after each |
| Click Next, click Previous | "3 of 5", "2 of 5" at once; focus returns to the field | summary each time |
| Arrow Down (on Next button and in field) | "4 of 5", "5 of 5" | summary each time |
| "zzz" | "No match in 142 courses" once | nothing (the "No matching courses" list text is not live) |
| Enter on no match | nothing | nothing |
| Escape | "" | focus goes to `body` (see L3) |
| Programs load fails after a university choice | selector: "Loading programs…", "Unable to load programs: … Retry loading programs" | — |
| Retry fails again | selector: "Still unable to load programs: … If this continues, try again later." | focus on `div role=status`; Tab reaches "Retry loading programs" |
| Retry succeeds | selector: "5 ready programs. Other programs are still being crawled." | focus on the program select |
| University list fails at mount | **nothing**; panel opens with error and Retry button | see M1 |

Screenshots (not committed): scratchpad `255ua/1280-landing.png`, `1280-burst.png`, `1280-position.png`, `1280-nomatch.png`, `1280-programs-error.png`, `1280-still-unable.png`, and the same at 390 px. The find row looks the same as on base: "1 of 13", chevrons, clear button. At 390 px "No matches" fits with no horizontal scroll.

### UX mechanics stress walk

`stress-walk.mjs` with a config for Explore (find field) and the roadmap list API, throttle 2500 ms:

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Explore find | PASS | 0 press(es) |
| D1 | No empty state before the first answer | Roadmap selector | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Roadmap selector | FAIL | CLS 0.245 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

The CLS FAIL is not from this change. The new empty status region is 0 px high (measured). The diff does not change when the selector shows. I did not measure base, so the cause is not named here.

Manual checklist items:

| # | Result | Reason |
|---|---|---|
| N1, N3–N6 | NOT TESTED | No navigation change in this diff. |
| L2–L4 | NOT TESTED | No layer change. |
| D2, D3, D5 | NOT TESTED | No cache or offline change. |
| D4 | PASS (programs), FAIL for speech (list at mount) | The error is in place, says what to do and has Retry. At mount it is not spoken (M1). |
| A1 | PASS | Enter, arrows and the find buttons speak in under 50 ms. |
| A2–A6 | NOT TESTED | No send action in this diff. |
| M2 | PASS | The visible count updates in place. |
| M3–M5 | NOT TESTED | No motion change. |

## Findings

### M1 (Medium) A university list error at mount is now silent

- Where: `components/roadmap-selector.tsx:73-76, 201`, rule in `components/ui.tsx:146-163`.
- Live: block the first `/api/roadmaps`. The panel opens by itself with "Unable to load universities: Universities could not be loaded. Retry loading universities". No live region gets text. Sighted users see it. Screen-reader users hear nothing.
- Base: the region mounted with "Loading universities…", and the error was a change in that region, so it spoke.
- Cause: `useQuietStatus` keeps all text plain until the person acts. A failure is not a quiet status. It is a fact the person must know.
- Impact: the course map still works, so the Explore job is not blocked. The person loses only the news that other roadmaps failed to load. This is a silent failure.
- Fix idea: let an error pass the quiet rule. For example, move the text to the region when it is an error, or render a load error at mount in `role="alert"`. Add a test that a list error at mount is spoken once.

### L1 (Low) Two polite messages after each Enter, arrow or find button

- Where: `components/course-graph.tsx:820-823` (find region) and `components/course-graph.tsx:853` (map summary).
- Live: each step speaks "2 of 5" and then "3 courses. 2 relationships. Selected CS 5350, 3 in focus.". Base did the same, so this is not new. The order is good: position first, then the course.
- Some screen readers drop or cut the first polite message when the second comes at once. The person then hears the course but not the position, or the reverse.
- Fix idea (follow-up, optional): speak one message, for example "2 of 5, CS 5350", from the find region during find, and keep the summary for other changes.

### L2 (Low, wording) The screen and the speech use different words

- Visible: "0 of 31" and "No matches". Spoken: "31 matches" and "No match in 142 courses".
- The spoken words are clearer. The visible "0 of 31" keeps the same doubt that U1 named for speech: "0" can read as "no result".
- Fix idea (follow-up, optional): show "31 matches" before the first Enter, the same as the spoken text. This changes the visual design, so ask the owner first.
- Also seen, older than #255: the summary says "1 courses. 0 relationships." (`components/course-graph.tsx:853`). The plural is wrong for 1.

### L3 (Low, older than #255) Escape in the find field puts focus on `body`

- Where: `components/course-graph.tsx:809` (`event.currentTarget.blur()`). Base has the same line.
- Live: after Escape, `document.activeElement` is `BODY`. A keyboard user must Tab from the top of the page.
- Fix idea: keep focus in the cleared field on the first Escape. Blur only on a second Escape.

## Judgement on the questions

- **Wording.** "No match in 142 courses", "31 matches" and "1 of 31" are clear and short. "1 match" uses the singular (code at `components/course-graph.tsx:488-489`).
- **500 ms.** Right for this field. A burst at 100-120 ms per key speaks once. Typing at 700 ms per key speaks each count, which is useful feedback for a slow typist. 500 ms is inside the usual 300-750 ms range for search debounce.
- **Double announcement.** None in the find region. The visible count is `aria-hidden`, and the field description has only the spoken text (proof PASS). A same count after a new key does not speak again. See L1 for the summary.
- **Keyboard trap and lost focus.** No trap: Tab goes Previous > Next > hit list. Next and Previous clicks return focus to the field. Retry focus is correct (region on failure, select on success). Escape loses focus (L3, older).

## Shneiderman rules

| Rule | Note |
|---|---|
| Consistency | Speech follows the same quiet rule as #218 and #233. M1 breaks it for errors only. |
| Shortcuts | Ctrl+F, Enter, Shift+Enter and arrows work and speak at once. |
| Informative feedback | Better than base: one count per burst, a clear "No match". |
| Closure | "1 of 31" and the summary tell where the step landed. |
| Simple error handling | The programs error says what failed, offers Retry, and says "try again later" on a second failure. The mount error is silent (M1). |
| Easy reversal | Escape and the clear button empty the field and the speech at once. |
| Internal locus of control | Nothing speaks or moves focus until the person acts. |
| Short-term memory | The position stays visible and is in the field description. |
| Clarity, hierarchy | No visual change. The count stays muted, 12 px, next to the field. |
| Accessibility | Information is in text, not color alone. The field works by keyboard. |

## Does it solve the problem

Yes. U1: a fast burst no longer speaks "0 of 141", "0 of 106". It speaks once, and zero reads as no match. U2: Explore lands with no selector speech next to the map. The Done-when items hold live at both widths. M1 is a side effect of U2 on the error path, and it should get a follow-up issue.

## Clean-up

- The seat stopped its wrangler processes by process id (ports 3275 and 9275). `curl` on port 3275 then failed (000).
- The seat deleted `dist`, `.vinext`, `.wrangler` and `.next` in the review copy.
- No product file changed.

## Re-check at 2f71fde

- Head: `2f71fde7b84f3437ce388f322d47234d45501d20`. The fix for M1 is in `e09ff84`.
- Change: `useQuietStatus(text, failed)` at `components/ui.tsx:147`. `StatusLine` at `components/roadmap-selector.tsx:74-78` sets `failed` for a `.roadmap-selector-error` span. An error then goes into the region with no user event.
- Runtime: production build, `wrangler dev` on ports 3275 and 9275, Playwright at 1280 px and 390 px. The first `/api/roadmaps` request is cut off (`route.abort()`).

| Check | 1280 px | 390 px |
|---|---|---|
| The error is spoken once | PASS: "Unable to load universities: Could not reach the server. Check your connection and retry. Retry loading universities" | PASS, same text |
| Focus does not move by itself | PASS: no `focusin` event, focus stays on `BODY` | PASS |
| Retry works | PASS: Enter on Retry speaks "Loading universities…" and then "Select a university to browse its ready programs.". Focus goes to the University select. | PASS |
| "Loading universities…" at mount is not spoken | PASS. A normal load with the list held for 1500 ms also speaks nothing. | PASS |

- `docs/reviews/2026-12-20-issue255-live-proof.cjs`: **56 PASS, 0 FAIL**. The find field checks give the same results as at d96bc4e: one count per burst, the position at once after Enter, "No match in 142 courses", and no page errors.
- The diff from d96bc4e does not change `components/course-graph.tsx`. I found no new problem on the find field.
- M1 is closed. L1, L2 and L3 stay open, and they are optional follow-ups.
- The seat stopped its wrangler processes by process id and deleted `dist`, `.vinext`, `.wrangler` and `.next`.

**Final verdict: PASS-WITH-NITS.** There is no High or Medium finding. Only the Low findings L1, L2 and L3 stay open.
