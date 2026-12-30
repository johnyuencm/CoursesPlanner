---
reviewed_head_sha: 82b1491fb3361362b7b3dfabee811846b1a1d35a
---

# #360 keyboard drag: user_advocate review

- Ticket: johnyuencm/CoursesPlanner#360
- Reviewed head: `82b1491fb3361362b7b3dfabee811846b1a1d35a`. Code head `410f764`. Base `6926aba`.
- Seat: user_advocate (last seat). I am not the implementer.
- Runtime: `npm run build`, then `vite preview` (workerd) on port 3362. Chromium through Playwright. Widths 1280x800 and 390x844.

**Verdict: PASS-WITH-NITS**

The job is done. One arrow press moves one term. Every message names the course and the term in plain words. No message claims a move that did not happen. The fix round (TLPM360-1, TLPM360-2) is correct. Four low findings remain. None blocks the task.

## Job to be done

```mermaid
stateDiagram-v2
  [*] --> Focused: Tab to drag handle (blue 2px ring)
  Focused --> Holding: Space or Enter<br/>"CS 5100 is over Fall 2026, its current term."
  Holding --> Holding: Left / Right<br/>"CS 5100 is over Spring 2027."
  Holding --> Holding: Left at first term, Right at last term, Up, Down<br/>(no text) UA360-2
  Holding --> Focused: Escape<br/>"Cancelled. CS 5100 stays in Fall 2026."
  Holding --> Moved: Space<br/>"Dropped CS 5100 in Spring 2027."
  Holding --> Moved: Tab (not in help text) UA360-1
  Holding --> Refused: Space on duplicate or full term<br/>"Not moved. ..."
  Moved --> [*]: focus on BODY (#306)
  Refused --> [*]
```

## Live behavior (what actually happened)

Evidence: `artifacts/reviews/logs-360-ua/ua-walk.log` (my walk), `artifacts/reviews/logs-360-ua/implementer-walk-rerun.log` (implementer walk, re-run by me: 30 passed, 0 failed), `artifacts/reviews/logs-360-ua/drag-keyboard-test.log` (15 pass).

| Step | 1280x800 | 390x844 |
|---|---|---|
| Focus ring on drag handle | `solid 2px rgb(29, 78, 216) offset 2px`, visible (`ua-focus-1280.png`) | same (`ua-focus-390.png`) |
| Handle name | "Drag CS 5100 to another semester", roledescription "draggable" | same |
| Pickup (screen reader hears last text) | "CS 5100 is over Fall 2026, its current term." | same |
| One Right press | "CS 5100 is over Spring 2027." | same, board scrolls |
| Space drop | "Dropped CS 5100 in Spring 2027." Card moved. | same |
| Escape | "Cancelled. CS 5100 stays in Fall 2026." Focus stays on handle. | same |
| Duplicate term drop | "Not moved. CS 5100 is already in Spring 2027." Card did not move. | same |
| Full term drop | "Not moved. CS 5100 stays in Fall 2026." plus app alert "Spring 2027 supports up to 32 planned courses." | same |
| Left at first term, Down | no text | no text |
| Tab during drag | "Dropped CS 5100 in Spring 2027." Card moved. Focus BODY. | same |
| Pointer drag to Spring 2027 | moved, messages correct | moved |
| Move menu | moves the course | moves the course |
| Page errors | none | none |

Every message is true. No message names an internal id.

## Fix round check

- TLPM360-1: correct. `lib/drag-keyboard.ts:56-64` asks `moveCourseToSemester` with the same plan as the board. Live: duplicate and full drops say "Not moved." and the plan does not change.
- TLPM360-2: correct. `tests/drag-keyboard.test.ts` checks behavior (15 pass). I did not re-run the mutants.

## Findings

### UA360-1 (low): Tab during a drag drops the course

- Where: `lib/drag-keyboard.ts:69` (help text), `lib/drag-keyboard.ts:33` (sensor options keep the dnd-kit default end keys).
- Repro: focus the CS 5100 handle, press Space, press Right, press Tab.
- Result: "Dropped CS 5100 in Spring 2027." The course moves. Focus goes to BODY.
- Why it matters: the help text names only Space to drop. A user who presses Tab to leave moves the course by accident. The message is true, and the Move menu can undo it. So the impact is low. This dnd-kit default is also on master.
- Fix: remove Tab from the end keys (`keyboardCodes`), or name Tab in the help text.

### UA360-2 (low): no feedback at the first or last term

