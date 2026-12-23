# CoursesPlanner commit review: `417d34aa674b2b1fd670a679b5a95ca57eabbc42..9efbfc820988e528ac5f5b0292cc13fb57f61e96`, 2026-12-23 16:54

- Base: `417d34aa674b2b1fd670a679b5a95ca57eabbc42`
- Head: `9efbfc820988e528ac5f5b0292cc13fb57f61e96` (equal to `origin/master` after `git fetch origin`. The default branch is `master`, not `main`.)

Scope: 38 commits, 62 files, +6780/-20. The range fits one pass. Only 3 product files changed: `components/app-provider.tsx` (+4/-3), `components/app-shell.tsx` (+9/-5) and `components/roadmap-selector.tsx` (+6/-2). Test files: `tests/app-provider.test.ts`, `tests/roadmap-retry-focus.test.ts`, `tests/set-target-focus.test.ts`, `tests/validation.test.ts`, `tests/fake-dom.ts`. Review scripts: `docs/reviews/2026-12-23-issue180-mutants.sh`, `docs/reviews/2026-12-23-issue316-check.sh`. The other files are review records, proof logs and journal fragments.

Method:
- Detached worktree at head for the checks.
- Line-level pass: `ocr delegate preview --from 417d34aa --to 9efbfc82` (10 reviewable files of 62) and `ocr delegate rule` on the code files. This agent did the review.
- Host command `/code-review` once for each new feature PR, by full URL: #311, #313, #315, #317, #319. No fork reported a refused command.
- PR #309 (last fix PR) and PR #310 (last review PR): light checks only (merge tree and records). PR #310 adds only review records, so it needs no `/code-review`. PR #309 code was reviewed by the 2026-12-23 0131 run and by the 02:30 merge run.
- `/simplify` ran in a throwaway worktree (`reset --soft` to base) as a single inline pass, because the host had no Agent tool. It made 2 small cleanups (a shared `dismissButton` test helper, one `failedAgain` predicate). Neither is a defect. The diff was not committed.
- `/open-code-review:review`: skipped on a cloud host.
- Independent verification: the host had no subagent tool. The forked `/code-review` runs are the fresh-context reviewers. This agent graded their candidates against the code, the tests and the open issues.
- Architecture pass: see `2026-12-23-1654-architecture-review.html` in this folder.

```mermaid
flowchart LR
  B["417d34a"] --> M1["729751f merge #309 (last fix)"]
  M1 --> M2["a4920d3 merge #310 (last review)"]
  M2 --> R1["de65748 record"]
  R1 --> M3["5d38f9b merge #311 (issue 258)"]
  M3 --> R2["e93f298 record"]
  R2 --> M4["b898334 merge #313 (issue 303)"]
  M4 --> R3["308ab48 record"]
  R3 --> M5["a0ffa64 merge #315 (issue 180)"]
  M5 --> R4["f99f1bc record"]
  R4 --> M6["b375184 merge #317 (issue 316)"]
  M6 --> R5["85edcb9 record"]
  R5 --> M7["12d126b merge #319 (issue 290)"]
  M7 --> R6["9efbfc8 record"]
```

## Verdict

Ship. The highest severity is LOW. Four candidates survived grading. Open issues already cover all four, so this run opens no fix PR. The architecture Top (C1, toast kinds) is "Worth exploring": new evidence is on issue 293.

## Checks (Node 22.23.5, detached worktree at head)

| Command | Exit |
|---|---|
| `npm ci` | 0 |
| `npm run typecheck` | 0 |
| `npm test` | 0 (515 tests, 515 pass, 0 fail, 0 skipped) |
| `npm run build` | 0 (`Build complete.`; no wrangler, no deploy) |
| `docs/reviews/2026-12-23-issue180-mutants.sh rpc-quadratic quadratic` | `RESULT: PASS` (test exit 1 on the quadratic mutant) |
| `docs/reviews/2026-12-23-issue180-mutants.sh rpc-none none` | `RESULT: PASS` (test exit 0); `git status --porcelain` empty after both |
| `git diff --check 417d34aa 9efbfc82` | 2 (only trailing spaces in raw logs under `artifacts/issue-290/`, as the 11:48 record says) |

The repo has no lint script. CI on GitHub Actions is blocked by billing for this org, so no CI result exists for the head.

## Merge and record check

