---
reviewed_head_sha: 0962024502e1bff5f4f2e056790e67e622db28f3
---
# Issue 153 review: user_advocate (runs last)

Verdict: **PASS-WITH-NITS**. No blocker. No high or medium finding.

Seat: detached checkout `.worktrees/seat153` at `0962024`. Product code is the same as `74736fb` (`0962024` adds docs only).

## Job to be done

A screen-reader user opens the Plan page. The catalog loads. The user must learn, without sight, when the planner can be used. Before this change, the loading status disappeared and nothing was said.

```text
open Plan --> "Loading the course map ..." (status, polite)
          --> board lands --> "Course map loaded." (status, polite, once)
          --> later renders --> silent
fail      --> "The course catalog did not load ..." (alert) --> Try again (focus moves to h1)
          --> "Loading the course map ..." --> "Course map loaded."
page change, catalog already loaded --> silent (route announcer reads the page title)
```

Result: the change does the job. The user hears a start and an end. The two texts pair ("Loading the course map" / "Course map loaded."). Each load gives one message.

## Live behavior (this seat ran it)

Build and server:

| Command | Result |
|---|---|
| `npm run build` | exit 0, "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json --port 3253 --ip 127.0.0.1` | HTTP 200 on `/northeastern/computer-science-mscs-sea-8b0d00dbda/planner` |
| `node docs/reviews/2026-12-12-issue153-browser-proof.cjs http://127.0.0.1:3253` | `16 PASS, 0 FAIL` (same rows as the verification record) |
| After the run | Server PIDs 11804, 11820, 11827, 11853, 13184 stopped; 0 wrangler or workerd processes left. `dist/` is untracked (`git ls-files dist` = 0) and was deleted. `git status` clean except the `node_modules` symlink. |

Extra checks by this seat (scratch Playwright scripts, Chromium, catalog delayed with `page.route`):

Accessibility tree of `main`, catalog delayed 1.5 s, before the board lands:

```text
- heading "Build your plan" [level=1]
- paragraph: Your local plan remains available for backup while the catalog loads.
- text: Saved on this device
- status                         <- #153 region, empty, silent
- status:
  - heading "Loading the course map" [level=2]
  - paragraph: Reading the official catalog and the plan saved in this browser.
```

After the board lands (browse order around the region):

```text
- button "Restore backup"
- status                         <- PlanBackup message, empty
- link "View on map"
- button "Review audit"
- button "Add course"
- status: Course map loaded.     <- #153 region
- region "Path to target":
```

CDP `Accessibility.getFullAXTree`: the region has `live=polite, atomic=true, relevant=additions text`. Child text "Course map loaded.".

Live-region DOM changes (MutationObserver, from page start):

