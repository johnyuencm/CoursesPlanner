# CoursesPlanner commit review: merges of 2026-12-08 (`a5759d90..400545a7`), 2026-12-09

- Base: `a5759d905223d647b573e6256d9c9908ed78b395` (head of the previous review, [`2026-12-08-0136-past-commits-review.md`](2026-12-08-0136-past-commits-review.md)).
- Head: `400545a7d555044cc225b3b7398a67040d325544` (`origin/master`).

Scope: 12 commits, 19 files, 714 lines added and 30 removed. Code: 7 files (3 source, 3 test, 1 page), about 230 changed lines. The rest is records and docs. The range fits one pass (read budget 50 commits or 3000 lines). I read each merge as its own part:

| Merge | PR | Kind |
|-------|----|------|
| `e825e3b` | #189 fix for #186 (`29a642f..334b94d`, 5 commits) | code, tests, docs, records |
| `5888184` | #190 review fixes of 2026-12-08 0136 (`a1738ca`, `5ed0b81`), this routine's own PR | tests |
| `5a9e28e` | #191 review record of 2026-12-08 0136 (`25c0067`), this routine's own PR | docs, HTML page |
| `400545a` | merge-run 21:00 records and journal index (direct commit) | docs |

Method:
- Clone: `git fetch --depth=1000 origin master` passed with no repair.
- OCR delegation: `ocr delegate preview --format json --from a5759d90 --to 400545a7 -b "CoursesPlanner — see its AGENTS.md"` exit 0: 19 files, 4 reviewable, 15 excluded. `ocr delegate rule <6 code and test paths>` exit 0: 1 rule group (system `**/*.{ts,js,tsx,jsx,mjs,cjs,mts,cts}`), 52 lines.
- Line-level pass: `/code-review` at medium, one run per code PR, on an explicit diff: `a5759d90..334b94d5` for #189, and `e825e3bf..5ed0b819` for #190. The #190 range was wrong: its base must be `a5759d90`, the merge base. The run saw this and reported the effects as range errors (rejected below). Its one real finding (F3) is in the two #190 commits. #191 changes docs only; I read it against the code.
- Passed over: `/open-code-review:review`: skipped on a cloud host (run addendum). `ocr review`: not run (run addendum).
- `/simplify`: one pass in a throwaway worktree. `git worktree add --detach` at the head, then `git reset --soft a5759d90` (exit 0, not refused). No Agent tool, so it ran as a single pass, not the 4-agent fan-out. Its raw diff was not committed. One cleanup went into the fix PR (S1).
- Architecture pass: `finish-architecture.md` unattended (the mattpocock skill is absent). Page: [`artifacts/architecture-2026-12-09-0136-past-commits.html`](../architecture-2026-12-09-0136-past-commits.html).
- Worktrees: `.worktrees/head-400545a` (checks), `.worktrees/simplify-0136`, `.worktrees/fix-0136`, `.worktrees/arch-0136`, `.worktrees/review-0136`. All removed at the end.
- No command was refused by the permission check in this run.

Intent sources: commit messages and PR bodies of #189, #190, #191; the records `artifacts/review-pr-189-*.md`, `artifacts/review-pr-190-5ed0b819.md`, `artifacts/review-pr-191-25c00675.md`; issues #182, #186, #188; the repo `AGENTS.md`; `docs/deploy.md`, "Published snapshots".

## Verdict

Ship. The highest severity is LOW. PR #192 fixes five findings and one cleanup. The merged fixes do what they claim. #189 closed #186: one lost list no longer hides every university, and the app and the build read `data/published.json` with one reader.

Architecture Top: one clip finder with a mutant table for the #147 guard. Strength: Strong. **PR #193**, stacked on #192.

```mermaid
flowchart LR
  B["a5759d9 (base)"] --> P189["#189 fix #186"] --> P190["#190 fixes F1-F3"] --> P191["#191 record"] --> H["400545a (head)"]
  P189 -. F1, F2 .-> F["PR #192"]
  P190 -. F3 .-> F
  F --> A["PR #193 (arch, stacked)"]
```

## Findings

Origin names the host command that gave the candidate. No independent subagent was available (see Verification).

