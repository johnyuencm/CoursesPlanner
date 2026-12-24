# CoursesPlanner commit review: `9efbfc820988e528ac5f5b0292cc13fb57f61e96..5ee43da5a188b51dafb63a3af3108ce5c3ced3a8`, 2026-12-24 01:31

- Base: `9efbfc820988e528ac5f5b0292cc13fb57f61e96` (head of the 2026-12-23 1654 review)
- Head: `5ee43da5a188b51dafb63a3af3108ce5c3ced3a8` (equal to `origin/master` after `git fetch --depth=1000 origin master`)

Scope: 71 commits, 93 files, +9961/-120 (counted after the clone was deepened). Product code: 12 files, about 140 changed lines (`app/globals.css`, 9 files in `components/`, `lib/plan.ts`, `lib/validation.ts`). Test code: 10 files. The rest is review records, verify logs, walk scripts, journal fragments and the audit record `docs/security/audit-decisions.md`. The range fits one pass.

Method:
- Detached worktree at head for the checks.
- Line-level pass: `ocr delegate preview --from 9efbfc82 --to 5ee43da5` (21 reviewable files of 93) and `ocr delegate rule` on the code files. This agent did the review.
- Host command `/code-review` once for each new PR, by full URL: #323, #326, #327, #329, #332. No fork reported a refused command.
- PR #322 (last review records): light check only (merge tree and record). It adds only review records, so it needs no `/code-review`.
- `/simplify` ran in a throwaway worktree (`reset --soft` to base) as a single inline pass, because the host had no Agent tool. It made 1 cleanup (`review ? null : <p>` to `!review && <p>` in `components/target-path.tsx`). It is not a defect. The diff was not committed.
- `/open-code-review:review`: skipped on a cloud host.
- Independent verification: the host had no subagent tool. The forked `/code-review` runs are the fresh-context reviewers. This agent graded their candidates against the code, the tests, probes and the open issues.
- Architecture pass: see [2026-12-24-0131-architecture-review.html](2026-12-24-0131-architecture-review.html).

```mermaid
flowchart LR
  B["9efbfc8"] --> M1["0037017 merge #323 (issue 242)"]
  M1 --> R1["695cc92 record"]
  R1 --> M2["131d866 merge #322 (last review)"]
  M2 --> R2["3f613c0 record"]
  R2 --> M3["4457b39 merge #326 (issue 173)"]
  M3 --> R3["5f12cc0 record"]
  R3 --> M4["349de7c merge #332 (issue 172)"]
  M4 --> R4["fe119e9 record"]
  R4 --> M5["7111218 merge #327 (issue 249)"]
  M5 --> R5["bd82e49 record"]
  R5 --> M6["06bbb0a merge #329 (issue 325)"]
  M6 --> R6["f27c677, 5ee43da records"]
```

## Verdict

Ship. The highest severity is LOW. Six candidates survived grading. Fix PR #333 fixes five of them (all in the audit record, its tests, and one merge record). Open issues cover the other two. The architecture Top (C1, the box hold in a loaded-status module) is "Worth exploring": new evidence is on issue 228.

## Checks (Node 22.23.5, detached worktree at head)

| Command | Exit |
|---|---|
| `npm ci` | 0 |
| `npm run typecheck` | 0 |
| `npm test` | 0 (539 tests, 539 pass, 0 fail, 0 skipped) |
| `npm run build` | 0 (`Build complete.`; no wrangler, no deploy) |
| `git diff --check 9efbfc82 5ee43da5` | 2 (only trailing spaces in raw logs: `artifacts/issue-173/verify-*.log`, `artifacts/issue-325/verify-*.log`, as the records say) |
| GitHub check "Typecheck, test, and build" on `5ee43da5` | success |

The repo has no lint script. The repo is public, so GitHub Actions ran on the head.

On the fix branch (`claude/review-fixes-2026-12-24-0131`): typecheck 0, test 0 (542 pass), build 0, `node artifacts/issue-325/mutants.mjs` 0. The bundle loop of the record, run as written on that build, gives the same output as the record (diff exit 0).

## Merge and record check

