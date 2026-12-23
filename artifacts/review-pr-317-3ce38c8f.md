---
reviewers: tech_lead + project_manager (one combined seat), user_advocate (first seat, FAIL), user_advocate (fresh final gate); no seat wrote the PR
reviewed_head_sha: 3ce38c8f00007bd406f63ad2d34c19ea0724428f
first_reviewed_head_sha: 5e831c2dc4aee3008a51dc07e53c517b2a859357
base_master: f99f1bc
verdict: PASS (TL+PM: five LOW; first UA: FAIL on UA317-1 (medium), fixed in 849ebe9; final gate: PASS, three LOW)
date: 2026-12-23
---

# Review of PR #317 at `3ce38c8f`

PR #317 fixes #316. `docs/reviews/2026-12-23-issue180-mutants.sh` no longer edits the tracked `lib/validation.ts`. It mutates a copy in a temp folder, so an interrupt cannot leave a mutant in the repo. It prints one `RESULT:` line and exits 0/1/2/130. A new self-check, `docs/reviews/2026-12-23-issue316-check.sh`, proves it.

Three seats reviewed, read-only. No seat wrote a commit on the PR branch. The implementer wrote one fix round (849ebe9, records 3ce38c8) after the first user_advocate FAIL. Scratch logs of all seats are not committed. The committed PR records are in `docs/reviews/2026-12-23-issue316-*`.

```text
5e831c2 --TL+PM PASS (5 LOW)--> --UA FAIL (UA317-1 medium: false FAIL on Node 24)-->
849ebe9 fix round (TAP forced, ok-line check, 0-test check, INTERRUPTED check, shortcut comment)
3ce38c8 records --final gate PASS (3 LOW), live on Node 22 and Node 24--> merge
```

## Kind

Review-script fix, a small test-message change, and records. 5 files, +177/-33. Product code: none.

## Seat 1: tech_lead + project_manager (head 5e831c2) - PASS, five LOW

### Verdict: PASS

No high or medium findings. Five low findings. No item needs a fix now.

```text
old: mutate repo lib/validation.ts --> test --> git checkout     (Ctrl-C = mutant stays)
new: cp lib/ tests/ package.json --> $SRC (mktemp -d)
       --> mutate $SRC/lib/validation.ts (anchor must be there 1 time, else exit 2)
       --> tsx --test $SRC/tests/validation.test.ts
       --> RESULT: PASS|FAIL  --> exit 0|1      (INT/TERM --> RESULT: INTERRUPTED, exit 130)
repo: never written
```

### Evidence (my runs)

| Step | Result |
| --- | --- |
| `bash docs/reviews/2026-12-23-issue316-check.sh` in the worktree | exit 0, `CHECKS: 0 failed`, 8 of 8 ok, 24 s |
| `npm run typecheck` in the worktree | exit 0 |
| `npx tsx --test tests/validation.test.ts` in the worktree | exit 0, tests 22, pass 22, fail 0, skipped 0 |
| Isolation proof: same test, repo file vs copy with the quadratic mutant | repo: `ok 1 - withoutFinalPeriod ...`, `# pass 1`. Copy: `not ok 1`, `error: 'withoutFinalPeriod is linear: 9.941 ms for 5 000 spaces, 980.703 ms for 50 000 (limit 299.235 ms)'` |
| My mutant A (scratch export): line 43 runs the repo `tests/validation.test.ts`, not the copy | self-check exit 1, 2 checks fail (full quadratic, SIGINT). Caught. |
| My mutant B (scratch export): delete the `trap` line | self-check exit 0, 8 of 8 ok, no `RESULT: INTERRUPTED` line. Survives (TLPM317-1). |
| SIGTERM and SIGINT to the script PID only (not the group), `slow` run | exit 130 and `RESULT: INTERRUPTED`, but only after about 10 s (the test child ends first). 0 test processes left (TLPM317-2). |
| `git status --porcelain` in the worktree at the end | empty |

### Tech lead checks

