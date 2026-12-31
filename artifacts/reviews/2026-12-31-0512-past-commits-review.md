# CoursesPlanner commit review — one arrow press per term (`6926abad..dff65871`), 2026-12-31

- Base: `6926abad4ff974d8c9648a1884bbefd80130a6b2` (head of the report `2026-12-30-1335-past-commits-review.md`)
- Head: `dff65871166c60aa74ad2dd1a112d3761964f923` (`origin/master`)

Scope: 20 commits, 63 files, 15491 added lines, 1 pass.
The code is 3 files (`components/planner-board.tsx`, `lib/drag-keyboard.ts`, `tests/drag-keyboard.test.ts`).
The other files are records, logs and screenshots. The range fits the read budget for code.

Method: detached worktree. Repository checks. `ocr delegate preview` and `ocr delegate rule`.
`/code-review medium 383`, in a forked context. `/simplify`, one pass with no Agent tool.
`/open-code-review:review`: skipped on a cloud host. Architecture pass, inline.

Intent sources: issue #360, PR #383, issues #362, #381, #382, the #360 records.

## Verdict

**Ship, with one fix.** The highest severity is MEDIUM (R1).

## Commits

| Commit | Summary |
|--------|---------|
| `30e22e2` | Record of the past-commit review 2026-12-30 1335. |
| `f7b5e4c`, `37b37d8` | Red test, then one arrow press moves one term. |
| `49bc82d`, `c70e297` | Red test, then messages name the course and the term. |
| `f6d1336`, `69921ce` | Red test, then instant scroll, so two fast presses move two terms. |
| `8ca4e72`, `a10c8cd` | Red test, then the pickup message says "current term". |
| `189d6d6`, `942f4ea`, `e309c21`, `82b1491`, `12ccc97` | Records and logs for #360. |
| `a3061ea` | The wiring tests check behaviour. One import check of the board source stays. |
| `78a52de`, `410f764` | Red test, then a refused drop says that the course did not move. |
| `c43205c`, `4d4b0c7` | Merges of PR #383 and PR #380. |
| `dff6587` | Record of the merge run. |

Changed public things: `lib/drag-keyboard.ts` is new. Its only users are the planner board and its test.
The draggable data gained `semesterName`. The board `dragEnd` reads `kind`, `code` and `semesterId`, which did not change.

## Findings

### R1 MEDIUM (CONFIRMED, `/code-review`) — two terms with the same name give the same drag message
- `lib/drag-keyboard.ts:40` at head.
- Failure: each "Add internship / co-op" names the term `Internship / Co-op`. Move a course between two such terms. The message text does not change, so the live region says nothing. The drop message does not say which term.
- Evidence: a new test gave `CS 5100 is over Internship / Co-op.` for both terms. The silence in a screen reader is PLAUSIBLE, not run.
- Fixed in the branch `claude/review-fixes-2026-12-31-0512` (commit `e2776c2`).

### Items that are already tracked

| Item | Where |
|------|-------|
| No "Picked up" at pickup; no message at the first or last term; Tab drops the course | Covered by #382 |
| Focus goes to the page body after a drop into another term | Covered by #306 and #382 |
| A drag during the route animation starts over the wrong term | Covered by #381 |

### R2 LOW (PLAUSIBLE, `/code-review`, older than the range) — a duplicate drop gives no visible reason
- `components/planner-board.tsx:315`. A plan can hold one course in two terms. A drop of one copy on the other term does nothing on screen.
- The issue rail already shows "duplicate course". The screen reader message already says why.
- Not fixed: a toast would say the reason two times to a screen reader. That is a UX choice. Comment on #382.

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | none | The three "Done when" items of #360 are met. |
| 2 | Authority | read | none | No guard, route or store changed. |
| 3 | Dependents | read | none | Move menu, `dragEnd`, drag note, `README.md`. |
| 4 | Weakened proof | diff | none | 636 tests pass at head. No test removed from `master` before the range. |
| 5 | One-way doors | diff | none | No migration, deletion or external call. |
| 6 | Order and repetition | read | #381 | Fast key presses, route animation. |
| 7 | Boundaries | read | none | A secret pattern search on the added lines found 0 matches. |
| 8 | Assumptions about input | read | R1, R2 | Term names, duplicate courses, `parsePlan`. |
| 9 | Weight added | diff | none | About 15000 lines of records and logs under `artifacts/`. They are evidence. |
| 10 | Worth copying | diff | see below | |

## Worth copying

1. `lib/drag-keyboard.ts`: the drop message asks `moveCourseToSemester`, the same rule that the board uses.

## Simplify

No suggestion. The code was already clean.

## Architecture

Report: `artifacts/reviews/2026-12-31-0512-architecture-review.html`.
Top recommendation: one planner drag module. Strength: Worth exploring. No fix PR.

## Verification

- `npm ci`, `npm run typecheck`, `npm test` (636 pass, 0 fail), `npm run build` at head: exit 0. Node 22; CI uses Node 24.
- `git diff --check` outside `artifacts/`: exit 0.
- CI at head: "Typecheck, test, and build" = success.
- Fix branch: `npm run typecheck`, `npm test` (637 pass, 0 fail), `npm run build`: exit 0.
- Independent reviewer: none. This session has no Agent tool. `/code-review` ran in a separate context and found R1 and R2. No second agent graded this report.

## Not checked

- Screen reader behaviour: a test with NVDA or VoiceOver would settle it.
- A browser drag: not run. The #360 live walk is the last browser proof.
- The committed logs, screenshots and walk scripts: not read line by line.
- The repository has no lint or format script.
