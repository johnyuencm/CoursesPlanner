# Review: CoursesPlanner PR #307 at 0c318ea (user_advocate seat)

- PR: johnyuencm/CoursesPlanner#307, fixes #304 ("Planner: Enter on "Mark completed" drops focus to body").
- Head: `0c318ea5d1518fb72210dcfade14eabd5fe7911e`. Base: `master`.
- Worktree: `/home/user/workspace/CoursesPlanner/.worktrees/tp-304`. At the end, `git status --porcelain` is empty. I deleted the build output.
- Seat: user_advocate. This seat runs after the tech_lead + project_manager seat (TL+PM FAIL on TLPM307-1, fixed at 0c318ea).

## Verdict

**FAIL.** One medium finding is inside the scope of #304 (UA307-1). The PR itself causes it.

The keyboard fix works live. But in Chrome, a mouse click or a tap also focuses the pressed button. So the guard passes for pointer users, and the focus move scrolls the page by most of a screen. Before this PR, a click did not scroll the page.

## Job to be done

A student marks the courses that they already passed. They press "Mark completed" on one card, then on the next card, often several times in a row.

- Keyboard and screen-reader user: after the press, they must keep their place near the card. **The PR gives this.**
- Pointer user (mouse, touch): after the press, the page must stay where it is. **The PR breaks this in Chrome.**

```
Press "Mark completed"
        |
        +-- keyboard (Enter/Space) --> button has focus --> focus to Add course --> scroll if needed   (GOOD: focus visible)
        |
        +-- Chrome click / tap ------> button has focus --> focus to Add course --> page jumps 443-877 px  (NEW REGRESSION)
        |
        +-- Safari/Firefox-mac click -> no focus on button -> no focus move -> no scroll              (no change)
```

## Live walk (I ran it)

Setup: `npm run build` (exit 0) in the worktree. `npx vite preview --port 4317 --strictPort`. Playwright Chromium. I put a two-term plan in `localStorage` (`coursesplanner:v2:northeastern/computer-science-mscs-sea-8b0d00dbda:plan`):
Fall 2026 = CS 5010, CS 5800. Spring 2027 = CS 5200, CS 5500, CS 5600. Page: `/northeastern/computer-science-mscs-sea-8b0d00dbda/planner`.

I stopped the server by its pid after the walk.

| # | Action | Result |
|---|--------|--------|
| W1 | Tab 57 times to "Mark CS 5500 completed" (Spring 2027), press Enter | Focus: `BUTTON "Add course"` in Spring 2027. The card is gone. The toast says "CS 5500 marked completed. Removed from planned semesters to avoid double counting. Undo". |
| W1 | Next Tab | Focus goes to "Apply" in the audit panel (DOM order). Not the top of the page. |
| W1 | Shift+Tab from Add course back to "Mark CS 5600 completed" (the next card) | 4 presses. |
| W2 | Space on "Mark CS 5010 waived" (Fall 2026) | Focus: Add course of Fall 2026. |
| W2 | Enter on "Remove CS 5800 from Fall 2026" | Focus: Add course of Fall 2026. |
| W4 | Mark the last card of Fall 2026 completed | Focus: Add course of Fall 2026. The "Drop courses here" hint shows. Focus does not drop. |
| W5 | After W1, Tab to the toast Undo | 46 Tab presses from Add course. Undo brings the card back. |

Scroll check (UA307-1). "head" is the PR as built. "noop" is the same build with the focus call on Add course made a no-op (the `master` behaviour).

| Viewport | Press | head: scrollY before -> after | noop: scrollY before -> after | `:focus-visible` on the pressed button |
|----------|-------|------------------------------|-------------------------------|----------------------------------------|
| 1280x500 desktop | mouse click | 647 -> 1090 (+443) | 647 -> 647 | false |
| 390x600 mobile, touch | tap | 1383 -> 1914 (+531) | 1383 -> 1383 | false |
| 1280x500 desktop | keyboard Enter | 647 -> 1090 (+443) | 647 -> 647 | true |
| 1440x900 desktop | mouse click | 13 -> 890 (+877) | not run | false |
| 1920x1080 desktop | mouse click | 0 -> 733 (+733) | not run | false |
| 390x844 mobile, touch | tap | 1261 -> 1792 (+531) | not run | false |

Logs (scratchpad, not committed): `/tmp/claude-0/s/211957215747/scratchpad/ua307/walk.log`, `/tmp/claude-0/s/211957215747/scratchpad/ua307/base.log`, `/tmp/claude-0/s/211957215747/scratchpad/ua307/sizes.log`, `/tmp/claude-0/s/211957215747/scratchpad/ua307/undo.log`.

Not run live: Safari, Firefox, a real screen reader (NVDA, JAWS, VoiceOver). Those rows come from reasoning.

