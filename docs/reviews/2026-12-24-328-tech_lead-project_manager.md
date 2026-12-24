---
reviewed_head_sha: d58f7dea8573810b6cadde9454f1e8d4d2213aed
---

# #328 review: tech_lead + project_manager (combined seat)

- **Issue:** johnyuencm/CoursesPlanner#328 (body N1 to N3, comments TP333-2 to TP333-4, UA333-1, UA333-3).
- **Range:** `2fcb2e0..d58f7de`, 11 commits, 17 files.
- **Verdict: PASS-WITH-NITS.** No high or medium finding. Each acceptance item is done and has a test or a mutant. 5 low or nit findings follow. None blocks the merge.

## Commands and exit codes

All commands ran in the light copy at `d58f7de`. Scratch output is in the session scratchpad, not in the repo.

| Command | Node | Exit | Result |
|---|---|---|---|
| `npx tsc --noEmit -p .` | 22.23.5 | 0 | no type error |
| `npm test` | 22.23.5 | 0 | 612 tests, 612 pass, 0 fail, 0 skipped |
| `npm test` | 24.22.3 (`/opt/node24/bin`) | 0 | 612 tests, 612 pass, 0 fail, 0 skipped |
| `node artifacts/issue-325/mutants.mjs` | 22.23.5 | 0 | 22 of 22 PASS ("none" and the right record pass, 20 mutants fail) |
| `node artifacts/issue-325/mutants.mjs` | 24.22.3 | 0 | 22 of 22 PASS |
| `node docs/reviews/2026-12-23-issue242-mutants.mjs` | 22.23.5 | 0 | 10 of 10 PASS |
| `ls -t /tmp/issue*-mutants-*` after the runs | - | - | no new temp folder. The 24 folders there are from earlier runs, before `83ead42`. |
| `git log --format='%h %B' 2fcb2e0..d58f7de \| grep -iE '(close[sd]?\|fix(e[sd])?\|resolve[sd]?)\b[^#]{0,10}#[0-9]+'` | - | 1 | no close keyword for any issue in a commit message |

The claims of the implementer agree with these results. Node 24 was reachable, so the wiki leftover "Only Node 22.23.5 ran" is now closed by this review.

## Own mutants (scratchpad copy, `tsx --test tests/audit-decisions.test.ts`)

| Mutant | Test exit | Caught by |
|---|---|---|
| Baseline | 0 | - |
| M-A: add a second bullet to step 7, "When this file shows the answers, close the owner issue ..." | 0 | **survives** (finding L1) |
| M-B: guard `; false; } &&` to `; true; } &&` | 1 | test 8 |
| M-C: `section()` ignores the fence state (`else if (fenced)` to `else if (false)`) | 1 | test 12 |
| M-D: add `Or change "Start on 2027-01-23" to Start now.` (no quotes on Start now) to Owner steps | 0 | **survives** (finding L1) |
| M-E: add a step 9 with no skip clause | 1 | test 13 |

## Acceptance items

| Item | State | Evidence |
|---|---|---|
| N1 close #324 only after the merge | done | `docs/security/audit-decisions.md:163`, `:205-206`. Test 14 (`tests/audit-decisions.test.ts:228-235`). Mutants "step 7: close before the merge", "owner steps: close before the merge". |
| TP333-4 N1 applies to step 7 | done | the close bullets are in step 7 (`:205-206`). |
| N2 replace the whole start sentence | done | `:164`, `:171`. The #321 body has the sentence "Start on 2027-01-23, or earlier at the next bump of ...". The whole-sentence edit leaves "Start now." with no tail. Test 15. 2 mutants. |
| N3 `section()` skips fenced code | done | `tests/audit-decisions.test.ts:12-31`. Test 12 and the right record in the #325 runner. The new `section()` returns the same text as the old one for a record with no fence problem (same start line, same end line). |
| TP333-3 a stop skips steps 7 and 8 | done | `:202`, `:203`, `:207`. Test 13. 2 mutants. |
| TP333-2 | skipped, correct | PR #333 pins the 3 clauses. Mutants M3 to M5 still fail at the head (`step 7: no skip after a stop`, `step 7: no "also when no finding"`, `reject: no "must not still say"`). |
| UA333-1 guard ends after STOP, recovery hint | done | `:81`. `a \|\| { echo; false; } && while` parses as `(a \|\| {...}) && while`, so the loop runs only when the folder has files. Test 8 now runs the guard and the loop in bash. 2 new mutants. |
| UA333-3 runner removes its temp folder | done | `process.on("exit", ...)` in both runners. No new folder after my 3 runs. |
| `npm test` and #325 runner exit 0 | done | table above. |

