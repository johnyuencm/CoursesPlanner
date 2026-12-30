---
reviewed_head_sha: 189d6d6869e848c3ae45a7747a5070994dbabc71
code_head_sha: a10c8cd37edbde2113714ec4c58cdb3a0a6eac5a
base_sha: 6926abad4ff974d8c9648a1884bbefd80130a6b2
issue: 360
seat: tech_lead + project_manager (combined, 2-seat review)
date: 2026-12-30
---

# Review #360: keyboard drag moves one term, plain live region messages

**Verdict: PASS-WITH-NITS**

No high finding. One medium finding (TLPM360-1). Fix it in this PR: the fix is small and it is an honesty problem in the new text.

## Scope that I inspected

- Code diff `6926aba..a10c8cd`: `lib/drag-keyboard.ts` (new), `components/planner-board.tsx`, `tests/drag-keyboard.test.ts` (new).
- dnd-kit 6.3.1 `KeyboardSensor.handleKeyDown` in `node_modules/@dnd-kit/core/dist/core.esm.js` (scroll branch, `scrollBehavior`, `preventDefault`).
- `lib/drag-collision.ts`, `moveCourse` and `dragEnd` in `components/planner-board.tsx:307-346`, `moveCourseToSemester` in `lib/plan.ts:410-436`.
- Implementer record `artifacts/reviews/2026-12-30-work-lite-360-keyboard-drag.md` and `logs-360/`.
- My scratch copy is the same as `a10c8cd` for both product files (diff check: `SAME`).

## Bar

| Command | Result | Log |
|---|---|---|
| `npm run typecheck` | exit 0 | `logs-360-tlpm/typecheck.log` |
| `npm test` | exit 0, 634 of 634 pass | `logs-360-tlpm/test.log` |
| `npm run build` | exit 0 | `logs-360-tlpm/build.log` |
| Live walk, `vite preview` (workerd) port 3361, Chromium | see below | `logs-360-tlpm/tlpm-walk.log`, `diag-fix.log`, `diag-window-fix.log` |

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| One Left or Right press moves to the previous or next term | Met | 12 terms, 1280x800 and 390x844, gaps of 250 ms and 30 ms: 11 Right presses reach Term 12, 5 Left presses reach Term 07, drop lands in the announced term (`tlpm-walk.log`). Board scrolled to its end before pickup: Left x3, Right x1 walks one term each. |
| Live region names course and term in plain words | Met, with TLPM360-1 | No `course:`, `semester:`, `Draggable` or term id in any text (`tlpm-walk.log`). |
| A test covers the coordinate getter and the messages | Met | `tests/drag-keyboard.test.ts`, 13 tests. Mutants below. |

## Flow that I checked

```mermaid
flowchart LR
  A["Arrow key"] --> G["termKeyboardCoordinates<br/>delta = next.left - over.left"]
  G --> S{"KeyboardSensor:<br/>board can scroll?"}
  S -->|yes, full step| SC["scrollTo instant<br/>(no card move)"]
  S -->|end of board| P["partial scrollBy + card move"]
  S -->|no| M["card move"]
  SC --> C["termCollision -> closestCenter"]
  P --> C
  M --> C
  C --> O["onDragOver: 'CS 5100 is over Term N.'"]
```

Edge results:

