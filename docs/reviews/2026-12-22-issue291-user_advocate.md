---
reviewed_head_sha: c88161f7d6f88f8e1b6dfdf0b30bff9e8f9e4d5f
base_sha: 2f5bfca
issue: johnyuencm/CoursesPlanner#291
seat: user_advocate
date: 2026-12-22
verdict: PASS-WITH-NITS
---

# Review: issue #291, user_advocate seat

- Branch: `claude/291-toast-escape-focus`, head `c88161f`, base master `2f5bfca`.
- Production change: `components/app-shell.tsx` (`Toast`) only.
- Earlier seat: `docs/reviews/2026-12-22-issue291-tl-pm.md` (PASS-WITH-NITS). This seat does not repeat its code checks.
- Known follow-ups, not reported again here: #302, #299, #290, #293.

## Verdict

**PASS-WITH-NITS.** The fix does the job of the issue for keyboard and screen reader users.
No high or medium finding. Three low findings. None stops the merge.

## Job to be done

A keyboard or screen reader user gets a toast (Undo, a refresh failure, a confirmation).
They want to close it and continue from the same place.

```text
before #291                         after #291 (live, Chromium, workerd)
-----------                         ------------------------------------
Escape in toast   -> nothing        Escape in toast   -> toast closes, focus goes back
Dismiss (Enter)   -> focus on BODY  Dismiss (Enter)   -> toast closes, focus goes back
                                    no place to go back -> dialog h2, else page h1
Escape in toast in dialog           Escape 1 -> toast closes, dialog stays
  -> dialog closes, toast stays     Escape 2 -> dialog closes
```

The issue asked for this behavior. The live walk confirms it at 1280 px and 390 px.

## Evidence that this seat ran

| Check | Result |
|---|---|
| `npm run build` | exit 0 |
| `npx vite preview --port 8894 --host 127.0.0.1 --strictPort` (workerd) | HTTP 200 |
| `artifacts/issue-291/walk.cjs` against port 8894 | 52 PASS, 0 FAIL, exit 0. Same as `artifacts/issue-291/walk-head.log`. |
| Seat probe P1 to P6 (scratch script, not committed): keyboard, mouse at 1280 px, touch tap at 390 px | Results in the findings and the table below. |
| `stress-walk.mjs` of `designing-ux-mechanics` | 4 PASS, 0 FAIL, exit 0. Table below. |

All processes that this seat started are stopped by PID (`npm exec` 5677, `sh` 5689, `vite preview` 5690, `workerd` 5718).
The seat deleted `dist`, `.next`, `.vinext`, `.wrangler` and `.cloudflare`. `git status` shows only the `node_modules` symlink.

### Seat probe results

| Probe | Width | Result |
|---|---|---|
| P1: Enter on "Mark CS 5010 completed" | 1280, 390 | Focus goes to `BODY`. The button unmounts. Old behavior, not in this diff (see O1). |
| P1: Escape with focus outside the toast | 1280, 390 | The toast stays. Focus does not move. This agrees with the issue. |
| P2: pointer on Mark, then pointer on Dismiss | 1280 (click), 390 (tap) | Focus goes to `H1` "Build your plan". `:focus-visible` false, no ring. `scrollY` does not change (632 and 1409). |
| P2: then one Tab | 1280, 390 | Focus goes to "Download backup" at the top. The page scrolls up (632 to 191, 1409 to 895). See L2. |
| P3: typing "algo" in search, toast shows, pointer on Dismiss | 1280 | Focus goes back to the search box. The typed value stays. Good for mouse users. |
| P4: in the course dialog, Escape with focus on "Clear completion" (not in the toast) | 1280 | The dialog closes. The toast moves to the page and stays. Old behavior. |
| P6: Reset the plan (Undo takes focus), then Escape | 1280, 390 | The toast closes. Focus goes to page `H1` with a visible ring, but the `H1` is off screen (`scrollY` 557 and 1767 stay). See L1. |

## Findings

