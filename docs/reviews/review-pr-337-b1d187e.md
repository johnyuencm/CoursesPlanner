---
reviewers: tech_lead + project_manager (one combined seat), user_advocate (last seat, ran the merge); no seat wrote the PR
reviewed_head_sha: b1d187e173104df5cd25b53c1500cd02ac2c50f4
base_master: a8b4abc4
verdict: PASS (TL+PM PASS, 3 LOW; UA PASS, 3 LOW; fix-now list empty)
date: 2026-12-24
---

# Review of PR #337 at `b1d187e`

PR #337 fixes #336. At 390 px, "Review plan checks" (Map) and "Review audit" (Audit) focused the whole issue rail. Chrome centered the tall rail, so the heading and the issues were above the screen (-514 px). The buttons now focus the rail heading (`h2`, `tabIndex={-1}`) and center it with `scrollIntoView({ block: "center" })`. The change is in `components/planner-board.tsx`. A unit test pins the focus target and the scroll call.

A 2-seat panel reviewed it. Each seat was read-only. No seat wrote a commit on the PR branch. Scratch logs are not committed.

```text
b1d187e --TL+PM PASS (3 LOW)--> --UA PASS (3 LOW, live walk)--> merge 47c10da5
```

No high or medium finding exists, so no fix round ran. All lows go to one comment on #330.

---

## Seat: tech lead + project manager

- Repo: `johnyuencm/CoursesPlanner`
- Head: `b1d187e173104df5cd25b53c1500cd02ac2c50f4` (branch `claude/336-plan-check-scroll`)
- Base: merge base `5ddaadb9`; `origin/master` is `a8b4abc4`. `git merge-tree` against `a8b4abc4`: clean (exit 0).
- Worktree: `/home/user/workspace/CoursesPlanner/.worktrees/tp-336`. `git status --porcelain`: empty at start and at end.

### Verdict

**PASS.** No high or medium findings. Fix-now list: empty.

### What I ran

| Step | Result |
|------|--------|
| `npm run typecheck` (worktree) | exit 0 |
| `npx tsx --test tests/set-target-focus.test.ts` (worktree) | 24 tests, 24 pass, 0 fail |
| Own mutation M4 (scratch copy): drop `preventScroll` | unit test **survives** (24/24 pass), see TP337-1 |
| Own mutation M5 (scratch copy): scroll the rail (`heading.parentElement`) not the heading | unit test catches it (4 fail) |
| Grep `plan-issue-rail`, `plan-issue-heading`, `tabIndex`, `focus()`, `scrollIntoView` | no other caller needs the rail `tabIndex` (see below) |
| Records grep for `/tmp/`, `/home/`, `/root/`, `scratchpad`, `Users/`, secrets | no hit (only test names that say "token") |

Scratch copy: `git archive HEAD` into a scratch folder, `node_modules` symlinked. The worktree was not changed.

### Tech lead checks

```
press -> showPlanIssues()
           |-- heading.focus({ preventScroll: true })   SR reads the h2 text
           '-- heading.scrollIntoView({ block: "center" })
                 behavior omitted -> CSS scroll-behavior
                   html { scroll-behavior: smooth }               (app/globals.css:59)
                   reduced motion -> scroll-behavior: auto !important (app/globals.css:1011-1012)
```

