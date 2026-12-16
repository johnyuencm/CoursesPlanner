---
reviewed_head_sha: cdba888d4ab198f41f69dc4e8321bd8a753b07c8
---
# Issue 233 review: user advocate

- Issue: johnyuencm/CoursesPlanner#233 (Explore map live regions speak at mount).
- Base: `3420ed924d08681c44dc41ff9bb2f1d559bbbece`. Head: `cdba888`.
- Review copy: `.worktrees/seat233ua` (detached). This seat did not change product files.
- Seat runs last, after the tech_lead and project_manager record (`docs/reviews/2026-12-16-issue233-tech_lead-project_manager.md`, PASS-WITH-NITS).

## Verdict

**PASS-WITH-NITS.** No high or medium findings. Two low findings. Both are older than this change and outside its scope.

The change does what the student needs:

- The map no longer says "100%" when it lands.
- Each zoom change, each find result and each full screen message still speaks.
- A sighted student sees no change in text or layout at 390 px and 1280 px.

```
student action             base (speech)                     head (speech)
--------------             -------------                     -------------
map lands          ---->   "100%" (mount, some SRs)  ---->   silent (correct)
Zoom in / out      ---->   "125%"                    ---->   "125%"
100% / Fit         ---->   "100%" / "58%"            ---->   "100%" / "58%"
type first char    ---->   "0 of 141" (mount, some   ---->   "0 of 141" (change,
                            SRs only)                         all SRs)
Full screen fails  ---->   message (mount, some SRs) ---->   message (change)
Full screen again  ---->   message (remount)         ---->   message (empty, then text)
```

## Live check (what this seat ran)

| Step | Result |
|---|---|
| `npm run build` on head | "Build complete." |
| `npm run build` on base (temporary worktree, removed after) | "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json` on 8793 (head) and 8794 (base) | Both served. Both stopped by PID after the probes. |
| `docs/reviews/2026-12-16-issue233-ua-probe.cjs` (new, this seat) on head and base, 1280 px and 390 px | Table below. A MutationObserver over `[role=status],[aria-live],[role=alert]` logs each text that a live region gets. |
| `docs/reviews/2026-12-16-issue233-layout-probe.cjs` on head and base | Layout of all 12 states (6 states x 2 widths) is equal to the 0.01 px. The only difference: on base the find and full screen wrappers do not exist before use (`null`); on head they exist and are empty (`""`). |

The probe blocks `requestFullscreen`, so the "blocked" message shows. The probe uses Chromium. No real screen reader was used.

### Speech log on head (1280 px; 390 px gives the same speech, except Fit says "32%")

| Step | Live region text logged on head | Focus after the step |
|---|---|---|
| Map lands (2.5 s wait) | Only `roadmap-selector-status` ("Loading universities…", then "Select a university…"). No map region. | Skip link (page start) |
| Zoom in with keyboard (Enter) | "125%" | Zoom in |
| Zoom in with keyboard (Space) | "150%" | Zoom in |
| Click Zoom out | "125%" | Zoom out |
| Click 100% | "100%" | 100% |
| Click 100% again (no change) | nothing | 100% |
| Click Fit | "58%" | Fit |
| Ctrl+F | nothing | `#graph-find` |
| Type "c", "s", "5" | "0 of 141", "0 of 106", "0 of 31" | `#graph-find` |
| Enter (next match) | "1 of 31", then the summary "8 courses. 10 relationships. Selected CS 5004, 8 in focus." | `#graph-find` |
| Type "zzzz" | "No matches" | `#graph-find` |
| Clear the search | nothing (region empties) | `#graph-find` |
| Full screen (blocked) | "Full screen was blocked. You can still zoom and scroll the map here." | Full screen |
| Full screen again (blocked) | the same message again | Full screen |

On base, the same run logs one more item at landing: `mount:graph-zoom-readout:"100%"`. On base, the first find result and both full screen messages are `mount` events. Chrome does not read a region that mounts with its text. On head, each of these is a `change` in a region that was already in the page.

`aria-describedby="graph-find-status"` on `#graph-find` resolves in all steps on head. On base, it pointed at no element before a search.

