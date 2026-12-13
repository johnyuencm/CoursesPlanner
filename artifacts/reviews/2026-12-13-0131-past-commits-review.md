# CoursesPlanner commit review: merges of 2026-12-12 (`5ecc2b02..70290153`), 2026-12-13

- Base: `5ecc2b026263b1129a4ee12fabc64adcf089743d` (head of the previous review, [`2026-12-12-0131-past-commits-review.md`](2026-12-12-0131-past-commits-review.md)).
- Head: `70290153870556f1ad8d5eee60dc4c1df9b79633` (`origin/master`).

Scope: 3 first-parent commits, 13 files, 381 lines added and 4 removed. Code: `scraper/parser.ts`, `tests/scraper.test.ts` and the script `docs/reviews/2026-12-11-issue165-reparse.mts`, all from #209. The rest is review and merge records. The range fits one pass. I read each first-parent commit as its own part:

| Commit | PR | Kind | Reviewed before? |
|--------|----|------|------------------|
| `6baea33` | #209 review fixes of 2026-12-12 0131 (`41cc8dd`, 2 commits) | parser, test, docs | Yes, when opened. `/code-review` again here |
| `ba7cbe0` | #210 review record of 2026-12-12 0131 (`a8d5d1a`) | records only | Yes |
| `7029015` | merge-run 21:00 records, PR review files, journal index (direct commit) | records | No. Claims checked |

Method:
- Worktrees: `.worktrees/head-0131` (checks, probes), `.worktrees/rpc-wt` (`/simplify`), `.worktrees/fix-0131`, `.worktrees/review-0131`. All removed at the end.
- OCR delegation: `ocr delegate preview --format json --from 5ecc2b02 --to 70290153 -b "CoursesPlanner — see its AGENTS.md"` exit 0: 13 files, 3 reviewable, 10 excluded. `ocr delegate rule <3 paths>` exit 0: 2 rule groups, 80 lines. I applied the rules myself. No rule hit.
- Line-level pass: `/code-review` at medium on PR #209 (URL as target, forked context). It reported no refused command. It could not run tests (no `node_modules` in the main checkout), so I ran each of its items as a probe. #210 adds records only, so it needs no `/code-review`.
- Passed over: `/open-code-review:review`: skipped on a cloud host.
- `/simplify`: one pass in `.worktrees/rpc-wt` after `git reset --soft 5ecc2b02` (exit 0, not refused). The host had no Agent tool, so it ran as a single pass, not as the 4-agent fan-out. Its diff is empty. Skipped items: the altitude item (the orphan branch is a special case) changes behaviour, so it went to the RCA and PR #216; the duplicate floor pattern is architecture candidate A2.
- Architecture pass: `improve-codebase-architecture` and `codebase-design`, unattended. Page: [`2026-12-13-0131-architecture-review.html`](2026-12-13-0131-architecture-review.html). Checked in Chromium at 1200 px and 390 px: `scrollWidth` 1200 and 390, 0 requests outside `file:`.
- Verification (step 6): this host has no Agent tool, so no fresh-context reviewer ran. The forked `/code-review` run acted as the second pass. I graded each of its items with my own probe.
- Fix-loop rule: N3 is the second review round on the orphan grade-floor rule. I wrote the RCA below and pushed it (`38d18f5`) before any code. Then PR #216 applies the RCA plan.
- No command was refused by the permission check in this run.

Intent sources: the bodies and commits of #209 and #210, the previous review, issue #206 and its comments, and the merge record `artifacts/reviews/2026-12-12-2100-merge-open-prs.md`.

## Verdict

Ship, with one low fix. The highest severity is LOW (N3). The merges are clean and every #209 change is intact at the head. The records state true facts. But the #209 narrowing lets a kept grade floor swallow the next course code. **PR #216** fixes N3. **Issue #206** (comment, `needs-triage`) holds A3 and the architecture Top.

```mermaid
flowchart LR
  B["5ecc2b0 (base)"] --> P209["#209 fixes"] --> P210["#210 record"] --> R["7029015 merge-run records"] --> H["head"]
  P209 -. N3 .-> F["PR #216"]
  P209 -. A3, arch Top A1 .-> I206["Issue #206"]
```

## Findings

Origin names the pass that gave the candidate. Each kept finding has a probe, a test or a mutant.

