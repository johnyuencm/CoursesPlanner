---
reviewers: tech_lead + project_manager (one combined seat), user_advocate (last seat, ran the merge); no seat wrote the PR
reviewed_head_sha: 379a9af71503ce822d6da8122df929c1ffa38741
base_master: 85edcb9
verdict: PASS (TL+PM: four LOW; UA: two LOW)
date: 2026-12-23
---

# Review of PR #319 at `379a9af7`

PR #319 fixes #290. `announce(message, { keepUndo: true })` now merges into the live toast only when that toast has an Undo of a plan change (`undoesPlanChange`). A Try again toast or the Paths reset Undo toast is replaced. The refresh failure text names "Refresh catalog in the Local plan menu" only when it is kept under a plan Undo.

Two seats reviewed, read-only. No seat wrote a commit on the PR branch. Scratch logs, scripts and screenshots of both seats are not committed. The committed PR records are in `artifacts/issue-290/` and `docs/knowledge/wiki/work-lite-2026-12-23-290-keepundo-plan-change-only.md`.

```text
06285df tests (red) -> b8ec583 fix -> 379a9af records --TL+PM PASS (4 LOW)--> --UA PASS (2 LOW), live walk 60/60--> merge
```

## Kind

Toast logic fix (2 production lines and 1 doc comment in `components/app-provider.tsx`), 2 tests, records. 16 files, +3918/-4 (most lines are raw logs).

## Seat 1: tech_lead + project_manager (head 379a9af) - PASS, four LOW

- Repo: `johnyuencm/CoursesPlanner`, PR #319, fixes #290.
- Head: `379a9af71503ce822d6da8122df929c1ffa38741`. Base: `master` `85edcb95`.
- Branch: `claude/290-keepundo-plan-change-only`.
- Seat: combined tech_lead and project_manager. The user_advocate seat runs next.

### Verdict

**PASS.** No high finding. No medium finding. Four low findings. No item is fix-now.

### What the fix does

```
announce(msg, {keepUndo}) ──► live toast has action AND undoesPlanChange?
                                ├─ yes ─► merge: same id, Undo kept, no timer
                                └─ no  ─► new id: new div key, live region re-announces,
                                          6 s timer if no action
```

### Evidence (re-run by this seat)

| Check | Node | Exit | Result |
| --- | --- | --- | --- |
| `npm run typecheck` | 22.23.5 | 0 | no errors |
| `npx tsx --test tests/app-provider.test.ts tests/set-target-focus.test.ts` | 22.23.5 | 0 | 41 tests, 41 pass, 0 fail, 0 skipped |
| same 2 files | 24.22.3 (`/opt/node24`) | 0 | 41 tests, 41 pass, 0 fail, 0 skipped |
| `npm run build` | - | not run | brief says do not run |

- `git status --porcelain` in the worktree is empty at the end.
- `artifacts/issue-290/red.log`: both new tests fail on master (`# fail 2`).
- The 2 test files have no `skip`, `todo` or loosened assert.

#### Own mutants (scratch copy, full suite, 515 tests)

| Mutant | Change | Result |
| --- | --- | --- |
| M-status | drop `undoesPlanChange` from Mark completed/waived Undo (`app-provider.tsx:458`) | caught: 9 fail |
| M3 | drop `undoesPlanChange` from Remove course Undo (`planner-board.tsx:347`) | **survives**: 515/515 pass |
| M-term | drop `undoesPlanChange` from Remove term Undo (`planner-board.tsx:347`) | **survives** |
| M-reset | drop `undoesPlanChange` from Plan reset Undo (`app-provider.tsx:411`) | **survives** |
| M-restore | drop `undoesPlanChange` from Backup restore Undo (`app-provider.tsx:431`) | **survives** |

### Tech lead checks

#### Is `undoesPlanChange` on every plan-change Undo, and on no other toast?

Every toast with an action, from a grep of `announce(` and `setNotice(`:

| Toast | File:line | Action | Flag | Correct |
| --- | --- | --- | --- | --- |
| Plan reset | `components/app-provider.tsx:411` | Undo (plan) | yes | yes |
| Backup restored | `components/app-provider.tsx:431` | Undo (plan) | yes | yes |
| Mark completed/waived | `components/app-provider.tsx:458` | Undo (plan) | yes | yes |
| Remove course | `components/planner-board.tsx:347` | Undo (plan) | yes | yes |
| Remove term | `components/planner-board.tsx:347` | Undo (plan) | yes | yes |
| Refresh failure | `components/app-provider.tsx:265-268` | Try again | no | yes |
| Paths reset | `components/pathways-workspace.tsx:122` | Undo (suggestions) | no | yes |

- No other code makes a toast action. `setNotice` is called only inside `announce` (`app-provider.tsx:214`, `:219`).
- A merged toast keeps the flag through `...kept` (`app-provider.tsx:214`), so a second keepUndo still merges.
- A stale Undo keeps the flag but loses `action` (`app-provider.tsx:201`). `kept?.action` is false, so it is replaced. Correct.
- Result: no regression at this head. The flag now drives 2 behaviors (stale withdraw and keepUndo merge). Only 1 of 5 creators has a test that guards the flag. See TLPM319-1.

#### Does a dropped Undo lose a user's only way back?

- Paths reset removes the saved custom suggestions (`pathways-workspace.tsx:120`, write of `null`). Its Undo is the only way back. The reset has no confirm step (`pathways-workspace.tsx:114`).
- After the fix, Set or Clear target on Paths replaces that toast, so the Undo goes away.
- This is not new in kind. Every other `announce` on Paths (Add course, Mark completed, Save) already replaced it. Leaving Paths also withdraws it by design (`pathways-workspace.tsx:58`).
- The owner comment on #290 names this result as the fix of the Paths case. See TLPM319-2 (low, accepted).

#### The refresh guard `keepUndo = shownId !== refreshNotice.current`

- `refreshNotice.current` is set only when `announce` returns a new id (`app-provider.tsx:246`). A plan-change Undo id never goes there.
- A refresh toast never has `undoesPlanChange`. So the guard never changes the result now. It is dead code, not a risk. See TLPM319-3.

#### Focus, live region, id, timer

- Replace path: new id, so the toast `div` gets a new `key` (`app-shell.tsx:199`). The `role="status"` or `role="alert"` region re-announces the full text. This is the same path as any plain announce.
- The new target toast has no action, so the 6 s timer starts (`app-shell.tsx:148-151`). The effect cleans up its timer. No leak.
- Focus on the old Paths Undo when a refresh success replaces it: `actionHadFocus` (`app-shell.tsx:161-166`) moves focus to Dismiss. Correct.
- Focus on the old Paths Undo when a refresh failure replaces it: `focusAction` is true only if focus did not move during the refresh (`app-provider.tsx:245`). If the user tabbed onto the Paths Undo during the refresh, the old button unmounts and focus goes to `<body>`. This is a narrow edge. The same path exists for any non-kept toast. Not a finding for #290.
- Paths unmount: the new toast id differs from `resetNotice.current`, so `announce("")` does not run. The target text stays. The new set-target test proves this with the real `PathwaysWorkspace`.

### Project manager checks

| #290 point | Code | Test or evidence | Status |
| --- | --- | --- | --- |
| Merge only when the toast has `undoesPlanChange` | `app-provider.tsx:208` | M2 log; own M-status | done |
| Set target during refresh failure replaces it | `app-provider.tsx:208` | `tests/app-provider.test.ts:279+` first block | done |
| An Undo toast still merges | unchanged path | `tests/app-provider.test.ts` last block; walk "U" rows | done |
| Owner comment: Paths reset case, add a test | `app-provider.tsx:208` | `tests/set-target-focus.test.ts:403+` (real Paths page, leave Paths) | done |
| Refresh failure text names the menu only when merged | `app-provider.tsx:244` | M1 log | done |