| Case | Sequence that a screen reader gets | Focus after land |
|---|---|---|
| Desktop 1280 px, catalog +1.5 s | loading state, then at 1689 ms "Course map loaded." | `BODY` (unchanged; reading cursor stays at the top) |
| Phone 390 px, no delay | loading state at 33 ms, then at 179 ms "Course map loaded." | `BODY` |
| Fail 503, then Try again (Enter) | "Loading the course map", then "Course map loaded." | `H1 'Build your plan'` (existing #145 behavior) |
| Plan, Change college or program, same program, nav Plan | `[]` (silent; region text "") | n/a |
| Add semester after load | no new change (proof row "render") | n/a |

Only one region speaks at each moment. While the catalog loads, the #153 region is empty. So the #140 single-status rule holds from the user's view.

## Stress walk (designing-ux-mechanics)

Command: `node <skill>/stress-walk.mjs ux-walk.json --out <scratchpad>/ux-walk`, exit 0.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Plan | PASS | 0 press(es) |
| D1 | No empty state before the first answer | Plan board | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Plan board | PASS | CLS 0.004 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

Note on N2: the config uses `main h1` as the home marker. Every page has an h1, so "0 presses" is weak evidence. The change does not touch navigation, so this is not a finding.

Manual checklist items:

| Item | Result | Reason |
|---|---|---|
| N1, N3–N6 | NOT TESTED | The change adds no route, no flow and no history entry. |
| L1–L4 | PASS (L1 by script) / NOT TESTED (L2–L4) | The change adds no layer. |
| D1 | PASS | Script and accessibility tree: the loading state shows, never an empty state. |
| D3 | PASS for this change | The region is absolute, 1x1 px (proof row #144). CLS 0.004. The loading state still flashes for about 150 ms on a fast load; this is not new (see UA-L3). |
| D4 | PASS | Failure card says what failed and has Try again; the #153 region stays silent on failure. |
| D2, D5 | NOT TESTED | No cache or offline change. |
| A1–A6 | NOT TESTED | The change adds no action. |
| M1 | PASS | CLS 0.004. |
| M2–M5 | NOT TESTED | No motion change. |

## Answers to the brief

1. **Useful?** Yes. It is the only signal that the board is ready. It closes the loop that the loading state opens.
2. **Short?** Yes. Three words. Polite. It does not interrupt.
3. **Right time?** Yes. It comes when the board is in the DOM (proof: the region changes after `.semester-board` exists). On a fast load the user hears "Loading the course map ..." then "Course map loaded." within about 150 ms. A polite queue reads both. That is acceptable and true.
4. **Noisy?** No. One change per load. Silent on later renders, on a page change, and on failure.
5. **Say more (program name, "ready to edit")?** Not needed. The page title already names the program ("Build my plan · NEU MSCS Seattle"). The route announcer and the h1 give place. A longer text costs attention on every load. See UA-L1 for one optional wording.
6. **Stale text in browse mode?** It reads "Course map loaded." between "Add course" and "Path to target". It is true and short. It does not confuse a user who reads the page in order. See UA-L2.
7. **#140 rule?** Respected. While loading, one region speaks. After the load, one region speaks.

## Findings

| ID | Severity | Where | Finding | Fix (optional) |
|---|---|---|---|---|
| UA-L1 | low | `components/planner-board.tsx:261` | The text says the map loaded, not what the user can do now. "Course map" is also the name of the Explore page ("Explore the course map", "View on map"). On the Plan page a user may expect the word "plan". The text pairs with the loading state, so the choice is consistent. | Optional: "Course map loaded. Your plan is ready." Keep it in one short sentence. Not required by #153. |
| UA-L2 | low | `components/planner-board.tsx:261` (same as TL-L1) | The text stays in the page. In browse mode it is read after the heading buttons. It is true, so the cost is small. | Accept. Clearing it later adds a second DOM change and a timer for little gain. |
| UA-L3 | low | `components/ui.tsx:56` (not changed here) | On a fast load (no delay) the loading state shows for about 150 ms, then "Course map loaded.". Two messages for a load the user did not wait for. Pre-existing loading behavior, not caused by #153. | Separate ticket if wanted: show the loading state only after about 300 ms. Then the region would need the same delay rule. |

TL-L2 (cached remount says "loaded") was not reproduced in this seat's path: program change and back, then Plan, was silent. It stays a record-only item.

## Shneiderman rules (screen-reader surface)

| Rule | Note |
|---|---|
| Consistency | Text pairs with "Loading the course map". Uses `role="status"` like the other regions. |
| Shortcuts | No new control. Not applicable. |
| Informative feedback | Yes. This change adds the missing feedback. |
| Closure | Yes. Loading has an end message. |
| Simple error handling | Failure path unchanged; region silent on failure, speaks after a good retry. |
| Easy reversal | No action. Not applicable. |
| Internal locus of control | Focus is not moved on load. The user keeps their place. |
| Short-term memory load | Three words. No memory needed. |
| Clarity, hierarchy | Visually hidden; no visual change. |
| Accessibility | Polite, atomic. No color. Keyboard and focus not affected. |

## Not checked

- No real screen reader (NVDA, JAWS, VoiceOver, TalkBack). The claims rest on the AX tree, the ARIA live properties and DOM changes.
- No real phone. Phone width was emulated at 390 px.