### F1 LOW (CONFIRMED, /code-review #189): production keeps a university list with an "error" entry
- `app/api/roadmaps/route.ts:72` with `lib/roadmap-reader.ts:205` (from #189 `29a642f`).
- Failure: before #189, a lost `programs.json` made the list throw, so the route kept no body. Now the list answers 200 with an "error" entry, and `remember` keeps that body for the process. In production on Node, a restored file does not show until a restart. "Retry loading universities" gets the kept body. The route comment says that "only successful reads of real ids are kept".
- Reach: on the Worker, `data/published.json` does not ship, so the app never gives "missing-programs" there. The fault reaches `NODE_ENV=production` on Node only.
- **Fixed in PR #192** (`8f69246`). The route keeps no list that has an "error" entry. The new test fails at head and on the sed mutant back to `remember(memoKey, ...)`.

### F2 nit (CONFIRMED, /code-review #189): a test expects a fixed count of 40 universities
- `tests/snapshot-manifest.test.ts:127` (from #189).
- Failure: a new university in `catalog-service/universities.json` fails the #186 test with `41 !== 40`, though #186 did not change.
- **Fixed in PR #192** (`a7f2a8a`). The test expects every registry id, in order. It fails on a mutant that reverses the list.

### F3 LOW (CONFIRMED, /code-review #190): the #147 clip guard misses a rule with a nested rule
- `tests/planner-page.test.ts:345` (from #190 `a1738ca`).
- Failure: the new pattern `([^{}]*)\{([^{}]*)\}` needs a rule body with no brace. The mutants `.app-shell { overflow-x: clip; & .x { color: red; } }` and `.app-shell { & .x { color: red; } overflow-x: clip; }` passed the guard at head. The layout shift of #147 can come back with a green test. `app/globals.css` has no nested rule today.
- **Fixed in PR #192** (`df24425`). A brace stack gives each declaration the selector of its own rule.

### F4 LOW, older than the range (CONFIRMED, /code-review #190): the guard splits `:is()` lists
- `tests/planner-page.test.ts:348`.
- Failure: the guard split each selector list on every comma. `:is(.nothing, .x) { overflow-x: clip; }` gave `:is(.nothing` and a cheerio parse error, so the test failed for a reason that does not name a clip.
- **Fixed in PR #192** (`df24425`). The guard splits on top-level commas only. The mutant now passes, and `:is(main, .x)` fails with an assertion.

### F5 LOW, older than the range (CONFIRMED, /code-review #190): the guard reads CSS only
- `tests/planner-page.test.ts:341`.
- Failure: a Tailwind class (`overflow-x-clip`) or an inline `overflow: clip` style on a box around the page text clips the same way. The guard did not read them.
- **Fixed in PR #192** (`df24425`). The guard reads the class and style of each box in the frame. It fails on `overflow-x-clip`, `max-md:overflow-clip` and `style={{ overflowX: "clip" }}`. It passes on `overflow-x-clipped` and `text-ellipsis`.

### S1 cleanup (CONFIRMED, /simplify)
- `lib/roadmap-reader.ts` (2 places) and `lib/snapshot-manifest.ts:74`. Three places spelled out the same "missing-programs" or "invalid-programs" check.
- **Fixed in PR #192** (`73f6a52`). One helper, `isProgramListError`.

### Already tracked, with the issue

| Claim | Source | Issue |
|-------|--------|-------|
| One reader for `data/published.json` | #189 | #182: done by #189. I added a comment that recommends closing it. |
| The add notice of several courses does not name the blocked course | earlier review | #185 (no change) |
| Operator text and test lows after #155 | earlier review | #188 (no change) |

### Deferred, with the reason

| ID | Source | Claim | Reason |
|----|--------|-------|--------|
| D1 | /code-review #189 | After one university fails with another error, `Promise.all` still logs a lost list of a later university | Each log line names a real fault. Low reach. `Promise.allSettled` adds weight for no user gain. |
| D2 | architecture pass | The route and the selector each test `discoveryStatus === "error"` for "the list read failed" | Speculative: two callers, and each comment names #186. See the page. |

### Rejected, with the evidence

| Claim | Evidence |
|-------|----------|
| The selector can show "Unable to load programs for X: undefined" | The selector reads `/api/roadmaps` only. The app never reads the crawl status (#127). Its only "error" entry comes from `listRoadmapUniversities`, which always sets `reason`. |
| `--list-universities` exit 0 hides a lost list from a CI check | Recorded intent: `docs/deploy.md`, "Decision (#186)", and the README line. The CLI writes the file path to stderr. |
| #190 removes the #186 code and two review records | Range error of the line-level pass: `e825e3b` is not an ancestor of `5ed0b81`. `git diff a5759d9 5ed0b81` has only the two test commits. `origin/master` keeps the #186 code and the records. |
| A list with a prior `@import` gives a garbage selector to the guard | The guard then throws a parse error, so the test fails and does not pass in silence. The fix of F4 and the brace stack no longer give that selector. |

## Tracked items

| Item | State at head | Change |
|------|---------------|--------|
| #186 | closed by #189 | Done. Its tests pass at head. |
| #182 | open, `needs-triage` | Done by #189. Comment added that recommends closing. |
| #185, #188 | open | No change. No notice or operator text in the range. |
| #177, #178, #180 | open | No change. Their code is not in the range. |

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | Met | #189 claims (lists keep other universities, one `published.json` reader, selector shows the cause, exit 0), #190 F1 to F3 of the last review, #191 record |
| 2 | Authority | read | None | No route, guard or permission changed. `SAFE_ID` and `findUniversity` still run first |
| 3 | Dependents | read | F1 | `listRoadmapUniversities` (3 callers: route, CLI, catalog service), `readPublishedKeys` (2 callers), the route memo, the selector |
| 4 | Weakened proof | diff | F2, F3, F4, F5 | 407 to 409 tests at head. #189 changed the `--list-universities` assertion and named it in its PR. #190 lost the nested-rule case |
| 5 | One-way doors | diff | None | No migration, data delete or deploy |
| 6 | Order and repetition | read | F1, D1 | The production memo keeps the first answer. `Promise.all` runs every university |
| 7 | Boundaries | read | None | The "error" reason is the short public text. Only logs and the CLI stderr name the path |
| 8 | Assumptions about input | read | F3, F4, F5 | Nested CSS, selector lists with parentheses, classes and styles in the markup |
| 9 | Weight added | diff | S1 | Three copies of one check |
| 10 | Worth copying | diff | See below | |

## Worth copying

1. `lib/roadmap-reader.ts` `listRoadmapUniversities`: a narrow catch that turns only one kind of error into a per-item status, and rethrows every other kind. `tests/snapshot-manifest.test.ts` checks each other kind.
2. `tests/snapshot-manifest.test.ts`: the three university lists (app, CLI, catalog service) are compared to each other with the time removed, so they cannot drift.

## Verification

- `ocr delegate preview ...`: exit 0 (19 files, 4 reviewable). `ocr delegate rule ...`: exit 0.
- Head `400545a`, Node v22.23.4: `npm ci` exit 0; `npm run typecheck` exit 0; `npm test` exit 0 (409 pass, 0 fail); `npm run build` exit 0. The repo has no lint or format script.
- Continuous integration at `400545a`: check run "Typecheck, test, and build" completed, success.
- Fix branch `claude/review-fixes-2026-12-09-0136` at `73f6a52`: typecheck exit 0; `npm test` exit 0 (410 pass, 0 fail); build exit 0; `npm start` (wrangler dev) `GET /api/roadmaps` 200 two times; `git diff --check origin/master` exit 0.
- Architecture branch `claude/arch-fix-2026-12-09-0136` at `23ecb01`: typecheck exit 0; `npm test` exit 0 (412 pass, 0 fail); `git diff --check origin/master` exit 0. Build not run again: test files only.
- Independent reviewer: not available. This host has no Agent tool. In its place, the line-level pass ran in a forked context, and each kept finding has a reproduction: F1 a test and a sed mutant, F2 an order mutant, F3 to F5 CSS and markup mutants against the old and the new guard. Each rejected claim has its evidence line above. This substitution is weaker than a fresh-context reviewer.

## Not checked

- A browser walk of the selector with a lost list. No browser in this session. The #189 user_advocate record walked it.
- F1 on a real Node production server. The test runs the route with `NODE_ENV=production` in-process.
- Live Worker behaviour after a deploy.
