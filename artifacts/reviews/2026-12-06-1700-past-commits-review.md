# CoursesPlanner commit review: merge run of 2026-12-05 (`d64d461b..af68530a`), 2026-12-06

- Base: `d64d461b5b93ef12bf0f241f01d81c268b5e04f1` (parent of the first commit on `master` in the last 24 hours).
- Head: `af68530aa7cb5f7d5691d44a8635d2118cc973e3`.

Scope: 96 commits, 102 files, 6561 lines added and 844 removed. The range is over the read budget (50 commits or 3000 lines). I sliced it on merge commits, one slice per PR, because the history has a merge for each PR. Code slices (without `artifacts/` and `docs/`):

| Slice | PR | Code lines (+/-) |
|-------|----|------------------|
| `02810a2^1..02810a2` | #152 roadmap read errors | 86 / 33 |
| `f0e2f7e^1..f0e2f7e` | #157 lost or invalid `programs.json` | 153 / 22 |
| `25b2715^1..25b2715` | #161 one period | 48 / 2 |
| `6a9d806^1..6a9d806` | #167 plan issue text | 145 / 22 |
| `ec9aef8^1..ec9aef8` | #171 graph, card and rail agree | 244 / 37 |
| `4c19c45^1..4c19c45` | #154 load focus and scroll | 100 / 9 |
| `13d1428^1..13d1428` | #163 catalog failure focus | 225 / 60 |
| `7923485^1..7923485` | #159 Map-tier Paths text | 73 / 11 |
| `063eaf7^1..063eaf7` | #158 static 404 | 36 / 5 |
| `23c8529^1..23c8529` | #164 dependabot (lock file) | 1057 / 689 |
| `8f41b3b^1..8f41b3b` | #47 dependabot `@types/node` | 9 / 9 |
| `09bdc7f`, `af68530` | #169 and merge-run records | docs only |

Method:
- Clone repair: the shallow file listed 11 commits that were not in the object store, so `git fetch --depth=1000` failed with `fatal: error in object: unshallow 02810a25...`. I kept the 2 present entries, then the fetch at depth 1000 passed. A backup of the old file stayed outside the repo.
- OCR delegation: `ocr delegate preview --format json --from d64d461b --to af68530a` exit 0: 102 files, 29 reviewable, 73 excluded. `ocr delegate rule <25 code paths>` exit 0: one rule group (system, `**/*.{ts,js,tsx,...}`), 115 lines.
- Line-level pass: `/code-review` at medium, one run per code PR, on the explicit `git diff <merge>^1 <merge>` range at `af68530`. Passed over: `/open-code-review:review` (skill not available in this host). `ocr review --audience agent` exit 1: `Error: resolve LLM endpoint: no valid LLM endpoint configured; one of OCR_LLM_URL/OCR_LLM_TOKEN/OCR_LLM_MODEL, ~/.opencodereview/config.json, or ANTHROPIC_BASE_URL/ANTHROPIC_AUTH_TOKEN/ANTHROPIC_MODEL must be set`.
- `/simplify`: one pass in a throwaway worktree soft-reset to the base. No Agent tool, so it ran as a single pass, not the 4-agent fan-out. Its raw diff was not committed. One cleanup went into the fix PR (F7).
- Architecture pass: `finish-architecture.md` unattended (the mattpocock skill is absent). Page: [`artifacts/architecture-2026-12-06-1700-past-commits.html`](../architecture-2026-12-06-1700-past-commits.html).
- Worktrees: `.worktrees/head-af68530` (checks), `.worktrees/simplify-1700`, `.worktrees/fix-1700`, `.worktrees/arch-1700`, `.worktrees/review-1700`. All removed at the end.

Intent sources: PR bodies and review comments of #152, #157, #161, #167, #171, #154, #163, #159, #158, #164, #47, #169 (`gh api`); issues #136, #138, #139, #147, #149, #151, #155, #160, #166, #170, #172, #173; [`artifacts/reviews/2026-12-05-merge-open-prs.md`](2026-12-05-merge-open-prs.md); the repo `AGENTS.md`.

## Verdict

