---
reviewers: tech_lead + project_manager (one combined seat), then user_advocate (last seat); neither wrote the PR
reviewed_head_sha: abd006e43c1b596663440a6bb2cd9095c4d4658c
base_master: 308ab48
verdict: PASS (TL+PM: four LOW; UA: three LOW, one of them the same item as TLPM315-2)
date: 2026-12-23
---

# Review of PR #315 at `abd006e4`

PR #315 fixes #180. The `withoutFinalPeriod` linear-time test no longer uses a fixed 500 ms wall-clock limit. It times 5 000 and 50 000 spaces, takes the fastest of 5 runs, and fails when the large size takes `small * 30 + 1 ms` or more.

Two seats reviewed the pinned head, read-only. No seat wrote a commit on the PR branch. The scratch logs of both seats are not committed. The committed PR records are in `docs/reviews/2026-12-23-issue180-*`.

## Kind

Test fix plus records. 4 files, +117/-5. Product code: none (`lib/validation.ts` does not change).

## Seat 1: tech_lead + project_manager - PASS, four LOW

Verdict: **PASS**

- Repo: johnyuencm/CoursesPlanner. Branch `claude/180-validation-timing-ratio`. Base `master` 308ab48.
- Pinned head `abd006e43c1b596663440a6bb2cd9095c4d4658c`. Worktree head matches.
- Test commit cffcdbc. Commit abd006e adds only `docs/reviews/2026-12-23-issue180-*`.
- No high finding. No medium finding. Four low findings. No fix-now item.

### What changed

```
tests/validation.test.ts:590-613   500 ms limit at 100 000 spaces
                                   -> fastest of 5 at 5 000 and 50 000 spaces
                                   -> fail when large >= small * 30 + 1 ms
docs/reviews/2026-12-23-issue180-mutants.sh        mutant script (new)
docs/reviews/2026-12-23-issue180-mutant.log        red/green/mutant record
docs/reviews/2026-12-23-issue180-verify-head.log   CI-step record
lib/validation.ts                                  unchanged
```

### My runs (Node v22.23.5, 4 CPUs)

