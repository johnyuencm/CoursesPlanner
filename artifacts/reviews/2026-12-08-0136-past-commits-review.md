# CoursesPlanner commit review: merges of 2026-12-07 (`51e3174b..a5759d90`), 2026-12-08

- Base: `51e3174b98245a73be6dcb00345ecccc8b10d9c6` (head of the previous review, [`2026-12-07-0136-past-commits-review.md`](2026-12-07-0136-past-commits-review.md), PR #184).
- Head: `a5759d905223d647b573e6256d9c9908ed78b395` (`origin/master`).

Scope: 22 commits, 40 files, 1156 lines added and 71 removed. Code: 10 files (4 source, 4 test, 2 other), about 270 changed lines. The rest is records and docs. The range fits one pass (read budget 50 commits or 3000 lines). I read each merge as its own part:

| Merge | PR | Kind |
|-------|----|------|
| `e37ce7e` | #183 review fixes of 2026-12-07 0136 (`e53737f..543d18f`, 5 commits), this routine's own PR | code, tests, records |
| `79a7dda` | #181 weekly tidy (`2988285`, `7a9fd27`) | docs |
| `1f82683` | #184 review record (`cfe79f5`, `402da76`) | docs |
| `be32359` | merge-run 12:30 records (direct commit) | docs |
| `355f88a` | #187 fix for #155 (`f7010cb..add08e7`, 5 commits) | code, tests, records |
| `f14341b`, `a5759d9` | merge-run 21:00 records and journal index (direct commits) | docs |

Method:
- Clone: `git fetch --depth=1000 origin master` passed with no repair.
- OCR delegation: `ocr delegate preview --format json --from 51e3174b --to a5759d90 -b "CoursesPlanner — see its AGENTS.md"` exit 0: 40 files, 7 reviewable, 33 excluded. `ocr delegate rule <10 code and test paths>` exit 0: 1 rule group (system `**/*.{ts,js,tsx,jsx,mjs,cjs,mts,cts}`), 56 lines.
- Line-level pass: `/code-review` at medium, one run per code PR, on the explicit diff: `51e3174b..543d18f` for #183, `be32359d..add08e7` for #187. #181 and #184 change docs only; I read them against the code. Passed over: `/open-code-review:review` (skill not available in this host). `ocr review`: not run: no LLM endpoint (failed in every earlier run).
- `/simplify`: one pass in a throwaway worktree, `git worktree add --detach` at the head, then `git reset --soft 51e3174b` (exit 0, not refused). No Agent tool, so it ran as a single pass, not the 4-agent fan-out. Its raw diff was not committed. One cleanup went into the fix PR (S1).
- Architecture pass: `finish-architecture.md` unattended (the mattpocock skill is absent). Page: [`artifacts/architecture-2026-12-08-0136-past-commits.html`](../architecture-2026-12-08-0136-past-commits.html).
- Worktrees: `.worktrees/head-a5759d9` (checks), `.worktrees/simplify-0136`, `.worktrees/fix-0136`, `.worktrees/review-0136`. All removed at the end.
- No command was refused by the permission check in this run.

Intent sources: commit messages and PR bodies of #181, #183, #184, #187; the records `artifacts/review-pr-183-*.md`, `artifacts/review-pr-187-*.md`, `artifacts/review-combined-final-heads-2026-12-07-1852.md`; issues #155, #182, #185, #186, #188; the repo `AGENTS.md`; `docs/deploy.md`.

## Verdict

Ship. The highest severity is LOW. PR #190 fixes the three findings and one cleanup. The merged fixes do what they claim. #183 closed R1 to R3 of the last review. #187 closed #155: the operator view now tells a lost list from a queued one, as the app does.

Architecture Top: the add notice gives text and tone as one value (candidate 1). Strength: Worth exploring. It changes student copy, so the owner decides. **Issue #185** (comment added). The last Top (one reader for `data/published.json`, issue #182) is in flight in the open PR #189.

```mermaid
flowchart LR
  B["51e3174 (base)"] --> P183["#183 fixes R1-R3"] --> P181["#181 tidy"] --> P184["#184 record"] --> P187["#187 fix #155"] --> H["a5759d9 (head)"]
  P183 -. F1, F2 .-> F["PR #190"]
  P187 -. F3 .-> F
```

## Findings

Origin: `/code-review` and `/simplify` name the host command that gave the candidate. No independent subagent was available (see Verification).

### F1 LOW (CONFIRMED, /code-review #183): the #147 clip guard misses a keyword in another case
- `tests/planner-page.test.ts:343` (from #183 `7370c17`).
- Failure: CSS keywords ignore case, so `overflow-x: Clip` clips a box. The mutant `.app-shell { overflow-x: Clip; }` in `app/globals.css` passed the guard at head. The phone layout shift of #147 can come back with a green test.
- **Fixed in PR #190** (`a1738ca`). The guard reads each overflow declaration and looks for a whole `clip` keyword in any case.

### F2 LOW (CONFIRMED, /code-review #183): the #147 clip guard fails on a value that does not clip
- `tests/planner-page.test.ts:343` (from #183 `7370c17`).
- Failure: `\bclip\b` matches the word inside a name. The mutant `.app-shell { overflow: var(--clip-mode); }` failed the guard at head, but nothing clips.
- **Fixed in PR #190** (`a1738ca`). The new guard passes at the fix head. It fails on 8 mutants: `overflow-x: Clip`, `OVERFLOW:CLIP`, `overflow: visible clip`, `overflow: clip visible`, `overflow-inline: clip`, `overflow-y: clip !important`, `body { overflow-x: clip; }`, and a rule inside `@media`. It passes on `var(--clip-mode)` and `text-overflow: clip`.

### F3 nit (CONFIRMED, /code-review #187): a test name says the opposite of what it checks
- `tests/snapshot-manifest.test.ts:278` (from #187 `f7010cb`).
- Failure: the name says "the CLI and readers still work when a snapshot folder is deleted". The test now expects `--list-programs` to fail with "Program list is missing". A failure would point the reader at the wrong behaviour.
- **Fixed in PR #190** (`5ed0b81`): "the CLI and readers treat a deleted snapshot folder as missing, not as a module error".

### S1 cleanup (CONFIRMED, /simplify)
- `tests/snapshot-manifest.test.ts:172` (from #187). One assertion put a single answer in an array to map it.
- **Fixed in PR #190** (`5ed0b81`). It reads the two fields directly. 14 of 14 tests in the file pass.

### Already tracked, with the issue

| Claim | Source | Issue |
|-------|--------|-------|
| The add notice of several courses does not name the blocked course | /code-review #183 | #185 U1 |
| A "Prerequisite not met" notice uses the success toast style | /code-review #183 | #185 U2 |
| The `courseAddedNotice` comment has no subject ("after `added` go") | /code-review #183 | #185 U3 |
| One lost list fails the whole `--list-universities` and `GET /universities` | first read of #187 | #186 C3, open PR #189 |
| "Completed discovery is missing its program directory" names no university | first read of #187 | #188 UA L1 |

### Deferred, with the reason

| ID | Source | Claim | Reason |
|----|--------|-------|--------|
| D1 | /code-review #187 | A broken `.roadmap-crawl-status.json` hides the lost-list answer in the operator view | The status file is read first, before the range too. Its error names the file, so the operator fixes a real fault first. Low reach. |
| D2 | /code-review #183 | `artifacts/review-pr-183-d8b3178-user_advocate.md` names two screenshots that are not in the repo | The record says "uncommitted, in the worktree". That worktree is gone, so the files cannot be committed now. Seats must commit screenshots or not name them. |
| D3 | /simplify | `isPublished` reads `data/published.json` again for each university | Older than the range. Part of #182; open PR #189 adds one reader. |

### Rejected, with the evidence

| Claim | Evidence |
|-------|----------|
| The add notice can report an issue of the same course in another term | Rejected in the last review too. `appendCoursesToSemester` refuses a course already in the plan ("... is already recorded in your plan or history."), so the course cannot be in two terms. |
| A broken `data/published.json` now breaks the operator view for a queued university (#187) | Parity with the app was the intent of #155. `/api/roadmaps` gives the same 503 for the same file, and the build fails. The operator error names the file: `data/published.json: ...`. |
| The operator view says "Program list is missing" after a #117 reset of a published university | The tracked `programs.json` of a published university is truly missing until the next crawl. The app gives the same answer. The crawler keeps `readPrograms`, so the crawl still runs (`tests/roadmaps.test.ts:387`). The message names the file. |
| #187 broke the `AGENTS.md` rule to verify on the production runtime | #187 adds only `export` to `readServedPrograms` and changes a comment in `lib/snapshot-assets.ts`. I ran `npm run build` and `npm start` at head: `GET /api/roadmaps` and `GET /api/roadmaps?university=northeastern` answered 200 on wrangler dev. |
| `artifacts/review-combined-final-heads-2026-12-07-1852.md` gives no final head SHA | The row says the final head is the records commit and "the next commit reverts it". The merge `355f88a` names `add08e7` as its second parent. The record is accurate. |

## Tracked items

Changes since 2026-12-07:

| Item | State at head | Change |
|------|---------------|--------|
| #182 (one reader for `data/published.json`) | open, `needs-triage` | Cross-referenced by #184 on 2026-12-07. Open PR #189 builds it (#186 C4). I added a comment that links #189. |
| #177 (Map-tier Save notice) | open, `needs-triage` | No change. `components/pathways-workspace.tsx` is not in the range. |
| #178 (failed refresh drops the tab cache) | open, `needs-triage` | No change. No refresh code is in the range. |
| #180 (500 ms limit can flake) | open | No change. `lib/validation.ts` changed only `courseRequirementIssue`. |
| #155 | closed by #187 | Done. Its tests pass at head. |
| #185, #186, #188 | open | New on 2026-12-07 from the #183 and #187 panels. #189 is an open PR for #186. |

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | Met | #183 R1 to R3, #187 #155 items, #181 doc claims (5 published keys, `worker.ts` 308 one hop, vinext 1.4.7 pin) |
| 2 | Authority | read | None | No route, guard or permission changed. `validId` and `findUniversity` still run first |
| 3 | Dependents | read | None new | `readServedPrograms` (now exported, 5 callers), `courseRequirementIssue` (2 callers: `planner-board.tsx:102`, `app-provider.tsx:168`), the removed `PUBLISHED_FILE` re-export (no importer) |
| 4 | Weakened proof | diff | F1, F2, F3 | 403 to 407 tests. #187 changed one assertion (`--list-programs` now rejects) and named it in its PR. The clip guard missed case and over-matched |
| 5 | One-way doors | diff | None | No migration, data delete or deploy |
| 6 | Order and repetition | read | D1 | `readState` reads the status file before the list. The asset fetch keeps no failed result (`tests/snapshot-assets.test.ts`) |
| 7 | Boundaries | read | None | The 404 body stays "The program list (programs.json) is missing."; only logs and the CLI name the path |
| 8 | Assumptions about input | read | F1, F2 | CSS keyword case and names inside values |
| 9 | Weight added | diff | S1 | The array-map assertion |
| 10 | Worth copying | diff | See below | |

## Worth copying

1. `tests/snapshot-assets.test.ts`: a fake `cloudflare:workers` module through `module.register` tests the Worker asset guard in Node.
2. `catalog-service/roadmaps.ts` `readState(..., read = readPrograms)`: the crawler and the operator view share the state read and keep their own missing-list rule.

## Verification

- `ocr delegate preview ...`: exit 0 (40 files, 7 reviewable). `ocr delegate rule ...`: exit 0. `ocr review`: not run (no LLM endpoint).
- Head `a5759d9`, Node v22.23.4: `npm ci` exit 0; `npm run typecheck` exit 0; `npm test` exit 0 (407 pass, 0 fail); `npm run build` exit 0. `npm start` (wrangler dev): `GET /api/roadmaps` 200. The repo has no lint or format script.
- Continuous integration at `a5759d9`: check run "Typecheck, test, and build" completed, success.
- Fix branch `claude/review-fixes-2026-12-08-0136` at `5ed0b81`: typecheck exit 0; `npm test` exit 0 (407 pass, 0 fail); build exit 0; `git diff --check origin/master` exit 0.
- Independent reviewer: not available. This host has no Agent tool. In its place, each kept finding has a reproduction: F1 and F2 a mutant on `app/globals.css` against the old and the new guard, F3 the test body, S1 the test run. Each rejected claim has its evidence line above. This substitution is weaker than a fresh-context reviewer.

## Not checked

- A browser walk of the add notice: no browser in this session. The #183 user_advocate record walked it on `next dev`.
- The catalog service as a running process: covered only by `handleCatalogRequest` tests.
- Live Worker behaviour after a deploy.
