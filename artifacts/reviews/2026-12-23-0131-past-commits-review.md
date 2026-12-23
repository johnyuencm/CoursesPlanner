# CoursesPlanner commit review: `536136c6d9d9909c4420ac7009d9786267de58d5..417d34aa674b2b1fd670a679b5a95ca57eabbc42`, 2026-12-23 01:31

- Base: `536136c6d9d9909c4420ac7009d9786267de58d5`
- Head: `417d34aa674b2b1fd670a679b5a95ca57eabbc42` (pinned after `git fetch --depth=1000 origin master`. No newer commit was found.)

Scope: 47 commits, 57 files, +3102/-9. The range fits one pass. Only 4 files are code: `components/app-shell.tsx`, `components/catalog-state.tsx`, `components/planner-board.tsx` and `tests/fake-dom.ts`. The code part is about 45 lines plus about 290 test lines. The other files are review records, proof logs, live-walk scripts and journal fragments.

Method:
- Detached worktree at head.
- Line-level pass: `ocr delegate preview` and `ocr delegate rule` (this agent did the review).
- Host command `/code-review` once for each feature PR (#297, #300, #305, #307), by PR URL. The first #307 call reviewed the wrong repo (harness PR 307), because the fork ran from `/home/user`. I ran it again with the full URL. The forks said that `gh pr diff` is refused (harness issue 349). They read the diffs with `git show` in place of it.
- `/simplify` ran in a throwaway worktree as a single inline pass (the host had no Agent tool). It made no change.
- `/open-code-review:review`: skipped on a cloud host.
- The host had no subagent tool for an independent reviewer. The verifier step was the forked `/code-review` runs plus a red test by this agent.

Intent sources: PR bodies of #295, #296, #297, #300, #305 and #307; issues 285, 298, 291 and 304; the merge-run records listed in "Record check"; and the panel review files under `docs/reviews/` and `artifacts/reviews/`.

```mermaid
flowchart LR
  B["536136c"] --> M1["f0e4d39 merge #297 (issue 285, code)"]
  M1 --> R1["464bb19 record"]
  R1 --> M2["73f743c merge #295 (last fix)"]
  M2 --> M3["595c44c merge #296 (last review)"]
  M3 --> R2["6dfbd6b record"]
  R2 --> M4["43c2346 merge #300 (issue 298, code)"]
  M4 --> R3["2f5bfca record"]
  R3 --> M5["8fac2e6 merge #305 (issue 291, code)"]
  M5 --> R4["a88c4c9 record"]
  R4 --> M6["599bf41 merge #307 (issue 304, code)"]
  M6 --> R5["417d34a record"]
```

## Verdict

Ship, with PR #309. The highest severity is LOW. Two findings, both CONFIRMED, are fixed in PR #309. No PR in the range has a high or medium defect.

## Findings

### CR305-1 LOW (CONFIRMED, host `/code-review` on #305): Escape in the toast can send focus to an old place

- Where: `components/app-shell.tsx`, `Toast` (`cameFrom`, `onBlur`).
- Failure path:
  1. A keyboard user tabs from the search box into the Undo toast, so `cameFrom` is the search box.
  2. The user tabs out to the board. The Undo toast stays, and `onBlur` does not clear `cameFrom`.
  3. Later, the confirmed reset removes its button. The reset toast focuses its own Undo, and `focusin` has a null `relatedTarget`, so `cameFrom` stays the search box.
  4. Escape sends focus to the search box at the top of the page. It should go to the page heading.
- Evidence: a new case in `tests/app-provider.test.ts` failed on head with `after Escape, focus is on the page heading, not on INPUT "Search courses, topics, or keywords"`. It passes with the fix.
- Status: Fixed in PR #309. `onBlur` clears `cameFrom` when focus goes to an element outside the toast. A blur with a null `relatedTarget` (window switch, removed control) keeps it.

### RC1 LOW (CONFIRMED, record check): the #305 review file gives wrong line counts

- Where: `artifacts/review-pr-305-f78fa7b7.md`, the line under "Scope".
- Failure: the file says `components/app-shell.tsx` +27/-3 and `tests/app-provider.test.ts` +121/-1. `gh api .../pulls/305/files` and `git diff --numstat 2f5bfca f78fa7b` both give +25/-2 and +120/-1. The file count (11) and the total (+835/-3) are true.
- Status: Fixed in PR #309 (a correction section at the end of the file).

### Rejected candidates

- O1 (OCR rule "nested ternary"): the `box` ternary in `components/catalog-state.tsx`. REJECTED. It is house style, and the last review rejected the same point as R2.
- O2 (OCR rule "render side effects"): `if (!notice) cameFrom.current = null` writes a ref during render. REJECTED. The write is idempotent, and it changes no DOM. I found no failure path in this app. The #305 review file says the same (panel L2).
- `/code-review` on #297, #300 and #307: no findings.
- `/simplify`: no change. It names one deeper pattern (focus that drops to `<body>` when React removes a control). Architecture C1 covers it.

## Already covered by open issues (not filed again)

| Item | Covered by |
|---|---|
| Fallback heading off screen; a mouse Dismiss moves focus | Issue #303 |
| A toast that replaces a focused toast drops focus | Issue #302 |
| Move menu and dialog status buttons drop focus | Issue #306 |
| Next card vs Add course, screen-reader `detail`, pointer press, focus before `run()` | Issue #308 |
| Rename: no-op guard in `updateTerms`, Undo feedback, toast Tab order | Issue #299 |
| Rename: IME guard, touch cancel, Enter focus, stronger Escape unit test | Issue #301 |
| One toast module with toast kinds | Issue #293 (new comment with CR305-1) |

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | RC1 | #297: an unchanged name keeps the Undo (met). #300: Escape cancels and keeps focus (met). #305: Escape and Dismiss put focus back (met, with CR305-1 at the edge). #307: a keyboard press moves focus to Add course, and a pointer press does not scroll (met). |
| 2 | Authority | read | none | No new route, storage key or server call. |
| 3 | Dependents | read | none | `SemesterName.onCommit` callers (`updateTerms`); the `Toast` `dismiss` callers; `leaveCard` targets (`.semester-column`, `.add-term-course` exist on each term); new `FakeElement.blur` (used only by tests). |
| 4 | Weakened proof | diff | none | No assertion removed. Test count went from 491 to 508. 7c71066 narrows the #298 test to what the fake DOM models, and issue #301 L1 tracks a stronger test. |
| 5 | One-way doors | diff | none | No schema, storage, migration or deploy. |
| 6 | Order and repetition | read | CR305-1 | Toast replaced while focus is out of it; Escape twice; Undo then Dismiss; StrictMode double render of `Toast`. |
| 7 | Boundaries | read | none | Records hold no secret, email or personal path. I checked the logs under `docs/reviews/` and `artifacts/issue-291/`. |
| 8 | Assumptions about input | read | none | Padded or blank semester name (tested); `detail` 0 for keyboard clicks (issue #308 item 3 tracks assistive technology that sends 1). |
| 9 | Weight added | diff | none | Each new branch serves a tested case. |
| 10 | Worth copying | diff | see below | |

## Worth copying

- `docs/reviews/2026-12-23-rca-304-focus.md`: the RCA came before the round-2 fix, after a review round found a new failure class.
- `docs/reviews/2026-12-22-issue304-mutant-m3.log`: a mutant run that proves the test can fail.

## Merge tree check

| PR | Head | Merge | Result |
|---|---|---|---|
| #297 | `2a7ee67` | `f0e4d39` | `git diff 2a7ee67 f0e4d39` is empty |
| #295 | `f1d5d59` | `73f743c` | master moved (#297). `git show --remerge-diff 73f743c` is empty |
| #296 | `aa3b2f3` | `595c44c` | master moved. `git show --remerge-diff 595c44c` is empty |
| #300 | `3665369` | `43c2346` | `git diff` is empty |
| #305 | `f78fa7b` | `8fac2e6` | `git diff` is empty |
| #307 | `d3c640e` | `599bf41` | `git diff` is empty |

`gh api .../pulls/<n>` gives merged, head SHA and merge commit SHA as above for all six PRs.

## Record check

| Record | Claim | Result |
|---|---|---|
| `2026-12-22-1759-merge-pr-297.md` | base `536136c`, merge `f0e4d39`, tree equals head, 494 tests | TRUE (`f0e4d39^1` = `536136c`; diff empty; 491 + 3 new tests) |
| `2026-12-22-1810-merge-open-prs.md` | base `464bb19`, #295 then #296, no conflict, 495 tests | TRUE (parents match; remerge-diff empty; +1 test) |
| same | 5 stacked heads (`80c6d1ba`, `8fdabff7`, `2ad77367`, `3164790e`, `23ecb011`) are in master | TRUE (`git merge-base --is-ancestor` exits 0 for each) |
| `2026-12-22-1951-merge-pr-300.md` | base `6dfbd6b`, merge `43c2346`, 497 tests | TRUE |
| `2026-12-22-2343-merge-open-prs.md` | base `2f5bfca`, merge `8fac2e6`, 503 tests | TRUE |
| `artifacts/review-pr-305-f78fa7b7.md` | code line counts | FALSE: RC1 |
| `2026-12-23-0009-merge-pr-307.md` | base `a88c4c9`, merge `599bf41`, 508 tests, follow-up issue filed | TRUE (508 tests pass on head in this run; the issue is #308) |
| `review-pr-295-f1d5d590.md`, `review-pr-296-aa3b2f3d.md` | 4 files +34/-1; 2 files +204 | TRUE (`gh api` gives the same) |

Test counts between records come from the change in `test(` cases from one merge to the next. Only the head count (508) was run.

Closing-keyword check: the range closed issues 285, 298, 291 and 304 through "Closes" or "Fixes" lines in PRs #297, #300, #305 and #307. Each one was meant. The bodies of #295 and #296 have no closing keyword. No issue was closed by mistake.

## Checks

At head `417d34a` (detached worktree, Node 22.23.5; CI uses Node 24):

| Command | Exit |
|---|---|
| `npm ci` | 0 |
| `npm run typecheck` | 0 |
| `npm test` | 0 (508 tests, 508 pass) |
| `npm run build` | 0 (vite build only, no deploy) |

On the fix branch (PR #309): typecheck 0, test 0 (509 pass), build 0.

CI for the exact head `417d34a`: check run "Typecheck, test, and build" completed with `success` (`gh api .../commits/417d34a.../check-runs`).

## Architecture

Report: [2026-12-23-0131-architecture-review.html](2026-12-23-0131-architecture-review.html). I checked it in Chromium: `scrollWidth` is 1200 at 1200 px and 390 at 390 px, and no request leaves `file:`.

- Top: C1, one focus-return module. Rated "Worth exploring": the fallback targets are open UX decisions (issues #303, #308). No refactor PR. New evidence is a comment on issue #306.
- C2 (toast kinds): covered by issue #293, which got a new comment.
- C3 (no-op guard in `updateTerms`): covered by issue #299.

## Not checked

- Live browser walks. Each PR's own panel ran them in Playwright Chromium. I did not run them again, because no finding needed a browser. Safari, Firefox and screen readers were not run (issue #308 item 7).
- The independent verifier was the forked `/code-review`, not a separate subagent.