### N3 LOW (CONFIRMED, /code-review #209 and own probe): a kept grade floor swallows the next course code
- `scraper/parser.ts:110-118`, from PR #209 (`280eee2`).
- Failure: a floor with no course before it that the rule keeps falls into the unknown-text scan. The scan runs to the next operator or paren and takes the course code after the floor. The code leaves `prerequisiteCodes`, so its graph edge and unlock are lost. Inputs: see the RCA table. `/code-review` gave two items (leading floor, floor after `(`). They have one cause, so they are one finding.
- No committed catalog has this shape. The #209 result equals the base before #208, as #209 claimed, but #208 kept these codes.
- **Fixed in PR #216** (`3fb9090`). A kept floor is one unknown node of its own length. The new test failed before the fix (`# fail 1`). A sed mutant (the node takes the rest of the text) fails 2 tests. All #208 and #209 assertions stay. `npm test` 420 pass.

### A3 LOW (PLAUSIBLE, /code-review #209): the scan test forbids the floor node that the parser now keeps
- `tests/scraper.test.ts`, test "no committed catalog keeps a grade floor as its own requirement node (#165)".
- Failure: at head, `CS 5010; with a minimum grade of C` gives an unknown node `with a minimum grade of C`. The scan regex matches it (probe: 1 hit). A future crawl with this shape fails `npm test`, although the parse is the chosen result. Nothing executed a crawl, so PLAUSIBLE.
- **Issue #206** (comment). Reason: allow the node or attach the floor is an owner choice, next to L1, L4 and N2.

### Rejected
- `/code-review` #209: "a lone floor with a trailing `.` now gives an unknown floor node". REJECTED as a defect. Before #209 the result was `unknown "."`, and before #208 it was the same as now. Both are unknown; the head text says more.
- `/code-review` #209: "the dated 2026-12-11 script was edited". REJECTED: this was P4 of the last review, on purpose, in the #209 body. A rerun gives `rewritten=false` for each program.
- `/code-review` #209: "no test pins the new shapes" (nit). Covered by the N3 test in PR #216.

### Arch Top (architecture pass): the grade floor as one token kind, with one attach step
- Strength: Strong. Not built: the attach policy needs the owner choices in issue 206 first. **Issue #206** (comment).

## History claims (records in `7029015`)

