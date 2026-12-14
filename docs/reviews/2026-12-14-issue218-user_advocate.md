---
reviewed_head_sha: b8bd53aa084b406bfee1878b63e2b20e4f7948b0
---
# Issue 218 review: user_advocate (last seat, small ticket)

- Issue: johnyuencm/CoursesPlanner#218 (follow-up of #211, UA N1 and UA N2).
- Base: `bc4ce646d66b5c7f9a595781df4072da6dad7162` (origin/master).
- Reviewed head: `b8bd53aa084b406bfee1878b63e2b20e4f7948b0` (branch `claude/218-explore-test-order`).
- Seat copy: `.worktrees/seat218b`, detached at the head. Base copy: `.worktrees/seat218base`, detached at base, removed after the run.
- Runtime: production build (`npm run build`, exit 0 on head and base), served by `wrangler dev`. Head on port 3219, base on port 3220.
- Browser: Playwright Chromium, 1280 x 800 and 390 x 844.
- This seat ran every live check again. It did not trust the earlier records.

## Verdict

**PASS-WITH-NITS**

The job of the ticket is done for the student who uses a screen reader:

- When the map lands, the map summary does not speak. "Course map loaded." is the one polite status message from the map change.
- Each later change of the map summary speaks: a filter change, a scope change and a Find result.
- The full screen message keeps its own line, as on base.
- The heading row has the same layout as base, to the pixel, at both widths.

The nits are older than this change. None blocks merge.

**No real screen reader ran.** This Linux container has no NVDA, JAWS or VoiceOver. The DOM mutation log of live regions is the proxy for speech:

- "changed": a DOM change inside a live region that was in the page. Every screen reader reads it.
- "added": a live region added with its text. Some screen readers read it.

```text
map lands                 first change (filter, Show, Find)      later changes
+----------------------+  +-------------------------------+      +-------------------------+
| plain text  (silent) |->| text moves into the region    |----->| region text changes     |
| empty region         |  | "changed" -> speaks           |      | "changed" -> speaks     |
| "Course map loaded." |  +-------------------------------+      +-------------------------+
|   -> speaks          |
+----------------------+
```

## Findings

| ID | Severity | Where | Finding |
|---|---|---|---|
| U1 | low | `components/course-graph.tsx:863`, `:812`, `:880` | The zoom readout `<span className="graph-zoom-readout" aria-live="polite">` mounts with "100%" at the same time as the map. The live log shows it as "added" at 472 to 481 ms on head, just before "Course map loaded." (496 to 509 ms). So a screen reader that reads added live regions can still hear "100%" at land. This is the same class of problem as N2, and it is older than this change (base: 419 to 449 ms). The find status (`:812`) and the full screen message (`:880`) also mount with their text, but they follow a user action, so the message is expected there. The verification record lists all three as possible follow-ups. File the zoom readout as a follow-up ticket, so "one message at land" is true for every screen reader. |
| U2 | low | Explore page, map load | The stress walk gives M1 FAIL: CLS 0.245 when the map data lands (limit 0.1). Base gives the same CLS 0.245 in two runs. Head gives 0.245 in three runs. So this change does not cause it. It is outside the ticket. |
| U3 | low | issue "Expected", item 2 | No check with a real screen reader. The DOM log removes the cause (no summary text in a live region at mount), so the human check is a confirmation, not a gate. The tech_lead and project_manager record has the same item (F3). |

No high or medium finding. No regression found against base.

## Live results

### 1. Map lands: only one map message speaks