- Smallest fix: 2 production lines and 1 doc comment in 1 file. Yes.
- Machine paths: no `/home/`, `/tmp/`, `/root/`, `/opt/` or personal data in the 16 changed files. The repo is public.
- Stray files: none. All new files are under `artifacts/issue-290/`, `docs/knowledge/wiki/` and `tests/`.
- Records layout: the run record exists, but `docs/knowledge/wiki/index.md` and `log.md` have no row for it. See TLPM319-4.

### Findings

#### TLPM319-1 (low) Only 1 of 5 plan-change Undo creators has a guard on its flag

- File:line: `components/planner-board.tsx:347` (Remove course, Remove term), `components/app-provider.tsx:411` (Plan reset), `components/app-provider.tsx:431` (Backup restore).
- Repro: remove `undoesPlanChange: true` from any of these 4. The full suite stays green (515/515). See mutants M3, M-term, M-reset, M-restore above.
- Reason: after #290, the flag also decides keepUndo merge. A lost flag now drops that Undo on the next Set or Clear target, and no test sees it. The gap for stale withdraw is older than this PR.
- Fix-now: no. The code is correct at this head. The issue asked for one merge test, and that test exists.

#### TLPM319-2 (low) Set or Clear target on Paths now removes the reset Undo

- File:line: `components/app-provider.tsx:208`, `components/pathways-workspace.tsx:122`.
- Reason: the reset Undo is the only way back to removed custom suggestions. After the fix, a target change replaces it. Other Paths actions already did this, and the owner comment accepts it.
- Fix-now: no. Owner-accepted behavior. The PR body and run record state it.

#### TLPM319-3 (low) Dead refresh guard and stale comments

- File:line: `components/app-provider.tsx:242` (guard), `:238-239` (comment says the refresh toast is "replaced, not kept"), `:78` (doc says "a keepUndo notice keeps a live Undo", not "a live Undo of a plan change").
- Reason: the guard can no longer change the result. A reader can think it still matters. The run record names the guard as known.
- Fix-now: no. No behavior risk.

#### TLPM319-4 (low) Wiki index and log rows are missing for the new run record

