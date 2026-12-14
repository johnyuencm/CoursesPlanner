---
reviewed_head_sha: 857793520343426d5873a636ffb4f2937f70cea4
---
# Issue 220 review: user_advocate (last seat)

- Repo: `johnyuencm/CoursesPlanner`, issue #220 (U1 to U3 from `docs/reviews/2026-12-13-issue156-user_advocate.md`).
- Review copy: `.worktrees/seat220`, detached at `8577935`. Code head is `75f352f`. Base: `bc4ce64` (`origin/master`).
- Earlier seat: `docs/reviews/2026-12-13-issue220-tech_lead-project_manager.md` (PASS-WITH-NITS at `595f4b8`). N1 is fixed in `75f352f`. N2 (screen reader speech) goes to a ready-for-human issue.
- This seat ran the build, the live proof and its own keyboard walk on the production runtime (`wrangler dev`). It did not trust the verification record.

## Verdict

**PASS-WITH-NITS.** No high or medium finding.

The student who meets a failed load now gets a plain cause, a matching Retry, and one stable focus point.
The three messages are plain. No raw engine text ("Failed to fetch", "not valid JSON") reaches the screen in any flow that this seat ran.
The nits are copy and pre-existing items. None blocks the job.

```mermaid
flowchart LR
  F["Load fails"] --> E["Status line: Unable to load NOUN: plain cause + Retry loading NOUN"]
  E -- "Tab, Enter" --> L["Focus on status line: Loading NOUN…"]
  L -- "fails again" --> E2["Same status line keeps focus. Text changes once."]
  L -- "lands" --> S["Focus on University or Program select"]
  E2 -- "Tab" --> R["Retry loading NOUN"]
```

## Job to be done

A student wants to look at another university's program roadmap. The load fails.
The student must know three things: what failed, whether it is their fault, and what to do now.

| Cause | Text on screen (live, 390 px) | Tells what failed | Tells what to do |
|---|---|---|---|
| Network drop | `Unable to load universities: Could not reach the server. Check your connection and retry.` | yes | yes |
| HTML 502 page | `Unable to load universities: The server sent an answer that could not be read. Retry later.` | yes | yes (see U1) |
| JSON 503 with reason | `Unable to load universities: Roadmap storage is not configured.` | yes | Retry button only |
| JSON 500, no reason | `Unable to load universities: Universities could not be loaded.` | yes | Retry button only |

Each message is next to the select it blocks, in red text, with a Retry button one Tab away. The job is done.

## Live runs