## Findings

### UA307-1 (medium, fix-now: yes): a mouse click or a tap on Mark completed now scrolls the page by most of a screen (was TLPM307-3)

- Where: `components/planner-board.tsx:124` (the `document.activeElement === currentTarget` guard and the `.focus()` call).
- Evidence: the scroll table above. Every pointer press in Chromium (desktop click and mobile tap) moves the page 443 to 877 px. The same build without the focus move does not scroll.
- Cause: Chrome (desktop and Android) gives focus to a button on a mouse click or a tap. So the guard does not limit the focus move to keyboard presses. The PR body says the guard handles "a click that does not focus the button (Safari)". It does not say that a Chrome click passes the guard.
- User impact: most users of this page use a pointer. On each press, the card goes away and the page jumps down to Add course. On a phone, the jump is almost a full screen. A user who marks several courses in a row must scroll back up after each tap. This is a new regression, introduced by this PR.
- Shneiderman: it breaks "internal locus of control" (the page moves without a request) and "reduced short-term memory load" (the user must find their place again).
- Keyboard users need the scroll, because the new focus must be visible. So the fix must keep the keyboard scroll and stop the pointer scroll. The live data shows that the two cases are different at press time (`:focus-visible` is true for the keyboard press and false for the click and the tap).
- Scope: inside #304. The #304 change causes it, in the same line.
- Done when (suggested): a pointer press in Chromium does not change `scrollY`, and a keyboard press still moves focus to Add course of the same term.

### UA307-2 (low, fix-now: no): the focus target is Add course, not the next card (TLPM307-5)

- Evidence: W1. From Add course, 4 Shift+Tab presses go back to "Mark CS 5600 completed" on the next card.
- Impact: a keyboard user who marks several courses in a row needs extra presses each time. The user does not lose their place. Add course is in the same term, and a screen reader says "Add course, button". #304 allows "a stable, near element".
- Decision: follow-up. A "next card, else previous card, else Add course" target is a UX improvement, not a fix of #304.

### UA307-3 (low, fix-now: no): the toast Undo is far from the focus

- Evidence: W5. After Mark completed, Undo is 46 Tab presses from Add course. After Undo, the card comes back, but focus is on a button with no text.
- Impact: "easy reversal" is weak for keyboard users. This is old behaviour. Before the PR, focus went to `<body>`, and Undo was also far away. The PR does not make it worse.
- Decision: follow-up. Outside #304.

### TLPM307-4 (low): focus moves before `run()`

- I agree with TL+PM. No refusal path exists today (`components/app-provider.tsx:442-457`). No user impact now. Follow-up only if a refusal path is added.

## Shneiderman rules and other checks

| Rule | Note |
|------|------|
| Consistency | Good. Mark completed, Mark waived and Remove act the same (W1, W2). |
| Shortcuts for frequent users | Weak. Marking many courses in a row needs 4 Shift+Tab presses each time (UA307-2). |
| Informative feedback | Good. The toast (`role="status"`, `aria-live="polite"`) says what happened and why the card left. |
| Closure | Good. The card leaves, the toast confirms, focus lands on a real control. |
| Simple error handling | Not applicable. The action has no error path. |
| Easy reversal | Present but far for keyboard users (UA307-3, old behaviour). |
| Internal locus of control | Broken for pointer users in Chrome (UA307-1). Good for keyboard users. |
| Reduced short-term memory load | Good for keyboard users (focus stays in the term). Broken for pointer users by the scroll jump (UA307-1). |
| Clarity, visual hierarchy | No visual change in the PR. |
| Accessibility | Keyboard: fixed, focus no longer drops to `<body>`. Screen reader: focus says "Add course, button" and the toast says the result (reasoning, not run). No information by color alone is added. |

## Discoverability and errors

- No new command, flag or text. The change is invisible when it works. This is correct for a focus fix.
- No new error message.

## App UI mechanics (designing-ux-mechanics)

I did not run `stress-walk.mjs` or the `checklist.md` items. The change is one focus rule on one screen, and I ran a targeted live walk instead (tables above). The checklist items about the back button, layers, loading and live data do not apply to this change. A reader who needs the full table must run it; I mark it NOT TESTED.

## Decisions on the lows from TL+PM

| ID | Decision |
|----|----------|
| TLPM307-2 | Follow-up (test name claims "Safari click"; no user impact). |
| TLPM307-3 | **Raised to medium, fix-now** as UA307-1 (live evidence of a 443-877 px scroll for pointer users). |
| TLPM307-4 | Follow-up (no impact today). |
| TLPM307-5 | Follow-up as UA307-2. |

## Result

FAIL. Do not merge until UA307-1 is fixed and verified. I wrote no code and did not merge.