| Merge | PR head | Tree equals PR head | `--remerge-diff` |
|---|---|---|---|
| `729751f` (#309) | `52f0a4ee` | yes | empty |
| `a4920d3` (#310) | `e43b644d` | no (it also holds #309) | empty |
| `5d38f9b` (#311) | `65b85f09` | yes | empty |
| `b898334` (#313) | `a2d73b20` | yes | empty |
| `a0ffa64` (#315) | `abd006e4` | yes | empty |
| `b375184` (#317) | `3ce38c8f` | yes | empty |
| `12d126b` (#319) | `379a9af7` | yes | empty |

Each `gh api .../pulls/N` gives `merged=true`, the same head SHA and the same merge commit as the record.

Record claims checked (all six records under `artifacts/reviews/2026-12-23-*-merge-open-prs.md`):
- Each base SHA equals the first parent of its merge. True for all six.
- Test counts 509, 511, 513, 513, 513, 515. True: #311, #313 and #319 each add 2 tests, and this run counted 515 at head.
- "One follow-up issue tracks them": true. Issue 312 (#311), issue 314 (#313), issue 316 (#315, fixed by #317), issue 318 (#317) and issue 320 (#319) list every finding id of their record. The records do not name the issue number. The map is here.
- 07:55 record: TLPM313-4 is in issue 299 (open). 11:48 record: the Clear target part of UA319-2 is in issue 284 (open). True.
- 02:30 record: "MR309-1 noted on PR #309 and issue 293". True (both comments exist).
- 02:30 record: the 5 stacked PRs (#157, #167, #171, #176, #193) were open then. They closed at 15:31 on 2026-12-23, after the range. Not a record error.
- Closing-keyword trap: the PR bodies hold only intended `Fixes #N` lines (258, 303, 180, 316, 290). No commit message in the range holds a closing keyword. No issue closed by mistake in the window.
- UNVERIFIED: the Node 24 versions in the records (v24.24.0 at 10:49, 24.22.3 at 11:26). This host has only Node 22.

## Findings

| Id | Severity | Grade | Origin | Outcome |
|---|---|---|---|---|
| CR311-1 | LOW | CONFIRMED | `/code-review` #311 | Covered by #312 (TLPM311-2); new evidence posted |
| CR313-1 | LOW | PLAUSIBLE | `/code-review` #313 | Covered by #314 (UA313-2) |
| CR313-2 | LOW | PLAUSIBLE | `/code-review` #313 | Covered by #314 (TLPM313-1 / UA313-1) |
| CR319-1 | LOW | PLAUSIBLE | `/code-review` #319 | Covered by #320 (TLPM319-2 / UA319-1; owner accepted in issue 290) |

### CR311-1 LOW (CONFIRMED): a list retry that cannot reach the server always says "Still unable"

- Where: `components/roadmap-selector.tsx`, the `error` branch of the status line (about line 209).
- Failure path: after a retry from the per-university line, `retried` is `"list programs"`, the same as `listLoad`. A list retry that then fails on the network says "Still unable to load programs: ..." and adds the next step. This is false when the earlier line had only new failures (the #258 rule), or when the earlier cause was a lost file (the L1 rule of review 2026-12-16 2152).
- Evidence: the second #258 test in `tests/roadmap-retry-focus.test.ts` expects `Still unable to load programs: ${UNREACHABLE} ${LATER}` right after a lost-file line. The behaviour is older than #311 (#236); #311 kept it.
- Outcome: Covered by #312. Comment with the new evidence: issue 312, comment 8001634650.

### CR313-1 LOW (PLAUSIBLE): a pointer Dismiss in a dialog with no place drops focus to `<body>`

- Where: `components/app-shell.tsx`, `close(pointer)`. The `!pointer` guard skips the dialog `h2` fallback as well as the page `h1`.
- Outcome: Covered by #314 item 4 (UA313-2, walked live by the merge run). No new evidence.

### CR313-2 LOW (PLAUSIBLE): `event.detail > 0` also matches some assistive-technology clicks

- Where: `components/app-shell.tsx`, the Dismiss `onClick`.
- Outcome: Covered by #314 item 1 (TLPM313-1 / UA313-1, MEDIUM there). This run keeps the panel's severity in the issue. No new evidence.

### CR319-1 LOW (PLAUSIBLE): Set target on Paths drops the reset Undo

- Where: `components/app-provider.tsx:208`, `kept.undoesPlanChange`.
- Outcome: Covered by #320 item 2. The owner accepted this result in issue 290. A change is a product decision, not a review fix.

### Rejected or not kept

- OCR rule "nested ternary" on the roadmap status line: the chain is house style and older than the range. REJECTED.
- `/code-review` on #315 and #317: no findings.
- Dependents of `undoesPlanChange` (#319): every plan-change Undo (`app-provider.tsx:411`, `:431`, `:458`, `planner-board.tsx:347` twice) sets the flag. Only the Paths reset Undo does not, as intended. Confirmed unaffected. The missing tests for 4 of 5 flags are issue 320 item 1.

## Review questions

| # | Question | Answer |
|---|---|---|
| 1 | Intent | Met for #311 (issue 258), #313 (issue 303), #315 (issue 180), #317 (issue 316), #319 (issue 290). Each has red and green records. No unrecorded extras. |
| 2 | Authority | None. UI text and focus only. |
| 3 | Dependents | `undoesPlanChange` callers: all updated or unaffected. `FakeElement.focus(options)`: all callers still compile (typecheck 0). |
| 4 | Weakened proof | #315 replaced a 500 ms wall-clock limit with a 10x size ratio check (`large < small * 30 + 1`). It still catches the quadratic mutant (this run). No assertion removed. |
| 5 | One-way doors | None. No data, schema or deploy change. |
| 6 | Order and repetition | Double Retry: 1 request (06:11 record, live). `mutants.sh` interrupt: no repo change (11:26 record); re-run here with a clean tree. |
| 7 | Boundaries | No email, key or token added. Three prose lines name `/home/user`, as older records do. |
| 8 | Assumptions about input | CR311-1 (the error branch assumes the earlier failure was the same request). |
| 9 | Weight added | Committed logs (`artifacts/issue-290/verify-test.log`, 3105 lines). Records only; no removal proposed. |
| 10 | Worth copying | `docs/reviews/2026-12-23-issue180-mutants.sh`: the mutant runs on a temp copy, so an interrupt cannot leave a mutant in the repo. |

## Architecture

Top: C1, one toast module with toast kinds. "Worth exploring": the kind for the Paths reset Undo is an owner decision (issue 320 item 2). Issue 293 (comment 8001639874). Page: [2026-12-23-1654-architecture-review.html](2026-12-23-1654-architecture-review.html).

## Not checked

- Real screen readers (NVDA, JAWS, TalkBack, VoiceOver) on toast Dismiss. Issue 314 tracks it.
- Node 24 (the CI version): not on this host.
- The production runtime (`npm start`, wrangler dev) and a browser walk of the merged head. The merge runs walked each PR head live.

## Outcome

- Fix PR: none. Every finding is covered by an open issue.
- Arch PR: none. Issue 293 comment.
- Refused commands: none.