1. **Isolation.** The import closure of `tests/validation.test.ts` is relative only. It is `../lib/types`, `../lib/validation`, `../lib/requirement-logic`, `../lib/requirements-v2` and `./mscs-requirements`. No `@/` alias, no `process.cwd()` and no file reads. So the copy resolves its own `lib/`. The copy of `package.json` keeps `"type": "module"` for tsx. Mutant A and the isolation proof show that the copy is the code under test.
2. **Mutant applied twice or to the wrong file.** Each `before` call opens `$SRC/lib/validation.ts` only. Each run gets a new `mktemp -d` copy, so mutations do not stack. `stall` makes two calls with two different anchors. The anchor count check (`== 1`) stops drift and duplicates with exit 2.
3. **Exit codes and RESULT line.** All caught: exit 0. One survives (weak test): exit 1, `RESULT: FAIL`. Anchor missing: exit 2, `mutation not applied: ...`. Bad arguments: exit 2. Signal to the group: exit 130, `RESULT: INTERRUPTED`. SIGKILL: 137, repo unchanged (implementer record). See TLPM317-4 for one setup path that exits 1.
4. **Trap and `set -e`.** The script uses `set -u` only, and each step has an explicit `|| exit 2`. `exit 2` inside `before()` exits the script, because the function does not run in a subshell. The trap has no safety role now, because nothing in the repo needs a restore.
5. **`rm -rf`.** Neither script has `rm -rf`. Both temp folders come from `mktemp -d`.
6. **Does `check.sh` touch the repo?** No. It runs `git -C "$WT" archive HEAD` (read only), then works in a `mktemp -d` export. The worktree stayed clean after my run.
7. **Test change.** `tests/validation.test.ts:595-596` and `:610-613`. The limit is the same expression (`small * 30 + 1`), now in a named `const`. The message adds `(limit N ms)`. The comment names the 1 ms floor as the real limit. Correct and small.

### Findings

| ID | Sev | File:line | Finding | Fix now |
| --- | --- | --- | --- | --- |
| TLPM317-1 | low | `docs/reviews/2026-12-23-issue316-check.sh:25-28` | The SIGINT check asserts exit 130 only. Without the trap, bash dies by SIGINT and also gives 130. My mutant B (trap deleted) passes 8 of 8. So the `RESULT: INTERRUPTED` line that the PR claims has no check. The repo safety does not depend on the trap, so the risk is low. | no |
| TLPM317-2 | low | `docs/reviews/2026-12-23-issue180-mutants.sh:9`, `:43` | A signal to the script PID alone (for example `kill <pid>` from another shell) runs the trap only after the test child ends. Measured: about 8 s of delay on `slow`. Ctrl-C in a terminal goes to the whole group and stops at once. No orphan processes, no repo change. | no |
| TLPM317-3 | low | `docs/reviews/2026-12-23-issue316-check.sh:9` | Each self-check run leaves its export in `/tmp`: 21 MB, plus 8 copies of 1.2 MB from the mutants script, about 31 MB a run. The mutants script has a `shortcut:` comment for its copy (`:12`). The self-check has none. | no |
| TLPM317-4 | low | `docs/reviews/2026-12-23-issue180-mutants.sh:11`, `:43-54` | Two setup paths do not give exit 2. (a) Line 11 does not check a failed `mktemp -d`, unlike line 12. On failure `LOG` is empty and the log goes to `/<label>.log`. (b) A runner crash (for example no local tsx, a syntax error in the copy) reports `RESULT: FAIL`, exit 1 ("wrong result"), not 2. Neither path is a false green. | no |
| TLPM317-5 | low | `docs/reviews/2026-12-23-issue180-mutants.sh:51` | The pass check reads `^# pass 1$`. That is the TAP reporter, which Node uses when stdout is not a TTY. A different reporter (Node 24 default, `NODE_OPTIONS=--test-reporter=spec`) would make every pass mutation report `FAIL`. That failure is loud, not a false green. Node 24 was not checked (the implementer says so). | no |

Note: `docs/reviews/2026-12-23-issue316-verify-head.log` records 540d765 and c328ceb, not 5e831c2. The two later commits change one comment and one log line only. My runs above are at 5e831c2.

Note: tsx reads `tsconfig.json` from the cwd (the repo), so a future `@/` import in the test closure would resolve to the repo, not the copy. Today the closure has no `@/` import. For the quadratic mutant, that drift fails loud (self-check check 4).

### Project manager: #316 items vs code and evidence