| Check | Result |
|---|---|
| `npm run typecheck` in the worktree | exit 0 |
| `npx tsx --test tests/validation.test.ts`, 10 runs | 10 of 10 exit 0; each: tests 22, pass 22, fail 0 |
| Own mutant in a scratch copy: `text.replace(/[.\s]*$/, "")` (star, not the PR's plus) | exit 1, fail 1: `9.394 ms for 5 000 spaces, 944.491 ms for 50 000` |
| Probe of the real function, 3 runs | small 0.0004-0.0005 ms, large 0.0004-0.0005 ms, limit about 1.014 ms |
| `git status --porcelain` after all runs | empty |

Scratch copy: a copy of lib and tests outside the repo (scratch logs are not committed) (lib, tests, symlinked node_modules). The worktree was not edited.

### Tech lead answers

1. **Timer resolution.** Node `performance.now()` gives sub-microsecond values (I measured 0.0004 ms). `small` does not round to 0. If `small` were 0, the limit is 1 ms. The quadratic regex then needs `large` under 1 ms. That needs a runner about 1000 times faster than this one.
2. **Margin for the quadratic regex.** The mutant passes only when `100 * small < 30 * small + 1`, so when `small < 1/70 ms` (about 0.014 ms). Here `small` is about 9.4-10 ms. The runner must be about 650-700 times faster. The PR's "about 200x" is a safe under-estimate.
3. **JIT warm-up order.** `small` runs first. A cold first run can only raise `small`, so it can raise the limit. Fastest of 5 removes the cold run. Earlier tests in the same file also call `withoutFinalPeriod`. No hidden regress.
4. **GC pauses.** A pause must hit all 5 runs of one size to change the result. The PR's flake run (30/30 under 8 busy loops) and my 10/10 agree.
5. **Run time.** Real function: microseconds. Mutant: about 5 s (5 runs of about 1 s). Acceptable.
6. **`performance.now()` vs `Date.now()`.** `performance.now()` is correct: monotonic and sub-ms. `Date.now()` has 1 ms steps and can jump.
7. **O(n log n) or constant 10x regress.** Ratio of O(n log n) at 10x size is about 12.7, so it passes. That is correct: it is not a quadratic regex. A constant 10x slowdown keeps the ratio, so it passes. The old 500 ms test also passed both (the real scan is O(1) on this input). An n^1.5 regress has a ratio of about 31.6 and sits on the limit. The issue does not ask to catch these. No finding.
8. **Same guard as before.** Yes. The old test caught a quadratic regex at 100 000 spaces. The new test catches it at 50 000 spaces, with a size ratio, on both the PR's mutant and my own mutant.
9. **Smallest fix.** A 2 s limit is one line. The PR gives a real reason to reject it: the regex takes about 3.8 s here at 100 000 spaces, so a runner 2 times faster can pass a 2 s limit. The ratio test is about 20 lines and stays in one test. Accepted.
10. **`mutants.sh` safety.** The refusal at line 10 stops on unstaged edits. Restore at line 47 uses `git checkout -- "$F"`, which restores the index copy, so a staged edit also survives. Normal runs leave the file clean (PR log and the script's own `git diff --quiet` check). Two gaps: see TLPM315-2 and TLPM315-3.

### Findings

#### TLPM315-1 (low) - the real function is guarded by the 1 ms floor, not by the ratio
- File: `tests/validation.test.ts:595`, `tests/validation.test.ts:610`.
- Reason: for this input the real scan is O(1) (it stops at the final `x`). `small` is about 0.0005 ms, so the limit is about 1.014 ms. In practice the green path is "fastest of 5 large runs under about 1 ms". The comment says the 1 ms "covers timer noise". The PR body says "not a fixed wall-clock limit".
- Risk: low. The margin is about 2000 times the real run time, and a pause must hit all 5 runs.
- Fix-now: no. It is wording only. A later reader can know that the floor, not the ratio, carries the real-function case.

#### TLPM315-2 (low) - `mutants.sh` has no trap; an interrupt leaves `lib/validation.ts` mutated
- File: `docs/reviews/2026-12-23-issue180-mutants.sh:5`, `:42`, `:47`.
- Repro (reasoned, not run): press Ctrl-C while line 42 runs. Bash stops before line 47, so the restore does not run. The next run stops at line 10 with "has local changes: commit them first". That message tells the user to commit a mutant.
- Fix-now: no. It is a record script under `docs/reviews/`. It is not in CI (`npm test` runs `tests/*.test.ts` only). A `trap 'git checkout -- "$F"' EXIT` would close it.

#### TLPM315-3 (low) - a mutation that does not apply reports a silent pass
- File: `docs/reviews/2026-12-23-issue180-mutants.sh:16`, `:23`, `:29`, `:35`.
- Reason: each mutation is `str.replace` on the anchor `"  let end = text.length;\n"`. If `lib/validation.ts` changes that line later, the replace does nothing. The script then runs the real function and prints a pass for "quadratic". The empty `git diff --stat` line is the only sign.
- Fix-now: no. The script is a dated record for this head, and it worked at this head.

#### TLPM315-4 (low) - first tracked script in the repo; Node 24 not run
- File: `docs/reviews/2026-12-23-issue180-mutants.sh` (only `*.sh`/`*.py` in `git ls-files`).
- Reason: the repo rule says to commit verification records under `docs/reviews/`. A reproduction script fits that rule, but it is the first executable file there. Also, CI uses Node 24 and all runs (PR and mine) used Node v22.23.5. The test uses only `performance.now()` and `node:test`, so the risk is small.
- Fix-now: no.

### Project manager: #180 points vs code and evidence

| #180 point | Status | Evidence |
|---|---|---|
| Remove the fixed 500 ms wall-clock limit | Done | `tests/validation.test.ts:607-612` |
| Compare the time of two input sizes | Done, at 5 000/50 000, not the issue's 10 000/100 000 example | Same lines. The example was "for example". Smaller sizes keep the mutant run near 1 s. |
| A slow runner must not fail the test | Done | mutant.log `new slow` and `new stall` pass; old test fails both |
| Still catch the quadratic regex | Done | mutant.log `9.960 ms / 978.573 ms` exit 1; my own `/[.\s]*$/` mutant exit 1 |
| Assignee plan: "prove with a mutation" | Done | `mutants.sh`, `mutant.log`, reproduced by me |

- Done-state is honest. The PR names the Node 24 gap and the fast-runner limit. Its "about 200x" margin is conservative (real margin about 650-700x).
- Records: three files in `docs/reviews/`, dated and named for #180. Claims match the logs.
- No stray files. The diff touches only the test file and the three records. `git status --porcelain` is empty after my runs.
- Not checked by me: full `npm test` (513/513) and `npm run build`; the brief excludes the build, and I ran only the changed test file.

## Seat 2: user_advocate - PASS, three LOW

Verdict: **PASS**

- Repo: johnyuencm/CoursesPlanner. Branch `claude/180-validation-timing-ratio`. Base `master` 308ab48.
- Pinned head `abd006e43c1b596663440a6bb2cd9095c4d4658c`.
- No high finding. No medium finding. Three low findings. No fix-now item.
- I confirm TLPM315-2 live. I keep it low, but it is the main item of the follow-up issue.

### Users and job-to-be-done

```
contributor --npm test--> suite green on a slow or busy machine
                      \-> suite red, clear message, when a quadratic regex ships
reviewer/agent --mutants.sh--> reproduce red/green, file left clean
```

### Live check (scratch copy, not the PR worktree)

Scratch copy: `git archive abd006e | tar -x`, then `npm ci` (exit 0). Node v22.23.5, 4 CPUs.
The repo runner is `tsx --test` (package.json `test`), not vitest. I used `npx tsx --test tests/validation.test.ts`.
Scratch logs are not committed.

| Run | Exit | Tests | Wall (whole file) | Changed test `duration_ms` |
|---|---|---|---|---|
| rest 1-5 | 0, 0, 0, 0, 0 | 22 pass, 0 fail each | 0.31-0.37 s | 0.51-0.61 ms |
| load 1-3 (8 busy loops, stopped by pid; 0 left) | 0, 0, 0 | 22 pass, 0 fail each | 0.86-1.15 s | 0.66, 0.60, 9.36 ms |
| old test at 308ab48, 3 runs at rest | - | - | - | 1.51-1.67 ms |
| Node v24.24.0 (`npx -y node@24`), 1 run | 0 | 22 pass, 0 fail | - | 0.77 ms |
| quadratic mutant via `mutants.sh` (Node 22) | test exit 1 | fail 1 | 5.1 s | - |
| quadratic mutant, Node 24 | 1 | fail 1 | - | - |

- Run time: the new test is faster than the old one (about 0.55 ms against 1.6 ms). No contributor sees a cost.
- Load run 3 had one pause (9.36 ms for the whole test). The test still passed. The fastest-of-5 rule did its job.

Failure message of the quadratic mutant (Node 22, from `mutants.sh`):

```
not ok 1 - withoutFinalPeriod removes final periods and spaces in linear time
  error: 'withoutFinalPeriod is linear: 9.707 ms for 5 000 spaces, 934.309 ms for 50 000'
  location: '.../tests/validation.test.ts:587:1'
  TestContext.<anonymous> (.../tests/validation.test.ts:609:10)
```

Node 24: `AssertionError [ERR_ASSERTION]: withoutFinalPeriod is linear: 9.716 ms for 5 000 spaces, 948.561 ms for 50 000`.

`mutants.sh` end to end (quadratic): it printed the diff stat, the red result, `exit=1 wall=5.1s`, `restored lib/validation.ts`. `git status --porcelain`: empty.

`mutants.sh` with SIGINT (sent to the script's process group 2.5 s into the test run, as Ctrl-C does):

```
script exit: -2 (killed by SIGINT)
output: "== intr2 (mutation: quadratic)" and the diff stat, then nothing
git status: " M lib/validation.ts"   diff: +  return text.replace(/[.\s]+$/, "");
next run:  lib/validation.ts has local changes: commit them first, because this script restores the file
           exit 2
```

### Findings

#### UA315-1 (low) - interrupt leaves the mutant, and the next message says "commit them first"
- Confirms TLPM315-2 live. File: `docs/reviews/2026-12-23-issue180-mutants.sh:10`, `:42`, `:47`.
- Evidence: the SIGINT run above. The restore at line 47 does not run. The next run tells the user to commit.
- Real risk to a contributor: the message points at a commit, not at `git checkout -- lib/validation.ts`.
  A committed `quadratic` mutant makes `npm test` red, so it gets caught.
  A committed `slow` or `stall` mutant passes the new test by design (mutant.log: `new slow exit 0`, `new stall exit 0`).
  That path ships a 600 ms busy wait into product code with a green suite.
- Why low, not medium: it needs four steps together (re-run a dated record script, interrupt it, commit without reading the diff, pick `slow` or `stall`).
  The script is not in `npm test` or CI. Recovery is one command.
- Should the script be committed? Yes, as a record. It let me reproduce the mutant in one command.
  It is outside #180's test fix, so fix it in the follow-up, not in this PR.
- Fix-now: no.

#### UA315-2 (low) - `mutants.sh` exits 0 when the mutant test fails
- File: `docs/reviews/2026-12-23-issue180-mutants.sh:43-47`. The script stores `rc` but ends with `echo restored`.
- Evidence: the quadratic run printed `exit=1`, but the script exit was 0.
- Risk: a caller or loop that checks `$?` reads a red mutant as a pass. The user must read the printed `exit=` line.
- Fix-now: no.

#### UA315-3 (low) - the failure message gives the two times, but not the limit
- File: `tests/validation.test.ts:609-612`.
- Evidence: `9.707 ms for 5 000 spaces, 934.309 ms for 50 000`. It does not say "limit 292 ms (30 x small + 1 ms)".
- The text "is linear" reads as a statement of success on a failure line.
- Risk: small. The stack line `validation.test.ts:609` leads to the comment at lines 592-595. That comment names the cause (a regex that retries the run of spaces).
  A contributor can act: 934 / 9.7 is about 96 times for 10 times the input.
- Fix-now: no.

TLPM315-1, -3, -4: I agree. Live data adds: the real-function test takes about 0.5 ms for the whole test, against a 1 ms floor per size, so TLPM315-1 holds.
TLPM315-4: closed on my side. Node v24.24.0 runs the file green, and the quadratic mutant goes red on it.

### Interaction design (CLI and test output only; no UI changed)

| Rule | Note |
|---|---|
| Consistency | Same `node:test` output form as the other 21 tests. Same message on Node 22 and 24. |
| Shortcuts | `mutants.sh <label> <mutation>` is one command per case. Good for a frequent re-runner. |
| Informative feedback | Test: both times shown. Script: diff stat, red/green lines, wall time. Missing: the limit (UA315-3). |
| Closure | Script prints `restored lib/validation.ts` on success. On interrupt, no closure line (UA315-1). |
| Simple error handling | Unknown mutation: clear `unknown mutation X`, exit 2. Dirty file: message gives the wrong recovery (UA315-1). |
| Easy reversal | Normal run reverses itself. Interrupted run needs `git checkout -- lib/validation.ts`, and nothing says so. |
| Internal locus of control | Logs go to `$LOG` or a temp folder. User picks label and mutation. |
| Short-term memory load | Usage line at the top of the script lists all five mutations. The exit code needs the printed line (UA315-2). |
| Clarity, hierarchy, accessibility | Plain text, no color, TTY-safe. No information by color alone. |

App UI mechanics (stress-walk, checklist): not applicable. The PR changes one unit test and three record files. No screen changed.

### Problem solved

Yes. The old fixed 500 ms limit is gone. A slow or busy machine passed 3 of 3 under 8 busy loops (and 30 of 30 in the PR's own run).
The quadratic regex still fails on Node 22 and Node 24, with a message that names both times.
The test costs less time than before.

## Findings

| ID | Severity | Fix-now | Item | Tracked |
|---|---|---|---|---|
| TLPM315-1 | LOW | no | 1 ms floor, not the ratio, carries the real-function case; comment wording | follow-up issue |
| TLPM315-2 / UA315-1 | LOW | no | `mutants.sh` has no trap; SIGINT leaves the mutant; next run says "commit them first" (confirmed live) | follow-up issue (main item) |
| TLPM315-3 | LOW | no | a mutation that does not apply reports a silent pass | follow-up issue |
| TLPM315-4 | LOW | no | first tracked script; Node 24 not run by the PR (UA ran Node 24: green, mutant red) | follow-up issue |
| UA315-2 | LOW | no | `mutants.sh` exits 0 when the mutant test fails | follow-up issue |
| UA315-3 | LOW | no | failure message gives both times but not the limit | follow-up issue |
