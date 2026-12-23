# Review: CoursesPlanner PR #307 at d3c640e (user_advocate seat, round 2)

- PR: johnyuencm/CoursesPlanner#307, fixes #304 ("Planner: Enter on "Mark completed" drops focus to body").
- Head: `d3c640e59ae1c9fb800c67c0da3c160626c22d39`. Base: `master`.
- Round 1 of this seat (at 0c318ea): FAIL on UA307-1 (a mouse click or a tap scrolled the page by 443-877 px).
- Fix round 2: RCA `docs/reviews/2026-12-23-rca-304-focus.md` (commit 275ecf2, alone and first). Guard is now `detail === 0 && document.activeElement === currentTarget` (`components/planner-board.tsx:123-126`). New test 5 sends `detail: 1`.

## Verdict

**PASS.** UA307-1 is closed. I found no open high or medium finding inside the scope of #304.

```
Press Mark completed / Mark waived / Remove
  keyboard Enter or Space  detail 0, focused   -> focus to Add course of the same term, scrolled into view
  Chrome click / tap       detail 1            -> no focus move, scrollY change 0, focus to <body> (master behaviour)
  Safari / Firefox-mac     detail 1, no focus  -> no focus move (master behaviour)
```

## RCA check

- The RCA names the real cause: the guard asked "does the button have focus?", not "was the press from the keyboard?". This matches my round 1 data.
- The "common root" (each review added one axis: terms, then input mode) is honest and useful.
- Option B (`event.detail === 0`) is a correct choice. A click from Enter or Space has `detail` 0 in every engine (UI Events). A mouse click or a tap has `detail` 1 or more.
- The RCA marks screen-reader activation as "not run live". This is honest. See UA307-4.

## Live walk (I ran it again, fresh build of d3c640e)

Setup: `npm run build` exit 0. `npx vite preview --port 4317 --strictPort`. Playwright Chromium. Same two-term plan as round 1 (Fall 2026: CS 5010, CS 5800. Spring 2027: CS 5200, CS 5500, CS 5600). I stopped `npm exec`, `sh` and the `vite` child by pid (7203, 7215, 7216). Port 4317 is free. I deleted the build output. `git status --porcelain` is empty.

Scroll (my round 1 script, same cases):

| Viewport | Press | Round 1 (0c318ea) | Round 2 (d3c640e) | Focus after (round 2) |
|----------|-------|-------------------|-------------------|-----------------------|
| 1280x500 | mouse click | 647 -> 1090 (+443) | 647 -> 647 (0) | `<body>` |
| 1440x900 | mouse click | 13 -> 890 (+877) | 13 -> 13 (0) | `<body>` |
| 1920x1080 | mouse click | 0 -> 733 (+733) | 0 -> 0 (0) | `<body>` |
| 390x600 touch | tap | 1383 -> 1914 (+531) | 1383 -> 1383 (0) | `<body>` |
| 390x844 touch | tap | 1261 -> 1792 (+531) | 1261 -> 1261 (0) | `<body>` |
| 1280x500 | keyboard Enter | 647 -> 1090 | 647 -> 1090 | Add course, Spring 2027 (scroll keeps the focus visible) |

Keyboard walk:

| # | Action | Round 2 result |
|---|--------|----------------|
| W1 | Tab 57 times to "Mark CS 5500 completed" (Spring 2027), Enter | Focus: Add course of Spring 2027. Card gone. Toast with Undo. |
| W1 | Next Tab | "Apply" in the audit panel, not the top of the page. |
| W1 | Shift+Tab back to "Mark CS 5600 completed" | 4 presses (UA307-2). |
| W2 | Space on "Mark CS 5010 waived" | Focus: Add course of Fall 2026. |
| W2 | Enter on "Remove CS 5800 from Fall 2026" | Focus: Add course of Fall 2026. |
| W4 | Last card of Fall 2026 marked | Focus: Add course of Fall 2026. "Drop courses here" shows. |

`event.detail` probe (Chromium, a plain button): Enter 0, Space 0, `el.click()` 0, mouse click 1. The button had focus in all four. Firefox and WebKit are not installed here.

My numbers agree with the implementer log `docs/reviews/2026-12-23-issue304-live-walk.log`.

