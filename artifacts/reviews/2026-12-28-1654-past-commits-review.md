# CoursesPlanner commit review — PR #374 (`441ff14b..7c21d038`), 2026-12-28 1654

- Base: `441ff14b1d2adc77f4bacdc817621f5a901019c0` (head of the 2026-12-28 1343 review, PR #373)
- Head: `7c21d03852086ef10c6cb9d937e4d08ca38b006b` (pinned from `origin/master`)
- Earlier report: `2026-12-28-1343-past-commits-review.md` on open PR #373. It had no finding.

Scope: 2 commits (one owner commit, one merge), 1 file, +8 lines. One pass.
Method: read-only `git` and `gh api`; worktrees under `.worktrees/`. `/code-review` with the full URL of #374 (1 candidate). A `tsc` mutant in a worktree. `ocr delegate`: not run, because the range is one 8-line workflow edit that I read in full. `/simplify` and the architecture pass: not run, because the range changes one CI workflow file and no app code. `/open-code-review:review`: skipped on a cloud host. No second reviewer (no subagent tool); the forked `/code-review` run is the fresh-context pass.
Intent sources: the body of PR #374, `README.md`, issue #371.

```
 PR or push to master
        |
        v
 only docs/reviews/** or artifacts/** changed? --yes--> no CI run
        | no
        v
 CI: typecheck (tsc reads **/*.ts), test, build
```

## Verdict

Ship. Highest severity: Low. PR #374 does what its body says. One latent gap has a fix in PR #375.

## Findings

### CP1654-1 LOW (CONFIRMED, `/code-review`) — `tsc` reads the folders that CI now skips
- `.github/workflows/ci.yml:6`, `tsconfig.json:20`
- Failure: a PR adds `artifacts/<x>/walk.ts` with a type error and nothing else. CI does not run on the PR or on the push to `master`. The next code PR runs `npm run typecheck`, which reads that file through `**/*.ts`, and fails for a reason it did not cause.
- Evidence: a mutant `artifacts/mutant-1228b/walk.ts` made `npm run typecheck` exit 2 at the head. After the fix it exits 0. No tracked `.ts` file is in those folders today (only `.mts`, `.cjs`, `.mjs`, `.sh`), so the fix removes nothing from the typecheck.
- Status: fixed. Fixed in PR #375.

### Candidates that are rejected or covered

| Candidate | Result |
|---|---|
| A review PR still runs CI, because its journal fragment is in `docs/journal/entries/` | Not a defect: PR #374 names only `docs/reviews/` and `artifacts/`, and the repo is public, so minutes are free. |
| Tests read files in `docs/` that CI now skips | Rejected: `git grep` finds only comments that name `docs/reviews/` and `artifacts/` paths in `tests/`. Tests read `docs/security/`, which is not skipped. |
| The PR body says "This repo is public, so its minutes are free" | True (`gh api repos/johnyuencm/CoursesPlanner` gives `public`). It agrees with issue #371. Related: issue 371 stays open; this range does not change the merge records it names. |

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|---|---|---|---|
| 1 | Intent | diff | none | The #374 claim "CI does not start for a change only in `docs/reviews/` or `artifacts/`": met. "All other changes run CI as before": met. |
| 2 | Authority | read | none | Triggers, `permissions: contents: read`, pinned actions: not changed. |
| 3 | Dependents | read | CP1654-1 | `tsconfig.json` include, `package.json` scripts, `tests/` reads, `README.md`, `docs/deploy.md`. |
| 4 | Weakened proof | diff | CP1654-1 | Which checked files the ignored paths hold: `.ts` files there are typechecked. |
| 5 | One-way doors | diff | none | Triggers only. |
| 6 | Order and repetition | read | none | Concurrency group not changed. |
| 7 | Boundaries | read | none | No secret or new context value. |
| 8 | Assumptions about input | read | none | A mixed PR (code plus records) still runs CI: GitHub skips only when every path matches. |
| 9 | Weight added | diff | none | 8 lines. |
| 10 | Worth copying | diff | — | Omitted. |

## Checks that passed

- Merge tree — PASS (CONFIRMED): `git diff --exit-code 9187a59 7c21d038` exits 0.
- CI at `7c21d038` — PASS (CONFIRMED): check run "Typecheck, test, and build" is `success`.

## Verification

- Fix branch (PR #375): `npm ci` 0; `npm run typecheck` 0; `npm test` 0 (621 pass); `npm run build` 0.
- `tsc` mutant: exit 2 at the head, exit 0 with the fix.
- Independent reviewer: not dispatched (no subagent tool). The forked `/code-review` gave 1 candidate; I kept it.

## Not checked

- A live run of the new `paths-ignore` on a records-only PR. Settle it: open a records-only PR and read its check runs.