- First term + Left, last term + Right: no move (unit test and live).
- End of board: the sensor scrolls the rest (2340 to 2480) and moves the card. The region says the last term (`diag-window-fix.log`).
- 30 ms between presses: no lost step. The instant scroll changes `scrollLeft` at once, so the next delta adds to the right base.
- Up and Down: no move, no page scroll. The window scroll that I saw comes from the dnd-kit pickup `scrollIntoViewIfNeeded` (smooth). It occurs on master too. My first walk measured it too early; that FAIL line in `tlpm-walk.log` is a script artifact, not a defect (`diag-window-fix.log` shows `winY` does not change on any arrow).
- `scrollBehavior: "instant"`: it changes only the keyboard sensor scroll. Pointer auto-scroll and the pickup scroll do not change. No other side effect found. It also removes motion for reduced-motion users.
- Pointer drag: works (Term 1 to Term 2, `diag-fix.log`). Move menu (#168): works (`tlpm-walk.log`). The pointer FAIL line in `tlpm-walk.log` is a script artifact: the handle was below the viewport. `diag-fix.log` repeats it with the handle in view: PASS.

## Mutants (in my copy, `logs-360-tlpm/mutants.log`)

| Mutant | Result |
|---|---|
| M1 first rect in map, not nearest | killed |
| M2b no `preventDefault` | killed |
| M3 ignore direction | killed |
| M4 25 px step (old behavior) | killed |
| M5 no "its current term" | killed |
| M6 own-term drop says "Dropped X in Y" | killed |
| M7 smooth scroll | killed (string test only) |
| M8 option order swapped (same behavior) | test fails: false red |
| M9 data key order swapped (same behavior) | test fails: false red |

## Findings

### TLPM360-1 (medium): "Dropped X in Y" is said for a move that the app refuses

- File: `lib/drag-keyboard.ts:43` (`onDragEnd`), with `components/planner-board.tsx:315-320`.
- The message is a constant. It does not know the result of `moveCourseToSemester`.
- Case A, duplicate (`lib/plan.ts:423`): the target term already holds the course. `moveCourse` returns with no alert. The live region says `Dropped CS 5100 in Spring 2027.` Nothing moved. The user gets no correction.
  A plan can hold this state: validation reports "planned more than once" (`lib/validation.ts:418`), for example after an import of a backup.
- Case B, capacity (32 courses): the region says "Dropped ... in Y", then the app alert says "Y supports up to 32 planned courses." The two texts disagree. The implementer lists only case B (limit 4).
- On master the default text said "dropped over droppable area ...". It did not claim a move. So the false claim is new in this change.
- Repro: plan `Fall 2026: [CS 5100]`, `Spring 2027: [CS 5100]`. Focus the first drag handle, press Space, Right, Space. Live region: `Dropped CS 5100 in Spring 2027.` Columns: `Fall 2026:1, Spring 2027:1`. App alerts: none (`tlpm-walk.log`, line `INFO duplicate drop`).
- Fix: make the end text true for every result. Two small options:
  1. Say only what the user did, for example `Released CS 5100 over Spring 2027.`, and let `moveCourse` announce every result (also success and duplicate).
  2. Build the announcements in the board with access to the plan, and say "Dropped" only when `moveCourseToSemester` would return `ok`.
  Add one test for the refused case.

### TLPM360-2 (low): wiring tests match source text, not behavior

- File: `tests/drag-keyboard.test.ts:60-64` and `:99-104`.
- The tests read `planner-board.tsx` and match exact strings. Equivalent refactors (M8, M9) fail them. A real loss of the wiring at run time (for example a second `KeyboardSensor`) can pass them.
- The live walk covers the behavior, but it is not in `npm test`.
- Fix: accept as house style, or loosen each regex to the one fact it checks (`coordinateGetter: termKeyboardCoordinates`, `scrollBehavior: "instant"`, `semesterName: semester.name`), with no order.

### TLPM360-3 (low): focus goes to BODY after a keyboard drop into another term

- File: `components/planner-board.tsx:104` (draggable id holds the term id, so the card mounts again).
- Same on master. The implementer states it (limit 1). No open ticket covers the keyboard drag case. #306 covers the Move menu and the course dialog only.
- Fix: add the keyboard drag case to #306, or open a follow-up ticket. Do not fix it in this PR.

## Accepted limits (no finding)

- Left and Right only: `.semester-board` is `display: flex; overflow-x: auto` with no stacking media query (`app/globals.css:634`). Correct.
- Start message replaced by the over message in the same task: the own-term over text gives the pickup context. Acceptable.
- No real screen reader, Chromium only: stated honestly.
- Term columns stretch to one height in the flex row, so `closestCenter` picks the term at the same offset. The live walk confirms it.

## Logs

`artifacts/reviews/logs-360-tlpm/`: `typecheck.log`, `test.log`, `build.log`, `mutants.log`, `tlpm-walk.cjs`, `tlpm-walk.log`, `diag.cjs`, `diag-fix.log`, `diag-window.cjs`, `diag-window-fix.log`. The preview server on port 3361 is stopped.