Live-region log from a cold load of `/northeastern/computer-science-mscs-sea-8b0d00dbda/explore` (this seat's own walk script, all `[role=status]`, `[role=alert]` and `[aria-live]` regions):

```text
base 1280 px                                         head 1280 px
149 ms added   roadmap-selector  Loading universities…       183 ms added   (same)
149 ms added   loading-state     Loading the course map…     183 ms added   (same)
259 ms changed roadmap-selector  Select a university…        263 ms changed (same)
449 ms added   SPAN  8 courses. 8 relationships. Selected …   -- not present --
449 ms added   graph-zoom-readout  100%                      481 ms added   graph-zoom-readout  100%
474 ms changed sr-only  Course map loaded.                   509 ms changed sr-only  Course map loaded.
```

The 390 px runs give the same events (base 419 / 454 ms, head 472 / 496 ms).

- The roadmap-selector messages are inside a closed disclosure. They do not speak. They are older than this change.
- "Loading the course map…" is the loading state. It speaks by design (#140).
- The map summary "added" event is gone on head. That is the fix.
- The zoom readout "100%" stays. See U1.

### 2. Filter, scope and Find: the summary speaks

| Step | 1280 px head | 390 px head | Base |
|---|---|---|---|
| "Only my planned" on (first change) | changed: "2 courses. 1 relationship. Selected CS 5010, 6 in focus." | same | same text, same kind |
| "Only my planned" off (later change) | changed: "8 courses. 8 relationships. Selected CS 5010, 6 in focus." | same | same |
| "Critical path to target" on, no target | the summary does not change; the `announcement` region speaks "Choose a target course or career direction to see the critical path." | same | same |
| Find "CS 25", pick CS 2550 | region text "2 courses. 1 relationship. Selected CS 2550, 2 in focus."; focus stays in `#graph-find` | same (proof script) | same visible text |

The implementer proof script (`docs/reviews/2026-12-14-issue218-browser-proof.cjs`) ran again on the head build: **26 PASS, 0 FAIL** at 1280 px and 390 px.

### 3. Full screen blocked message

`requestFullscreen` was made to reject, then Full screen was clicked.

| Build | Width | display | font size | color | width / line | position | lines |
|---|---|---|---|---|---|---|---|
| base | 1280 | block | 11px | rgb(138, 86, 10) | 606 / 630 | last line of the heading | 1 |
| head | 1280 | block | 11px | rgb(138, 86, 10) | 606 / 630 | last line of the heading | 1 |
| base | 390 | block | 11px | rgb(138, 86, 10) | 340 / 364 | last line of the heading | 2 |
| head | 390 | block | 11px | rgb(138, 86, 10) | 340 / 364 | last line of the heading | 2 |

(The line width includes the heading padding of 24 px.) Contrast of the message color on white is 6.15:1. The text is readable and has its own line on both widths.

### 4. Heading row: no visual change

- Every direct child of `.graph-panel-heading` has the same x, y, width, height, font size and color on base and head, at both widths. The heading height is 233 px at 1280 px and 437 px at 390 px on both.
- Pixel diff of the heading screenshots, base against head:

| Screenshot | Same size | Different pixels | Where |
|---|---|---|---|
| 1280 px at land | yes | 193 | summary line only, anti-aliasing |
| 390 px at land | yes | 0 | - |
| 1280 px after Find | yes | 114 | summary line only |
| 390 px after Find | yes | 0 | - |
| 1280 px full screen blocked | yes | 114 | summary line only |
| 390 px full screen blocked | yes | 83 | summary line only |

A 2x crop of the summary lines shows the same glyphs, size and color. The small diff is sub-pixel text rendering. The inner region is `display: flex` from `.graph-panel-heading span` (tech_lead F5). A person cannot see it. Summary contrast: rgb(100, 109, 123) on white is 5.23:1.

## UX mechanics stress walk

Config: home = Plan page (`/planner`), screen = Explore (from the main navigation), list = Explore map (`/api/catalog`, throttled 2500 ms), no send action (the change has none). Head build, 390 px:

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Explore | PASS | 1 press(es) |
| D1 | No empty state before the first answer | Explore map | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Explore map | FAIL | CLS 0.245 (base: 0.245, see U2) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

Manual items:

| # | Result | Reason |
|---|---|---|
| N1 | PASS | Plan, then Explore, then back lands on Plan (N2 run). |
| N3 | NOT TESTED | No flow with a submit in this change. |
| N4, N6 | PASS | A direct load of the Explore URL opens Explore; reload restores it (every walk starts from the URL). |
| N5 | NOT TESTED | No list scroll in this change. |
| L1 | PASS | Automated. |
| L2, L3, L4 | NOT TESTED | No layer in this change. |
| D1 | PASS | Automated. |
| D2 | PASS | Page change Plan, then Explore: the map shows at once, and nothing speaks (proof script). |
| D3 | FAIL (old) | CLS as in M1. Same on base. |
| D4, D5 | NOT TESTED | No error or offline path in this change. |
| A1 | NOT TESTED | No timing below 100 ms was measured. The summary changed within the 800 ms wait after each click. The change adds no async step. |
| A2, A3, A4, A5, A6 | NOT TESTED | No send action in this change. |
| M1 | FAIL (old) | See U2. |
| M2 | PASS | The summary text changes in place; the heading geometry does not change. |
| M3, M4, M5 | NOT TESTED | No transition in this change. |

No FAIL on N2, N3, L1, D1 or A2.

## Shneiderman rules and usability

| Rule | Note |
|---|---|
| Consistency | The summary looks the same before and after the first change. Each status message in the heading keeps the same line and size as on base. |
| Shortcuts | Not changed. Find, Enter and the history buttons work as on base. |
| Informative feedback | Better. A screen reader user hears each filter, scope and Find result. The landing is one map message, not two (except U1). |
| Closure | "Course map loaded." closes the loading state. It does not repeat after a later change or a page change. |
| Simple error handling | The full screen blocked message says what failed and what still works. It keeps its own line. |
| Easy reversal | "Only my planned" off brings back the old summary, and it speaks. |
| Internal locus of control | Focus stays in the find field after a Find. No focus moves. Nothing speaks without a user action, except the landing message. |
| Short-term memory load | The summary names the selected course, so the user does not need to remember it after a Find. |
| Clarity, hierarchy | The summary stays on its own small line under the controls. No change. |
| Accessibility | Contrast 5.23:1 (summary) and 6.15:1 (full screen message). No information by color alone. Keyboard paths are not changed. No real screen reader ran (U3). |

## Commands

| Command | Exit | Result |
|---|---|---|
| `npm run build` (head, `.worktrees/seat218b`) | 0 | build complete |
| `npm run build` (base, `.worktrees/seat218base`) | 0 | build complete |
| `npx wrangler dev --config dist/server/wrangler.json --port 3219 --ip 127.0.0.1` (head) | - | served, stopped after the run |
| `npx wrangler dev --config dist/server/wrangler.json --port 3220 --inspector-port 9330 --ip 127.0.0.1` (base) | - | served, stopped after the run. Without `--inspector-port` the second server fails with "Address already in use". |
| `NODE_PATH=/usr/local/lib/node_modules_global node docs/reviews/2026-12-14-issue218-browser-proof.cjs http://127.0.0.1:3219` | 0 | 26 PASS, 0 FAIL |
| this seat's live-region and layout walk (scratchpad script, base and head, both widths) | 0 | results above |
| `node stress-walk.mjs ux-walk.json` (head, 3 runs; base, 2 runs) | 0 | 3 PASS, 1 FAIL (M1, CLS 0.245 on both) |

`.next`, `dist/` and `.vinext/` were deleted in both seat copies. The base worktree was removed. Both servers were stopped.
