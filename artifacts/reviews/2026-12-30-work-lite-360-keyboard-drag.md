---
issue: 360
role: implementer
branch: claude/360-keyboard-drag-term
base_sha: 6926abad4ff974d8c9648a1884bbefd80130a6b2
code_head_sha: a10c8cd37edbde2113714ec4c58cdb3a0a6eac5a
date: 2026-12-30
---

# Implementer record: #360 keyboard drag moves one term for each arrow press

This record is from the implementer. It is not a review. A separate panel reviews the change.

## Goal

1. One Left or Right press moves a keyboard drag to the previous or next term.
2. The drag live region names the course and the term in plain words.

## Cause

- `components/planner-board.tsx` used `useSensor(KeyboardSensor)` with no `coordinateGetter`.
  The default getter of dnd-kit moves the card 25 px for each press.
  The next term took four presses.
- `DndContext` had no `accessibility` prop.
  The default messages name the internal ids, for example
  "Draggable item course:fall-2026:CS 5100 was moved over droppable area semester:spring-2027."

## Change

```mermaid
flowchart LR
  K["Arrow key"] --> G["termKeyboardCoordinates"]
  G -->|"card moves by the gap between two term rects"| C["termCollision (closestCenter)"]
  C -->|"new over term"| A["dragAnnouncements.onDragOver"]
  A --> L["Live region: CS 5100 is over Spring 2027."]
```

| File | Change |
|---|---|
| `lib/drag-keyboard.ts` (new) | `termKeyboardCoordinates`, `dragAnnouncements`, `dragInstructions` |
| `components/planner-board.tsx` | Keyboard sensor options, `accessibility` prop, `code` and `semesterName` in the drag data, drag note text |
| `tests/drag-keyboard.test.ts` (new) | 13 tests: 7 for the getter, 4 for the messages, 2 for the board wiring |
| `artifacts/reviews/logs-360/` | Live walk script, logs, screenshots |

Code diff: 3 files, 161 lines added, 5 lines removed. No new dependency.

Decisions:

1. Use Left and Right only. The board shows its terms in one row at every width.
   `.semester-board` is `display: flex` with `overflow-x: auto`, and no media query stacks the columns.
   Up and Down do not move the card. The help text and the drag note name only Left and Right.
2. The getter finds the nearest term in the arrow direction by `rect.left`.
   Thus the order of the `droppableRects` map has no effect. That map keeps the mount order, not the board order.
3. The card keeps its offset in the term. `termCollision` then finds the new term with `closestCenter`.
4. The getter calls `preventDefault()` for each arrow key while a course is picked up.
   The dnd-kit sensor does not call it when the getter gives no coordinates, or when the sensor only scrolls the board.
   Then the browser also scrolled the page. `sortableKeyboardCoordinates` uses the same pattern.
5. The sensor uses `scrollBehavior: "instant"`.
   During a smooth scroll, dnd-kit adds the next press to the scroll position of that moment.
   A fast second press then stopped one term short. The instant scroll also gives no motion for users who ask for reduced motion.
6. The drag data holds `code` and `semesterName`. Thus the messages are constants and need no plan lookup.
7. Over its own term, the over message says "its current term".
   At pickup, dnd-kit writes the start message and then this over message in the same task.
   A screen reader gets only the last text, so this text tells the user where the course is.

## Messages

| Event | Text |
|---|---|
| Start | `Picked up CS 5100 in Fall 2026.` (the next row replaces it in the same task, see limit 2) |
| Over, own term | `CS 5100 is over Fall 2026, its current term.` |
| Over, other term | `CS 5100 is over Spring 2027.` |
| Over, no term | `CS 5100 is not over a term.` |
| Drop, other term | `Dropped CS 5100 in Spring 2027.` |
| Drop, own term | `Dropped. CS 5100 stays in Fall 2026.` |
| Drop, no term | `Dropped outside the terms. CS 5100 stays in Fall 2026.` |
| Cancel | `Cancelled. CS 5100 stays in Fall 2026.` |
| Help text of each drag handle | `To pick up a course, press Space. Press the Left or Right arrow key to move it to the previous or next term. Press Space again to drop it, or press Escape to cancel.` |

## Red and green proof

All logs are in `artifacts/reviews/logs-360/`.

| Slice | Red commit | Red evidence | Green commit | Green evidence |
|---|---|---|---|---|
| 1. Getter | `f7b5e4c` | `red-slice1.log`: `ERR_MODULE_NOT_FOUND`, exit 1 | `37b37d8` | `green-slice1.log`: 8 pass |
| 2. Messages | `49bc82d` | `red-slice2.log`: no export `dragAnnouncements`, exit 1 | `c70e297` | `green-slice2.log`: 12 pass |
| 3. Instant scroll | `f6d1336` | `red-slice3.log`: wiring test fails. `live-walk-red-slice3.log`: fast presses fail | `69921ce` | `green-slice3.log`: 12 pass. `live-walk-green-slice3.log`: fast presses pass |
| 4. Pickup text | `8ca4e72` | `red-slice4.log`: 1 fail. `live-walk-red-slice4.log`: 2 fail | `a10c8cd` | `green-slice4.log`: 13 pass. `live-walk.log`: 23 pass |

`live-walk-run1-smooth-scroll.log` is the first walk run. It found the fast-press failure that slice 3 fixes.

## Verify

Head `a10c8cd`, Node 22.23.5.

| Command | Result | Log |
|---|---|---|
| `npm run typecheck` | exit 0 | `verify-typecheck.log` |
| `npm test` | exit 0, 634 of 634 pass (base 621, plus 13 new) | `verify-test.log`, `baseline-test.log` |
| `npm run build` | exit 0 | `verify-build.log` |
| Live walk, fix build, Chromium, 1280x800 and 390x844 | 23 pass, 0 fail | `live-walk.log`, `keyboard-drag-1280.png`, `keyboard-drag-390.png` |
| Same walk, build of the origin/master board (control) | 3 pass, 20 fail | `live-walk-master-control.log` |

The walk ran on the production runtime: `npm run build`, then `vite preview` (workerd) on port 8893.
It uses the keyboard only. It reads each text of the live region with a `MutationObserver` and keeps the texts of one task together.
To run it again, read the steps at the top of `artifacts/reviews/logs-360/live-walk.cjs`.

The control run shows the bug on origin/master. One Right press gives no text, and the fourth press reaches the next term.
Each text names an internal id.

## Known limits

1. After a keyboard drop in another term, focus goes to the page body.
   The draggable id holds the term id (`course:<term id>:<code>`). The card mounts again with a new id, so dnd-kit cannot put the focus back.
   Origin/master has the same behavior, because each move mounts the card in another column.
   A follow-up can focus the drag handle of the moved card. It is not in this change, because the brief asks for a small change.
2. The start message is in the DOM for part of one task only. The first over message replaces it.
   This is how dnd-kit 6.3.1 works with React 19.3.1. The own-term over message gives the pickup context.
3. No real screen reader ran. The walk reads the DOM of the live region.
   "A screen reader gets only the last text of a task" comes from how the browser updates the accessibility tree. It is not a measured result.
4. When the app refuses a move, the drop message still says `Dropped CS 5100 in <term>.`
   This occurs only for a term with 32 planned courses. The app then shows its own alert: `<term> supports up to 32 planned courses.`
5. Up and Down do not move the card. If a later layout stacks the terms, add Up and Down to the getter.
6. The walk ran in Chromium only. Firefox and WebKit did not run.
