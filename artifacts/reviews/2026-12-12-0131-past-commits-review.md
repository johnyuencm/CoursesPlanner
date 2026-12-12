# CoursesPlanner commit review: merges of 2026-12-11 (`f4810dd1..5ecc2b02`), 2026-12-12

- Base: `f4810dd1a81b5f470d16d97a851c4943431a7f40` (head of the previous review, [`2026-12-11-0136-past-commits-review.md`](2026-12-11-0136-past-commits-review.md)).
- Head: `5ecc2b026263b1129a4ee12fabc64adcf089743d` (`origin/master`).

Scope: 4 first-parent commits, 26 files, 1071 lines added and 204 removed. Code: `scraper/parser.ts`, `tests/scraper.test.ts` (#208), `tests/css-clips.ts`, `tests/css-clips.test.ts`, `tests/graph-canvas-style.test.ts`, `components/graph-canvas.tsx`, `app/layout.tsx` (#202), and the script `docs/reviews/2026-12-11-issue165-reparse.mts`. The rest is regenerated roadmap data and records. The range fits one pass. I read each merge as its own part:

| Merge | PR | Kind | Reviewed before? |
|-------|----|------|------------------|
| `c4776b5` | #208 grade floor after the concurrency note (`363decc`, 6 commits) | parser, data, tests | No. Main focus |
| `20546ca` | #202 review fixes of 2026-12-11 0136 (`6b05f56`) | UI, tests | Yes, when opened |
| `fa6bae5` | #205 review record of 2026-12-11 0136 (`333bca5`) | records only | Yes |
| `5ecc2b0` | merge-run 21:00 records, PR review files, journal index (direct commit) | records | No. Claims checked |

Method:
- Worktrees: `.worktrees/head-0131` (checks, probes), `.worktrees/rpc-wt` (`/simplify`), `.worktrees/fix-0131`, `.worktrees/review-0131`. All removed at the end.
- OCR delegation: `ocr delegate preview --format json --from f4810dd1 --to 5ecc2b02 -b "CoursesPlanner — see its AGENTS.md"` exit 0: 26 files, 8 reviewable, 18 excluded. `ocr delegate rule <5 code paths>` exit 0: 1 rule group, 51 lines. I applied the rules myself.
- Line-level pass: `/code-review` at medium, once for #208 and once for #202. #205 adds records only, so it needs no `/code-review`.
- Passed over: `/open-code-review:review`: skipped on a cloud host.
- `/simplify`: one pass in `.worktrees/rpc-wt` after `git reset --soft f4810dd1` (exit 0, not refused). The host had no Agent tool, so it ran as a single pass, not as the 4-agent fan-out. It changed only the reparse script: one regex (also finding P4) and two duplicate `roadmapReport` calls. A rerun rewrote nothing. I did not commit its raw diff.
- Architecture pass: `improve-codebase-architecture` and `codebase-design`, unattended. Page: [`artifacts/architecture-2026-12-12-0131-past-commits.html`](../architecture-2026-12-12-0131-past-commits.html).
- Verification (step 6): this host has no Agent tool, so no fresh-context reviewer ran. The two `/code-review` runs ran in forked contexts and acted as the second pass. I graded each of their items with my own probe.
- No command was refused by the permission check in this run.

Intent sources: the bodies and commits of #208, #202 and #205, issue #165, the #208 panel records (`artifacts/review-165-min-grade-clause-*.md`), issues #206 and #207, the merge record `artifacts/reviews/2026-12-11-2100-merge-open-prs.md`, and the previous review.

## Verdict

Fix, then ship. The highest severity is MEDIUM (N1). PR #208 fixes #165 as it claims, and the regenerated data equals a fresh parse. But its new "drop a lone grade floor" rule loses course codes when the floor follows `and`, `or` or `;`. **PR #209** fixes N1, R1, R2 and P4. **Issue #206** (comment) holds N2. **Issue #196** (comment) holds C8 to C12 and the RCA.

```mermaid
flowchart LR
  B["f4810dd (base)"] --> P208["#208 parser fix"] --> P202["#202 review fixes"] --> P205["#205 record"] --> R["5ecc2b0 merge-run records"] --> H["head"]
  P208 -. N1 .-> F["PR #209"]
  R -. R1, R2 .-> F
  P208 -. P4 .-> F
  P208 -. N2 .-> I206["Issue #206"]
  P202 -. C8-C12, RCA .-> I196["Issue #196 (arch Top)"]
```

## Findings

Origin names the pass that gave the candidate. Each kept finding has a probe, a test or a mutant.

### N1 MEDIUM (CONFIRMED, /code-review #208 and own probe): a grade floor next to an operator turns the whole requirement unknown
- `scraper/parser.ts:109`, from PR #208 (`9590d01`).
- Failure: the new orphan rule drops "with a minimum grade of C" when no course comes right before it. After `and`, `or` or `;`, the drop leaves a dangling operator. `primary()` throws, and the catch returns one unknown node for the whole text. The course codes leave `prerequisiteCodes`, so graph edges and unlocks are lost.

| Input | Base `f4810dd` | Head `5ecc2b0` |
|-------|----------------|----------------|
| `CS 5010; with a minimum grade of C` | `all(CS 5010, unknown)` | `unknown` (whole text) |
| `CS 5010 or with a minimum grade of C` | `any(CS 5010, unknown)` | `unknown` (whole text) |
| `with a minimum grade of C or CS 5010` | `any(unknown, CS 5010)` | `unknown` (whole text) |

- No committed catalog has this shape today. A future crawl can bring it in.
- **Fixed in PR #209** (`280eee2`). The drop now happens only after `)` or when the floor is the whole text. The new test failed before the fix. Two sed mutants of the new condition each fail it. Both #208 assertions stay.

### N2 LOW (CONFIRMED, /code-review #208 and own probe): a text with only a grade floor parses to "none"
- `scraper/parser.ts:145`, from PR #208.
- Failure: `Prerequisite(s): with a minimum grade of C` gave `unknown` at the base and gives `none` at the head. The course then shows no prerequisite and no "Needs review".
- **Issue #206** (comment). Reason: the #208 test pins `none`. A change replaces an existing assertion, so it is an owner choice. Recommended option: return `unknown` when every token was dropped.

### R1 LOW (CONFIRMED, own check): the merge-run record says Actions does not run
- `artifacts/reviews/2026-12-11-2100-merge-open-prs.md`, last line, from `5ecc2b0`.
- Failure: it says "GitHub Actions does not run on this org (billing)". `gh api .../commits/<sha>/check-runs` shows "Typecheck, test, and build" `success` on `363decc`, `6b05f56`, `333bca5` and `5ecc2b0`. A later agent can skip CI on this claim.
- **Fixed in PR #209** (`41cc8dd`): a correction section. The old line stays.

### R2 LOW (CONFIRMED, /code-review #208): the wiki index is out of order
- `docs/knowledge/wiki/index.md:8`, from PR #208.
- Failure: the file says "Newest record first", but the 2026-12-11 line sat below 2026-12-04.
- **Fixed in PR #209** (`41cc8dd`).

### P4 nit (CONFIRMED, /code-review #208 and /simplify): the reparse script and the scan test use two grade patterns
- `docs/reviews/2026-12-11-issue165-reparse.mts:39`.
- Failure: the script log can say `gradeNodes=0` while the scan test finds `, with a minimum grade of C`.
- **Fixed in PR #209** (`41cc8dd`). A rerun: `rewritten=false` for each published program.

### C8 to C12 LOW (CONFIRMED, /code-review #202 and own probe): the #147 clip finder has 5 more gaps
- `tests/css-clips.ts`, from PR #202 (`6b05f56`). Probe at head:

| ID | Input | Result | Effect |
|----|-------|--------|--------|
| C8 | `.a\'b { color: red; } main { overflow: clip; }` | `[]` | the guard passes with a clip |
| C9 | unclosed string, then a newline, then `main { overflow: clip; }` | `[]` | the guard passes with a clip |
| C10 | `.a { :scope > & { overflow: clip; } }` | `[".a > .a"]` | wrong element |
| C11 | `@utility x { overflow: clip; }` | `["[class*=\"x\"]"]` | false alarm |
| C12 | class `content-[)]:overflow-clip` | `false` | the guard misses a clip |

- **Issue #196** (comment). Reason: this is the fifth review in a row with new gaps. The owner rule says: stop patching a repeating fix loop, and write the RCA first. RCA below.

### RCA for C8 to C12 (hard-problem-solving)
- Problem: each review finds new gaps in the #147 guard reader. Metric: new gaps per review, 7 then 5. Target: 0.
- Why 1: the finder reads new CSS shapes wrong.
- Why 2: it is a hand-written reader of the CSS grammar. Each patch covers only the shapes that one review tried.
- Why 3: the CSS grammar is open. A real parser already owns it, and `postcss` 8.5.23 is in `package-lock.json`.
- Plan: issue #196. Parse with `postcss`. Keep only selector resolution and the class-token split as own code. Keep every test row and add C8 to C12.
- How it solves the problem: strings, escapes, comments and nesting leave our code, so Why 2 goes away. C8 and C9 close by construction.
- Not built here: a new direct devDependency, `needs-triage` on #196, and open PR #193 on the same file.

### Rejected and known
- `/code-review` #202: "`@layer xyflow` now beats Tailwind utilities". REJECTED as a defect: unlayered v12 CSS also beat every Tailwind layer, so this is parity, as PR #202 claimed. No Tailwind utility sits on an XYFlow element (`grep` of `components/`).
- `/code-review` #208: "a grade floor after a group is dropped" and "two floors: the last wins". Known: issue #206 L1 and L4. Not new.
- `/code-review` #208: "the drift test uses the default layout". Known: a `shortcut:` comment marks it. Architecture candidate A2.

### Arch Top (architecture pass): read the guard CSS with a real parser
- Strength: Strong. Not built (reasons in the RCA). **Issue #196** (comment with the new evidence).

## History claims (record `5ecc2b0`)

| Claim | Command | Result |
|-------|---------|--------|
| Merge commits `c4776b5`, `20546ca`, `fa6bae5` for #208, #202, #205 | `git log --first-parent` | true |
| "All three merges were clean" | `git show --remerge-diff <merge>` | empty for each: true |
| #157, #167, #171, #176, #193 heads are in `master` and stay open (branch base) | `git merge-base --is-ancestor`, `gh api pulls/<n>` | exit 0 each; open; base is a branch: true |
| 418 tests pass | `npm test` at head | 418 pass: true |
| "GitHub Actions does not run on this org" | check-runs | false: R1 |
| No wrong closing keyword in the range | PR bodies of #202, #205, #208; closed issues since 2026-12-10 | only #165 closed, by "Closes #165" in #208, as meant |

## Questions answered

| # | Question | Kind | Answer | What was looked at |
|---|----------|------|--------|--------------------|
| 1 | Intent | diff | #208 meets #165: 2 courses change, grade nodes 7 to 0, data equals a fresh parse. Extra: the orphan drop (N1, N2) | PR body, data diff, drift test |
| 2 | Authority | read | None | No route, guard or service change |
| 3 | Dependents | read | N1: `prerequisiteCodes` and graph edges depend on the parse result | `parseRequirement` callers, `roadmapReport` |
| 4 | Weakened proof | diff | None. 412 to 418 tests; no assertion removed | test diff |
| 5 | One-way doors | diff | None. Data is regenerated from saved text; a rerun is a no-op | reparse script rerun |
| 6 | Order and repetition | read | None. The script is idempotent (`rewritten=false`) | rerun on head and fix |
| 7 | Boundaries | read | None. No secret, no `/tmp` link, no private path in records | records diff |
| 8 | Assumptions about input | read | N1, N2, C8 to C12 | probes |
| 9 | Weight added | diff | None | — |
| 10 | Worth copying | diff | The drift test in `tests/scraper.test.ts`: committed data must equal a fresh parse | — |

## Checks (head `5ecc2b0`, Node v22.23.5)

| Check | Command | Exit |
|-------|---------|------|
| Install | `npm ci` | 0 |
| Test | `npm test` (418 pass, 0 fail) | 0 |
| Typecheck | `npm run typecheck` | 0 |
| Build | `npm run build` | 0 |
| CI | check-runs for `5ecc2b0` | success |

Fix branch `claude/review-fixes-2026-12-12-0131` (PR #209): `npm test` 419 pass (exit 0), typecheck 0, build 0, `git diff --check` 0.

## Not checked

- No live walk (`npm start`) of a page with an N1 shape. No committed catalog has one, so the page would look the same.
- Node 24 (CI) did not run locally. CI runs on PR #209.
- The execution inversion does not apply here: every finding ran as a probe.

## Run record

- Journal fragment: `docs/journal/entries/2026-12-12-past-commits-review-0131.md`. `docs/JOURNAL.md` is left to the merge routine.