| Item | Status | Evidence |
| --- | --- | --- |
| TLPM315-2 / UA315-1 (main): interrupt leaves a mutant | done, at the root | The script never writes to the repo (`mutants.sh:12-13`, `:17`). Self-check SIGINT check ok, `lib/validation.ts` unchanged. Mutant A and the in-place mutant in `issue316-mutant.log` are caught. The "commit them first" message is gone because no restore step exists. |
| TLPM315-3: silent no-op when the anchor changes | done | `mutants.sh:16-22`, count `!= 1` gives exit 2. Self-check check 7 ok. |
| UA315-2: exit 0 when the mutant test fails | done | `mutants.sh:49-56`, one RESULT line, exit 0/1. Self-check check 8 (weak test) gives exit 1. |
| TLPM315-1: comment calls the 1 ms only timer noise | done | `tests/validation.test.ts:595-596`. |
| UA315-3: failure message without the limit | done | `tests/validation.test.ts:610-613`. My run: `(limit 299.235 ms)`. |
| TLPM315-4: tracked scripts under `docs/reviews/` (note) | note only | PR body keeps it under `docs/reviews/`, like the #303 script. Node 24 part was closed in #315. |

- Records: `docs/reviews/2026-12-23-issue316-check.sh`, `-mutant.log`, `-verify-head.log`. They hold red (3 of 8 fail on f99f1bc), green (8 of 8), the implementer mutant, and SIGTERM/SIGKILL.
- Stray files: none. The diff has 5 files: 1 script changed, 1 test changed, 3 new files under `docs/reviews/`. No generated files, no `package.json` change.
- Smallest fix: yes. A trap plus `git checkout` is about the same size but fails on SIGKILL and a second signal. The copy removes the restore step. The self-check (37 lines) is the only test for a script that has no test harness. It is in scope.

### Not checked

- Node 24 (not installed).
- A signal during the `cp` or `python3` step (very short windows; the repo is not written in either step).
- `npm run build` (the brief says do not run it).

## Seat 2: user_advocate (head 5e831c2) - FAIL, one MEDIUM, four LOW

### Verdict: FAIL

One medium finding inside the #316 scope (UA317-1). It needs a fix before the merge. I did not merge. I pushed nothing.

```text
Node 22 (TAP when stdout is not a TTY):  test "# pass 1"  --> grep '^# pass 1$' ok  --> RESULT: PASS, exit 0   (true)
Node 24 (spec reporter by default):      test "ℹ pass 1"  --> grep '^# pass 1$' no  --> RESULT: FAIL, exit 1   (false)
                                          CI runs Node 24 (.github/workflows/ci.yml:28); engines allow ^24.22.0
```

### Job to be done

A contributor or an agent runs `mutants.sh` (or `check.sh`) to prove that the timing test still catches a quadratic regex.
They want one clear RESULT line, a true exit code, and an unchanged repo, also after Ctrl-C.

| Need | Node 22 | Node 24 |
| --- | --- | --- |
| Repo never changed (end to end, SIGINT, broken anchor) | yes | yes |
| Quadratic mutant caught: `RESULT: PASS`, exit 0 | yes | yes |
| Pass mutations (`none`, `slow`, `stall`, `scan-from-start`): `RESULT: PASS`, exit 0 | yes | **no: `RESULT: FAIL`, exit 1** |
| `check.sh` green on correct code | yes, 8 of 8 | **no: 4 of 8 fail** |

### Live evidence

