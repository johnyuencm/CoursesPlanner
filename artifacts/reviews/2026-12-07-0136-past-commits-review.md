# CoursesPlanner commit review: fixes of 2026-12-06 (`af68530a..51e3174b`), 2026-12-07

- Base: `af68530aa7cb5f7d5691d44a8635d2118cc973e3` (head of the previous review, [`2026-12-06-1700-past-commits-review.md`](2026-12-06-1700-past-commits-review.md), PR #179).
- Head: `51e3174b98245a73be6dcb00345ecccc8b10d9c6` (`origin/master`).

Scope: 12 commits, 21 files, 529 lines added and 31 removed. Code: 6 files, about 60 changed lines. The range fits one pass (read budget 50 commits or 3000 lines). I read each merge as its own part, because each PR has a merge commit:

| Merge | PR | Kind |
|-------|----|------|
| `79e9a35` | #175 review fixes (`1455ecb..8b5cdb6`, 7 commits) | code and tests |
| `ebdee83` | #176 architecture refactor (`3164790`), stacked on #175 | code |
| `a8bd44b` | #179 review record (`267d36a`) | docs |
| `51e3174` | merge-run records of 2026-12-06 21:00 (direct commit, not a merge) | docs |

Method:
- Clone: `git fetch --depth=1000 origin master` passed with no repair.
- OCR delegation: `ocr delegate preview --format json --from af68530a --to 51e3174b` exit 0: 21 files, 7 reviewable, 14 excluded. `ocr delegate rule <6 code paths>` exit 0: 2 rule groups (system `**/*.{ts,...}` and system `**/*.{json,json5,jsonc}`), 62 lines.
- Line-level pass: `/code-review` at medium, one run per code PR, on the explicit diff (`af68530a..8b5cdb65` for #175, `8b5cdb65..3164790e` for #176). Passed over: `/open-code-review:review` (skill not available in this host). `ocr review --audience agent` exit 1: `Error: resolve LLM endpoint: no valid LLM endpoint configured; one of OCR_LLM_URL/OCR_LLM_TOKEN/OCR_LLM_MODEL, ~/.opencodereview/config.json, or ANTHROPIC_BASE_URL/ANTHROPIC_AUTH_TOKEN/ANTHROPIC_MODEL must be set`.
- `/simplify`: one pass in a throwaway worktree soft-reset to the base. No Agent tool, so it ran as a single pass, not the 4-agent fan-out. Its raw diff was not committed. Two cleanups went into the fix PR (S1).
- Architecture pass: `finish-architecture.md` unattended (the mattpocock skill is absent). Page: [`artifacts/architecture-2026-12-07-0136-past-commits.html`](../architecture-2026-12-07-0136-past-commits.html).
- Worktrees: `.worktrees/head-51e3174` (checks), `.worktrees/simplify-0136`, `.worktrees/fix-0136`, `.worktrees/review-0136`. All removed at the end.

Intent sources: commit messages and PR bodies of #175, #176, #179; the previous review record; [`2026-12-06-2100-merge-open-prs.md`](2026-12-06-2100-merge-open-prs.md); issues #151, #160, #162, #166, #177, #178, #180; the repo `AGENTS.md`.

## Verdict

Ship. The highest severity is LOW. PR #183 fixes the three findings. The merged fixes of #175 and #176 do what they claim, with two gaps: the error-first rule held only inside one course (R1), and the clip guard still missed the two-value form (R3).

Architecture Top: one reader for `data/published.json` (candidate 1). Strength: Worth exploring, not Strong, so it is not built. **Issue #182.**

```mermaid
flowchart LR
  B["af68530 (base)"] --> P175["#175 fixes F1-F7"] --> P176["#176 readServedPrograms"] --> P179["#179 record"] --> H["51e3174 (head)"]
  P175 -. R1, R3 .-> F["PR #183"]
  P176 -. R2 .-> F
```

## Findings

Origin: `first pass` is my own read; `/code-review` and `/simplify` name the host command that gave the candidate. No independent subagent was available (see Verification).

### R1 LOW (CONFIRMED, /code-review #175): the add notice of several courses can hide a blocked course
- `components/app-provider.tsx:169` (from #175 `a7bcc60`).
- Failure: a line add of CY 5200 (unverified prerequisite, a warning) and CY 5065 (unmet prerequisite, an error). The notice took the first added course with an issue. It said `CY 5200 and CY 5065 added to Fall 2026. Prerequisite could not be verified.` The error-first rule of F2 held only inside one course.
- Test: `tests/planner-page.test.ts` "the add notice of several courses ..." failed at head with that text. It passes with the fix.
- **Fixed in PR #183** (`e53737f`): `courseRequirementIssue` takes one code or a list, and the notice passes every added course.

### R2 LOW (CONFIRMED, /code-review #176 and first pass): the `readServedPrograms` comment names the wrong callers
- `lib/roadmap-reader.ts:152` (from #176 `3164790`). The page `artifacts/architecture-2026-12-06-1700-past-commits.html` (candidate 1) makes the same claim.
- Failure: the comment said "The crawler and the build call readPrograms, which never decides it." `git grep readReadyRoadmap` shows the build (`lib/snapshot-manifest.ts:65`) and the catalog service (`catalog-service/cli.ts:57`, `catalog-service/server.ts:99`) go through `readServedPrograms`. A change for the app only would also change the build. The build re-throws `missing-programs` unwrapped, and only `readServedPrograms` throws it (`tests/snapshot-manifest.test.ts` covers that path).
- **Fixed in PR #183** (`dbaf4f0`): the comment names every caller. The committed HTML page of 2026-12-06 stays as a record.

### R3 LOW (CONFIRMED, /code-review #175): the #147 clip guard misses `overflow: visible clip`
- `tests/planner-page.test.ts:334` (from #175 `0bbd204`, which closed F5 only in part).
- Failure: the mutant `.app-shell { ...; overflow: visible clip; }` in `app/globals.css` passed the guard.
- **Fixed in PR #183** (`7370c17`). The new guard passes at head and fails on 4 mutants: `overflow: visible clip`, `overflow-inline: clip`, `overflow-y: clip`, `overflow:clip`. It ignores `text-overflow`.

### S1 cleanup (CONFIRMED, /simplify)
- `lib/roadmap-reader.ts` `isPublished` had a `file` alias for `PUBLISHED_FILE`. `lib/snapshot-manifest.ts` re-exported `PUBLISHED_FILE`, and nothing imports it from there (`grep`).
- **Fixed in PR #183** (`dbaf4f0`). Typecheck exit 0; no behaviour change.

### Deferred, with the reason

| ID | Source | Claim | Reason |
|----|--------|-------|--------|
| D1 | /code-review #176 | A ready program whose `roadmaps/<id>.json` is lost gives a 503 whose log line does not name the file | Older than the range (`readReadyRoadmap` tail did not change). The 503 and the log line exist. A new error kind changes the shared answer table, so it needs a decision. |
| D2 | /code-review #176 | `isPublished` parses `data/published.json` again for each queued university | Older than the range (#157). Part of architecture candidate 1, issue #182. |
| D3 | /code-review #176 | The catalog service directory reads crawl state, but its roadmap read decides lost or queued | Older than the range; the crawler owns crawl state by design (#127). Tracked in #155 (D1 of the last review). |

### Rejected, with the evidence

| Claim | Evidence |
|-------|----------|
| On the Worker, a lost list of a published university now gives "Unknown roadmap program" with no log | The Worker does not ship `data/published.json`. The build writes `programs.json` for each published university (`lib/snapshot-manifest.ts:70` and `:81`) and fails without it. So a published list cannot be lost in a Worker deploy. Before #175 the Worker said "missing" for a queued university, which was F1. |
| A broken `data/published.json` now breaks a queued university's roadmap request (503) | `readProgramDirectory` read the same file for the same state before the range. #175 made the two endpoints agree, which was its intent. A broken file also fails the build. |
| The add notice does not filter by term, so it can show another term's issue | A course that is already in the plan is refused before the notice: `appendCoursesToSemester` gives `"... is already recorded in your plan or history."`, and `addableLineCourses` drops recorded courses. |
| `README.md` names only "program or course" for the static 404, not path pages | `lib/not-found.ts` uses the same words ("an unknown program or course path"). A path page is a program page. |

## Tracked items

| Item | State at head | Change in the range |
|------|---------------|---------------------|
| #151, #160, #166 | open | No change. Their fixes merged earlier (#157, #167, #171). The owner closes them. |
| #177 (Map-tier Save notice) | open | No change. `components/pathways-workspace.tsx` is not in the range. |
| #178 (failed refresh drops the tab cache) | open | No change. In `components/app-provider.tsx` only `courseAddedNotice` changed. |
| #162 (Explore h1 not prerendered, I3) | open | No change. No `explore` file is in the range. |
| #180 (500 ms limit can flake) | open | New on 2026-12-06 from the merge run. Not changed here. |
| #176 | open | Merged by SHA (`ebdee83`). It stays open because its base was a branch. |

What the merged fixes closed: #175 closed F1 to F7 of the last review (CONFIRMED by its tests at head, 403 pass). R1 and R3 above are the two parts that it closed only in part. #176 built the last architecture Top with no behaviour change (the `/code-review` pass found no defect in it except the comment, R2).

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | R1, R3 (claims met in part) | Each commit message of #175 and #176 against its diff |
| 2 | Authority | read | None | No route, guard or permission changed. `validId` still runs first in `readReadyRoadmap` |
| 3 | Dependents | read | R2 | `courseRequirementIssue`, `readServedPrograms`, `PUBLISHED_FILE`, `withoutFinalPeriod`, `RequirementIssue`: every caller by `git grep` |
| 4 | Weakened proof | diff | R3 | No test removed; 400 to 403 tests. One assertion changed in #175 (`tests/roadmaps-route.test.ts` fixture), named in its PR |
| 5 | One-way doors | diff | None | No migration, data delete or deploy |
| 6 | Order and repetition | read | None | `isPublished` reads per call; no shared state |
| 7 | Boundaries | read | None | HTTP bodies unchanged; only log lines name files |
| 8 | Assumptions about input | read | None new | `withoutFinalPeriod` scan matches the old regex on the 6 pinned cases |
| 9 | Weight added | diff | S1 | The dead re-export |
| 10 | Worth copying | diff | See below | |

## Worth copying

1. `tests/planner-page.test.ts` F2 test: one assertion pins the pill, the card and the notice together, so the three texts cannot drift apart.
2. `lib/roadmap-reader.ts` `readServedPrograms`: one private function owns one decision (lost or queued) for each endpoint.

## Verification

- `ocr delegate preview ...`: exit 0 (21 files, 7 reviewable). `ocr delegate rule ...`: exit 0. `ocr review`: exit 1 (no LLM endpoint).
- Head `51e3174`, Node v22.23.4: `npm ci` exit 0; `npm run typecheck` exit 0; `npm test` exit 0 (403 pass, 0 fail); `npm run build` exit 0. The repo has no lint or format script.
- Continuous integration at `51e3174`: check run "Typecheck, test, and build" completed, success.
- Fix branch `claude/review-fixes-2026-12-07-0136` at `dbaf4f0`: `npm ci` exit 0; typecheck exit 0; `npm test` exit 0 (404 pass, 0 fail); build exit 0; `git diff --check origin/master` exit 0.
- Independent reviewer: not available. This host has no Agent tool. In its place, each kept finding has a reproduction: R1 a failing test, R3 a mutant, R2 `git grep` output and an existing test path, S1 `grep` and typecheck. Each rejected claim has its evidence line above. This substitution is weaker than a fresh-context reviewer.

## Not checked

- `npm start` (wrangler dev) and a browser walk of the R1 notice: no browser in this session.
- Live Worker behaviour of the roadmap endpoints: needs a deploy.