## Questions from the brief

| Question | Answer |
|---|---|
| Is anything now silent that a student needs to hear? | No. Zoom by the +, -, 100% and Fit buttons speaks (keyboard and pointer). The find count speaks from the first character. The full screen message speaks, also on a second try. |
| Is anything spoken that is noise? | No new noise. "100%" at landing is gone. The per-keystroke find count is older (U1). |
| Visible change at 390 px and 1280 px? | None. The layout probe gives equal boxes and equal visible text in 12 of 12 states. |
| Focus and keyboard paths | Focus stays on the button that the student pressed, and on `#graph-find` while the student types. Ctrl+F moves focus to the find field. No trap. |

## Findings

| ID | Severity | Location | Finding |
|---|---|---|---|
| U1 | low (older than #233) | `components/course-graph.tsx:733` | The find count speaks on each keystroke ("0 of 141", "0 of 106", "0 of 31"). "0 of N" means "N matches, none selected". A screen reader user can hear "zero" as "no result". Base has the same text and the same speech after the first character. #233 only makes the first one speak in all browsers, which is correct. |
| U2 | low (older than #233, outside the map) | `components/roadmap-selector.tsx:173` | On the Explore page, the `roadmap-selector-status` region (`role="status" aria-live="polite"`) mounts with "Loading universities…" and then says "Select a university to browse its ready programs." at landing. This is the same mount-speech class as #233, but in the program selector. The issue scope is the map heading, so this change correctly leaves it. Candidate for a follow-up ticket. |

No finding against the change itself. The TL+PM findings L1 (window keydown trap, now a `shortcut:` comment at `components/course-graph.tsx:140`), L2 (`:has()` fallback) and L3 (`userActed` never resets) were not re-opened. The live run shows no path where L1 or L3 removes speech that a student needs.

## Interaction design (Shneiderman)

| Rule | Note |
|---|---|
| Consistency | All four heading regions now use one rule (`QuietStatus`). Same speech model for summary, zoom, find and full screen. |
| Shortcuts | Ctrl+F and Enter in the find field work. Unchanged by #233. |
| Informative feedback | Better than base: the first find result and the full screen message now speak in Chrome. Pressing 100% at 100% gives no speech; the visible readout already shows 100%. Acceptable. |
| Closure | "1 of 31" plus the summary "Selected CS 5004" closes a find step. |
| Simple error handling | "No matches" and "Full screen was blocked. You can still zoom and scroll the map here." speak. The second message tells the student what still works. |
| Easy reversal | Zoom out, 100% and Fit undo a zoom. Clearing the search empties the region silently. Unchanged. |
| Internal locus of control | Nothing speaks before the student acts, except the program selector (U2). Better than base. |
| Short-term memory load | The zoom value and find count stay visible. Unchanged. |

Clarity and hierarchy: no visible change. Accessibility: no information by color alone in the changed parts (the amber full screen message also has text). Keyboard: all changed controls work with Enter and Space.

## App UI mechanics (designing-ux-mechanics)

This seat did not run `stress-walk.mjs` or the full `checklist.md`. Reason: the change is speech-only. It adds no screen, layer, navigation, loading state or action. The seat ran a focused live probe instead (above), with a base-to-head layout comparison. The items that the change can touch:

| Item | Result | Reason |
|---|---|---|
| N2, N3 (getting stuck, back) | NOT TESTED | No navigation change in the diff. |
| L1 (false information) | PASS | Visible readout, find count and full screen text are equal to base in all 12 states. Spoken text equals visible text. |
| D1, A2 (duplicate action) | PASS | Each click logs one speech item. A repeat full screen click speaks once more, as on base. |

## Limits of this review

- No real screen reader (NVDA, JAWS, VoiceOver, TalkBack). The probe logs DOM changes in live regions, not speech.
- Chromium only.
- The "Course map loaded." status did not show: the local build loads too fast for `load.shown` (`components/explore-workspace.tsx:33`). Its interaction with #233 is covered by `tests/explore-loaded-status.test.ts`, which this seat did not re-run.
