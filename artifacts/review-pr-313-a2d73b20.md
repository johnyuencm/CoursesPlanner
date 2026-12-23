---
reviewers: tech_lead + project_manager (one combined seat), then user_advocate (last seat); neither wrote the PR
reviewed_head_sha: a2d73b20b1d8febcb8643878afc06a992a0f211e
base_master: e93f298
verdict: PASS (TL+PM: one MEDIUM follow-up, three LOW; UA: one MEDIUM follow-up (same item), one LOW)
date: 2026-12-23
---

# Review of PR #313 at `a2d73b20`

PR #313 fixes #303. After a keyboard close (Escape, or Enter or Space on Dismiss) with no place to go back to, the page heading now scrolls into view with its focus ring. A click or a tap on Dismiss no longer puts focus on the page heading.

Two seats reviewed the pinned head, read-only. No seat wrote a commit on the PR branch. The scratch logs and screenshots of both seats are not committed. The committed PR records are in `docs/reviews/2026-12-23-issue303-*`.

## Kind

Code fix plus tests and records. 7 files, +385/-8. Product change: `components/app-shell.tsx` (+7/-4).

```
close()                 detail  place exists      no place
----------------------  ------  ----------------  ------------------------------
Escape                  n/a     back (no scroll)  h1 (or dialog h2), scrolls into view
Enter / Space Dismiss   0       back (no scroll)  h1 (or dialog h2), scrolls into view
click / tap Dismiss     >= 1    back (no scroll)  <body>, no scroll
```

## Seat 1: tech_lead + project_manager - PASS, one MEDIUM follow-up, three LOW

- Head: `a2d73b20b1d8febcb8643878afc06a992a0f211e`, branch `claude/303-toast-close-focus`, base `master` e93f298.
- Worktree: `/home/user/workspace/CoursesPlanner/.worktrees/tp-303` (read only; `git status --porcelain` empty at start and at end).
- Date: 2026-12-23.

### Verdict

**PASS.** No high finding. One medium finding is a follow-up, not a block (TLPM313-1).

### What I checked

| Item | Evidence | Result |
|---|---|---|
| Issue #303, comments, PR body | `gh api` issue 303, comments, pulls/313 | Read |
| #304 RCA option B | `docs/reviews/2026-12-23-rca-304-focus.md:39-67` | Same signal as `components/planner-board.tsx:125` (merged #307) |
| #291 probes P3, P6 | `docs/reviews/2026-12-22-issue291-user_advocate.md:60-69` | P3 kept (search box), P6 fixed (heading scrolls) |
| #299, #302 | `gh api` | Both open, out of scope |
| Diff vs `origin/master` | 7 files, 5 commits (2d99b88, 0d63eeb, 60d9448, c74ef43, a2d73b2) | Read in full |
| `npm run typecheck` | worktree, `tsc --noEmit` | exit 0 |
| `npx tsx --test tests/app-provider.test.ts` | worktree | exit 0, 20 tests, 20 pass, 0 fail, 0 skipped |
| Records | verify-head.log, mutant.log, live-walk.cjs, live-walk.log | Live log: 36 PASS, 0 FAIL, 2 INFO (counted) |
| Own Chromium probe | scratch script, Chromium 158 | see below |
| Own mutants | scratch copy, not the worktree | see below |

#### Chromium probe: `event.detail` on a `<button>` click

| Input | `detail` / `pointerType` |
|---|---|
| Enter | `0` / `""` |
| Space | `0` / `""` |
| Mouse click | `1` / `mouse` |
| Touch tap | `1` / `touch` |
| `element.click()` (script or AT that uses it) | `0` / `""` |
| `new MouseEvent('click')` | `0` |

Firefox and WebKit are not installed on this machine (`/opt/pw-browsers` has Chromium only). I did not check them. I did not check NVDA, JAWS, VoiceOver or TalkBack.

#### Own mutants (scratch copy)