| Command | Result |
|---|---|
| `npm run build` | exit 0, "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json --port 3222 --ip 127.0.0.1` | served the build. Stopped by its own process id after the runs. |
| `NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-13-issue220-live-proof.cjs http://127.0.0.1:3222 <scratch>` | exit 0. **130 PASS, 0 FAIL** (6 retry flows plus Back, at 1280 and 390 px). |
| Own keyboard walk (Playwright, `require('playwright')`), 6 cases | results below |
| `stress-walk.mjs` (designing-ux-mechanics) on the Explore page at phone width | 3 PASS, 1 FAIL (M1, pre-existing, #162) |
| Own double-press test on Retry | 3 x Enter gives 1 request |
| `rm -rf dist .vinext .wrangler` | done. `git status` shows only this file and the `node_modules` symlink. |

### Own keyboard walk

The walk blurs focus, presses Tab from the page top until the Retry button, presses Enter, and records each status text change with a `MutationObserver`.

| Case | Tabs to Retry | After Enter | Status text sequence (deduplicated) | After fail |
|---|---|---|---|---|
| Network drop, 390 px | 14 | `DIV[role=status]` focus-visible, "Loading universities…" | Loading, then the error. 2 states. | focus stays on status line, Shift+Tab gives University select, Tab gives Retry |
| Network drop, 1280 px | 17 | same | same | same |
| HTML 502, 390 px | 14 | same | same | same |
| JSON 503 with reason, 390 px | 14 | same | same, reason kept | same |
| JSON 500, no reason, 390 px | 14 | same | same, fallback text | same |
| HTTP 200, body `null`, 390 px | 14 | same | error says "Could not reach the server…" (see U2) | same |

- Live region: the status text changes exactly once per state (Loading, then error). No intermediate or repeated text is written. So the live region has one error event to read.
- Focus ring: the status line shows `outline: solid 2px rgb(29, 78, 216)` with `:focus-visible` true at both widths. At 390 px the ring wraps the full error and button box (332 x 85 px, inside the 390 px view).
- Contrast: error text `rgb(155, 41, 51)` on white is about 7.6:1. Button text `rgb(165, 13, 37)` on white is about 7.8:1. Focus ring blue on white passes 3:1. The error is not shown by colour alone ("Unable to load …").
- 390 px: no horizontal scroll in any case. The Retry button is 160 x 44 px (touch size from `app/globals.css:950`).

### Stress walk (designing-ux-mechanics)

Config: Explore page as home, the open selector as a screen, the university list (`/api/roadmaps`, delayed 2500 ms) as a list, empty selector `.roadmap-selector-status .muted`.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Selector open | PASS | 0 press(es) |
| D1 | No empty state before the first answer | University list | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | University list | FAIL | CLS 0.245 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

M1 is the same CLS 0.245 as on base in the #156 review. Issue #162 tracks it and is open. Not made by #220.

### Manual checklist

| # | Result | Reason |
|---|---|---|
| N1 | PASS | Disclosure, no navigation. Back from the selector state is the Back button (live proof Back flow, focus to University select). |
| N2 | PASS | Stress walk. |
| N3 | NOT TESTED | No send flow that adds history. |
| N4, N6 | NOT TESTED | Not changed by #220. |
| N5 | PASS | Focus returns to a stable control after each retry and after Back (live proof). |
| L1 | PASS | Stress walk. |
| L2, L3, L4 | NOT TESTED | No layer in this change. No confirm dialog. |
| D1 | PASS | Stress walk. |
| D2, D5 | NOT TESTED | No cache layer in the selector. Offline shows the network message, not cached data. |
| D3 | PASS for the selector text; page CLS see M1 | Status text changes in place. |
| D4 | PASS | Every error is in place, says the cause in plain words, and offers a Retry. Copy nit U1. |
| A1 | PASS | Enter moves focus and shows "Loading …" at once (300 ms sample). |
| A2 | PASS | 3 x Enter on Retry: 1 request. The button goes away while the load runs. |
| A3 | NOT TESTED | No user input in this flow. |
| A4, A6 | NOT TESTED | No optimistic or costly action. |
| A5 | PASS | Back while programs load: focus on University select, no late error (live proof Back flow). |
| M1 | FAIL, pre-existing | #162. |
| M2 to M5 | NOT TESTED | No motion in this change. |

## Findings

| ID | Severity | Location | Finding | Fix |
|---|---|---|---|---|
| U1 | low | `components/roadmap-selector.tsx:32` | The unreadable-answer text ends "Retry later." The Retry button is next to it and works now. The two words give the student two different instructions. The text also does not say that the problem is not on the student's side. | Change the copy to tell the student to wait and press Retry, for example "The server sent an answer that could not be read. Wait a minute, then retry." Update the test and the `UNREADABLE` string in the live proof. |
| U2 | low (disclosed by TL) | `components/roadmap-selector.tsx:31` | Every `TypeError` gives "Could not reach the server. Check your connection and retry." Live: an HTTP 200 with body `null` shows this text, but the server was reached. The student checks a good connection for nothing. The current API cannot send `null`, so this is not reachable today. | Accept, or limit the network text to a `TypeError` thrown by `fetch` itself (catch it around the `fetch` call only). |
| U3 | low, pre-existing | `app/globals.css:181`, live 1280 px | At desktop width the Retry text button is 160 x 19 px. WCAG 2.5.8 asks for 24 x 24 px or enough space around. At 390 px it is 44 px high. Not made by #220. | Optional: give `.text-button` a 24 px minimum height at all widths. |
| U4 | low, pre-existing | Explore page | Stress walk M1: CLS 0.245 when the university list lands. Same as base. | Tracked in #162 (open). No action here. |
| U5 | process | issue #220 AC 2, second sentence | Screen reader speech is not tested. This seat proved the structure: focus on a `status` node, one text change per state, no named generic. It did not hear NVDA or VoiceOver. | Move to the ready-for-human issue, as planned for TL+PM N2. Do not tick that box or write "Closes #220" until that issue exists and is linked. |

No finding blocks merge.

## Interaction design (Shneiderman)

| Rule | Note |
|---|---|
| Consistency | Loading text, error text and button use one noun per flow (`listNoun`, `:81`). All four retries and Back use the same focus pattern. |
| Shortcuts | One Tab from the status line to Retry. Enter works. No extra key is needed. |
| Informative feedback | "Loading NOUN…" on press, then a plain cause. The pressed noun now matches (U1 of #156 fixed). |
| Closure | Success moves focus to the select and shows the next prompt ("Select a university…", "N ready programs"). |
| Simple error handling | Plain cause, in place, with Retry. Copy nit U1. |
| Easy reversal | Back to the current program resets the selector. The plan does not change. |
| Internal locus of control | Focus does not move on a first failure that the student did not start. After a failed retry, focus stays where the student pressed. |
| Short-term memory load | The cause and the action are in one line. The student does not need to remember what they pressed. |
| Clarity, hierarchy | Error in red under the select, button bold. Readable at 390 px. |
| Accessibility | Visible focus ring, 7.6:1 text contrast, not colour alone, keyboard path complete. Speech not tested (U5). |

## Acceptance check

| AC (issue #220) | Live evidence (this seat) | Status |
|---|---|---|
| The status text after a retry uses the same noun as the pressed button. | Live proof flows 1 to 6 at 2 widths. Own walk: "Retry loading universities" gives "Loading universities…". | Done |
| The focused error element has a role that permits a name, or focus stays on the status line. | Live proof accessibility tree: focus role `status`, no named generic, error span without `tabindex`. Own walk: focus stays on `DIV[role=status]` after a failed retry. | Done (focus stays on the status line) |
| Test once with NVDA or VoiceOver: the error text is read once. | Structure only: one text change per state. No screen reader. | Not done: needs a human (U5) |
| A network failure shows a plain message, not "Failed to fetch". | Live proof and own walk: "Could not reach the server. Check your connection and retry." HTML 502 also plain (N1 fix). | Done |
| Tests cover each change. `npm test`, typecheck and build pass. | Build exit 0 here. `npm test` and typecheck not run again by this seat (TL+PM ran them: 439/439). | Done per TL+PM; build checked here |

## Not checked

- Screen reader speech (NVDA, VoiceOver, TalkBack). No screen reader in a cloud session.
- `npm test` and `npm run typecheck` at `75f352f` (the verification record and TL+PM cover them).
- Firefox and Safari. Only Chromium ran. Their `TypeError` texts are from TL+PM general knowledge.
- Whether `aria-busy="true"` on the `<details>` makes some screen readers skip the "Loading …" announcement. The error comes after `aria-busy` goes back to `false`, so the error read is not affected.
- The "Loading …" text can be read twice (focus plus live region). This is from #156 and out of scope.
- The raw server reason text (for example "Roadmap storage is not configured.") is operator wording. It is pre-existing and out of scope.