| Claim | Command | Result |
|-------|---------|--------|
| Merge commits `6baea33` (#209) and `ba7cbe0` (#210), `--no-ff` | `git log --first-parent`, `gh api pulls/<n>` | true; `merge_commit_sha` matches |
| "Both merges were clean" | `git show --remerge-diff <merge>` | empty for each: true |
| No #209 fix lost at head | `git diff 41cc8dd 7029015 -- <#209 files>` | empty: true |
| #157, #167, #171, #176, #193 heads are in `master` and stay open | `git merge-base --is-ancestor`, `gh api issues/<n>` | exit 0 each; open: true |
| 419 tests pass | `npm test` at head | 419 pass: true |
| "#201, #203, #204, #206, #207 and #196 stay open" | `gh api issues/<n>` | open each: true |
| "No PR changes a generated file"; `docs/JOURNAL.md` is a hand-written index | `AGENTS.md`, grep for a generator, `ls .github/workflows` | true. No rule forbids the edit and no script writes the file. `.ycm-harness/wiki/index.md` is not touched |
| Journal index lines | `docs/JOURNAL.md` against the fragments | true; both links resolve, newest first |
| No wrong closing keyword | PR bodies of #209 and #210; issues closed since 2026-12-12 | only PRs #209 and #210 closed. #196 and #206 stay open. The bodies say "closes no issue" with no number |

CI: check-runs "Typecheck, test, and build" `success` on `41cc8dd`, `a8d5d1a` and the head `7029015`. `6baea33` and `ba7cbe0` have no check-run, because one push carried all three commits.

## Questions answered

| # | Question | Kind | Answer | What was looked at |
|---|----------|------|--------|--------------------|
| 1 | Intent | diff | #209 meets N1, R1, R2 and P4 as claimed. Side effect: N3 | PR body, diff, probes |
| 2 | Authority | read | None | No route, guard or service change |
| 3 | Dependents | read | N3: `prerequisiteCodes`, graph edges and unlocks depend on the parse | `parseRequirement` callers in `scraper/parser.ts`, `components/course-card.tsx`, `components/course-graph.tsx` |
| 4 | Weakened proof | diff | None. 418 to 419 tests; no assertion removed | test diff |
| 5 | One-way doors | diff | None. Records only add files; data unchanged | diff stat |
| 6 | Order and repetition | read | None. The reparse script is idempotent (`rewritten=false`) | rerun on head and fix |
| 7 | Boundaries | read | None. No secret, no `/tmp` link, no private path in records | records diff |
| 8 | Assumptions about input | read | N3, A3 | probes |
| 9 | Weight added | diff | None | — |
| 10 | Worth copying | diff | The merge record's history table: each claim names its command (`artifacts/reviews/2026-12-12-2100-merge-open-prs.md`) | — |

## Checks (head `7029015`, Node v22.23.5)

| Check | Command | Exit |
|-------|---------|------|
| Install | `npm ci` | 0 |
| Test | `npm test` (419 pass, 0 fail) | 0 |
| Typecheck | `npm run typecheck` | 0 |
| Build | `npm run build` | 0 |
| Whitespace | `git diff --check 5ecc2b02 70290153` | 0 |
| CI | check-runs for `7029015` | success |

Fix branch `claude/review-fixes-2026-12-13-0131` (PR #216): `npm test` 420 pass (exit 0), typecheck 0, build 0, `git diff --check` 0, reparse script `rewritten=false` (exit 0).

## Not checked

- No live walk (`npm start`) of a page with an N3 shape. No committed catalog has one, so the page would look the same.
- Node 24 (CI) did not run locally. CI runs on PR #216.
- No real crawl, so A3 stays PLAUSIBLE.

## Run record

- Journal fragment: `docs/journal/entries/2026-12-13-past-commits-review-0131.md`. `docs/JOURNAL.md` is left to the merge routine.

## RCA for N3 (hard-problem-solving): the orphan grade-floor rule loops

The owner rule says: a fix that causes a new failure class stops the patch loop. Write the RCA and commit it before more code. This section is that RCA.

- Problem: each review of the orphan grade-floor rule in `scraper/parser.ts` finds that the last fix loses course codes in a new shape. A lost code removes a graph edge and an unlock.
- Metric: rows of the evidence table below where a course code leaves `prerequisiteCodes`. After #208 (`5ecc2b0`): 1 of 4. Head after #209: 3 of 4. Target: 0 of 4.
- Loop history: #208 adds "drop a floor with no course before it". Review 2026-12-12 finds N1 (drop next to an operator loses all codes). #209 narrows the drop. This review finds N3 (a kept floor runs on and swallows the next code).

Evidence (`npx tsx` probe at head, base `f4810dd` and `5ecc2b0`):

| Input | `5ecc2b0` (#208) | Head (#209) |
|-------|------------------|-------------|
| `with a minimum grade of C CS 5010` | `CS 5010` | `unknown "with a minimum grade of C CS 5010"` |
| `CS 5800 and (with a minimum grade of C CS 5010)` | `all(CS 5800, CS 5010)` | `all(CS 5800, unknown "...CS 5010")` |
| `CS 5010 and with a minimum grade of C CS 5020` | `all(CS 5010, CS 5020)` | `all(CS 5010, unknown "...CS 5020")` |
| `CS 5010; with a minimum grade of C` | `unknown` (whole text, N1) | `all(CS 5010, unknown)` |

3 Whys:
- Why 1: a code disappears because it ends up inside an unknown node's text.
- Why 2: a floor that the rule does not drop falls through to the generic unknown scan. That scan runs to the next `(`, `)`, `;`, `and` or `or`, so it eats the course code after the floor.
- Why 3: the rule has only two exits for a floor with no course: drop it, or hand it to a scan that does not know where the floor ends. Each patch moves the line between the two exits. Neither exit keeps the floor and the next token apart.

Solution plan: a floor with no course before it that is not dropped becomes one unknown token of exactly its own length (`minimumGradeAt` already returns the length). It never enters the generic scan. The drop cases of #208 (after `)` and whole text) stay as they are, so the owner choices in issue 206 (L1, N2) do not change.

How the plan solves it: Why 2 goes away, because the scan never starts at a floor. The next token is read on its own, so a course code after a floor stays a course. This works for every operator and paren context, not only the shapes this review tried.

Check of the plan before code: the plan applied in a throwaway worktree keeps all 4 codes in the table above, and `npm test` gives 419 pass, 0 fail.

Guardrails: the #165 drift test (committed data equals a fresh parse) and the #165 scan test stay green. The 4 #209 assertions stay.

Not in this plan (owner choices, issue 206): drop after a group (L1), "none" for a lone floor (N2), two floors (L4), and whether a kept floor node may appear in committed data.