| Mutant | Change | Result |
|---|---|---|
| T1 | `back?.focus({ preventScroll: true })` becomes `back?.focus()` (`components/app-shell.tsx:186`) | **Survives.** Full suite exit 0, 513 pass. See TLPM313-2. |
| T2 | Escape calls `close(true)` (`components/app-shell.tsx:214`) | Caught. 3 tests fail (14, 16, 19). |

### Input space (tech lead)

```
close path            detail  place exists      no place
--------------------  ------  ----------------  ------------------------------
Escape                 n/a    back (no scroll)  heading, scrolls into view
Enter / Space Dismiss  0      back (no scroll)  heading, scrolls into view
Mouse click Dismiss    1      back (no scroll)  <body>, no scroll
Touch tap Dismiss      1      back (no scroll)  <body>, no scroll
element.click() (AT)   0      back (no scroll)  heading, scrolls into view
AT click, detail >= 1  1+     back (no scroll)  <body>   <-- TLPM313-1
Timer close            -      not touched (calls dismiss; timer is paused while focus is in the toast)
Safari/Firefox-mac     -      button gets no focus on click, so close() moves no focus (#291 test)
```

- Last place removed from the DOM: `back.focus()` fails, so the keyboard path uses the heading. Covered by the scroll test (reset removes its button).
- Toast in a `<dialog>`: the `h2` path gets the same `focus()` change. No unit test and no live check (TLPM313-3).
- Second toast that replaces the first: not changed. #302 tracks it.
- aria-live regions: not changed. The diff touches only `close` and the Dismiss `onClick`.
- Sticky header: the live log shows the `h1` below the top bar at both sizes (top 195 vs bar 179 at 390 px; 102 vs 65 at 1280 px).
- Smallest fix: yes. Four product lines. It uses the signal that `planner-board.tsx:125` already uses.
- Fake DOM: `focus(options)` records the element only when focus succeeds, and only without `preventScroll`. This is a fair model of "the heading came into view". It does not model "already visible, so no scroll". That does not change any result here.

### Findings

| id | severity | file:line | finding | fix-now |
|---|---|---|---|---|
| TLPM313-1 | medium | `components/app-shell.tsx:203-204` | `event.detail > 0` sends an assistive-technology activation with `detail` 1 or more down the pointer path. With no place to go back to, focus then goes to `<body>`, not to the heading. On `master` it went to the heading. In Chromium, Enter, Space and `element.click()` give 0 (probe above). Firefox, WebKit and real screen readers are not checked. The react-aria `isVirtualClick` helper (external, not verified here) has special cases for NVDA/JAWS with Firefox and for Android TalkBack, because `detail` is not always 0 there. The code comment "a screen reader usually sends 0 too" states this as fact without evidence. Impact is limited to the no-place case, and #307 already ships the same signal. | no. Record a follow-up issue: check NVDA+Firefox, TalkBack, VoiceOver iOS; soften the comment. |
| TLPM313-2 | low | `tests/app-provider.test.ts:584-607` | The pointer test does not assert "no scroll". Mutant T1 removes `preventScroll` from the go-back focus, and all 513 tests pass. Then a click on Dismiss can scroll the page to an off-screen search box. This is the issue's pointer goal ("does not move focus away from where the user is working"). The new `scrolledIntoView` model can guard it. The line is not changed by this PR, and the current code is correct. | no |
| TLPM313-3 | low | `components/app-shell.tsx:190-194` | The dialog `h2` fallback now scrolls, but no unit test and no live walk opens a dialog. With a pointer close and no place inside a modal dialog, focus goes to `<body>`. The PR body says this. | no |
| TLPM313-4 | low | `docs/reviews/2026-12-23-issue303-live-walk.log` (INFO lines) | After a pointer Dismiss with no place, the next Tab goes to `BODY` (leaves the page). On `master` the next Tab went to the top of the page. Neither is good. #299 tracks the toast Tab order. The PR body says this. | no |

### Project manager: acceptance of #303

