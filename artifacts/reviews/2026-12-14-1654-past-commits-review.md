# Past-commit review 2026-12-14 16:54 UTC

- Base: `70290153870556f1ad8d5eee60dc4c1df9b79633` (base of the 2026-12-14 0131 review).
- Head: `bc4ce646d66b5c7f9a595781df4072da6dad7162` (`origin/master` at the start of this run).
- Size: 58 commits, 62 files, +4011/-99. 7 first-parent commits (6 merges and 1 direct push).
- Verdict: **ship**. Highest severity: LOW. This run found no new finding. It opens no fix PR and no new issue.

## Why this run is a second pass

The 2026-12-14 0131 review (open PR #231) has the same base and the same head. `origin/master` did not move after that run. So no commit in this range is new.

The 0131 run had no fresh-context verifier (its report says "This is a substitution"). This run does that missing step 6 of `review-past-commits`:

```mermaid
flowchart LR
  A["run 0131 (PR #231)<br/>first pass: N1..N8, A1<br/>fixes: PR #230 (open)"] -- findings --> B["run 1654 (this file)<br/>a. fresh read of the range<br/>b. grade N1..N8 with probes<br/>c. check the merge records"]
```

## Method

- Skill: `review-past-commits` (harness `5d59014`). The range fits one pass: the product code diff is 529 lines.
- Line-level pass: `ocr delegate preview --format json --from 70290153 --to bc4ce646` (exit 0, 18 reviewable files of 62). `ocr delegate rule --from … --to … <18 paths>` (exit 0, system rules only; the repo has no `.opencodereview/rule.json`). This agent did the review with those rules.
- `/code-review`: not run. The 0131 run ran it once for each code PR (#213, #215, #219, #221). The brief says to run it only on code that no earlier review covered. This agent read the full code diff by hand instead (job a below).
- `/simplify`: not run, for the same reason. The 0131 run ran it; its one cleanup is N4 in PR #230.
- `/open-code-review:review`: skipped on a cloud host.
- Architecture pass: not run. The 0131 run did it over the same code. Its Top is issue #228 ("Worth exploring", not Strong). No HTML report in this run.
- PR #217 and commit `bc4ce64` add records only. They need no `/code-review`.

## Merge checks (re-run)

| Merge | PR head | Check | Result |
|-------|---------|-------|--------|
| `46e8495` | #213 `8f356b1` | `git diff <head> <merge> -- <PR files>` | empty |
| `77bacef` | #215 `762cce8` | same, then `git show --remerge-diff` | differs only in `components/planner-board.tsx`. The resolution keeps `PLAN_CHECK_LIST` (#215) and adds `{loadedStatus}` (#213) in both returns. Correct. |
| `91b2923` | #219 `1c25f39` | same | empty |
| `e3a7363` | #221 `564f448` | same, then `--remerge-diff` | differs only in `docs/knowledge/wiki/index.md` and `log.md`. Both sides kept, in the stated order. Correct. |
| `a24a7a7` | #216 `3fb9090` | same | empty |
| `cab2c15` | #217 `0181184` | same | empty |
| `bc4ce64` | none (direct push) | `git diff --stat bc4ce64^ bc4ce64` | 9 files, records and `docs/JOURNAL.md` index lines only. No code. |

## Claims of the merge-run record (`artifacts/reviews/2026-12-13-2100-merge-open-prs.md`)

| Claim | Evidence | True? |
|-------|----------|-------|
| Six PRs merged with the listed heads and merge SHAs | `gh api repos/…/pulls/N`: `merged=true`, `merge_commit_sha` and `head.sha` match | yes |
| #157, #167, #171, #176, #193 heads are ancestors and stay open | `git merge-base --is-ancestor` exit 0 for each; each PR `state=open` | yes |
| Two conflicts, both combined | remerge-diff above | yes |
| `npm test` 437 pass; typecheck and build exit 0 | this run at `bc4ce64` (table below) | yes |
| CI uses Node 24 | `.github/workflows/ci.yml:28` `node-version: 24` | yes |
| Issues #212, #214, #218, #220, #162, #206 stay open | `gh api repos/…/issues/N` | yes |

Closing-keyword trap: the PR bodies say `Closes #153`, `Closes #141`, `Closes #211`, `Closes #156`. Each close is intended. No commit message in the range has a closing keyword. The only issues closed since 2026-12-13 are those four. No issue needs a reopen.

## Claims of the 0131 review (PR #231)

| Claim | Evidence | True? |
|-------|----------|-------|
| Comments on issues 212, 214 and 220 | `gh api …/issues/N/comments`: one 0131 comment on each | yes |
| Issues #228 and #229 exist, label `needs-triage` | `gh api …/issues/N` | yes |
| PR #230: typecheck 0, `npm test` 438 pass | this run at `c85916f`: typecheck exit 0, `npm test` exit 0, 438 pass, 0 fail | yes |
| PR #230 merges clean | `gh api …/pulls/230`: `mergeable=true`, `mergeable_state=clean` | yes |

## Checks at head (Node 22, detached worktree `.worktrees/rpc-wt`, now removed)

| Check | Command | Exit |
|-------|---------|------|
| Install | `npm ci` | 0 |
| Types | `npm run typecheck` | 0 |
| Tests | `npm test` (437 tests, 437 pass, 0 fail) | 0 |
| Build | `npm run build` (vite, no network call to an account) | 0 |

The repo has no lint or format script. GitHub Actions is blocked by billing on this org, so no CI result exists for `bc4ce64`.

## Job a: fresh read of the range

This agent read the 529-line code diff and the code around it. Candidates and their grades:

| Id | Question | Candidate | Evidence | Grade |
|----|----------|-----------|----------|-------|
| V1 | 6 Order | `planner-board.tsx` renders `loadedStatus` in two different returns. React can drop the region on the switch, so the text is not announced. | Both returns put the `<p role="status">` at child index 1 of a fragment, so React keeps the node. `tests/planner-loaded-status.test.ts` checks the same node across the switch. | REJECTED |
| V2 | 3 Dependents | `CourseGraph` now calls `useApp()`. A caller outside `AppProvider` would throw. | `grep`: the only caller is `components/explore-workspace.tsx`, inside the provider. | REJECTED |
| V3 | 3 Dependents | Code matches on the old validator texts ("do not match the university registry", "Discovered program is invalid"). | `grep` over the repo, without `node_modules`: no match. | REJECTED |
| V4 | 8 Input | The #216 parser fix makes a kept grade floor its own unknown node. Odd inputs can lose a course code. | Probe with `npx tsx` on 6 inputs, for example `CS 5010 or with a minimum grade of C CS 5020` and two floors in a row. Each course code stays a course node. | REJECTED |
| V5 | 6 Order | The roadmap focus effect runs only on a change of `busy`. A retry that never sets `busy` leaves focus on the status line. | Focus stays on a real element (tabindex -1), not on `<body>`. No loss of focus. | REJECTED |
| V6 | 2 Authority, 7 Boundaries | New reach or leaked data. | No route, guard or API change. The records hold no secret and no `/tmp` link. | none |

Job a found no defect that the 0131 run missed.

## Job b: grades of the 0131 findings

A sed-style mutant: revert one source file of PR #230 to `bc4ce64`, then run its test.

| Id | 0131 grade | Check in this run | Grade now | Status |
|----|-----------|-------------------|-----------|--------|
| N1 | CONFIRMED | Revert `app/[universityId]/[programId]/planner/page.tsx`: `tests/planner-page.test.ts` exit 1 (1 fail). With the fix: pass. | CONFIRMED | Fixed in PR #230 (open) |
| N2 | CONFIRMED | Revert `components/roadmap-selector.tsx`: `tests/roadmap-retry-focus.test.ts` exit 1 (1 fail). With the fix: pass. | CONFIRMED | Fixed in PR #230 (open) |
| N3 | PLAUSIBLE | Reading: PR #230 unmounts the root in `t.after`, as `tests/explore-loaded-status.test.ts` does. | PLAUSIBLE | Fixed in PR #230 (open) |
| N4 | CONFIRMED | Refactor. Revert `lib/catalog.ts`: `tests/roadmaps.test.ts` still exit 0, as a refactor must. Full suite 438 pass with it. | CONFIRMED | Fixed in PR #230 (open) |
| N5 | PLAUSIBLE | Reading of `components/planner-board.tsx:259` and `components/explore-workspace.tsx:26`. Agree. | PLAUSIBLE | Issue #212 |
| N6 | PLAUSIBLE | Reading: `dynamic()` gets no error path; the `loading` view stays. Agree. | PLAUSIBLE | Issue #229 |
| N7 | PLAUSIBLE | Reading: the Audit-tier text keeps "prerequisites and degree rules". An existing assertion checks it. | PLAUSIBLE | Issue #214 |
| N8 | PLAUSIBLE | Reading: `validateProgramList` adds `programs.json: ` also on discovery. An existing #221 test checks it. | PLAUSIBLE | Issue #220 |
| A1 | Architecture Top | One loaded-status module. Not Strong, so no refactor PR. | — | Issue #228 |

Rejected: none of the 0131 findings. Added: none.

## Findings of this run

None. Each surviving finding of the range already has "Fixed in PR #230 (open)" or an issue (table above).

## Review questions

| # | Question | Answer |
|---|----------|--------|
| 1 | Intent | #153, #141, #211, #156 and the N3 parser fix met. N1 and N7 are #141 leftovers (PR #230, issue #214). |
| 2 | Authority | None. No route, guard or API change. |
| 3 | Dependents | V2, V3 rejected. `MAP_TIER_CHECKS`: no caller left. `validateDiscoveredPrograms`: crawler, reader and tests updated. |
| 4 | Weakened proof | No assertion removed. 437 tests pass at head; 438 on PR #230. |
| 5 | One-way doors | None. No migration, no data rewrite, no deploy. |
| 6 | Order and repetition | N2, N5. V1 and V5 rejected. |
| 7 | Boundaries | None. Searched the records for secrets, `/tmp` links and personal paths. |
| 8 | Input | N6. V4 rejected by probe. |
| 9 | Weight | N4. |
| 10 | Worth copying | Same as the 0131 report: `PLAN_CHECKS` keyed by `PlanIssue["kind"]` in `lib/validation.ts`, and field paths such as `programs[3].status` in `lib/catalog.ts`. |

## Not checked

- Real screen readers (NVDA, VoiceOver), Firefox and Safari. The focus and live-region work has fake-DOM tests only.
- The browser proof scripts in `docs/reviews/` (not run).
- Node 24 (the CI version). This run used Node 22.
- The production runtime (`npm start`, wrangler dev). The build ran; no server ran.
- `/code-review`, `/simplify` and the architecture pass were not run again (see Method).

## Next action

Merge PR #230, then PR #231 and this review PR. The owner triages issues #228 and #229.
