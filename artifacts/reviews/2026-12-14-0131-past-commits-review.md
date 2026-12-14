# Past-commit review 2026-12-14 01:31 UTC

- Base: `70290153870556f1ad8d5eee60dc4c1df9b79633` (head of the 2026-12-13 0131 review).
- Head: `bc4ce646d66b5c7f9a595781df4072da6dad7162` (`origin/master` at the start of this run).
- Size: 62 files, +4011/-99. 7 first-parent commits (6 merges and 1 direct push).
- Verdict: **ship**. Highest severity: LOW. Four LOW fixes are in PR #230. Issues #228 and #229 are new.

## Method

- Skill: `review-past-commits` (harness `5d59014`). The range fits one pass: the product code diff is 529 lines. The rest is review records and journal files.
- Line-level pass: `ocr delegate preview --format json --from 70290153 --to bc4ce646` (18 reviewable files, exit 0). The agent did the review with the `ocr delegate rule` system rules. The repo has no `.opencodereview/rule.json`.
- `/code-review` (medium): one forked run each for PR #213, #215, #219 and #221. No run reported a refused command. PR #216 and #217 were reviewed in the 2026-12-13 runs, so this run checks only their merges. PR #217 and commit `bc4ce64` add records only, so they get no `/code-review`.
- `/simplify`: run in a throwaway worktree (`git reset --soft` to the base). Its diff stayed in the scratchpad. One cleanup (N4) went into PR #230 by hand, with tests.
- `/open-code-review:review`: skipped on a cloud host.
- Architecture pass: `improve-codebase-architecture` and `codebase-design` vocabulary, unattended. Report: [`2026-12-14-0131-architecture-review.html`](2026-12-14-0131-architecture-review.html).
- Step 6 (fresh-context verifier): no Agent tool in this context. The four forked `/code-review` runs gave the independent read. This agent graded each of their items against the code (table below). This is a substitution.

## Range

```
70290153 ─┬─ 46e8495  merge #213  planner "Course map loaded." (#153)
          ├─ 77bacef  merge #215  PLAN_CHECKS list (#141)        conflict: planner-board.tsx
          ├─ 91b2923  merge #219  Explore "Course map loaded." (#211)
          ├─ e3a7363  merge #221  retry focus, field errors (#156) conflict: wiki index/log
          ├─ a24a7a7  merge #216  parser N3 (review fix)
          ├─ cab2c15  merge #217  review records 2026-12-13 0131
          └─ bc4ce64  direct push: merge-run records, PR review files, JOURNAL index
```

## Merge checks

| Merge | PR head | Check | Result |
|-------|---------|-------|--------|
| `46e8495` | #213 `8f356b1` | `git diff <base> <head>` equals `git diff <merge>^1 <merge>` | equal |
| `77bacef` | #215 `762cce8` | `git show --remerge-diff` | one conflict in `components/planner-board.tsx`. The resolution keeps `PLAN_CHECK_LIST` (#215) and adds `{loadedStatus}` (#213). Correct. |
| `91b2923` | #219 `1c25f39` | diff equal | equal |
| `e3a7363` | #221 `564f448` | `git show --remerge-diff` | position conflicts in `docs/knowledge/wiki/index.md` and `log.md`. Both sides kept. Correct. |
| `a24a7a7` | #216 `3fb9090` | diff equal | equal |
| `cab2c15` | #217 `0181184` | diff equal | equal |

All six PRs show `merged=true` with the merge commit above.

## Claims of commit `bc4ce64` (merge-run record)