- File:line: `docs/knowledge/wiki/index.md:5`, `docs/knowledge/wiki/log.md`.
- Reason: earlier runs (#291 `1601e43`, #304 `c323c41`) add 1 row to each file with the run record. This PR adds `work-lite-2026-12-23-290-keepundo-plan-change-only.md` only, so the index does not list it.
- Fix-now: no (low). It is a 2-line record change.

### Not checked

- `npm run build` (the brief says do not run it). The PR log says exit 0.
- The live walk was not re-run. Only the committed logs were read.
- Browsers other than Chromium.

## Seat 2: user_advocate (head 379a9af) - PASS, two LOW

- Repo: `johnyuencm/CoursesPlanner`, PR #319, fixes #290.
- Head: `379a9af71503ce822d6da8122df929c1ffa38741`. Base: `master` `85edcb95`.
- Seat: user_advocate, the last seat. The tech_lead + project_manager seat gave PASS with 4 lows.

### Verdict

**PASS.** No high finding. No medium finding. Two low findings. No item is fix-now.

### Job-to-be-done

The user is a student who plans courses.

| Job | Result at head | Evidence |
| --- | --- | --- |
| After a plan change, Undo undoes that change, also after Set or Clear target | yes | walk A1-A4, 4 of 4 runs |
| After a Paths reset, Undo restores the suggestions | yes, until the next message on Paths | walk B1, implementer walk P rows |
| After Set or Clear target, the user sees a clear target message and no stale Undo or Try again | yes | walk B2, C2 |
| A refresh failure under a plan Undo keeps that Undo and names the other way to try again | yes | walk D1 |

```
plan change ──► toast + Undo ──► Set target ──► "X is your target. <change>." + Undo ──► Undo ──► change reversed
Paths reset ──► toast + Undo ──► Set target ──► "X is your target." (no Undo) ─────────► reset Undo gone (UA319-1)
refresh fail ─► alert + Try again ─► Set target ─► polite "X is your target." (no Try again)
```

### Live check

The build ran in a scratch copy (`git archive 379a9af`), not in the PR worktree. `npm ci` exit 0. `npm run build` exit 0. `vite preview` (workerd) on 127.0.0.1. Chromium, 1280 px and 390 px, keyboard (focus, then Enter) and pointer (click). The server was stopped by its process group at the end.

| Walk | Result | Exit |
| --- | --- | --- |
| Implementer `artifacts/issue-290/walk.cjs`, re-run | 28 pass, 0 fail | 0 |
| Own walk (scratch script, not committed) (steps A, B, C, D below) | 60 pass, 0 fail | 0 |
| `stress-walk.mjs` (designing-ux-mechanics) | 7 pass, 0 fail | 0 |

Own steps, all new compared to the implementer walk:

- A: Planner. Remove CS 5010. Open CS 5200, Set as target. Close the dialog, press **Clear target**. Press Undo. CS 5010 is back.
- B: Paths. Restore all defaults, then Set as target. Read the live region and the focus.
- C: Forced refresh failure (route POST `/api/catalog` to 500, `refreshAvailable: true`). Set as target replaces the Try again toast.
- D: Remove CS 5010, then forced refresh failure. The failure stays under the plan Undo.

#### Live region text (screen reader view), 1280 keyboard

| Step | `role="status"` (polite) | `role="alert"` | Focus |
| --- | --- | --- | --- |
| A1 remove CS 5010 | `CS 5010 removed from Fall 2026.` + Undo | empty | `Add course` |
| A2 Set target CS 5200 | `CS 5200 is your target. CS 5010 removed from Fall 2026.` + Undo | empty | `Current target` |
| A3 Clear target | `CS 5200 is no longer your target. CS 5010 removed from Fall 2026.` + Undo | empty | `<body>` (UA319-2) |
| A4 Undo | `CS 5010 is back in Fall 2026.` | empty | `Dismiss notification` |
| B1 Restore all defaults | `Default suggestions restored. Your degree plan did not change.` + Undo | empty | `<body>` (UA319-2) |
| B2 Set target | `CS 5335 is your target.` | empty | `Current target` |
| C1 refresh fails | empty | `The catalog did not refresh. The last loaded catalog is still in use.` + Try again | `Try again` |
| C2 Set target | `CS 5200 is your target.` | empty | `Current target` |
| D1 refresh fails under Undo | empty | `The catalog did not refresh. ... Use Refresh catalog in the Local plan menu to try again. CS 5010 removed from Fall 2026.` + Undo | kept |

- The replace path gives a new toast `key`, so the region gets new text and reads it again. B2 and C2 show this.
- The merge path keeps the `key` and changes the text in place. The polite region holds the new text (A2, A3).
- C2: the failure moved out of the alert region. The target text is polite. This is the correct tone.
- No page or console errors in any run.

#### Stress walk table (`stress-walk.mjs`, 390 px, throttled 2500 ms)

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Paths | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Paths course dialog | PASS | 2 press(es) |
| N2 | Back (system) reaches home within 2 presses | Explore | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Courses | PASS | 1 press(es) |
| D1 | No empty state before the first answer | Courses list | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Courses list | PASS | CLS 0.000 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

7 PASS, 0 FAIL. Two earlier runs had a FAIL on N0 Explore. The cause was my config (wrong selector `.course-grid` on the map page, then a hidden first link). It was not an app fault.

#### Manual checklist items

| # | Result | Note |
| --- | --- | --- |
| N1 | NOT TESTED | No navigation change in this PR |
| N3 | NOT TESTED | No send flow in this PR; A2 has no send button to test |
| N4-N6 | NOT TESTED | No navigation change in this PR |
| L2 | PASS | Escape in the toast closes only the toast (existing code, `app-shell.tsx` onKeyDown); the walk closed dialogs with the close button |
| L3 | PASS | Focus stays on `Current target` after Set target; Undo moves focus to Dismiss |
| L4 | PASS | No confirm for an undoable action in the changed flows. Plan reset has an in-place confirm and an Undo (existing) |
| D2-D5 | NOT TESTED | No data-loading change in this PR |
| A1 | PASS | Toast text changes within the 300 ms wait of each step |
| A2 | NOT TESTED | No send in this PR. Refresh has its own single-flight guard (`refreshing`), not changed |
| A3 | PASS | Failed refresh keeps the last catalog and offers Try again (C1) |
| A4-A6 | NOT TESTED | No optimistic or costly action changed |
| M2 | PASS | A merged toast changes its text in place (same `key`) |
| M3-M5 | NOT TESTED | No motion change |

### Interaction design (toast surface)

- **Consistency:** pass. Plan-change Undo toasts merge. All other action toasts are replaced, as every other Paths message already did.
- **Shortcuts:** pass. No change. Escape closes the toast.
- **Informative feedback:** pass. Each target change gives its own message. The kept text puts the new message first.
- **Closure:** pass. Undo gives "CS 5010 is back in Fall 2026."
- **Simple error handling:** pass. The failure text names "Refresh catalog in the Local plan menu" only when Try again is gone (D1). With Try again present (C1) it does not.
- **Easy reversal:** pass for plan changes. Low gap for the Paths reset (UA319-1).
- **Internal locus of control:** pass. Focus is not moved by a target change.
- **Short-term memory load:** pass. The merged text keeps the change that Undo reverses in view.
- **Clarity and hierarchy:** acceptable. In "CS 5200 is your target. CS 5010 removed from Fall 2026. [Undo]", Undo sits after the change sentence. This is the #247 design, not new.
- **Accessibility:** pass. Polite region for success, alert for failure. Icons are `aria-hidden`; the text carries the meaning, not the color.

### Findings

#### UA319-1 (low) The loss of the Paths reset Undo is silent

- Evidence: walk B2, all 4 runs. After Set as target, the toast says only `CS 5335 is your target.`. No text says that the reset Undo is gone. Walk B3: 0 Undo buttons on Paths after that.
- Impact: Restore all defaults has no confirm step (`components/pathways-workspace.tsx:114`). Its Undo is the only way back to the custom suggestions. A student who resets by mistake, then sets a target, loses the suggestions with no warning.
- Context: this is the owner-accepted result of #290 (TLPM319-2). Every other message on Paths (Add course, Mark completed, Save) already did the same before this PR. Not new in kind.
- Fix-now: no. Low, owner-accepted.

#### UA319-2 (low, before this PR) Keyboard focus falls to `<body>` after two presses

- Evidence: walk A3 keyboard, focus `<body>` after Enter on **Clear target** on Planner (the button goes away with the target card). Walk B1 keyboard, focus `<body>` after Enter on **Restore all defaults** on Paths.
- Impact: a keyboard or screen-reader user loses their place and must tab from the top.
- Context: this PR changes only the merge condition in `announce` (`components/app-provider.tsx:208`, `:244`). It does not touch these buttons or their focus. Outside #290 scope.
- Tracking: the Clear target part is already in open issue #284. The Restore all defaults part goes in the follow-up issue.
- Fix-now: no.

### Not checked

- Browsers other than Chromium.
- A real screen reader. The walk reads the live region DOM text, not speech output.
- Focus when a refresh failure replaces a focused Paths Undo (TL+PM edge). The walk did not set that up.

## Findings

| ID | Seat | Sev | Status |
| --- | --- | --- | --- |
| TLPM319-1 | TL+PM | low | Open: follow-up issue (main item: 4 of 5 plan-change Undo flags have no test) |
| TLPM319-2 / UA319-1 | TL+PM, UA | low | Owner-accepted; the silent loss goes in the follow-up issue |
| TLPM319-3 | TL+PM | low | Open: follow-up issue |
| TLPM319-4 | TL+PM | low | Fixed in the merge records commit (wiki index and log rows) |
| UA319-2 | UA | low | Clear target part: open issue #284. Restore all defaults part: follow-up issue |