- **Order.** Focus with `preventScroll`, then one scroll. This is correct. A screen reader gets the focused `h2` and reads its text. Before, focus went to an `aside` with no name.
- **`preventScroll` support.** Chrome 64, Firefox 68, Safari 15. An old engine ignores the option, focus scrolls, and `scrollIntoView` then sets the final position. The result is the same.
- **Reduced motion.** The call omits `behavior`, so it takes the CSS value. Smooth by default, instant with reduced motion. This is correct. The live walk runs 390x844 with reduced motion.
- **`tabIndex` removed from the rail.** The only users of `#plan-issue-rail` are the button (now changed) and an old record script (`docs/reviews/2026-12-12-issue141-live-walk.cjs:46,55`). That script reads `#plan-issue-rail h2` text only. No skip link or `href` points to the rail. No test focuses the rail. Nothing breaks.
- **Static id.** `AuditPanel` renders once (`components/planner-board.tsx:370`). The id `plan-issue-heading` is unique.
- **No progress.** `AuditPanel` returns null, `getElementById` gives null, `?.` makes the press a no-op. Same as before.
- **Focus ring.** The `h2` gets only the global `:focus-visible` outline (`app/globals.css:81`). No other rule styles it. A keyboard press shows the ring (live walk checks `:focus-visible`). A mouse press does not, by the Chrome focus-visible heuristic. This is correct.
- **Tests.** The unit test pins behavior that the fake DOM can show: the focus target is the heading, exactly one scroll call, on the heading, with `block: "center"`, for Map and Audit, with and without issues, keyboard and click. The fake DOM has no layout, so positions are in the live walk. This split is marked with a `shortcut:` comment. The prototype stub is removed in `t.after`, and `FakeElement` has no own `scrollIntoView`, so the `delete` is safe.
- **Live walk relaxation at 844x390.** `fits` (`artifacts/issue-336/live-walk.cjs:104`) is computed from layout, not from the scroll position. It only relaxes the check where the heading plus the item are taller than the free space. Only 844x390 hits it. The log shows the reason with numbers. This is honest, not a loosened test.
- **Records.** 4525 added lines; about 4400 are logs. This matches the repo record style (`artifacts/issue-290/` has 3782 lines with the same file set: `verify-test.log`, `verify-build.log`, walk, mutation logs). No machine path, scratch path or secret.

### Project manager checks

| #336 acceptance point | Code / evidence | Status |
|---|---|---|
| At 390 px the button takes the student to the issues (first issue shows) | `components/planner-board.tsx:221-226,350`; `live-walk.log` 390x844: heading 412..433, first issue 466..596 | Met |
| Focus the rail heading (or first issue) instead of the whole rail | `h2 id="plan-issue-heading" tabIndex={-1}` (`:234`); unit test asserts `activeElement === heading` | Met |
| `scrollIntoView({ block: "start" })` | Uses `block: "center"`. Reason in code comment (`:220-221`) and PR body. Mutation M2 shows the heading at 0..21 px under the 179 px top bar | Met with an explained deviation |
| Live check at 390 px that the first issue is in the viewport | `artifacts/issue-336/live-walk.cjs`, 276 PASS on `vite preview`; base 60 PASS / 216 FAIL | Met (record script, same convention as `artifacts/issue-290/walk.cjs`) |

- **Deviation.** It is right for this scope. `block: "start"` alone hides the heading under the sticky top bar. See TP337-2 for a better-room option that is not needed now.
- **"Fixes #336".** Honest. The 390 px symptom is gone with evidence. Base walk reproduces UA335-2 (-514 px).
- **PR body.** Accurate. Numbers match `verify-summary.txt` and `live-walk.log`. File list, mutations and the "Seen, not changed" list match the diff and records.

### Findings

