---
reviewed_head_sha: 71f9dd4adf89df513547e45a77d5e20d1ded9610
---
# Issue 224 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/224`.
The branch is `claude/224-roadmap-selector-text`. The base is `af504f7` (`origin/master`).
The code head is `71f9dd4`. Commit `66974bb` adds only the live proof script.
This record is not an independent review.

## What changed

The three items come from the #220 user advocate review (`docs/reviews/2026-12-13-issue220-user_advocate.md`, U1 to U3).

```mermaid
flowchart TD
  F["fetch(/api/roadmaps ...)"] -- "rejects with TypeError: no network" --> U["unreachable(): Could not reach the server. Check your connection and retry."]
  F -- "resolves" --> J["response.json()"]
  J -- "SyntaxError: HTML error page" --> R["The server sent an answer that could not be read. Wait a minute, then retry."]
  J -- "200 with body null" --> N["List loads: TypeError on a field read. Roadmap load: new guard throws TypeError."]
  N --> R
  J -- "not ok, with { error }" --> S["The server reason stays."]
  U --> T["Status line: Unable to load ...: text, then the Retry button"]
  R --> T
  S --> T
```

| Item | Commit | Change |
|---|---|---|
| U1 | `90984a5` | The unreadable-answer text ends "Wait a minute, then retry." and not "Retry later.". The test and `UNREADABLE` in `docs/reviews/2026-12-13-issue220-live-proof.cjs` use the new text. |
| U2 | `66ed345` | A new helper `unreachable` changes only a `fetch` rejection with a `TypeError` into the network text. The three `fetch` calls end with `.catch(unreachable)`. `loadErrorText` gives the unreadable-answer text to a `SyntaxError` and to each other `TypeError`. |
| U2 | `2bc2403` | The roadmap load threw nothing on a 200 with body null. The page showed "Showing the selected roadmap.". A guard now throws a `TypeError` when the answer is empty. |
| U3 | `927b757` | `.text-button` got `min-height: 24px` and `min-width: 24px`. |
| U3 | `71f9dd4` | `min-width: 24px` is now only on `.relationship-chips .text-button` (the "+N" button). See "Regression found and fixed". |
| Proof | `66974bb` | `docs/reviews/2026-12-14-issue224-live-proof.cjs`, adapted from the #220 script. |

Files: `components/roadmap-selector.tsx`, `tests/roadmap-retry-focus.test.ts`, `app/globals.css`, `docs/reviews/2026-12-13-issue220-live-proof.cjs` and the new proof script.

## Why these choices

- U2: the change is at the `fetch` call. So only a rejection of `fetch` itself gets the network text, as the issue asks. A `TypeError` from later code comes after the server answered.
- U2: the roadmap guard is more than the issue text. The issue names the input "a 200 answer with body null". For the roadmap, that input gave a false success. The two list loads already throw a `TypeError` on it.
- U3: the issue asks for a 24 px minimum height. WCAG 2.5.8 asks for 24 x 24 px, or for the spacing exception. Only "+2" and "+1" are narrower than 24 px (16.5 px and 14.3 px on the base). So only the "+N" button gets `min-width: 24px`.
- U3: there is no unit test. A test that reads the CSS text for `min-height: 24px` passes by construction. The live sweep measures the real boxes, so it is the check.

## Regression found and fixed

Commit `927b757` put `min-width: 24px` on every text button.
An explicit `min-width` replaces the flex item default `min-width: auto`.
So a text button in a tight flex row can shrink below its text.

| Build | "Set as target" on `/courses` at 1280 px | Text wider than its button |
|---|---|---|
| base `af504f7` | 55.4 px wide, 55 px of text | 0 of 20 |
| `927b757` | 30.2 px wide, 55 px of text | 18 of 20 |
| head `71f9dd4` | 55.4 px wide, 55 px of text | 0 of 20 |