Ship. The highest severity is MEDIUM. Two MEDIUM defects are fixed in PR #175: a queued university's roadmap said "missing" and wrote an error log (latent, F1), and a blocked course could show only "Needs review" (F2).

The risky paths ran only in part. No live Worker, no deploy, no real browser, no screen reader. The grades of F1, F2 and I3 come from tests and the build output. The live CPU check of #158 stays an owner step (#110).

## Findings

Origin: `first pass` is the `/code-review` runs and my own read. No independent subagent was available (see Verification).

### F1 MEDIUM (CONFIRMED, first pass): a queued university's roadmap says "programs.json is missing" and logs an error
- `lib/roadmap-reader.ts` `readReadyRoadmap` (from #152, kept by #157).
- Failure: a crawlable university that is not published and has no list yet. `GET /api/roadmaps?university=U` answers 200 "queued". `GET ...&program=p` answered 404 "The program list (programs.json) is missing." and wrote `Roadmap read failed: ...` to the error log on each request. Latent today: only northeastern is crawlable, and it has its list. The next crawlable university activates it.
- Test: `tests/snapshot-manifest.test.ts` (queued roadmap request) failed at head, passes with the fix.
- **Fixed in PR #175** (`1455ecb`). The fixture in `tests/roadmaps-route.test.ts` now writes `data/published.json` before it removes the list. The old assertion expected "missing" for an unpublished university, which this finding proves wrong.

### F2 MEDIUM (CONFIRMED, first pass): a blocked course can show only "Needs review"
- `components/planner-board.tsx:102`, `components/app-provider.tsx:168` (from #171).
- Failure: a course with an unverified prerequisite (warning) and an unmet corequisite (error). Both callers took the first issue, and `validatePlan` adds the prerequisite issue first. The pill said "Needs review", the card and the add notice said "Prerequisite could not be verified." Before #171 the pill was red. No course in the 5 catalogs has this pair with a one-course plan today (probe over all courses), but scraped rules can make it.
- Test: `tests/planner-page.test.ts` (CY 5200 with an added corequisite) failed at head.
- **Fixed in PR #175** (`a7bcc60`): `courseRequirementIssue` in `lib/validation.ts` picks an error first.

### F3 LOW (CONFIRMED, first pass): `withoutFinalPeriod` is quadratic
- `lib/validation.ts:17` (from #161).
- Failure: `/[.\s]+$/` on a long run of spaces that does not end the text. Measured on Node 22: 5 000 spaces 28 ms, 50 000 spaces 2.9 s, 100 000 spaces about 10 s. The input is scraped catalog text, and the function runs on each render.
- **Fixed in PR #175** (`b318f82`): a scan from the end. A test pins the result and a 500 ms limit.

### F4 LOW (CONFIRMED, first pass): three docs describe the 404 flow from before #158
- `README.md:48`, `docs/deploy.md:44`, `wrangler.jsonc:8`.
- Failure: they say that `worker.ts` sends an unknown course to `app/global-not-found.tsx` or a route miss, then calls vinext. Since #158 the worker answers with the string in `lib/not-found.ts`. A maintainer who edits `global-not-found.tsx` does not change the program 404. No test kept the two 404 texts equal.
- **Fixed in PR #175** (`d07f030`): the docs name `lib/not-found.ts`. A guard test pins the title, heading, paragraph and link. It fails on a changed paragraph.

### F5 LOW (CONFIRMED, first pass): the #147 clip guard misses `overflow-x:clip` and `overflow-y: clip`
- `tests/planner-page.test.ts:311` (from #154; the PR named it as tech_lead r2 L1).
- Failure: the mutant `body { overflow-x:clip; }` passed the guard.
- **Fixed in PR #175** (`0bbd204`). The new regex passes at head and fails on the mutant.

### F6 LOW (CONFIRMED, first pass): `requirementIssueHeadline` accepts every issue kind
- `lib/validation.ts:60` (from #171).
- Failure: a `duplicate` issue gives "Prerequisite not met". No caller does this today.
- **Fixed in PR #175** (`bdb284c`): a `RequirementIssue` type. A `duplicate` call now fails `tsc`.

### F7 LOW (CONFIRMED, /simplify): `data/published.json` spelled two times
- `lib/roadmap-reader.ts:141` and `lib/snapshot-manifest.ts:14` (from #157).
- **Fixed in PR #175** (`8b5cdb6`): one `PUBLISHED_FILE`.

### I1 LOW (PLAUSIBLE, first pass): the Map-tier Paths Save notice still claims degree requirements
- `components/pathways-workspace.tsx:108` (#159 left it).
- Failure: Map tier, Edit suggestions, Save: "Degree requirements did not change." The same page says there is no degree audit.
- **Issue #177** (product text, owner decision).

### I2 LOW (PLAUSIBLE, first pass): a failed refresh drops the tab cache
- `components/app-provider.tsx:216` (older than the range; #163 added the "still in use" text).
- Failure: the refresh clears `sessionCatalog` before the request. After a failed refresh and a remount, a failed fetch shows the full failure card. Operators only; production answers 401.
- **Issue #178** (needs a decision: the clear may be on purpose).

### I3 MEDIUM (CONFIRMED, first pass): the prerendered Explore page has no h1
- `app/[universityId]/[programId]/explore/page.tsx` (`<Suspense fallback={null}>`), `components/explore-workspace.tsx`.
- Failure: `npm run build` at `af68530`. `dist/server/prerendered-routes/northeastern/computer-science-mscs-sea-8b0d00dbda/explore.html` has 0 matches of "Explore the course map". `courses.html` has `<h1>Courses`. The heading comes in at hydration and pushes the page down. Crawlers see no h1.
- **Issue #162** (comment added; the fix moves the h1 above the roadmap selector, which is a layout decision).

### I4 LOW (PLAUSIBLE, first pass): the static 404 answers percent-encoded paths and RSC requests
- `lib/not-found.ts`, `worker.ts`. Older than #158 in reach.
- **Issue #170** (comment added).

### I5 LOW (CONFIRMED, first pass): issues #151, #160 and #166 stay open after their fixes merged
- PRs #157, #167 and #171 were stacked and merged by SHA, so "Closes" did not fire.
- **Issues #151, #160, #166** (comment on each; the owner closes them).

### Deferred, with the reason

| ID | Source | Claim | Reason |
|----|--------|-------|--------|
| D1 | #157 | One lost list makes the whole university list fail; the catalog service and CLI do not use the published check | Tracked in #155 |
| D2 | #171 | Placeholder text shared by `scraper/parser.ts:494` and `lib/course-pages.ts` | Tracked in #172 |
| D3 | #161 | `withoutFinalPeriod` removes the period of a final "Ph.D." | 0 of 45 unknown texts in 5 catalogs end in an abbreviation |
| D4 | #161 | An unknown text of only periods gives an empty `requirementText` | 0 such texts; the validator needs a text |
| D5 | #167 | An empty OR shows `()`; `none` inside AND counts as met; coreq note "no requirement" | Needs `none` items or empty groups; the validator needs 2 items, and the scraper emits neither |
| D6 | #154 | Focus read during render; focus goes to Download for any focused control; old panel state lost | Latent; Restore and the checkbox are disabled while the catalog loads. PR named the panel decision |
| D7 | tests | Globals leak on a failed assert (`planner-load-focus`); 1 s wait (`catalog-retry-focus`); page-wide "Validation" check | Test fragility only; no false result seen in 3 full runs |

### Rejected, with the evidence

| Claim | Evidence |
|-------|----------|
| `missing-programs` should be 5xx | Decided in #152 (`artifacts/architecture-136-roadmap-read-errors.html`, "Skipped and why") |
| #167 drops the reasons of a partly met AND alternative | Named in the PR body, "Behavior change" |
| #163 banner hides the server reason | Named in the PR body, "Behavior change" |
| Static 404 `max-age=300` and non-GET methods | `docs/deploy.md` accepts the cache; the old rewrite also gave 404 to every method |
| Selector status guide shows on a failed retry | Retry shows only after a failed first load in the same mount, so `universities` is empty |
| Paths shows the old tier while the program changes | `catalogKey` is fixed for one provider (`components/app-provider.tsx` doc comment) |

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | I5, I1 | Each PR body claim against the diff. #157, #167, #171 claims met; issues left open |
| 2 | Authority | read | None | `POST /api/catalog` 401 in production; roadmap ids pass `validId` before any read; 404 worker check runs after the legacy redirect |
| 3 | Dependents | read | F1, F4, F7 | `readPrograms`, `readReadyRoadmap`, `roadmapReadAnswer`, `isPlaceholderCourse`, `requirementIssueHeadline`, `withoutFinalPeriod`, `unknownPageResponse`: every caller by `git grep` |
| 4 | Weakened proof | diff | F5 | #163 removed `tests/planner-retry-focus.test.ts`; its cases moved to `tests/catalog-retry-focus.test.ts` (5 cases). Test count 370 to 400 |
| 5 | One-way doors | diff | None | No migration, no deletion of data, no deploy in the range |
| 6 | Order and repetition | read | None | Focus effects run in the commit; memoized roadmap bodies only for 200 answers |
| 7 | Boundaries | read | None | HTTP bodies hold no paths (`roadmapReadAnswer`); the refresh banner no longer shows the raw error |
| 8 | Assumptions about input | read | F3, D3, D4, D5 | Scraped text, empty groups, `none` items, published keys |
| 9 | Weight added | diff | None | `explore-heading.tsx` and `ViewCourseButtons` each have 2 or more callers |
| 10 | Worth copying | diff | See below | |

## Checks that passed

- Typecheck, test, build at head: PASS (CONFIRMED). See Verification.
- #164 and #47 dependency bumps: PASS (CONFIRMED). The full suite and the build pass on the bumped lock file. Issue #174 tracks `@types/node` 26 against `engines >=22`.

## Intent drift

- #152, #157: met. The queued case of the roadmap endpoint was not met (F1).
- #161, #167, #171: met. F2 is a side effect of #171 L3.
- #154, #163: met, with named limits. The Explore h1 is not in the server HTML (I3); #163 claimed it only for Courses.
- #159: met for the four named texts; the Save notice was missed (I1).
- #158: met; three docs not updated (F4). Live CPU stays open in #110.

## Worth copying

1. `lib/roadmap-reader.ts` `ROADMAP_READ_ERRORS` and `roadmapReadAnswer`: one table of error kinds gives the status and the text for two servers.
2. `tests/roadmaps-route.test.ts` "each roadmap read error ...": one helper asserts the route and the catalog service give the same answer.
3. `components/plan-backup.tsx`: a layout effect moves focus in the same commit that removes the old control, with `preventScroll`.

## Verification

- `ocr delegate preview ...`: exit 0 (102 files, 29 reviewable). `ocr delegate rule ...`: exit 0. `ocr review`: exit 1 (no LLM endpoint).
- Head `af68530`, Node v22.23.4: `npm ci` exit 0; `npm run typecheck` exit 0; `npm test` exit 0 (400 pass, 0 fail); `npm run build` exit 0.
- Continuous integration at `af68530`: check run "Typecheck, test, and build" completed, success.
- Fix branch `claude/review-fixes-2026-12-06-1700` at `8b5cdb6`: typecheck exit 0; `npm test` exit 0 (403 pass, 0 fail); build exit 0; `git diff --check origin/master` no output.
- Arch branch `claude/arch-fix-2026-12-06-1700` at `3164790`: typecheck exit 0; `npm test` exit 0 (403 pass); build exit 0.
- Independent reviewer: not available. This host has no Agent tool. In its place, each kept finding has a reproduction (a failing test, a mutant, a timing probe or the build output). Each rejected claim has its evidence line above. This is a substitution for step 6 of the routine, and it is weaker than a fresh-context reviewer.

## Not checked

- Live Worker CPU of the static 404 (#110): needs a deploy and `wrangler tail`.
- `npm start` (wrangler dev) and a browser walk of F2 and I3: no browser run in this session. A Chromium walk of a course with both issues would settle F2 on the production runtime.
- Real phones, iOS Safari and a screen reader for #154 and #163.
- I4 percent-encoded and RSC behaviour of vinext: needs wrangler dev.