| Merge | PR head | Tree equals PR head | `--remerge-diff` |
|---|---|---|---|
| `0037017` (#323) | `c0fe79dc` | yes | empty |
| `131d866` (#322) | `d6f8747d` | no (it also holds #323) | empty |
| `4457b39` (#326) | `d5242ab4` | no (it also holds #322 and records) | empty |
| `349de7c` (#332) | `5f80bec9` | yes | empty |
| `7111218` (#327) | `04f1e596` | no (it also holds #332) | empty |
| `06bbb0a` (#329) | `5debaabc` | no (it also holds #326, #327, #332) | empty |
| `ec8fc48` (master into the #327 branch) | n/a | n/a | empty |

`ec8fc48` has no hand conflict resolution. Its `--remerge-diff` is empty, so its tree is the plain auto-merge. That agrees with the 00:52 record (`git merge-tree --write-tree` gave the same tree). Each `gh api .../pulls/N` gives `merged=true`, the same head SHA and the same merge commit as its record.

Record claims checked (the six records `artifacts/reviews/2026-12-23-1957`, `-2052`, `-2248`, `2026-12-24-0050`, `-0052`, `-0105-merge-open-prs.md`):
- Each base SHA equals the first parent of its merge. True for all six.
- Test counts 521, 521, 529, 530, 538, 539. True: the `test(` count steps the same way (+6, +0, +8, +1, +8, +1), and this run counted 539 at head.
- 22:48: "One follow-up issue" with 14 LOW. True: issue 330 lists PM326-1..4, TL326-1..6 and UA326-1..3; PM326-5 is out by name.
- 00:50: "One comment on #330". True (comment 8015168178).
- 00:52: "One comment on #331 adds UA327-2". True (comment 8015226658).
- 01:05: #324 closed by mistake and reopened. True: events `closed` (commit `2031ab5a`) at 01:06:41 and `reopened` at 01:07:41. #324 is open now, with `ready-for-human`.
- 01:05: the record blames only the commit subject. Not complete: the PR #329 body also held the keyword. See REC-1.
- Closing-keyword trap: the PR bodies hold the intended lines (`Fixes` 242, 201, 173, 249, 325, 172) and the trap line of #329. No other issue closed by mistake in the window. The issues closed in the window are 325, 249, 242, 201, 173 and 172, each by its own PR.
- UNVERIFIED: the Node 24.22.3 and npm 11.19.1 results in the 19:57 record. This host has only Node 22.

## Findings

| Id | Severity | Grade | Origin | Outcome |
|---|---|---|---|---|
| CR323-4 | LOW | CONFIRMED | `/code-review` #323 | Fixed in PR #333 |
| CR329-1 | LOW | PLAUSIBLE | `/code-review` #329 | Fixed in PR #333 |
| CR329-2 | LOW | PLAUSIBLE | `/code-review` #329 | Fixed in PR #333 |
| CR323-3 | LOW | PLAUSIBLE | `/code-review` #323 | Fixed in PR #333 |
| REC-1 | LOW | CONFIRMED | record check | Fixed in PR #333 |
| CR323-1 | LOW | PLAUSIBLE | `/code-review` #323 | Covered by #321 (TL323-3) |
| CR327-1 | LOW | PLAUSIBLE | `/code-review` #327 | Covered by #331 (item 1, TL327-2) |

### CR323-4 LOW (CONFIRMED): the bundle loop passes when the Worker bundle folder is missing

- Where: `docs/security/audit-decisions.md`, Evidence loop and Recheck step 4.
- Failure path: a build moves its output (as #269 did). `B=` then names a missing folder. `grep -rlF ... "$B" | wc -l` writes the error to stderr and prints 0. Each line says "bundle 0", and step 4 passes.
- Evidence: `grep -rlF -- x ./nope-dir 2>/dev/null | wc -l` prints `0`.
- Fix: a guard line after `B=` prints `STOP` for a missing or empty folder. Step 4 fails on a `STOP` line. A new test failed first.

### CR329-1 LOW (PLAUSIBLE): the owner answers sit inside the step for each finding

- Where: Recheck step 6 at head.
- Failure path: the steps that read the owner answers and close #324 come before "If step 4 or step 5 fails, stop". A recheck with no finding left never enters step 6, so it never reads the answers.
- Fix: they are now step 7, after the gate. The Owner steps cite step 7. A new test failed first. The words of the close bullet did not change. Related: issue 328 (N1) owns the "only after the merge" wording.

### CR329-2 LOW (PLAUSIBLE): a rejected row still says "Accepted by an agent"

- Where: Owner steps, the Reject bullet.
- Failure path: the agent replaces only "Owner to confirm". The row then says "Accepted by an agent ... Rejected by the owner ...".
- Fix: a reject replaces the whole Decision cell. A new test failed first.

### CR323-3 LOW (PLAUSIBLE): no rule for a finding that stays after `npm audit fix`

- Where: Recheck step 2 and step 6.
- Failure path: npm 10 shows `fixAvailable: true` for `parse5`, but `npm audit fix` changes nothing. Step 6 covers only "no non-major fix", so an agent can skip such a finding.
- Fix: step 2 says that such a finding has its fix outside a dependency range, and that step 6 treats it as "no non-major fix". This is the rule that the record already applies to `css-what` and `parse5`. It is not a new policy. A new test failed first.

### REC-1 LOW (CONFIRMED): the 01:05 record names one trigger of the #324 close

- Where: `artifacts/reviews/2026-12-24-0105-merge-open-prs.md`, "After the merge".
- Evidence: the PR #329 body, Summary line 11, holds "closes" and then the issue number 324.
- Fix: one correction bullet in the record.

### CR323-1 LOW (PLAUSIBLE): a control string can be lost to tree-shaking

- Where: the `parse5-parser-stream` line of the bundle loop and the Evidence bullet "A minifier keeps string literals".
- Outcome: Covered by #321. Its comment 8002707190 has the same item (TL323-3) with the probe. No new evidence.

### CR327-1 LOW (PLAUSIBLE): the backup panel does not wait for the box hold

- Where: `components/plan-backup.tsx` reads `catalog` and `catalogBusy`, not `held`.
- Outcome: Covered by #331 item 1 (TL327-2). It is also the evidence for the architecture Top (comment 8016776659 on issue 228).

### Rejected or not kept

- CR326-1 (the inspector term drops a prerequisite that the catalog lacks): REJECTED. `chooseExpression` adds `expression.code` to the ancestors also when `walkCourse` gives none. A probe with `X` = (`MISSING 100` AND `CS 200`) shows `MISSING 100` in the path nodes.
- CR326-2 (an uncertain course with a scheduling error gets the review heading): REJECTED as intended. The #173 test in `tests/why-blocked.test.ts` pins this case: the review heading, and the scheduling error shown one time in the error list.
- CR326-3 ("You still need X" under the review heading): REJECTED. The OR walk takes the unverified option first (it has no remaining course), so the CS 5330 example shows no such line; the #173 test checks this. The test with a missing corequisite pins the line where it is true.
- CR323-2 (`samplingrate` for `domutils` can be tree-shaken): REJECTED. The TL323-3 probe of PR #323 bundled `import { load } from "cheerio"` and kept the `domutils` string.
- CR329-3 (Evidence names Node 22 while step 1 says Node 24): REJECTED. Evidence records the run that was done. Step 1 names both runs and their fix hints.
- `/code-review` #332: no findings.
- OCR rules: "duplicate code" for the 5 "uncertain means review" checks is issue 330 item 8. The nested ternary of the `CourseDetail` badge is older house style.

## Review questions

| # | Question | Answer |
|---|---|---|
| 1 | Intent | Met for #323 (issue 242, issue 201), #326 (issue 173), #327 (issue 249), #329 (issue 325), #332 (issue 172). Each has red and green records. #327 also adds the JS-off text (item 2 of issue 249). No unrecorded extras. |
| 2 | Authority | None. UI text, loading timing and a procedure record only. |
| 3 | Dependents | `requirementBadge(course)`: all 5 callers pass a course (typecheck 0). `creditLabel` now needs `description`: all callers compile. `SlowLoadContext` type: all users compile. `PageHeading.description` is now `ReactNode`: wider, so no caller breaks. `PlanBackup` does not read the hold: CR327-1. |
| 4 | Weakened proof | The bundle loop passed on a missing folder (CR323-4, fixed). No test was removed or skipped. The #238 proof fails on master on `vite preview`; issue 331 tracks it. |
| 5 | One-way doors | None. No migration, no deletion, no publish. |
| 6 | Order and repetition | `useBoxHold` has no deps on purpose (a dropped render must not leave the box held with no timer). Double Try again sends 1 request (00:52 live walk). The owner-answers step order (CR329-1, fixed). |
| 7 | Boundaries | None found. Grep of the range for email, token and key names in the outward files: no hit. |
| 8 | Assumptions about input | A placeholder course (no text, 0 credits) is now "Unknown" in `creditLabel`, but "0 credits" in `creditsLabel` and the filter: issue 330 items 4 to 6. |
| 9 | Weight added | None that nothing needs. `ScriptText` has 2 users. |
| 10 | Worth copying | The `--remerge-diff` and `merge-tree --write-tree` check of a merge commit (00:52 record). The mutant runner `artifacts/issue-325/mutants.mjs` that proves the audit tests catch wrong records. |

## Not checked

- A real screen reader (issue 223, a human step).
- Node 24 runs: this host has Node 22.
- The live pages on `vite preview`: this run did not start a server. The merge runs walked #326, #327 and #332 live.
- The vinext advisory page: HTTP 403 for agents (owner item on #324).

## Open work checked first

No PR was open at the start. Open issues read: 321, 324, 328, 330, 331, 228. This run opened PR #333 and no new issue. It added comment 8016776659 to issue 228.