| Run | Result |
| --- | --- |
| `mutants.sh ua-full quadratic` (Node 22) | exit 0, 5.4 s. `not ok 1 ...`, `error: 'withoutFinalPeriod is linear: 9.940 ms for 5 000 spaces, 981.766 ms for 50 000 (limit 299.202 ms)'`, `RESULT: PASS (the test must fail on mutation quadratic; test exit=1; log: <temp>/ua-full.log)`. `lib/validation.ts` hash `5c31053...` before and after. |
| `mutants.sh ua-none none` (Node 22) | exit 0, 0.4 s. `# pass 1`, `RESULT: PASS (the test must pass on mutation none; test exit=0; ...)`. |
| SIGINT to the process group, 2.5 s into `quadratic` (Node 22) | exit 130 in 0.014 s. `RESULT: INTERRUPTED (no result; the repo is not changed)`. Hash `5c31053...` before and after. `git status --porcelain` empty. 0 test processes left. |
| Broken anchor (`let end  =`), `quadratic` | exit 2. `mutation not applied: '  let end = text.length;' is in <temp>/lib/validation.ts 0 times, not 1`. File not changed by the script. No RESULT line. |
| No arguments / `x foo` / run outside a git repo | exit 2 with the usage line / exit 2 `unknown mutation foo` / exit 2 `fatal: not a git repository ...`. |
| `check.sh` (Node 22) | exit 0, 24 s, `CHECKS: 0 failed`, 8 of 8 ok. Scratch repo clean after. |
| `npx tsx --test tests/validation.test.ts` (Node 24) | exit 0. `ℹ tests 22`, `ℹ pass 22`, `ℹ fail 0`, `ℹ skipped 0`. |
| `mutants.sh n24-none none` (Node 24) | **exit 1**. `exit=0 wall=0.4s`, `RESULT: FAIL (the test must pass on mutation none; test exit=0; ...)`. The log holds `ℹ pass 1`, `ℹ fail 0` and 0 lines that match `^# pass`. |
| `mutants.sh n24-quadratic quadratic` (Node 24) | exit 0, `RESULT: PASS`. The catch check reads the assertion text, so it works. |
| `check.sh` (Node 24) | **exit 1**, `CHECKS: 4 failed`. `CHECK FAIL: full run, none (exit 1, want 0; ...)`, the same for `slow`, `stall`, `scan-from-start`. |

### Space left in /tmp

| Run | Left in /tmp |
| --- | --- |
| `mutants.sh`, one run (any result, also SIGINT and broken anchor) | 1.2 MB copy + 4-8 KB log folder |
| `check.sh`, one run | 9 folders, 30 MB in total (export plus 8 copies) |

### Findings

