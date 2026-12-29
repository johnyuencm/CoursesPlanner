# CoursesPlanner commit review — merge run 2026-12-28 2052 (`7c21d038..3c95af4d`), 2026-12-29 0131

- Base: `7c21d03852086ef10c6cb9d937e4d08ca38b006b` (head of the 2026-12-28 1654 review)
- Head: `3c95af4d3ba5e6700850232f2e5b85d13d5b581c` (pinned from `origin/master`)
- Earlier report: [2026-12-28-1654-past-commits-review.md](2026-12-28-1654-past-commits-review.md). Its one finding CP1654-1 had a fix in PR #375.

Scope: 7 commits (1 fix commit, 2 review-record commits, 3 merges, 1 merge-run records commit), 11 files, +192 −1 lines. One pass, because the range is small.
Method: read-only `git` and `gh api`; detached worktree under `.worktrees/`. `ocr delegate preview` and `ocr delegate rule` (1 reviewable file: `tsconfig.json`). `/code-review` with the URL of PR #375. `/simplify`: not run, because the range adds one config line and no app code. Architecture pass: not run, no arch candidate in range. `/open-code-review:review`: skipped on a cloud host. No second subagent; the forked `/code-review` run is the fresh-context pass.
Intent sources: commit `d0b99dc` message, bodies of PR #373, #375, #376, the 1654 report, issue #371.

## Verdict

Ship. Highest severity: LOW. The tsconfig change is correct. The merge-run record repeats a false CI claim that issue #371 already tracks.

## Findings

### CP1229-1 LOW (CONFIRMED, first pass) — merge-run record says CI does not start, but CI ran
- `artifacts/reviews/2026-12-28-2052-merge-open-prs.md` line "GitHub Actions jobs do not start (billing)."
- Failure: a reader trusts the record and skips the CI result. `gh api .../commits/<sha>/check-runs` gives "Typecheck, test, and build" = success at `d0b99dc4` and at `3c95af4d`.
- Covered by #371. New evidence added as a comment on #371.

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | none | CP1654-1 fix: `exclude` now holds `docs/reviews` and `artifacts`, same as the CI `paths-ignore` list. Met. |
| 2 | Authority | read | none | Config-only change; no guard changed. |
| 3 | Dependents | read | none | `git grep` of `artifacts/` and `docs/reviews` in `.ts`/`.tsx` outside those folders: comments only, no import. No tracked `.ts` file in the two folders, so typecheck coverage did not drop. |
| 4 | Weakened proof | diff | none | Excluded folders are the folders CI skips. Mutant: type error in `lib/*.ts` gives tsc exit 2; in `artifacts/*.ts` exit 0, as intended. |
| 5 | One-way doors | diff | none | One config line; revert is one commit. |
| 6 | Order and repetition | read | none | Merges ran in the recorded order; `git show --remerge-diff` is empty for all 3 merges. |
| 7 | Boundaries | read | none | No secret or private path in added lines. |
| 8 | Assumptions about input | read | none | `include` matches `.ts` and `.tsx` only. The two `.mts` files in `docs/reviews/` were never type-checked, before or after this range (not a range finding). |
| 9 | Weight added | diff | none | One line. |
| 10 | Worth copying | diff | — | Omitted. |

## Records-only check (PR #373, #376, commit `3c95af4`)

| Claim | Result |
|-------|--------|
| PR #375, #373, #376 merged at `34e6349`, `ff2032b`, `fd2525f` | PASS: `gh api pulls/<n>` gives merged=true and these merge commits. |
| Pinned heads `d0b99dc4`, `8bcad005`, `3c3d7bb4` | PASS: equal to each PR head SHA. |
| Each merge tree equals its PR head change | PASS: `git diff <merge-base> <pr-head>` equals `git diff <merge>^1 <merge>` for all 3. |
| "The merges had no conflict" | PASS: remerge-diff empty. |
| PR #373 merge base `441ff14b` | PASS. |
| 621 tests pass; typecheck, build exit 0 | PASS: reproduced (see Verification). |
| Mutant claim for PR #375 | PASS: reproduced. |
| "GitHub Actions jobs do not start (billing)" | FAIL: CP1229-1. |
| Closing keywords in PR bodies and commit messages | PASS: none. No issue closed since 2026-12-28. |
| Links are committed paths | PASS: no `/tmp` path and no branch URL in the two reports. |

## Verification

- `npm ci`: exit 0.
- `npm run typecheck`: exit 0.
- `npm test`: exit 0 (621 tests, 621 pass, 0 fail).
- `npm run build`: exit 0.
- Mutant `artifacts/probe-1229.ts` with a type error: `npx tsc --noEmit` exit 0. Same file in `lib/`: exit 2.
- `ocr delegate preview`: exit 0. `ocr delegate rule`: exit 0 (JSON key spelling rule; no issue).
- Continuous integration at `3c95af4d`: "Typecheck, test, and build" = success.
- `/code-review` on PR #375: no finding.

## Not checked

- `.mts` files under `docs/reviews/` are outside `include`. This predates the range; no action in this run.