- Where: `lib/drag-keyboard.ts:20` and `:26` return `undefined`, so dnd-kit says nothing.
- Repro: pick up a course in Fall 2026. Press Left. Or move to Spring 2028 and press Right.
- Result: no text. A screen reader user cannot tell an edge from a dead key.
- Fix: say for example "Fall 2026 is the first term." at the edge.

### UA360-3 (low): no warning before a refused drop

- Where: `lib/drag-keyboard.ts:53`.
- Repro: plan with CS 5100 in Fall 2026 and Spring 2027 (or Spring 2027 full). Pick up, press Right.
- Result: "CS 5100 is over Spring 2027." Only the drop says "Not moved."
- Why it matters: error prevention. The user learns of the refusal only after the action.
- Fix: use the same `moveCourseToSemester` check in `onDragOver`, for example "CS 5100 is over Spring 2027. It is already there."

### UA360-4 (low): pickup confirmation is not heard

- Where: `lib/drag-keyboard.ts:49-53`.
- Result: the over text replaces "Picked up CS 5100 in Fall 2026." in the same task. A screen reader hears only "CS 5100 is over Fall 2026, its current term." The implementer noted this.
- Why it matters: the user infers pickup but does not hear the word. The text is true and names course and term.
- Fix: put the pickup words into the first over text, for example "Picked up CS 5100. It is over Fall 2026, its current term."

### Not counted (tracked or out of scope)

- Focus goes to BODY after a drop and after a Move menu change. Tracked on #306 (TLPM360-3).
- Route-animation drag defect. Tracked on #381.
- A successful Move menu change or drop gives no app message and no Undo. This is on master, not in this diff.
- New messages say "term". The handle label uses the catalog word "semester". The old drag note also said "terms". Cosmetic.

## Shneiderman rules

| Rule | Note |
|---|---|
| Consistency | Same message pattern for drag, drop, cancel and refusal. "term" vs catalog word "semester" differs (cosmetic). |
| Shortcuts | One press per term. Fast presses are not lost. Enter also picks up. |
| Informative feedback | Good for each move. Gaps at edges (UA360-2), before refusal (UA360-3), at pickup (UA360-4). |
| Closure | Drop and cancel each end with a clear final message. |
| Simple error handling | Refused drops say "Not moved." and why. Full term also gets the app alert. |
| Easy reversal | Escape cancels. Move menu and a second drag undo a move. Tab drops by accident (UA360-1). |
| Internal locus of control | Arrow keys do not scroll the page during a drag. User decides each step. |
| Short-term memory load | Help text names all keys on each handle. The visible note omits Escape (minor). |

Accessibility: focus ring is 2px blue with offset, visible at both widths. The state is in words, not by color only. Keyboard path works at both widths.

## Stress walk (designing-ux-mechanics)

Config: `artifacts/reviews/logs-360-ua/ux-walk.json`. Command: `node <plugin>/skills/designing-ux-mechanics/stress-walk.mjs ux-walk.json --out ux-walk`.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Add course picker from a term | PASS | 0 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

2 PASS, 0 FAIL. No list or send applies: the plan is local, with no API call on a drag.

Manual checklist items:

| # | Result | Reason |
|---|---|---|
| N1, N4, N5, N6 | NOT TESTED | No navigation change in this diff. |
| N3 | NOT TESTED | No submit flow. |
| L2, L3 | NOT TESTED | No layer change in this diff. |
| L4 | PASS | No confirm dialog on a move. |
| D1-D5 | NOT TESTED | No data load change. |
| A1 | PASS | Each arrow press gives a new over text and a moved card at once. |
| A2 | PASS | Two fast presses move two terms, never more (implementer walk, re-run). |
| A3, A5 | NOT TESTED | No network send. |
| A4 | PASS | Refused drop keeps the card in place and says "Not moved." |
| A6 | PASS | A move is not costly and is reversible. |
| M1-M5 | NOT TESTED | No motion change in this diff. Route animation is #381. |

## Logs

All in `artifacts/reviews/logs-360-ua/`: `ua-walk.cjs`, `ua-walk.log`, `implementer-walk-rerun.log`, `drag-keyboard-test.log`, `stress-walk-run.log`, `ux-walk.json`, `ux-walk/stress-walk.md`, screenshots `ua-focus-1280.png`, `ua-focus-390.png`, `ua-over-1280.png`, `ua-over-390.png`. No server logs are saved.
