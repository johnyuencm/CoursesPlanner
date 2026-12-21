---
reviewed_head_sha: 623d9b4ee47e41fe5f44851203ea87191dcc4a32
---

# Issue #247: user_advocate review

- Base: `1462b095b393b0e3e4e99a04a802fc99158efb0d` (origin/master). Head: `623d9b4`.
- Seat: user_advocate (last seat), after the TL+PM record `docs/reviews/2026-12-20-issue247-tl-pm.md`.
- User: a student who plans courses, often with a screen reader or only a keyboard.
- Job: pick a target course, hear that it worked, know how to change it later.
- Out of scope here (moved to CoursesPlanner#284): TL+PM L1 (field accessible name) and L3 (focus after Clear target).

## Verdict

**FAIL.** One M finding: the new target toast removes the Undo of a plan change. Undo is the only full reversal of "Mark completed". One L finding.

```mermaid
flowchart TD
  A["Mark completed"] --> B["Toast: CS 5010 marked completed ... + Undo (stays until dismissed)"]
  B --> C["Set as target"]
  C --> D["Toast: CS 5010 is your target. (Undo gone, hides after 6 s)"]
  D --> E["Clear completion: status back, course NOT back in its semester"]
```

## Evidence (production runtime)

`npm run build` (exit 0), then `npx wrangler dev --config dist/server/wrangler.json --port 8837 ...`.

| Check | Result |
|---|---|
| `docs/reviews/2026-12-20-issue247-live-proof.cjs` | 30 PASS, 0 FAIL |
| `docs/reviews/2026-12-15-issue243-live-proof.cjs` | 345 PASS, 0 FAIL |
| Own Playwright walk, keyboard only, 1280 and 390 px | see below |

Own walk (scratch script, not in the repo):

| Step | 1280 px | 390 px |
|---|---|---|
| Full AX tree: nodes with description "Change it in My Target at the top." | `button:Current target` only | same |
| Full AX tree: hint text as stray page text | 0 nodes | 0 nodes |
| Target toast text | "CS 5010 is your target." | same |
| Target toast lifetime (no hover, no focus) | 6064 ms | 6066 ms |
| Toast box overlaps the focused button | no | no |
| My Target field position at scroll 0 | y=31, top bar 65 px high | y=60, top bar 179 px high (wraps to 2 rows) |
| Field position after scroll of 2555 / 3044 px | y=31 (sticky) | y=60 (sticky) |
| Course dialog: Mark completed, then Enter on Set as target | Undo toast replaced by target toast | same |
| `/explore` Clear target with Enter | toast "... is no longer your target.", focus `BODY` (#284) | same |

"At the top" is true at 390 px. The top bar wraps but stays sticky at the top, and the field is in its second row. Inside the course dialog the top bar is inert, so the student must close the dialog first. Escape does that, so the hint stays usable.

## Findings

| ID | Rank | Location | Finding | Evidence | Fix |
|---|---|---|---|---|---|
| M1 | M | `components/target-path.tsx:363` (Set as target), `:309` (Clear target); toast model `components/app-provider.tsx:198-203`, `components/app-shell.tsx:120-123` | The new target toast replaces the one toast. If that toast carries Undo for a plan change, Undo is lost. Before #247, Set as target was silent, so the Undo stayed. The plain case is the course dialog: the student presses "Mark completed", then "Set as target" in the same footer. "Mark completed" also removes the course from its planned semester (`app-provider.tsx:407`). "Clear completion" (`status === "none"`) does not put it back. Only Undo does (`app-provider.tsx:412`). So the student loses the semester placement and must re-add the course by hand. A screen reader user hears only "CS 5010 is your target." and is not told that Undo went away. This breaks Shneiderman "easy reversal" and is a regression of #247. | Live, both widths: after Mark completed the toast is "CS 5010 marked completed. Removed from planned semesters to avoid double counting. / Undo". After Enter on Set as target it is "CS 5010 is your target." with no Undo. Code read: `setCourseStatus(code, "none")` keeps `semester.courses` as they are. | Do not let a target toast remove an Undo. For example: when the current notice has an `action`, keep that notice and its Undo, and put the target sentence in front of its message. Or give `announce` an option that skips the replace when an `undoesPlanChange` notice is still valid. Add a unit test and a live-proof step: Mark completed, then Set as target, then Undo is still there. |
| L1 | L | `components/target-path.tsx:309` | Clear target has no Undo. The toast names the old code, so the student can type it again in My Target. But one key press removes the target, and a toast with Undo is the house pattern for a destructive change. Low, because the target is one value and is easy to set again. | Live: toast "CS 5010 is no longer your target." has no action. | Optional: add `action: { label: "Undo", run: () => setCourseTargetCode(code) }`. Note that a toast with an action has no timer, so it stays until dismissed. |

## Shneiderman and usability notes

| Rule | Note |
|---|---|
| Consistency | Wording matches other toasts ("CS 5010 marked completed."). Same toast region, tone and 6 s timer. OK. |
| Shortcuts | Enter or Space on the button. The top-bar field is a faster path for frequent users and stays silent, which is right because the field shows the code. OK. |
| Informative feedback | Heard alone, "CS 5010 is your target." is clear. The status region is `role="status"`, `aria-live="polite"` and exists before the text changes. OK. |
| Closure | Toast plus the button label change to "Current target" close the action. OK. |
| Error prevention / handling | A second press on Current target does nothing and says nothing. OK. |
| Easy reversal | Broken by M1. See also L1. |
| Locus of control | The toast does not move focus. Focus stays on the button. OK. |
| Memory load | The hint tells where to change the target, so the student does not need to remember it. OK. |
| Accessibility | The hint is a description, not a name, so the name stays "Current target". There is no stray hint text in the AX tree. No meaning by color alone (toast has a check icon and text). OK. |

App UI mechanics: the `designing-ux-mechanics` stress-walk table was not run. This change adds no screen, layer or navigation; it adds one description and two toasts. The live walk above covers the toast and focus mechanics that the change touches (N2/N3/L1/D1/A2 are not affected except the toast replace in M1).

## What this review did not check

- Real screen readers (NVDA, VoiceOver). The evidence is the Chrome AX tree.
- Firefox and Safari.
- The `designing-ux-mechanics` `stress-walk.mjs` run (reason above).

## Cleanup

The wrangler server that this seat started (port 8837) is stopped by PID. `dist`, `.next`, `.vinext` and `.wrangler` are deleted. `git status` shows only the `node_modules` symlink.