The proof sweep now has a check for this: "no text is wider than its button" (`scrollWidth > clientWidth`).
It fails on `927b757` and passes on the base and on the head.

## Acceptance map

| Item (issue #224) | Status | Proof |
|---|---|---|
| U1 fixed, with a test or a live check | Done | Test "an answer that is not JSON ... agrees with its Retry button (#220, #224)". Live case U1. |
| U2 fixed, with a test or a live check | Done | Tests "a 200 answer with body null ..." and "a 200 roadmap answer with body null ...". Live cases U2 (3) and the U2 control. |
| U3 fixed, with a test or a live check | Done | Live: the Retry button is 24 px high at 1280 px and 44 px at 390 px. The sweep finds no text button under 24 x 24 px. |
| `npm run typecheck`, `npm test` and `npm run build` pass | Done | "Commands and results" |

## Commands and results

Tools: node v22.23.5, npm 10.9.9, Playwright 1.63.0, Chromium 158.0.8127.36.

| Command | Code | Exit | Result |
|---|---|---|---|
| `npm test` | `af504f7` | 0 | 447 pass, 0 fail |
| `npm run typecheck` | `af504f7` | 0 | no error |
| `npm run build` | `af504f7` | 0 | "Build complete." |
| `npm test` | `71f9dd4` | 0 | 449 pass, 0 fail, 0 cancelled, 0 skipped (2 new tests) |
| `npm run typecheck` | `71f9dd4` | 0 | no error |
| `npm run build` | `71f9dd4` | 0 | "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json --port 3224 --ip 127.0.0.1` | each build | - | served the build. Stopped by its own process group after each run. |
| `node docs/reviews/2026-12-14-issue224-live-proof.cjs http://127.0.0.1:3224 <shots dir>` | `af504f7` | 1 | 58 PASS, 20 FAIL |
| the same | `927b757` | 1 | 79 PASS, 1 FAIL |
| the same | `71f9dd4` | 0 | 80 PASS, 0 FAIL |
| `node docs/reviews/2026-12-13-issue220-live-proof.cjs http://127.0.0.1:3224` | `71f9dd4` | 0 | 130 PASS, 0 FAIL |
| `rm -rf dist .vinext .wrangler .next` | - | 0 | removed after each run. `git status` shows no change. |

The base run has 78 checks, not 80. In its roadmap case no Retry button comes, so the keyboard retry check does not run.

## Red test proof

Each slice started with a failing test on the code before its fix commit. Then the fix made it pass.
All tests are in `tests/roadmap-retry-focus.test.ts`. The file has 9 tests on the base and 11 on the head.

| Slice | Test | Red result on the old code | Fix commit |
|---|---|---|---|
| U1 | an answer that is not JSON, such as an HTML error page, gives a plain message, not the parser text, that agrees with its Retry button (#220, #224) | expected `... could not be read. Wait a minute, then retry. Retry loading universities`, got `... could not be read. Retry later. Retry loading universities` | `90984a5` |
| U2 | a 200 answer with body null gives the unreadable-answer text, not the network text: the server was reached (#224 U2) | expected `Unable to load universities: The server sent an answer that could not be read. Wait a minute, then retry. Retry loading universities`, got `Unable to load universities: Could not reach the server. Check your connection and retry. Retry loading universities` | `66ed345` |
| U2 | a 200 roadmap answer with body null gives the unreadable-answer text, not "Showing the selected roadmap." (#224 U2) | expected `Unable to load roadmap: The server sent an answer that could not be read. Wait a minute, then retry. Retry loading roadmap`, got `Showing the selected roadmap.` | `2bc2403` |
| U3 | live check "no text is wider than its button" | on `927b757`: `18 of 20 clipped: "Set as target" 30.2 px, ...` | `71f9dd4` |

The test "a network failure gives a plain message ..." (#220) did not change. It still expects the network text for a `fetch` rejection.

## Live results

- Runtime: the `vite build` output, served by `wrangler dev` (workerd), as in production.
- Browser: headless Chromium through Playwright, at 1280 x 800 and 390 x 844.
- Page: `/northeastern/computer-science-mscs-sea-8b0d00dbda/explore`.
- No request leaves `127.0.0.1`.

Each case changes the first matching `/api/roadmaps` request. Later requests pass.

| # | Case | Request | Answer |
|---|---|---|---|
| 1 | U1 | university list | HTML 502 page |
| 2 | U2 | university list | 200 with body `null` |
| 3 | U2 | program list of Northeastern | 200 with body `null` |
| 4 | U2 | roadmap of the program | 200 with body `null` |
| 5 | U2 control | university list | network drop (`route.abort("failed")`) |

Each case checks these items:

1. The exact status text.
2. No "Retry later", "Failed to fetch", "not valid JSON" or "Cannot read properties" in the status.
3. The Retry button height: at least 24 px at 1280 px, at least 44 px at 390 px.
4. Enter on the Retry button: the load lands.
5. No horizontal scroll.
6. No page errors.

A sweep then opens five program pages (overview, explore, planner, courses, pathways). Each visible `.text-button` must be at least 24 x 24 px, and no text may be wider than its button.

| Check | base `af504f7` | head `71f9dd4` |
|---|---|---|
| Case 1 status | "... could not be read. Retry later." | "... could not be read. Wait a minute, then retry." |
| Cases 2 and 3 status | network text | unreadable-answer text |
| Case 4 status | "Showing the selected roadmap." (no error, no Retry) | unreadable-answer text and "Retry loading roadmap" |
| Case 5 status | network text | network text (no change) |
| Retry button at 1280 px | 160 x 18.8 px | 160 x 24 px |
| Retry button at 390 px | 160 x 44 px | 160 x 44 px |
| Lowest text button at 1280 px (explore, planner, courses) | 18.8 px | 24 px |
| "+2" and "+1" at 1280 px | 16.5 x 18.8 px and 14.3 x 18.8 px | 24 x 24 px |
| Text wider than its button | 0 | 0 |

Output at `71f9dd4`, 1280 px (sweep lines shortened to the course pages).
The 390 px lines are the same, except the width, the 44 px Retry checks and the 44 px sweep heights.

```text
PASS U1: HTML 502 for the university list at 1280 px: the status says "Unable to load universities: The server sent an answer that could not be read. Wait a minute, then retry. Retry loading universities" (Unable to load universities: The server sent an answer that could not be read. Wait a minute, then retry. Retry loading universities)
PASS U1: HTML 502 for the university list at 1280 px: no "Retry later", no engine text (Unable to load universities: The server sent an answer that could not be read. Wait a minute, then retry. Retry loading universities)
PASS U1: HTML 502 for the university list at 1280 px: the Retry button is at least 24 px high (160 x 24 px)
PASS U1: HTML 502 for the university list at 1280 px: after Retry, the load lands ("Select a university") (Select a university to browse its ready programs.)
PASS U2: 200 with body null for the university list at 1280 px: the status says "Unable to load universities: The server sent an answer that could not be read. Wait a minute, then retry. Retry loading universities" (Unable to load universities: The server sent an answer that could not be read. Wait a minute, then retry. Retry loading universities)
PASS U2: 200 with body null for the university list at 1280 px: the Retry button is at least 24 px high (160 x 24 px)
PASS U2: 200 with body null for the program list at 1280 px: the status says "Unable to load programs: The server sent an answer that could not be read. Wait a minute, then retry. Retry loading programs" (Unable to load programs: The server sent an answer that could not be read. Wait a minute, then retry. Retry loading programs)
PASS U2: 200 with body null for the program list at 1280 px: the Retry button is at least 24 px high (147 x 24 px)
PASS U2: 200 with body null for the program list at 1280 px: after Retry, the load lands ("ready programs") (5 ready programs. Other programs are still being crawled.)
PASS U2: 200 with body null for the roadmap at 1280 px: the status says "Unable to load roadmap: The server sent an answer that could not be read. Wait a minute, then retry. Retry loading roadmap" (Unable to load roadmap: The server sent an answer that could not be read. Wait a minute, then retry. Retry loading roadmap)
PASS U2: 200 with body null for the roadmap at 1280 px: the Retry button is at least 24 px high (142 x 24 px)
PASS U2: 200 with body null for the roadmap at 1280 px: after Retry, the load lands ("Showing the selected roadmap.") (Showing the selected roadmap.)
PASS U2 control: network drop for the university list at 1280 px: the status says "Unable to load universities: Could not reach the server. Check your connection and retry. Retry loading universities" (Unable to load universities: Could not reach the server. Check your connection and retry. Retry loading universities)
PASS U2 control: network drop for the university list at 1280 px: the Retry button is at least 24 px high (160 x 24 px)
PASS Text buttons on /northeastern/computer-science-mscs-sea-8b0d00dbda/courses at 1280 px: each visible one is at least 24 x 24 px (20 visible, lowest 24 px, narrowest 24 px)
PASS Text buttons on /northeastern/computer-science-mscs-sea-8b0d00dbda/courses at 1280 px: no text is wider than its button (0 of 20 clipped)
```

Each case also passed "no horizontal scroll (0 px)" and "no page errors" at both widths.

The base FAIL lines at 1280 px (text shortened):

```text
FAIL U1: HTML 502 for the university list at 1280 px: the status says "... Wait a minute, then retry. ..." (Unable to load universities: The server sent an answer that could not be read. Retry later. Retry loading universities)
FAIL U1: HTML 502 for the university list at 1280 px: the Retry button is at least 24 px high (160 x 18.8 px)
FAIL U2: 200 with body null for the university list at 1280 px: the status says "..." (Unable to load universities: Could not reach the server. Check your connection and retry. Retry loading universities)
FAIL U2: 200 with body null for the program list at 1280 px: the status says "..." (Unable to load programs: Could not reach the server. Check your connection and retry. Retry loading programs)
FAIL U2: 200 with body null for the roadmap at 1280 px: the status says "..." (Showing the selected roadmap.)
FAIL U2: 200 with body null for the roadmap at 1280 px: the Retry button is at least 24 px high (no Retry button)
FAIL Text buttons on /northeastern/computer-science-mscs-sea-8b0d00dbda/courses at 1280 px: each visible one is at least 24 x 24 px (20 visible, lowest 18.8 px, narrowest 14.3 px; small: "+2" 16.5 x 18.8 px, "+1" 14.3 x 18.8 px)
```

Screenshots of the CS 5010 course card at 1280 px, base and head, show the same layout. Only the "+2" box is larger on the head (24 x 24 px). The screenshots stay in the session scratchpad. This repository does not keep screenshots in `docs/reviews/`.

## Limits

- U3 has no unit test. Only the live check covers it. See "Why these choices".
- The sweep opens five program pages of one program, in their first state. It does not open dialogs, the inspector after a click, or a planner with issues. `/pathways` has no visible text button in its first state.
- The proof uses Chromium only. No Firefox, Safari or screen reader was used.
- The 200 with body `null` comes from `page.route`. The current API cannot send it: `app/api/roadmaps/route.ts` answers from validated files.
- A connection lost during the body read makes `response.json()` reject with a `TypeError`. That now gets the unreadable-answer text, not the network text. This follows the issue rule: only a `TypeError` from `fetch` itself gets the network text.
- Not from #224, and also on the base `af504f7`: on `/courses` at 1280 px, the footer row of a course card is wider than the card. The "Set as target" button ends past the right edge of the card. The card screenshot shows "Set as targe". This needs its own issue.
- Issue #226 also edits `app/globals.css` in parallel. This branch changes only lines 182 to 183 and 280 to 281.
