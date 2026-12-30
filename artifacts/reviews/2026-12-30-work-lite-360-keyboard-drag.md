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

## Fix round 1

Input: the review record `artifacts/reviews/2026-12-30-360-tech_lead_project_manager.md` (commit `942f4ea`). Verdict: PASS-WITH-NITS.
Code head after this round: `410f764`. All logs are in `artifacts/reviews/logs-360/`.

### TLPM360-1 (medium): a refused drop said "Dropped"

Cause: the drop message read only the drag data. It did not know if the app moved the course.
`moveCourse` refuses a term that already has the course (`lib/plan.ts:423`, no alert) and a full term (`lib/plan.ts:424`, alert).

Change:

- `dragAnnouncements` is now a function of the plan: `dragAnnouncements(plan)`.
- The drop message calls `moveCourseToSemester`, the same function that `moveCourse` calls. The rules have one source.
- The board gives `dragAnnouncements(plan)` to the `accessibility` prop of `DndContext`.
- The app alert stays the source of truth for the reason. The drop message does not repeat the reason.

dnd-kit calls the `onDragEnd` prop of the board, then the monitor, in one batch. The board renders the moved plan after the batch.
Thus the message sees the same plan as the `setPlan` updater of `moveCourse`.

```mermaid
flowchart LR
  S["Space (drop)"] --> E["DndContext drag end"]
  E --> B["board dragEnd: moveCourse"]
  E --> M["dragAnnouncements(plan).onDragEnd"]
  M --> F["moveCourseToSemester(plan before the drop)"]
  F -->|"ok"| T1["Dropped CS 5100 in Spring 2027."]
  F -->|"same-term"| T2["Dropped. CS 5100 stays in Fall 2026."]
  F -->|"duplicate"| T3["Not moved. CS 5100 is already in Spring 2027."]
  F -->|"capacity, other"| T4["Not moved. CS 5100 stays in Fall 2026."]
  B -->|"capacity"| A["App alert: Spring 2027 supports up to 32 planned courses."]
```

| Drop result | Drop message | App alert |
|---|---|---|
| Moved | `Dropped CS 5100 in Spring 2027.` | none |
| Same term | `Dropped. CS 5100 stays in Fall 2026.` | none |
| Term already has the course | `Not moved. CS 5100 is already in Spring 2027.` | none |
| Full term (32 courses) | `Not moved. CS 5100 stays in Fall 2026.` | `Spring 2027 supports up to 32 planned courses.` |
| Other refusal (missing term or source) | `Not moved. CS 5100 stays in Fall 2026.` | as before |
| No term under the card | `Dropped outside the terms. CS 5100 stays in Fall 2026.` | none |

### TLPM360-2 (low): tests matched source text

Commit `a3061ea`:

- `lib/drag-keyboard.ts` now exports `keyboardSensorOptions`, `courseDragData` and `termDropData`. The board uses them.
- The tests call these exports. They reach the getter through `keyboardSensorOptions.coordinateGetter`. `termKeyboardCoordinates` is no longer an export.
- The board test checks that the board imports and uses each export. It does not match source lines.

`mutants-fix1-tlpm360-2.log`: 3 same-behavior refactors pass, which includes the review mutants M8 and M9. 6 real breaks fail.

### TLPM360-3 (low): focus goes to BODY after a keyboard drop

No change, as the coordinator asked. The coordinator has the ticket. Limit 1 stays.

### New finding: a drag that starts during the route-in animation starts over the wrong term

The first red walk run found it (`live-walk-red-fix1-route-race.log`). Both refused drops landed in Summer 2027 Co-op.
The defect is not part of #360. Origin/master has the same overlay placement.

- Repro: `route-anim-repro.cjs`, log `route-anim-repro.log`.
  With the animation running at pickup, 5 of 5 pickups start over Spring 2027, and one Right press drops in Summer 2027 Co-op.
  With no animation, 5 of 5 are correct.
- Cause: `.route-view` (`components/app-shell.tsx:107`) has `animation: route-in` (`app/globals.css:986`, 220 ms).
  The keyframes have `transform: translateY(6px)` (`app/globals.css:989`).
  During the animation, `.route-view` is the containing block of the fixed `DragOverlay`.
  dnd-kit measures the overlay position once, at mount (`useDragOverlayMeasuring`; a resize updates only the size).
  The measured overlay is 285 px right and 85 px down, so `closestCenter` finds the next term.
- Impact: only a drag that starts in the 220 ms after a route change. With reduced motion, the animation takes 0.01 ms.
- Possible fix, not done: render the `DragOverlay` in a portal to `document.body`. It needs its own ticket and walk.
- The walk now waits for the route-in animation to end before each section. Thus it checks only the keyboard drag.

### Commits

| Commit | Change |
|---|---|
| `a3061ea` | TLPM360-2: exports and behavior tests |
| `e309c21` | TLPM360-2: mutant log |
| `78a52de` | TLPM360-1 red: unit tests, walk cases for the refused drops, repro of the new finding |
| `410f764` | TLPM360-1 fix (code head) |

### Red and green proof

| Step | Evidence |
|---|---|
| Unit red, `78a52de` | `red-fix1.log`: 5 of 15 fail with `dragAnnouncements is not a function`. The old interface had no plan input. |
| Walk red, build before the fix | `live-walk-red-fix1.log`: 28 pass, 2 fail. Both refused drops say `Dropped CS 5100 in Spring 2027.` and nothing moves. |
| Unit green, `410f764` | `green-fix1.log`: 15 of 15 pass |
| Walk green, build of `410f764` | `live-walk.log`: 30 pass, 0 fail. A second run also gave 30 of 30. |
| Mutants, `410f764` | `mutants-fix1-tlpm360-1.log`: 1 same-behavior change passes. 5 breaks fail, one of them at `npm run typecheck`. |

### Verify

Head `410f764`, Node 22.23.5.

| Command | Result | Log |
|---|---|---|
| `npm run typecheck` | exit 0 | `verify-typecheck.log` |
| `npm test` | exit 0, 636 of 636 pass (634 plus 2 new) | `verify-test.log` |
| `npm run build` | exit 0 | `verify-build.log` |
| Live walk, Chromium, 1280x800 and 390x844 | 30 pass, 0 fail | `live-walk.log` |

### Changes to the sections above

- Decision 6: the drag data still holds `code` and `semesterName`. The drop message now also reads the plan.
- The Change table: `lib/drag-keyboard.ts` exports `keyboardSensorOptions`, `courseDragData`, `termDropData`, `dragAnnouncements(plan)` and `dragInstructions`.
- Known limit 4 is fixed.
- New known limit 7: the route-in animation defect above.
- New known limit 8: the over message does not say that a term is full or already has the course. The user gets this at the drop.
- New known limit 9: pointer drops use the same drop messages. The walk checks keyboard drops only. The unit tests check the messages for each sensor.