| ID | Sev | Evidence | Finding | Fix now |
| --- | --- | --- | --- | --- |
| UA317-1 | medium | `docs/reviews/2026-12-23-issue180-mutants.sh:51`; live Node 24 runs above; `.github/workflows/ci.yml:28` (`node-version: 24`); `package.json:17-19` (engines `^22.23.0 \|\| ^24.22.0 \|\| ^26.12.0`) | On Node 24 the script gives false information. Each pass mutation prints `RESULT: FAIL` and exits 1 ("the result is wrong"), but the test passed (`test exit=0`, `ℹ pass 1`). Node 24 uses the spec reporter, so `^# pass 1$` never matches. Node 24 is the CI version and a supported engine. A user on Node 24 sees 4 of 5 mutations fail and `check.sh` red on correct code. They cannot use the tool to get a true result, and they can think that the test is flaky. This PR added the `# pass 1` check (UA315-2, in #316 scope), so the defect is new. TLPM317-5 named the risk as hypothetical. It is now confirmed live. The self-check ran only on Node 22, so it did not catch this. | yes |
| UA317-2 | low | `docs/reviews/2026-12-23-issue316-check.sh:25-28` | TLPM317-1 is worth a follow-up. `RESULT: INTERRUPTED (no result; the repo is not changed)` is the line that the user reads after Ctrl-C, and nothing checks it. The repo safety does not depend on the trap, so the risk is only a missing message. | no |
| UA317-3 | low | `mutants.sh:12`, `check.sh:9` | The /tmp leftover is acceptable for a review script: 1.2 MB per `mutants.sh` run and 30 MB per `check.sh` run, and each run prints the path. `mutants.sh` has a `shortcut:` comment. `check.sh` has none (TLPM317-3). | no |
| UA317-4 | low | `mutants.sh:12-13` vs `:39`, `:19` | Setup errors give exit 2 but no RESULT line, so "one RESULT line" is true only for runs that reach the test. `unknown mutation foo` does not list the valid names (the usage line does, but only for a wrong argument count). The copy is made before the mutation name is checked, so a typo also leaves 1.2 MB. The anchor message says what failed but not the recovery step (update the anchor in the script to match `lib/validation.ts`). | no |
| UA317-5 | low | `mutants.sh:46-47`, `check.sh` output | Expected outcomes print alarm words next to the verdict. A quadratic run prints `not ok 1`, `# fail 1`, `exit=1` and then `RESULT: PASS`. `check.sh` prints `RESULT: FAIL` (weak check) and `RESULT: INTERRUPTED` between `CHECK ok` lines. Each RESULT line explains itself ("the test must fail ..."), and the final `CHECKS: 0 failed` line is clear. A reader who scans for `FAIL` can still stop at the wrong line. | no |

### Questions from the brief

- **Messages and RESULT line clear?** Yes on Node 22. The RESULT line names the wanted outcome, the test exit and the log path. On Node 24 the line is false for pass mutations (UA317-1).
- **Exit code table discoverable?** Yes. The header (`mutants.sh:5-6`) gives 0/1/2/130 and says when the result is right. A wrong argument count prints only line 2 (usage), not the exit table. That is acceptable.
- **TLPM317-1 worth a follow-up?** Yes, low (UA317-2). Put it in the follow-up issue.
- **/tmp leftover acceptable?** Yes (UA317-3). Add the `shortcut:` comment to `check.sh` in the follow-up.

### Interaction design (CLI surface)

| Rule | Note |
| --- | --- |
| Consistency | One `RESULT:` word set (PASS/FAIL/INTERRUPTED) and one exit table. Not consistent across supported Node majors (UA317-1). |
| Shortcuts for frequent users | `LOG=` sets the log folder. `check.sh` runs all 8 checks in one command. No "all mutations" mode in `mutants.sh`, but `check.sh` covers that need. |
| Informative feedback | Good: each run prints the copy path, the diff stat, the test lines, the wall time and the log path. |
| Closure | Good on Node 22: one final RESULT line, and `CHECKS: N failed` for the self-check. Setup errors have no RESULT line (UA317-4). |
| Simple error handling | Bad arguments and a missing anchor stop with exit 2 and a message. The anchor message has no recovery step (UA317-4). |
| Easy reversal | Not needed any more: the repo is never written. SIGINT stops in 0.014 s and leaves nothing. |
| Internal locus of control | Ctrl-C works at once for the group. A signal to the script PID alone waits for the test (TLPM317-2). |
| Short-term memory load | The RESULT line repeats the wanted outcome, so the user need not remember which mutation must fail. |
| Clarity, hierarchy, accessibility | Plain text, no color, works in a non-TTY. Alarm words of expected outcomes sit next to the verdict (UA317-5). |

No app UI changed, so the `designing-ux-mechanics` stress walk does not apply.

### Not checked

- Node 26 (not installed; it is in engines).
- A signal during the `cp` or `python3` step.
- The merge steps of the brief: not done, because the verdict is FAIL.
- Scratch logs are under the session scratchpad and are not committed.

## Fix round (code 849ebe9, records 3ce38c8)

The implementer fixed UA317-1 and folded in two lows. Diff `git diff 5e831c2 3ce38c8`: 4 files, +45/-7.

- `mutants.sh:44`: force `--test-reporter=tap`, so the output is the same on Node 22 and Node 24.
- `mutants.sh:53`: a pass needs exit 0 and the line `ok N - withoutFinalPeriod ...`. The old `# pass 1` check also passed a run with 0 matching tests (the file counts as 1 passed test).
- `check.sh`: new check 9 renames the test and wants `RESULT: FAIL`, exit 1. Check 6 now asserts `RESULT: INTERRUPTED` (UA317-2 / TLPM317-1). A `shortcut:` comment covers the temp folder (TLPM317-3).
- Claimed: `check.sh` 9 of 9 on Node 22 and Node 24; `npm test` 513 of 513 on both; typecheck 0.

## Seat 3: user_advocate, fresh final gate (head 3ce38c8) - PASS, three LOW

### Verdict: PASS

UA317-1 (medium) is fixed and live-proven on Node 22 and Node 24. TLPM317-1 and TLPM317-3 are fixed.
Three new lows, none fix-now.

```text
pass check (old):  rc=0 AND '^# pass 1$'                    Node 24 spec reporter -> never matches (false FAIL)
                                                            0 matching tests -> '# pass 1' (false PASS)
pass check (new):  --test-reporter=tap, rc=0 AND '^ok [0-9]* - withoutFinalPeriod'
                   Node 22 and 24 -> 'ok 1 - withoutFinalPeriod removes ...'     -> PASS (true)
                   0 matching tests -> 'ok 1 - <temp>/tests/validation.test.ts' -> FAIL (true)
```

### Live evidence

| Run | Node 22 | Node 24 |
| --- | --- | --- |
| `mutants.sh x quadratic` | exit 0, `RESULT: PASS (the test must fail on mutation quadratic; test exit=1; ...)` | exit 0, same line |
| `mutants.sh x none` | exit 0, `RESULT: PASS (the test must pass on mutation none; test exit=0; ...)` | exit 0, same line |
| `slow`, `stall`, `scan-from-start` | (in `check.sh`) exit 0, `RESULT: PASS` | exit 0, `RESULT: PASS` each (10.2 s / 1.1 s / 0.5 s) |
| SIGINT to the process group, 2.5 s into `quadratic` | exit 130 in 0.014 s, `RESULT: INTERRUPTED (no result; the repo is not changed)` | exit 130 in 0.014 s, same line |
| `lib/validation.ts` hash before and after SIGINT; `git status --porcelain` | same; empty; 0 test processes left | same; empty; 0 test processes left |
| Broken anchor (`let end  =`), `quadratic` | exit 2, `mutation not applied: '  let end = text.length;' is in <temp>/lib/validation.ts 0 times, not 1`; file not changed by the script | exit 2, same |
| `check.sh` | exit 0, `CHECKS: 0 failed`, 9 of 9 `CHECK ok` | exit 0, `CHECKS: 0 failed`, 9 of 9 `CHECK ok` |
| 0-test log (`zero.log`, check 9) | `1..0`, `ok 1 - <temp>/tests/validation.test.ts`, `# pass 1`, test exit 0 -> `RESULT: FAIL`, exit 1 | identical |

`tsx --test --test-reporter=tap` is accepted on both Node versions. Each log starts with `TAP version 13`.

### My mutations of the new checks (scratch clones, Node 24)

| Mutation | Result |
| --- | --- |
| A: pass grep back to `^# pass 1$` (TAP still forced) | `check.sh` exit 1, `CHECKS: 1 failed`: `CHECK FAIL: renamed test: 0 tests match the name, so no pass (exit 0, want 1; ...)`. Check 9 proves the 0-test case. |
| B: trap line deleted | `check.sh` exit 1, `CHECKS: 1 failed`: `CHECK FAIL: SIGINT ... (exit 130, no 'RESULT: INTERRUPTED' line, want 130; ...)`. TLPM317-1 is closed. |
| C: target test marked `test.skip` (test file edit), `none` | exit 0, `RESULT: PASS`. Log: `ok 1 - withoutFinalPeriod ... # SKIP`. See UA317-F1. |
| D: target test marked `test.todo`, `quadratic` / `none` | exit 1 `RESULT: FAIL` (loud) / exit 0 `RESULT: PASS` (the body ran and passed). |

### Strict questions from the brief

| Question | Answer |
| --- | --- |
| Subtest `ok` vs the file `ok` | The file `ok` names the file path, which starts with `/`. It never matches `- withoutFinalPeriod`. Subtest lines are indented, so `^ok` does not read them. |
| `# SKIP` / `# TODO` | A skipped target test reads as PASS for pass mutations (UA317-F1). A failing TODO test gives exit 0 but `not ok`, so no false pass. |
| Name as a substring of another test | `^ok [0-9]* - withoutFinalPeriod` is a prefix match. Only one test in `tests/validation.test.ts` starts with that name today. A future test with the same prefix can stand in for a renamed target (UA317-F1). |
| Parent `ok` with a failing child | A failing child gives a non-zero exit, so the `rc -eq 0` part fails. No false pass. |

### Space left in /tmp

| Run | Left in /tmp |
| --- | --- |
| `mutants.sh`, one run (any result, also SIGINT and broken anchor) | 2 folders, about 1.1 MB (copy + log) |
| `check.sh`, one run | 10 folders, 31 MB (export, its logs, 9 copies) |

### Findings

| ID | Sev | Evidence | Finding | Fix now |
| --- | --- | --- | --- | --- |
| UA317-F1 | low | `docs/reviews/2026-12-23-issue180-mutants.sh:53`; mutation C | The pass check accepts `ok 1 - withoutFinalPeriod ... # SKIP`. It also accepts any other test whose name starts with `withoutFinalPeriod`. A pass mutation then reads `RESULT: PASS` when the target test did not run. Both cases need an edit of the test file, not of `lib/`. `check.sh` stays red for a skipped test, because `quadratic` then gives `RESULT: FAIL`. | no |
| UA317-F2 | low | `docs/reviews/2026-12-23-issue316-check.sh:9` | The `shortcut:` comment says "the export and 8 copies ... about 30 MB". Check 9 added a ninth copy: live, 10 folders and 31 MB a run. The text is out of date by one copy. | no |
| UA317-F3 | low | `docs/reviews/2026-12-23-issue180-mutants.sh:43` | The comment says "the verdict reads the TAP count". The verdict now reads the `ok N - withoutFinalPeriod` line, not the count (the next comment at `:49-50` says so). Small doc drift. | no |

Still open from earlier seats (follow-up issue): TLPM317-2, TLPM317-4, UA317-4, UA317-5.
Closed by the fix round: UA317-1, UA317-2 / TLPM317-1, UA317-3 / TLPM317-3, TLPM317-5 (TAP is now forced).

### Questions from the brief

- **Messages and RESULT line clear?** Yes, on Node 22 and Node 24. One RESULT line names the wanted outcome, the test exit and the log path.
- **Exit code table discoverable?** Yes. `mutants.sh:5-6` gives 0/1/2/130.
- **TLPM317-1 worth a follow-up?** No more: check 6 now asserts `RESULT: INTERRUPTED`, and mutation B proves it.
- **/tmp leftover acceptable?** Yes for a review script: about 1 MB per `mutants.sh` run, 31 MB per `check.sh` run. Both print the path and carry a `shortcut:` comment.

### Interaction design (CLI surface)

| Rule | Note |
| --- | --- |
| Consistency | Same RESULT words and exit codes on Node 22 and Node 24 now. |
| Shortcuts for frequent users | `LOG=` sets the log folder; `check.sh` runs all 9 checks in one command. |
| Informative feedback | Copy path, diff stat, test lines, wall time, log path. |
| Closure | One final RESULT line; `CHECKS: N failed` for the self-check. Setup errors have no RESULT line (UA317-4, open). |
| Simple error handling | Exit 2 with a message; the anchor message has no recovery step (UA317-4, open). |
| Easy reversal | Not needed: the repo is never written. |
| Internal locus of control | Ctrl-C to the group stops in 0.014 s. A signal to the script PID alone waits for the test (TLPM317-2, open). |
| Short-term memory load | The RESULT line repeats the wanted outcome. |
| Clarity, hierarchy, accessibility | Plain text, no color, works without a TTY. Expected alarm words sit next to the verdict (UA317-5, open). |

No app UI changed, so the `designing-ux-mechanics` stress walk does not apply.

### Not checked

- Node 26 (not installed; it is in engines).
- A signal during the `cp` or `python3` step.
- Scratch logs are under the session scratchpad and are not committed.

## Findings

| ID | Seat | Sev | Status |
| --- | --- | --- | --- |
| UA317-1 | UA 1 | medium | Fixed in 849ebe9; live-proven on Node 22 and Node 24 |
| TLPM317-1 / UA317-2 | TL+PM, UA 1 | low | Fixed in 849ebe9; final-gate mutation B proves it |
| TLPM317-3 / UA317-3 | TL+PM, UA 1 | low | Fixed in 849ebe9 (`shortcut:` comment) |
| TLPM317-5 | TL+PM | low | Fixed in 849ebe9 (TAP forced) |
| TLPM317-2 | TL+PM | low | Open: follow-up issue |
| TLPM317-4 | TL+PM | low | Open: follow-up issue |
| UA317-4 | UA 1 | low | Open: follow-up issue |
| UA317-5 | UA 1 | low | Open: follow-up issue |
| UA317-F1 | final gate | low | Open: follow-up issue |
| UA317-F2 | final gate | low | Open: follow-up issue |
| UA317-F3 | final gate | low | Open: follow-up issue |