| ID | Sev | Where | Reason | Fix-now |
|---|---|---|---|---|
| TP337-1 | low | `tests/set-target-focus.test.ts:448-457`; `components/planner-board.tsx:224` | My mutation M4 (drop `preventScroll`) passes the unit test. The fake DOM records a focus scroll in `document.scrolledIntoView` (`tests/fake-dom.ts:114-118`), but the test does not assert on it. Real effect is small: an extra focus scroll before the centered scroll. | no |
| TP337-2 | low | `components/planner-board.tsx:225` | `block: "center"` centers in the viewport, not in the free space below the top bar. At 390x844 the heading sits at 412 px, so the first issue has 314 px (466..780). A long first issue (see #207, long rail line) is cut at the bottom. `block: "start"` with a `scroll-margin-top` equal to the top bar would give about 230 px more room. The repo uses no `scroll-margin` today. The tested fixture shows the first issue in full. | no |
| TP337-3 | low | `artifacts/issue-336/live-walk.cjs` | Chromium only (implementer open item). The fix does not depend on engine focus-scroll alignment, so the risk is low. | no |

### Fix-now list

Empty.

### Where the 844x390 item goes

Add it to **#330** as a low item. Do not open a new issue. Reason:

- It is not a #336 defect. No scroll position can show the heading and the first issue in full (147 px free, 168 px needed). The live walk proves the heading and the top part of the issue show.
- The real cause is the sticky top bar: 179 px of a 390 px tall viewport (46%). That is a site-wide layout matter, not the button. A search for open issues on "landscape", "top bar" and "844x390" found none.
- Suggested text: "844x390 (phone on its side): the sticky top bar takes 179 px of 390 px. After 'Review plan checks' the rail heading shows, but only the top part of the first issue. Source: PR #337 review TP337 and `artifacts/issue-336/verify-summary.txt`."

### Not checked

- Firefox and WebKit (not in the image).
- Full `npm test` and `npm run build` (brief says do not run; records show 545/545 and build exit 0).

---

## Seat: user advocate

### Verdict

**PASS.** No high or medium finding inside the #336 scope. Fix-now list: empty.

### Live check

I ran the change live. I did not only read the records.

- Scratch copy of the head (`git archive`), not the PR worktree.
- `npm ci` exit 0. `npm run build` exit 0 ("Build complete."). `vite preview` on port 8937.
- Own Playwright walk (Chromium): 4 sizes x 6 plans x 2 inputs = 48 rows. Then 2 extra phone sizes. Then a Tab-order check.
- Plans: the repo fixture (5 issues), a realistic plan (CS 6140 without CS 5800), and real long first issues. I took the courses with the longest prerequisite rules in the snapshots: DADS 7305 (Map and Audit), EECE 2150 and EECE 5644 (Data Science, Portland).
- The server stopped after the walk. The scratch copy and its build output are deleted.

#### Result table (click; keyboard rows match within 1 px)

| Size | Plan | Heading (px) | First issue (px, height) | Free space | First issue in full |
|---|---|---|---|---|---|
| 390x844 | fixture | 412..433 | 466..596 (130) | 179..780 | yes |
| 390x844 | DADS 7305 | 411..432 | 465..679 (214) | 179..780 | yes |
| 390x844 | EECE 2150 | 412..433 | 466..743 (278) | 179..780 | yes |
| 390x844 | EECE 5644 (longest) | 412..433 | 466..765 (299) | 179..780 | yes (15 px to spare) |
| 390x844 reduced motion | all 6 | same as above | same as above | 179..780 | yes, settles in 153 ms (smooth: about 910 ms) |
| 844x390 | fixture | 184..205 | 238..352 (114) | 179..326 | top part only (cut 26 px) |
| 844x390 | EECE 5644 | 184..205 | 238..406 (168) | 179..326 | top part only (cut 80 px) |
| 1280x800 | all 6 | 390..411 | 444..719 max (275) | 65..800 | yes |
| 375x667 (extra) | EECE 2150 / 5644 | 323..344 | 377..654 / 377..676 | 195..603 | no, cut 51 / 73 px |
| 360x800 (extra) | EECE 2150 / 5644 | 389..411 | 444..737 / 444..759 | 195..736 | no, cut 1 / 23 px |

All 48 main rows: focus is on the `h2`. A keyboard press shows the focus ring. A click does not. No page errors.
One 1280x800 keyboard row first gave a 70 px item height. Two reruns gave 275 px. I count it as measurement noise.

Tab check at 390x844: the heading reads as `heading "Plan checks that need attention." [level=2]`. Tab from the heading goes to "View CS 5800" in the first issue. Shift+Tab goes back to the board. No focus trap.

Screenshots (390x844 EECE 5644, 844x390 fixture) agree with the numbers: at 390x844 the issue count, the heading and the full first issue show above the phone nav bar.

### Judgment of TP337-2 as a user

At 390x844, a cut first issue is **not likely** with real data. The longest real prerequisite issue in all 5 snapshots (EECE 5644, 299 px) fits, with 15 px to spare.
The cut shows on smaller phones (375x667, 360x800) and only for the Data Science issues with 8 or more alternative courses.
Even there, the course code, the label and most of the message show. The student sees that there is an issue and can scroll a little. Before the fix the heading was at -514 px.
Severity for the student: **low**. It is outside the #336 scope (390 px). It goes to #330 with TP337-2.

### Findings

| ID | Sev | Evidence | Reason | Fix-now |
|---|---|---|---|---|
| UA337-1 | low | own walk at extra sizes: 375x667 EECE 5644 cut 73 px; 360x800 cut 23 px | Adds numbers to TP337-2. On phones smaller than 390x844, a long real first issue is cut at the phone nav bar. The top part shows. | no |
| UA337-2 | low | 844x390 screenshot; `components/planner-board.tsx:233` | At 844x390 the "What needs review? / N issues" line sits under the top bar after the press. The student does not see the issue count. Part of the 844x390 top-bar item for #330. | no |
| UA337-3 | low | aria snapshot; `components/planner-board.tsx:234` | A screen reader hears "Plan checks that need attention." but not the issue count. The count is in the line above the `h2`. Big step up from before (an `aside` with no name). | no |

### Shneiderman notes

- Consistency: one function serves both labels on Map and Audit. Same result on both tiers.
- Shortcuts: the button is in the page heading. Keyboard Enter works. No new shortcut is needed.
- Informative feedback: the view moves to the issues and the heading takes focus. A keyboard press shows the ring.
- Closure: the press ends with the heading and the first issue in view (390x844, 1280x800).
- Error handling: with no issues, the "Checked: ..." message shows in place of the issues (implementer walk). No error path is new.
- Easy reversal: the press only scrolls and moves focus. The student can scroll back. Nothing changes in the plan.
- Locus of control: the scroll obeys reduced motion (instant). No auto action.
- Memory load: the heading and the first issue show together, so the student does not need to remember where the rail is.
- Accessibility: focus goes to a named heading (`h2`, level 2). The focus ring shows for keyboard only. Severity uses icon and text, not color alone.

### App UI mechanics (designing-ux-mechanics)

`stress-walk.mjs` ran against the live build (`vite preview`), config: Map planner as home, one press and a double press of "Review plan checks". Exit 0.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Map: Review plan checks | PASS | 0 press(es) |
| N2 | Back (system) reaches home within 2 presses | Map: Review plan checks twice | PASS | 0 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

Manual items:

| # | Result | Reason |
|---|---|---|
| N1, N2 | PASS | The press adds no history entry (0 back presses). |
| N3 | NOT TESTED | No send or flow in this change. |
| N4, N6 | NOT TESTED | No route or URL change. |
| N5 | PASS | Focus moves to the heading; Tab goes on to the first issue, Shift+Tab back to the board. |
| L1-L4 | PASS / not applicable | No layer opens. Script L1 PASS. |
| D1-D5 | NOT TESTED | No data load in this change. With no progress the press is a no-op (TL review). |
| A1 | PASS | Focus and scroll start on the press; settle in about 910 ms smooth, 153 ms reduced motion. |
| A2 | PASS | Double press gives the same end state; no request is sent. |
| A3-A6 | NOT TESTED | No send action. |
| M1 | PASS | Only the scroll position changes; no layout shift. |
| M3, M4 | NOT TESTED | No forward or back transition. |
| M5 | PASS | Reduced motion gives an instant scroll (CSS `scroll-behavior: auto`). |

### Not checked

- Firefox and WebKit (not in the image).
- A real screen reader (I checked the accessibility tree only).

Scratch logs are not committed.