| #303 point | Code | Evidence | Met |
|---|---|---|---|
| Expected 1: fallback heading is visible | `app-shell.tsx:193` `heading.focus()` with no `preventScroll` | scroll test (`tests/app-provider.test.ts:609-636`); live log scrollY 3802->0 and 1260->0, focus ring true | yes |
| Expected 2: pointer Dismiss does not move focus away | `app-shell.tsx:189`, `:204` | pointer test (`:584-607`); live log: search box kept with "algo"; no place: `<body>`, no scroll | yes |
| Done when: test for scrolled page and pointer case | 2 new tests | 20/20 pass; red on `master` component (verify log) | yes |
| Done when: live keyboard walk, visible focus after Escape on a scrolled page | live-walk.cjs | 390 and 1280 px, Escape and Enter, PASS | yes |

- Pointer path vs the literal "done when": the issue asks only that the pointer Dismiss does not move focus away. The PR keeps "back to the last place" for a pointer (probe P3 of #291). That fits the issue text. The no-place result (`<body>`) is what the browser does with no script. That also fits.
- Honest done-state: the PR body names the open items (#299 Tab, #302, dialog `h2` not tested) and the screen-reader risk. The test counts and exit codes in the PR body match my re-run and the logs.
- Screen-reader risk decision: **record as a follow-up, do not block.** Reasons: the risk is limited to the no-place case; it needs real AT hardware to check; #307 already accepted the same signal.
- Stray files: none. The 4 record files are under `docs/reviews/`, the repo place for records. No generated files, no build output. `git status --porcelain` is empty.

### Not checked

- Firefox and WebKit `detail` values (browsers not installed).
- NVDA, JAWS, VoiceOver, TalkBack activation.
- `npm run build` and the live walk (I relied on the committed logs).

## Seat 2: user_advocate - PASS, one MEDIUM follow-up, one LOW

- Head: `a2d73b20b1d8febcb8643878afc06a992a0f211e`, branch `claude/303-toast-close-focus`, base `master` e93f298.
- Seat: user_advocate, last seat of the panel. Date: 2026-12-23.
- Live walk: yes. `npm run build` (exit 0), `npx vite preview --port 4313 --strictPort` (workerd), Playwright Chromium 158.0.8127.88, deviceScaleFactor 1.
- Scratch logs and screenshots are not committed (session scratch folder). The names below are the screenshot file names.

### Verdict

**PASS.** No high finding. The job-to-be-done is met for keyboard, mouse and touch users. One medium finding is a follow-up (UA313-1, the same item as TLPM313-1). It is not fix-now.

### Job-to-be-done

A student closes a toast with Escape, Enter or Space on Dismiss, a mouse click, a tap, or a script click. After the close:

```
close path                  place exists               no place
--------------------------  -------------------------  ------------------------------------
Escape / Enter / Space      back, no scroll, text kept  h1, scrolls into view, ring, below bar
mouse click / touch tap     back, no scroll, text kept  <body>, no scroll, h1 untouched
element.click() (detail 0)  (same as keyboard)          h1, scrolls into view, ring
click with detail 1 (AT?)   (same as pointer)           <body>, no scroll   <-- UA313-1
drawer toast, Escape        back to "Current target"    drawer h2, ring, drawer stays open
drawer toast, mouse         -                           <body>; next Tab leaves page <-- UA313-2
```

### Live walk results

| Case | Focus after close | Seen | scrollY | Next Tab | Screenshot |
|---|---|---|---|---|---|
| 1280 keyboard Escape, no place | H1 "Build your plan" | yes, ring | 1260 -> 0 | "Download backup" | `k-1280-escape-noplace.png` |
| 1280 keyboard Enter on Dismiss, no place | H1 | yes, ring | 1260 -> 0 | "Download backup" | `k-1280-enter-noplace.png` |
| 1280 keyboard Space on Dismiss, no place | H1 | yes, ring | 1260 -> 0 | "Download backup" | `k-1280-space-noplace.png` |
| 390 keyboard Escape / Enter / Space, no place | H1 | yes, ring, below search box | 3802 -> 0 | "Download backup" | `k-390-*-noplace.png` |
| 1280 keyboard Escape, place = search box ("algo") | search box, "algo" kept | yes (top bar) | 497 -> 497 | "Target course" | `k-1280-escape-search.png` |
| 1280 keyboard Enter on Dismiss, place = search box | search box, "algo" kept | yes | 497 -> 497 | "Target course" | `k-1280-enter-search.png` |
| 1280 Tab walk to Dismiss (100 Tabs), Escape | last stop before the toast, footer link | yes, ring | 1241 -> 1241 | BODY (leaves page, #299) | `k-1280-escape-tabwalk.png` |
| 1280 mouse click, no place | BODY | - | 497 -> 497 | BODY | `m-1280-noplace-mid.png` |
| 1280 mouse click, place = search box | search box, "algo" kept | yes | 497 -> 497 | "Target course" | `m-1280-search-mid.png` |
| 390 touch tap, no place | BODY | - | 1261 -> 1261 | BODY | `t-390-noplace-mid.png` |
| 390 touch tap, place = search box | search box, "algo" kept | yes | 1261 -> 1261 | "Target course" | `t-390-search-mid.png` |
| 1280 / 390 `element.click()` on focused Dismiss, no place | H1 | yes, ring | 1260 -> 0, 3802 -> 0 | "Download backup" | `s-1280-element.click.png`, `s-390-element.click.png` |
| 1280 click event with `detail: 1` on focused Dismiss, no place | BODY | - | 1260 -> 1260 | BODY | `s-1280-detail1.png` |
| 1280 drawer toast, place = target button, Escape | BUTTON "Current target" | yes, ring | - | - | `d-1280-drawer-escape.png` |
| 1280 drawer toast, no place, Escape | H2 of the drawer | yes, ring; drawer stays open | - | "Close dialog" | `d-1280-drawer-escape-noplace.png` |
| 1280 drawer toast, no place, mouse click | BODY | - | - | BODY | `d-1280-drawer-mouse-noplace.png` |

- Page errors: 0 in every case.
- In every pointer case, the `h1` has no `tabindex`, and the page does not scroll. The mouse no longer jumps to the `h1`.
- My script marks the search box "not visible" because it sits in the sticky top bar. The screenshots show it with its blue focus border.
- The "toast far down the page" case is the reset from a page scrolled to the end (scrollY 3802 at 390 px, 1260 at 1280 px). The toast is fixed to the viewport.
- The auto timer (6 s) runs only for a toast with no action and with no focus or hover inside. It calls `dismiss` and moves no focus. Not changed.

### Stress walk (`designing-ux-mechanics/stress-walk.mjs`, 390x844 touch)

Config: home = planner page with no open drawer; screens = course drawer, toast in the drawer, drawer toast closed by a tap; back control = "Close dialog".

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Course drawer | PASS | 1 press(es) |
| N2 | Back (on-screen) reaches home within 2 presses | Course drawer | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Toast in course drawer | PASS | 1 press(es) |
| N2 | Back (on-screen) reaches home within 2 presses | Toast in course drawer | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Drawer toast dismissed by tap | PASS | 1 press(es) |
| N2 | Back (on-screen) reaches home within 2 presses | Drawer toast dismissed by tap | PASS | 1 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

7 PASS, 0 FAIL. Exit 0. The first config used the planner "Mark completed" button. The stress walk does not seed a plan, so the empty plan had no such button (N0, config error, not an app fault). The second config uses the drawer toast.

### Checklist (manual items)

| # | Result | Note |
|---|---|---|
| N1 | PASS | Drawer back and Close return to the planner (stress walk). |
| N2 | PASS | Stress walk. |
| N3 | NOT TESTED | No form send in this change. |
| N4, N6 | NOT TESTED | Routing not changed. |
| N5 | PASS | Pointer close: scrollY does not change in all cases. Keyboard close with a place: no scroll. |
| L1 | PASS | Stress walk. Toast in the drawer is in flow, not a second layer. |
| L2 | PASS | Escape in the drawer toast closes only the toast; the drawer stays open (`d-1280-drawer-escape*.png`). |
| L3 | PASS | Focus returns to the place it came from, else to the visible heading (keyboard). |
| L4 | PASS | Reset uses a confirm plus an Undo toast; not changed. |
| D1-D5 | NOT TESTED | No data loading change. |
| A1 | NOT TESTED | No timing change; Dismiss closes at once in every case. |
| A2 | PASS | One Dismiss press closes one toast; no duplicate action seen. |
| A3-A6 | NOT TESTED | No send in this change. |
| M1-M4 | NOT TESTED | No live data or transition change. |
| M5 | PASS (code) | `app/globals.css:1007` sets `scroll-behavior: auto` for reduced motion, so the heading scroll is not animated there. Not walked live. |

### Findings

| id | severity | evidence | finding | fix-now |
|---|---|---|---|---|
| UA313-1 | medium | `components/app-shell.tsx:203-204`; `s-1280-detail1.png` vs `s-1280-element.click.png` | Same item as TLPM313-1, judged from the user side. A screen-reader activation that has `detail` 1 or more (react-aria names NVDA or JAWS with Firefox, and TalkBack, as cases) takes the pointer path. With no place, focus goes to `<body>`. The screen reader says nothing, and the next Tab leaves the page. On `master` that user heard the `h1`. That is a real loss of place, but the user can recover (heading keys, or Tab back in). It needs a screen-reader user, an AT that sends `detail` >= 1, and no place to go back to (for example after a reset, where Undo takes focus). NVDA with Firefox is a common pair, so the case is real. The board (#307) has the same signal, so one follow-up must cover both. The code comment "a screen reader usually sends 0 too" is not proven. | no. Follow-up issue, severity medium: check NVDA+Firefox, JAWS, TalkBack, VoiceOver iOS on toast Dismiss and on the board; correct the comment. |
| UA313-2 | low | `d-1280-drawer-mouse-noplace.png`; walk row "drawer toast, no place, mouse click" | In the course drawer (a modal dialog), a mouse click on Dismiss with no place puts focus on `<body>`. The next Tab then leaves the page, not into the drawer. A mouse user rarely presses Tab, and "no place" in the drawer is rare (with a place, focus goes back to "Current target"). This is the drawer form of TLPM313-4 (#299). The keyboard `h2` fallback works live, so TLPM313-3 now has live evidence; it still has no unit test. | no |

Confirmations, no new finding:

- TLPM313-4 (#299): after a pointer close with no place, and after Escape back to the last Tab stop before the toast, the next Tab goes to BODY. Seen live. The Tab walk from the search box to Dismiss takes 100 presses (#299 item 3).
- TLPM313-2: I saw no scroll in any live pointer case. The missing unit assert stays a low test gap.

### Interaction design (Shneiderman)

- Consistency: Escape, Enter and Space give the same result. Click and tap give the same result. The rule matches the board (#307).
- Shortcuts: Escape closes the toast from anywhere in it. Good for frequent keyboard users.
- Informative feedback: the focus ring shows on the `h1` or the `h2` after a keyboard close. The page scrolls to it.
- Closure: the toast closes in one action in every path.
- Simple error handling: not applicable. No error state in this change.
- Easy reversal: the reset toast keeps Undo. Not changed.
- Internal locus of control: a pointer close no longer moves the user's place. A keyboard close moves focus only when there is no place.
- Short-term memory load: with a place, focus returns there and the typed text stays.
- Clarity and hierarchy: no visual change.
- Accessibility: 2 px focus ring, visible below the sticky bar at 390 and 1280 px. No information by color alone. Keyboard path works. UA313-1 is the open screen-reader risk.

### Not checked

- Firefox, WebKit, and real screen readers (not installed).
- Reduced motion live.

## Findings

| id | severity | fix-now | tracked |
|---|---|---|---|
| TLPM313-1 / UA313-1 | MEDIUM | no | follow-up issue (screen-reader `detail` >= 1 check, toast and board #307) |
| TLPM313-2 | LOW | no | follow-up issue |
| TLPM313-3 | LOW | no | follow-up issue (UA walked the drawer `h2` fallback live; no unit test) |
| TLPM313-4 | LOW | no | #299 |
| UA313-2 | LOW | no | follow-up issue |
