# CoursesPlanner commit review: merges of 2026-12-09 (`400545a7..7089df07`), 2026-12-10

- Base: `400545a7d555044cc225b3b7398a67040d325544` (head of the previous review, [`2026-12-09-0136-past-commits-review.md`](2026-12-09-0136-past-commits-review.md)).
- Head: `7089df07b08f1ebfcece3cd61cde33ee1e7e8ab0` (`origin/master`).

Scope: 4 first-parent commits (10 commits in all), 16 files, 485 lines added and 13 removed. Code: 7 files (3 source, 4 test), about 200 changed lines. The rest is records and docs. The range fits one pass (read budget 50 commits or 3000 lines). I read each merge as its own part:

| Merge | PR | Kind |
|-------|----|------|
| `f238f70` | #192 review fixes of 2026-12-09 0136 (`400545a7..73f6a523`, 4 commits), this routine's own PR | code, tests |
| `7697b6b` | #193 architecture Top of 2026-12-09 0136 (`73f6a523..23ecb011`, 1 commit), this routine's own PR | tests |
| `0f17d52` | #194 review record of 2026-12-09 0136 (`0c3dcdcb`), this routine's own PR | docs, HTML page |
| `7089df0` | merge-run 21:00 records and journal index (direct commit) | docs |

Method:
- Clone: `git fetch --depth=1000 origin master` passed with no repair.
- OCR delegation: `ocr delegate preview --format json --from 400545a7 --to 7089df07 -b "CoursesPlanner — see its AGENTS.md"` exit 0: 16 files, 5 reviewable, 11 excluded. `ocr delegate rule <7 code and test paths>` exit 0: 1 rule group (system `**/*.{ts,js,tsx,jsx,mjs,cjs,mts,cts}`), 53 lines.
- Line-level pass: `/code-review` at medium, one run per code PR, on an explicit diff: `400545a7..73f6a523` for #192 and `73f6a523..23ecb011` for #193 (the merge base). My first range string for #192 had a wrong full head id. The pass saw it and used the real head `73f6a523`. #194 changes docs only. I read it against the code.
- Passed over: `/open-code-review:review`: skipped on a cloud host. `ocr review`: not run (run addendum).
- `/simplify`: one pass in a throwaway worktree. `git worktree add --detach` at the head, then `git reset --soft 400545a7` (exit 0, not refused). No Agent tool, so it ran as a single pass, not the 4-agent fan-out. It made no change. Its one note is D2 of the last run (still deferred).
- Architecture pass: `finish-architecture.md` unattended (the mattpocock skill is absent). Page: [`artifacts/architecture-2026-12-10-0136-past-commits.html`](../architecture-2026-12-10-0136-past-commits.html).
- Worktrees: `.worktrees/head-7089df0` (checks), `.worktrees/simplify-0136`, `.worktrees/fix-0136`, `.worktrees/arch-0136` (trial, removed with no commit), `.worktrees/review-0136`. All removed at the end.
- No command was refused by the permission check in this run.

Intent sources: commit messages and PR bodies of #192, #193, #194; the records `artifacts/review-pr-192-73f6a523.md`, `artifacts/review-pr-193-23ecb011.md`, `artifacts/review-pr-194-0c3dcdcb.md`; the previous review F1 to F5 and S1; the repo `AGENTS.md`.

## Verdict

Ship. The highest severity is LOW. PR #192 and PR #193 do what they claim. The route keeps no list with an "error" entry, one helper holds the program-list check, and the clip finder has its own mutant table. But the clip finder still had gaps, and one test did not prove the memo. **PR #195** fixes seven findings.

Architecture Top: read the #147 guard CSS with a real parser (`postcss`). Strength: Strong. Not built: it needs a new direct devDependency. **Issue #196** (`needs-triage`).

```mermaid
flowchart LR
  B["400545a (base)"] --> P192["#192 fixes F1-F5, S1"] --> P193["#193 clip finder + table"] --> P194["#194 record"] --> H["7089df0 (head)"]
  P192 -. R1, R2 .-> F["PR #195"]
  P193 -. N1-N5 .-> F
  P193 -. parser gaps, 3 reviews .-> I["Issue #196 (arch Top)"]
```

## Findings

Origin names the host command that gave the candidate. Each kept finding has a probe or a mutant (see Verification).