Logs (scratchpad): `/tmp/claude-0/s/211957215747/scratchpad/ua307/r2-scroll.log`, `/tmp/claude-0/s/211957215747/scratchpad/ua307/r2-walk.log`, `/tmp/claude-0/s/211957215747/scratchpad/ua307/detail.log`.

## User cases

| User | Round 2 behaviour | Compared with master |
|------|-------------------|----------------------|
| Keyboard (Chrome, Edge, Firefox) | Focus to Add course of the same term, in view. | Fixed. |
| Keyboard, Safari with "Press Tab to highlight each item" | Enter or Space gives `detail` 0 and the button has focus: focus moves. Reasoning, not run. | Fixed. |
| Mouse, Chrome / Edge / Firefox-Windows | No scroll. Focus to `<body>`. | Same as master. |
| Mouse, Safari / Firefox-mac | No scroll. Focus stays where it was. | Same as master. |
| Touch (Android Chrome, iOS Safari) | No scroll (run for Chromium touch). | Same as master. |
| Screen reader, Chrome + NVDA/JAWS browse mode | Chrome sends a simulated click (`detail` 0, as `el.click()`). Focus moves only if system focus is on the button. Reasoning, not run. | Fixed or same as master. |
| Screen reader, Firefox + NVDA/JAWS, VoiceOver iOS, TalkBack | These can send a click with `detail` 1. Then no focus move. Reasoning, not run. | Same as master. Not worse. |

No user group is worse than on `master`. Keyboard users get the fix. Pointer users get the `master` behaviour back.

## Findings

### UA307-1 (was medium): closed

- Evidence: the scroll table. All 5 pointer cases change scrollY by 0. Test 5 (`tests/set-target-focus.test.ts`, "a mouse click or a tap on a focused Mark completed button moves no focus to Add course (#304)") guards it.

### UA307-2 (low, fix-now: no): the focus target is Add course, not the next card (TLPM307-5)

- Evidence: W1, 4 Shift+Tab presses back to the next card. No change from round 1. Follow-up.

### UA307-3 (low, fix-now: no): the toast Undo is far from the focus

- Evidence: round 1 W5, 46 Tab presses from Add course to Undo. After Undo, focus is on a button with no text. Old behaviour. Follow-up.

### UA307-4 (low, fix-now: no, new): screen-reader activation is not run live

- Reason: some assistive technology sends its click with `detail` 1, or does not put system focus on the button. Then focus drops to `<body>`, as on `master`.
- Impact: not a regression. The #304 gain is partial for those users. A walk with NVDA, JAWS and VoiceOver is needed to know. Follow-up.

### UA307-5 (low, fix-now: no, new): after a pointer press in Chrome, focus drops to `<body>`

- Evidence: round 2 scroll table, column "Focus after".
- Impact: a user who clicks Mark completed and then presses Tab starts again at the top of the page. This is the `master` behaviour and a deliberate trade-off against the scroll jump (RCA option D). Follow-up.

### TLPM307-2, TLPM307-4 (low): follow-up, no change

## Shneiderman rules (round 2)

| Rule | Note |
|------|------|
| Consistency | Good. The three actions act the same. |
| Shortcuts for frequent users | Weak, 4 Shift+Tab presses per course (UA307-2). |
| Informative feedback | Good. Polite status toast says what happened. |
| Closure | Good. Card leaves, toast confirms, keyboard focus lands on a real control. |
| Simple error handling | Not applicable. No error path. |
| Easy reversal | Undo exists. Far for keyboard users (UA307-3, old). |
| Internal locus of control | Fixed. Pointer presses no longer move the page. |
| Reduced short-term memory load | Good for keyboard users. Pointer users see no jump. |
| Accessibility | Keyboard fixed. Screen reader not run live (UA307-4). No color-only information added. |

## App UI mechanics

Not run: `stress-walk.mjs` and `checklist.md` of `designing-ux-mechanics`. This change is one focus rule on one screen. I ran a targeted live walk instead (tables above). Marked NOT TESTED.

## Result

PASS. Merge allowed. Follow-ups: UA307-2, UA307-3, UA307-4, UA307-5, TLPM307-2, TLPM307-4, and "Safari, Firefox and screen-reader walk not done".