## Decisions of the implementer

- **TP333-3 "a stop skips steps 7 and 8": agree.** Step 8 writes the next recheck date and opens the next recheck issue. After a failed gate, that would record a pass state. The owner issue of step 6 carries the work. The open question "what happens to #321 after a stop" is honest in the wiki leftovers and is out of scope.
- **N1 no close keyword phrase in the record: agree.** File text does not auto-close an issue, but a commit subject that quotes the record can (the `2031ab5a` case on #324). The new wording has no "closes #324".
- **N2 replace the whole sentence with "Start now.": agree.** It matches the real #321 body.
- **TP333-2 skipped: agree.** See the table.
- **Typecheck fails at `f443c09..73dc3ab`, fixed in `fdc3545`: accept** if the PR is squash-merged. With a merge commit, `git bisect` on these 4 commits hits TS7022 (finding L4).

## Findings

### L1 (low): tests 14 and 15 pin the new wording, but do not reject the old wording

- `tests/audit-decisions.test.ts:231` checks that a close-after-merge sentence exists. It does not check that no other sentence closes the owner issue earlier. Mutant M-A (an extra early-close bullet in step 7) passes all 15 tests.
- `tests/audit-decisions.test.ts:240` selects lines with `includes('"Start now')`. An old-style edit with no quote before Start now (mutant M-D) is not selected, so test 15 passes.
- Impact: low. The issue asks to fix the record and to pin the clause, and both are done. A later edit could bring the bug back without a red test.

### L2 (low): "Ask in the pull request body to close the owner issue" can mean a close keyword

- `docs/security/audit-decisions.md:205-206`. An agent can write "Closes #324" in the PR body. GitHub then closes #324 at the merge, which is after the merge and so correct. But the auto-close adds no comment, and the next bullet asks for "a comment that links the merged change".
- Impact: low. The order is right in both readings. Only the link comment can go missing.

### L3 (nit): `artifacts/issue-328/comment-324.md:1` says "two steps", but it corrects three bullets

- The comment corrects "Who updates the record" (close), "To start the recheck" (start sentence) and "Pass result of the vinext advisory page" (start sentence). That is 3 bullets of the #324 comment of 2026-12-24 01:07 UTC.
- The rest of the text is correct to post on #324 after the merge:
  - #324 is open (reopened). The comment it corrects is the last comment on #324.
  - The versions `vinext` 1.4.9 and `@vinext/cloudflare` 1.5.1 agree with the **Base** line (`docs/security/audit-decisions.md:5`).
  - The close rule and the start-sentence rule agree with `:163-164`, `:171`, `:205-206`.
  - The link goes to `master#owner-steps`, so it is correct only after the merge, as the wiki says.
  - The text has no close keyword.

### L4 (low): 4 commits do not typecheck

- `f443c09`, `83ead42`, `59a001c` and `73dc3ab` fail `npm run typecheck` (TS7022 in test 8). `fdc3545` fixes it. The wiki says so (line 41).
- Impact: only `git bisect` with a merge commit. Squash merge removes it.

### L5 (nit): the wiki run record counts the mutants wrong

- `docs/knowledge/wiki/work-lite-2026-12-24-328-audit-record-nits.md:14` says "6 new mutants". The runner adds 8 new mutants (2 guard, step 8, step 6, 2 close, 2 start sentence) and 1 right record. The old count was 12 mutants. 12 + 8 = 20, which agrees with "20 mutants fail" in the same record.
- Line 40, "Only Node 22.23.5 ran", is true for the implementer run. This review ran Node 24.22.3: `npm test` and the #325 runner exit 0.

## Other checks (no finding)

- **Architecture:** only the record, its test file, 2 mutant runners and run notes change. No app code, no `package.json`, no lockfile.
- **Security:** the bash guard and loop run in a temp folder in test 8 and remove it in `finally`. The runners write only to a temp folder from `git archive`. No secret, no network.
- **Brittleness:** test 13 asks that each step after the accept step has the skip clause. A new last step must copy it (mutant M-E). That is the intent of TP333-3, so it is not brittle without reason. The fence rule in `section()` handles only "```" at the start of a line. The record has no indented fence and no `~~~` (checked with `grep -n '```'`). The `shortcut:` comment at `tests/audit-decisions.test.ts:22` names the limit.
- **Runner temp folder:** the `exit` handler also runs on `process.exit(2)` and on an uncaught error. It does not run on SIGINT. That is acceptable for a scratch folder.
- **Honest done-state:** the wiki lists the review as pending, and lists the leftovers: no real `npm run build`, #324 correction not posted, typecheck at 4 commits. These are true.
