---
reviewed_head_sha: 532592a2e5cb891bafa4b23bc60a8b737e92bb61
ticket: 359
seat: user_advocate
verdict: PASS
---

# User advocate review #359: drag drops the course into the term under the pointer

**PASS.** The reported problem is solved. No high or medium findings. Two low findings, both also present without the change.

## Live behaviour (Chromium, `npm run build` + `vite preview`, CS 5100 starting in Fall 2026)

The comparison build is the same tree with `collisionDetection` set back to `closestCenter`.

| Action | Head | closestCenter |
|---|---|---|
| Mouse, pointer at 10% of Spring 2027, 1280 and 1600 px | Spring 2027 | Spring 2027 |
| Mouse, 50% and 90%, 1280 and 1600 px | Spring 2027 | Summer 2027 Co-op (bug) |
| Touch (CDP events, emulated), 820 px, drop into Spring 2027 | Spring 2027 | Summer 2027 Co-op (bug) |
| Touch, 390 px, drag to the right edge (board auto-scrolls) | Spring 2028, highlighted and on screen | same |
| Keyboard: Space, ArrowRight x11, Space (1280, 1600) | Spring 2027 | Spring 2027 |
| Escape during a mouse drag (head only) | stays in Fall 2026 | not run |
| Release over own term (head only) | stays in Fall 2026 | not run |

In every head drop, the highlighted term was the term that got the course.

## Findings

1. **low** (not caused by this change) — A release outside the board still moves the course. Releases in the page heading (y=80) and far below the board put it in Spring 2027. A release over the audit panel put it in Spring 2028. A successful move shows no message and no Undo (`components/planner-board.tsx` `moveCourse`, success path). The user can recover with the Move menu or another drag, and Escape cancels. The comparison build gave the same results.
2. **low** (not caused by this change) — The screen reader live region reads internal ids: `Draggable item course:fall-2026:CS 5100 was dropped over droppable area semester:spring-2027`. The same text appears on the comparison build.

## Interaction design

- Consistency: the mouse, emulated touch and highlight now agree on one term.
- Shortcuts: keyboard drag and the Move menu are unchanged.
- Feedback: the red outline follows the pointer and names the true target.
- Closure: the card appears in the highlighted term. No move message (finding 1).
- Error handling: a drop on the card's own term does nothing, with no error.
- Reversal: Escape cancels during the drag. No Undo after a move (finding 1).
- Control: the pointer, not the card centre, decides the target.
- Memory load: none added. No new commands or text.
- Clarity, hierarchy, accessibility: no visual or markup change. Keyboard path works. Screen reader text is finding 2. Contrast not tested, because no style changed.

## Stress walk (`stress-walk.mjs`, planner and its Add course dialog, 390 px)

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Add course dialog | PASS | 1 press(es) |
| N2 | Back (on-screen) reaches home within 2 presses | Add course dialog | PASS | 1 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

3 PASS, 0 FAIL. No list or send is configured: this change touches neither.

## Manual checklist

| Items | Result | Reason |
|---|---|---|
| A1 (drag only) | PASS | The drag overlay and target outline showed during each drag. Latency not measured. |
| L4 | PASS | A move asks for no confirmation. |
| N1, N4–N6, L2, L3 | NOT TESTED | The change adds no screen or layer. |
| D1–D5 | NOT TESTED | No data loading changed. |
| A2–A6 | NOT TESTED | No send action; the move is local. |
| M1–M5 | NOT TESTED | No live data or transition changed. |

## Not tested

Real touch hardware, browsers other than Chromium, and a screen reader itself (only the live region text).

## Cleanup

Both preview servers stopped by PID, build output deleted, and the temporary comparison edit in `.worktrees/359-ua` restored. Nothing committed.