| Claim | Evidence | True? |
|-------|----------|-------|
| Six PRs merged, heads and merge SHAs as in the table | `gh api .../pulls/N` | yes |
| #157, #167, #171, #176, #193 heads are ancestors and stay open | `git merge-base --is-ancestor` exit 0 for each; `state=open`, base is a branch | yes |
| Two conflicts, both combined | remerge-diff above | yes ("#221 with #215" is loose: the other side held the #213 and #215 lines) |
| `npm test` 437 pass, typecheck and build exit 0 | this run at `bc4ce64`: `npm ci` 0, `npm run typecheck` 0, `npm test` 437 pass 0 fail (exit 0), `npm run build` 0 | yes |
| Issues #212, #214, #218, #220, #162, #206 open | `gh api .../issues/N` | yes, all open |

Closing-keyword trap: PR bodies say `Closes #153`, `Closes #141`, `Closes #211`, `Closes #156`. Each is intended, and each issue is closed as completed. No "not closes" trap in the range. No issue was reopened.

## Checks at head (Node 22, detached worktree)

| Check | Command | Exit |
|-------|---------|------|
| Install | `npm ci` | 0 |
| Types | `npm run typecheck` | 0 |
| Tests | `npm test` (437 pass, 0 fail) | 0 |
| Build | `npm run build` | 0 |

The repo has no lint or format script. GitHub Actions is blocked by billing on this org, so no CI result exists for `bc4ce64`.

## Findings

| Id | Sev | Grade | Question | Location | Finding | Evidence | Status |
|----|-----|-------|----------|----------|---------|----------|--------|
| N1 | LOW | CONFIRMED | 1 Intent | `app/[universityId]/[programId]/planner/page.tsx:28` | "How the planner works" said the planner checks only "prerequisites and corequisites". The rest of the page lists five checks. #141 set out to remove this drift. | New assertion in `tests/planner-page.test.ts` failed on both tiers, then passed. | Fixed in PR #230 |
| N2 | LOW | CONFIRMED | 6 Order | `components/roadmap-selector.tsx:84` | The status line has tabindex -1, so a mouse click focuses it. The layout effect then moved focus to a select when the next load ended, with no retry. | New test in `tests/roadmap-retry-focus.test.ts` failed (focus on the University select), then passed. | Fixed in PR #230 |
| N3 | LOW | PLAUSIBLE | 4 Weakened proof | `tests/planner-loaded-status.test.ts`, `tests/roadmap-retry-focus.test.ts` | A failed assert left the React root mounted while `t.after` put the globals back. Later effects ran against a restored document and buried the real message. | Reading; the house pattern in `tests/explore-loaded-status.test.ts` unmounts in `t.after`. | Fixed in PR #230 |
| N4 | LOW | CONFIRMED | 9 Weight | `lib/catalog.ts:483` | `/simplify`: a parse plus a ternary did what one `roadmapOrigins` call does. | `npm test` 438 pass after the change; same messages. | Fixed in PR #230 |
| N5 | LOW | PLAUSIBLE | 6 Order | `components/planner-board.tsx:259`, `components/explore-workspace.tsx:26` | A cached catalog (provider remount) or a cached map chunk gives a one-frame loading state and then "Course map loaded.". | Reading (code review of #213 and #219). | Issue #212 (comment); open PR #227 works on it |
| N6 | LOW | PLAUSIBLE | 8 Input | `components/explore-workspace.tsx:17` | A failed map code import shows the loading state forever, with no alert. Pre-existing, on a line #219 changed. | Reading. | Issue #229 |
| N7 | LOW | PLAUSIBLE | 1 Intent | `app/[universityId]/[programId]/planner/page.tsx:18` | The Audit-tier description lists "prerequisites and degree rules", shorter than `PLAN_CHECK_LIST`. A test asserts the current text. | Reading. | Issue #214 (comment) |
| N8 | LOW | PLAUSIBLE | 3 Dependents | `catalog-service/roadmaps.ts:37` | The crawler adds `programs.json: ` also on discovery, when no file exists yet. A #221 test asserts it. | Reading. | Issue #220 (comment) |
| A1 | — | — | Architecture Top | planner board, Explore | One loaded-status module. "Worth exploring", not Strong. | Architecture report. | Issue #228 |

N7 and N8 keep an existing assertion, so the owner decides the wording. Rule: keep existing assertions.

## Rejected candidates

| Source | Candidate | Why rejected |
|--------|-----------|--------------|
| #213 review | The region keeps "Course map loaded." after the load | A status message may stay; the board region (#140) uses the same pattern. Not a defect. |
| #213 review | Review records name `74736fb` / `0962024`, not head `8f356b1` | `git diff --stat 74736fb 8f356b1` shows docs only. |
| #213 review | #153 record says Explore has no loaded region | True when written; #219 came later. |
| #215 review | Map description over 160 characters | Intended: #215 moved the browser-only sentence first; a test checks it. |
| #215 review | "1 issue" with "Modeled requirements are satisfied." | Pre-existing; a warning and met rules are both true. |
| #215 review | `PLAN_CHECK_LIST` join for fewer than 3 kinds | `Record<PlanIssue["kind"]>` has 5 keys; no failure path today. |
| #219 review | Proof script note when `mapCode` is undefined | The committed record shows numeric times for both loads. |
| #221 review | Back with a disabled University select | Unreachable: a universities reload runs only with no university set. |
| #221 review | Wrapper loses the stack or a non-Error | The validator throws only `Error`. |
| #221 review | `Roadmap allowedOrigins[i]` label in a program list error | Unreachable: `lib/university-directory.ts` and `catalog-service/registry.ts` validate `allowedOrigins` first. |
| #221 review | #211 wiki page in #221 before #219 merges | Both merged, #219 first. |
| #221 review | "Retry loading programs" calls `onRetryUniversities` | Already issue #220 U1, in open PR #225. |

## Review questions

| # | Question | Answer |
|---|----------|--------|
| 1 | Intent | #153, #141, #211, #156 met. N1 and N7 are leftovers of #141. |
| 2 | Authority | None. No route, guard or API change. Looked at `lib/roadmap-reader.ts` and the crawler. |
| 3 | Dependents | `MAP_TIER_CHECKS` removed: no caller left (grep). `validateDiscoveredPrograms` callers: crawler, reader, tests; all updated. Error texts: no code matches on the old texts. N8. |
| 4 | Weakened proof | No assertion removed. The range adds tests; 437 pass at head. N3. |
| 5 | One-way doors | None. No migration, no data rewrite, no deploy. |
| 6 | Order and repetition | N2, N5. Planner and Explore regions latch at mount; a re-render keeps the text node (tested). |
| 7 | Boundaries | None. Searched the range for secrets, `/tmp` links and personal paths in published files: none. |
| 8 | Input | N6. The validator now checks the registry before the programs; same checks as before. |
| 9 | Weight | N4. |
| 10 | Worth copying | `PLAN_CHECKS` keyed by `PlanIssue["kind"]` (`lib/validation.ts`): the type forces a name for each kind. Field paths such as `programs[3].status` in `lib/catalog.ts` errors. |

## Not checked

- Real screen readers (NVDA, VoiceOver) and Firefox or Safari. The focus and live-region fixes have fake-DOM tests only.
- The browser proof scripts in `docs/reviews/` (not run).
- Node 24 (CI version). This run used Node 22.
- The production runtime (`npm start`, wrangler dev). The build ran; no server ran.

## Hand-off

- Next action: review and merge PR #230 (four LOW fixes). Watch the overlap with open PRs #225 and #227 (PR #230 body).
- Owner decisions: issues #228 (architecture) and #229 (map code failure), and the comments on #212, #214, #220.