| id | severity | file:line | finding |
|---|---|---|---|
| L1 | low | `components/app-shell.tsx:191` | The heading fallback uses `preventScroll: true`. When the page is scrolled down, a sighted keyboard user sees no focus after Escape or Dismiss. Probe P6: `:focus-visible` true on `H1`, but the `H1` is out of view at 1280 px and 390 px. The next Tab then jumps to the top of the page. The code comment cites the pattern of `components/catalog-state.tsx:36`, but that pattern calls `heading.focus()` without `preventScroll`, so it scrolls the heading into view. The two fallbacks now act differently. Focus is still not on `<body>`, and a screen reader reads the heading, so the issue goal is met. |
| L2 | low | `components/app-shell.tsx:185-193`, `:201` | A pointer click or tap on Dismiss also moves focus to the page `H1` when the earlier control unmounted (the usual case, because "Mark ... completed" unmounts). No ring shows and the page does not scroll, so most mouse users see nothing. But the Tab start point moves to the top of the page (probe P2: the next Tab scrolls from 1409 to 895 at 390 px). A user who mixes mouse and keyboard loses their place. A screen reader user who taps hears "Build your plan, heading". The tl-pm seat accepted this. This seat agrees it is small. It is recorded so that #293 can decide the pointer path with the toast module. |
| L3 | low (link to #299) | `components/app-shell.tsx:207` | For a user who Tabs into the toast, "back" is the previous Tab stop, not the control the user acted on. Live walk A: after Mark CS 5010, 57 Tab presses reach Undo from "Official program requirements". Escape puts focus on "Official program requirements", 57 Shift+Tab presses from the course the user changed. The code does what the issue text says. The user is still far from their task, because of the Tab order of #299 and O1. Record this on #299, not as a new issue. |

### Out of scope observation

| id | file:line | observation |
|---|---|---|
| O1 | `components/planner-board.tsx:140` | Enter on "Mark CS 5010 completed" sends focus to `<body>`. The button unmounts when the course leaves the semester. This is the same class of defect as #291, but on the trigger, not on the toast. It is on `master` before #291. The seat found no open issue for it (REST issue list, open issues). It needs an issue. The seat did not write to GitHub. |

## Discoverability and error text

- Escape is the standard key to close a transient layer. Users try it first. No hint is necessary.
- "Dismiss notification" is a clear accessible name. The button shows an X icon.
- The two-step Escape in a dialog is clear in use. The first Escape removes the thing nearest to the user (the toast that has focus). The second Escape closes the dialog. Focus stays in the dialog between the two, so the user sees that the dialog is still open. No dialog closes by surprise. Before #291, one Escape closed the dialog and left the toast on the page, which was more surprising.
- No error text is in scope.

## Shneiderman rules

| Rule | Note |
|---|---|
| Consistency | Escape now closes the toast, as Escape closes the profile menu (`components/app-shell.tsx:94`) and dialogs. Small gap: the heading fallback scrolls in `catalog-state` but not here (L1). |
| Shortcuts for frequent users | Escape is a one-key close. It is faster than 1 Tab plus Enter on Dismiss. |
| Informative feedback | Focus moves to a visible control in walks A, B, D and F. In the fallback, the feedback is off screen (L1). The toast close itself is silent to a screen reader. The new focus target is read, so the user gets feedback. |
| Closure | Escape or Dismiss ends the toast task, and focus lands on a known element. Good. |
| Simple error handling | No error path. A missing return target falls back to a heading, never to `<body>`. |
| Easy reversal | Escape on an Undo toast removes the Undo. This is an explicit user action, and it is the usual meaning of Escape. The plan change stays. No data is lost. |
| Internal locus of control | Focus moves only when focus is in the toast (probe P1: Escape outside the toast does nothing). The 6 s timer does not move focus. The user stays in control. |
| Reduced short-term memory load | The user does not need to remember where they were for the main paths. L3 is the exception, caused by #299 Tab order. |

- Clarity and visual hierarchy: no visual change in this diff.
- Accessibility: keyboard path is complete. Focus ring shows on keyboard return (`:focus-visible` true). No information by color alone is added. A real screen reader was not run.

## designing-ux-mechanics

### Layers and back

```text
page --open course--> [dialog] --Mark completed--> [dialog + toast in flow]
                         ^                              |
                         | Escape 1 (focus in toast)    |
                         +------------------------------+
                [dialog] --Escape 2 / back / close--> page
```

- The toast in a dialog renders in flow under the dialog footer. It is not a second layer over the dialog. L1 holds.
- Escape scopes to the focused layer. System back closes the dialog in 1 press (stress walk N2). Back and Escape differ only when focus is in the toast. This is correct: the toast is not in history.

### Stress walk table

Config: `home` = `/northeastern/computer-science-mscs-sea-8b0d00dbda/courses`, ready `body:not(:has(dialog[open])) main h1`. Screens: course dialog; toast in course dialog then Dismiss; toast on page after the dialog closes, then Dismiss. Default layer selector. Phone size.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Course dialog | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Toast in course dialog, Dismiss | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Toast on page after dialog, Dismiss | PASS | 0 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

4 PASS, 0 FAIL. A first run counted `.announcement .toast` as a layer and gave L1 FAIL. That was a seat config error: the toast in the dialog is in flow, not over the dialog. The run above uses the default layer selector.

No list or send is in scope: the toast and the plan are local, with no network call. So D1, M1, A1, A2 and N3 do not apply.

### Checklist

| # | Result | Reason |
|---|---|---|
| N1 | PASS | Back from the course dialog lands on the courses page (stress walk). |
| N2 | PASS | Stress walk table. |
| N3 | NOT TESTED | No submit flow in this change. |
| N4 | NOT TESTED | No deep link in this change. |
| N5 | PASS (focus), with L1 | Focus returns after Escape and Dismiss (walk A, B, D, F). Scroll does not move. The heading fallback is off screen (L1). |
| N6 | NOT TESTED | No route change in this change. |
| L1 | PASS | One layer at most. The toast is in flow inside the dialog. |
| L2 | PASS | Escape, the close button and system back close the dialog. Escape with focus in the toast closes only the toast, by design. |
| L3 | PASS | Focus returns to the control it came from, or to the heading of the dialog or page. Never to `<body>` on the Escape and Dismiss paths. |
| L4 | PASS | No confirm dialog for an undoable action in this change. |
| D1 to D5 | NOT TESTED | No data loading in this change. |
| A1 | PASS | Escape and Dismiss close the toast at once (walk, 200 ms wait). |
| A2 | NOT TESTED | No send. Toast close is idempotent. |
| A3 to A6 | NOT TESTED | No send in this change. |
| M1 to M5 | NOT TESTED | No motion or live data in this change. |

## Not checked

- Firefox and Safari. Only Chromium is in the image.
- A real screen reader (NVDA, VoiceOver, TalkBack). The seat checked focus targets and `:focus-visible` only.
- Focus behavior before the change after a pointer Dismiss (to compare the Tab start point in L2). The seat did not run the base build.