### N1 LOW (CONFIRMED, /code-review #192 and #193): the clip finder gives a raw nested selector
- `tests/css-clips.ts:28` (from #192 `df24425`, moved by #193).
- Failure: `.app-shell { & main { overflow-x: clip; } }` gave `["& main"]`. `.app-shell { @media (max-width: 640px) { overflow-x: clip; } }` gave `["@media (max-width: 640px)"]`. `frame.is()` then threw "Empty sub-selector" or "Unmatched selector: )". The #147 test fails with a parse error, not with a named clip. A nested clip on another box also fails the test.
- **Fixed in PR #195** (`eb412e4`). Each nested selector is resolved against its parent (`&`, or a descendant). A group rule keeps the parent selector. `@keyframes` is skipped. With the fixed finder, that `globals.css` line fails the #147 test with "no box around the page text clips overflow".

### N2 LOW, older than #193 (CONFIRMED, /code-review #193): `:not()` inside `:is()` splits the list
- `tests/css-clips.ts:28`.
- Failure: `/,(?![^()]*\))/` splits `:is(.nothing, :not(.board), main)` into `:is(.nothing` and `:not(.board), main)`. `frame.is()` throws "Missing closing parenthesis in :is".
- **Fixed in PR #195** (`eb412e4`). A depth counter splits on top-level commas only, also outside strings.

### N3 LOW, older than #193 (CONFIRMED, /code-review #192 and #193): `classClips` misses Tailwind forms
- `tests/css-clips.ts:37`.
- Failure: `!overflow-x-clip`, `overflow-x-clip!`, `min-[640px]:overflow-x-clip`, `max-[860px]:overflow-clip`, `[&>main]:overflow-clip` and `[overflow-x:clip]` each gave false. A box around the page text with one of them clips and the guard passes.
- **Fixed in PR #195** (`eb412e4`). The finder removes variants and the important mark, and reads an arbitrary property with `styleClips`.

### N4 nit (CONFIRMED, /code-review #193): `styleClips` reads comments as values
- `tests/css-clips.ts:41`.
- Failure: `overflow:clip/*x*/` gave false.
- **Fixed in PR #195** (`eb412e4`). Comments are removed first.

### N5 nit (PLAUSIBLE, /code-review #192): a brace in a string moves the brace stack
- `tests/css-clips.ts:22`.
- Failure: `content: "{"` pushes one more entry. At head the innermost selector stays right (probe), so no result changed. With the N1 join, the extra entry gives a wrong parent.
- **Fixed in PR #195** (`eb412e4`). Braces and semicolons inside strings are removed before the split.

### R1 LOW (CONFIRMED, /code-review #192): no test proves that a good list is kept
- `tests/snapshot-manifest.test.ts:152` (from #192 `8f69246`), for `app/api/roadmaps/route.ts:75`.
- Failure: the mutant `remember(null, ...)` passed all 412 tests at head. Then each production list request reads and serializes every university again. The route memo exists to stop that (Workers CPU limit).
- **Fixed in PR #195** (`a4c92aa`). The test removes `programs.json` again after the restore and expects the kept good list. The mutant fails with "production serves the kept good list".

### R2 nit (PLAUSIBLE, /code-review #192): the test filters on a different field than the route
- `tests/snapshot-manifest.test.ts:166`.
- Failure: the route decides on `discoveryStatus === "error"`. The test filtered on `status === "error"`, which `summarize` also sets when only some programs failed. The test can then fail on a correct route.
- **Fixed in PR #195** (`a4c92aa`). This changes one assertion of #192; the PR says so.

### Arch Top (architecture pass): the clip reader is a hand-written tokenizer
- `tests/css-clips.ts`. Three reviews in a row found new gaps in its text-reading part.
- **Issue #196.** Reason: a real parser (`postcss`) needs a direct devDependency. A trial `npm install --save-dev --save-exact postcss@8.5.34` changed 93 lockfile entries, mostly `dev` and `libc` flags. That is an owner decision.

### Already tracked, with the issue

| Claim | Source | Issue |
|-------|--------|-------|
| One reader for `data/published.json` | earlier review | #182: done by #189. The last run commented to recommend closing it. No change. |
| The add notice of several courses does not name the blocked course | earlier review | #185 (no change) |
| Operator text and test lows after #155 | earlier review | #188 (no change) |

### Deferred, with the reason

| ID | Source | Claim | Reason |
|----|--------|-------|--------|
| R3 | /code-review #192 | The new test leaves a kept "/" body in `productionBodies` after it deletes its folder | No later test in that file runs in production. `node --test` runs each file in its own process. The memo key holds no folder (architecture candidate 3). |
| D2 | /simplify, last run | The route and the selector each test `discoveryStatus === "error"` | Speculative: two callers. No change. |

### Rejected, with the evidence

| Claim | Evidence |
|-------|----------|
| While a list is lost, each request reads and logs again; keep the failed body for 30 s | That is the recorded intent of F1 in #192: "the retry must read the files again". A lost file is a fault that must log. On the Worker, `data/published.json` does not ship, so no "error" entry comes from that path. |
| The finder gives a wrong selector for `content: "}"` or a `url()` with `;` at head | Probe at head: `main` was still found for each case. N5 is kept only for the fixed finder. |

## Tracked items

| Item | State at head | Change |
|------|---------------|--------|
| #193 | open on GitHub, but its head `23ecb011` is an ancestor of `origin/master` (merged in `7697b6b`) | None. The owner can close it. |
| #176, #171, #167, #157 | open on GitHub, but each head is an ancestor of `origin/master` | None. |
| #182, #185, #188 | open | No change. |
| #196 | new, `needs-triage` | Architecture Top. |

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | Met | #192 claims F1 to F5 and S1, #193 claims one finder and a mutant table, #194 record. Each claim has its test at head |
| 2 | Authority | read | None | No route guard or permission changed. `SAFE_ID` still runs first |
| 3 | Dependents | read | R1 | `isProgramListError` (3 callers: `roadmapReadAnswer`, `listRoadmapUniversities`, `buildSnapshotAssets`), `remember` (3 callers), `clippedSelectors`, `classClips`, `styleClips` (1 test each) |
| 4 | Weakened proof | diff | R1, R2 | 409 to 412 tests at head. No test removed. The memo mutant passed |
| 5 | One-way doors | diff | None | No migration, data delete or deploy |
| 6 | Order and repetition | read | R3 | The memo keeps the first good answer per process. The test leaves one kept body |
| 7 | Boundaries | read | None | The "error" reason stays the short public text. Only logs name the path |
| 8 | Assumptions about input | read | N1 to N5 | Nested CSS, nested at-rules, selector lists with parentheses and strings, Tailwind variants, style comments |
| 9 | Weight added | diff | Arch Top | The finder grows into a CSS tokenizer. See issue #196 |
| 10 | Worth copying | diff | See below | |

## Worth copying

1. `tests/css-clips.test.ts`: each mutant that a review used is a row of a table, so a rewrite cannot lose it. This review added 11 CSS rows and 13 class or style values to it.
2. `app/api/roadmaps/route.ts:74`: the caller decides what the memo keeps, with the reason in one comment line.

## Verification

- `ocr delegate preview ...`: exit 0 (16 files, 5 reviewable). `ocr delegate rule ...`: exit 0.
- Head `7089df0`, Node v22.23.4: `npm ci` exit 0; `npm run typecheck` exit 0; `npm test` exit 0 (412 pass, 0 fail); `npm run build` exit 0. The repo has no lint or format script.
- Continuous integration at `7089df0`: check run "Typecheck, test, and build" completed, success.
- Fix branch `claude/review-fixes-2026-12-10-0136` at `a4c92aa`: `npm ci` exit 0; typecheck exit 0; `npm test` exit 0 (412 pass, 0 fail); build exit 0; `git diff --check origin/master` exit 0. The new rows failed before the fix (2 of 2 tests in `tests/css-clips.test.ts`). Each of 8 sed mutants of the fix fails the table. `npm start` (wrangler dev) not run: the fix changes test files only.
- Overlap: `git merge-tree --write-tree` of the fix branch with the heads of #193, #176, #171, #167 and #157 exits 0 for each.
- Independent reviewer: not available. This host has no Agent tool. In its place, the two line-level passes ran in forked contexts, and each kept finding has a probe or a mutant. The probe ran `clippedSelectors`, `classClips` and `styleClips` at head with cheerio `frame.is()`. Each rejected claim has its evidence line above. This substitution is weaker than a fresh-context reviewer.

## Not checked

- A browser walk. The range changes the route memo and test files only.
- R1 on a real Node production server. The test runs the route with `NODE_ENV=production` in-process.
- The `postcss` rewrite of issue #196. It was not built.
- Live Worker behaviour after a deploy.
