---
reviewed_head_sha: 579bf829e26452d5e4574c68fd855c6fc4f34354
---

# Review: #325, the low items of PR #323 (tech_lead + project_manager)

- **Issue:** [#325](https://github.com/johnyuencm/CoursesPlanner/issues/325)
- **Branch:** `claude/325-audit-record-lows`
- **Diff:** `3f613c0..579bf829e26452d5e4574c68fd855c6fc4f34354` (8 commits, 15 files)
- **Seat:** tech_lead and project_manager in one seat. Light copy `.worktrees/seat-325-tlpm`.
- **Date:** 2026-12-23

## Verdict

**PASS-WITH-NITS.** Each acceptance item of #325 is met. No high or medium finding. The 4 low findings below do not block the merge.

```mermaid
flowchart LR
  U1["UA323-1 tests"] -->|"4 mutants red, 5 own mutants red"| P1["met"]
  U2["UA323-2 Owner steps"] -->|"record done, #324 comment after merge"| P2["met, comment open"]
  U3["UA323-3 Node version"] -->|"Node 24 named, 22 vs 24 log"| P3["met"]
```

## Commands and exit codes

Node v22.23.5, npm 10.9.9, in the light copy at `579bf82`.

| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` | 0 | No errors. |
| `npm test` | 0 | tests 522, pass 522, fail 0, skipped 0, todo 0. |
| `node artifacts/issue-325/mutants.mjs` | 0 | `none` green. 4 of 4 wrong records red (test 4 three times, test 7 once). |
| `node docs/reviews/2026-12-23-issue242-mutants.mjs` | 0 | The 10 mutants of PR #323 stay red. |
| Own mutant runner (scratchpad copy, see below) | 0 | 5 wrong records red. 2 escapes found (L1, L2). |
| `gh api repos/johnyuencm/CoursesPlanner/issues/324` | 0 | `open`, 0 comments. The #324 comment is not posted yet. |

The reviewed files did not change. `git status --short` shows only the `node_modules` symlink.

## Own mutants

Each mutant edits a temp copy of `docs/security/audit-decisions.md` in the session scratchpad. The real test file runs on that copy.

| Mutant | Test exit | Failing test |
|---|---|---|
| `none` | 0 | - |
| `parse5` row only says "Yes" | 1 | 7 |
| `@vercel/og` out of the loop and output | 1 | 4 |
| `fflate` row ("Accepted as build only") says "Yes" | 1 | 7 |
| `parse5-parser-stream` out of the loop and output | 1 | 4 |
| `domutils` row says "Yes. No fix." | 1 | 7 |
| `htmlparser2` out of the loop only (output kept) | 1 | 4 and 5 |
| ESCAPE: `domutils` row says "accepted" (lower case) and "Yes" | 0 | none (L1) |
| ESCAPE: `htmlparser2` out, bullet "The loop has no line for `htmlparser2`." put in Recheck | 0 | none (L2) |

## Acceptance criteria

| Item | Done when | Evidence | State |
|---|---|---|---|
| UA323-1 | Each wrong record fails a test. The record passes. | `tests/audit-decisions.test.ts:83-95` (test 4), `:122-129` (test 7). `artifacts/issue-325/mutants-before.log` shows the 4 wrong records green at `3f613c0`. The re-run at `579bf82` shows them red. | Met |
| UA323-2 | The owner items say where to record each answer and what follows a reject. #321 updates the rows. | `docs/security/audit-decisions.md:151-166` (Owner steps), `:10` (link), `:192` (Recheck step 6 reads the answers). | Met in the record. The #324 comment (`artifacts/issue-325/comment-324.md`) waits for the merge, because it links to `master`. |
| UA323-3 | Step 1 names the Node version, or says any supported version gives the same findings. | `docs/security/audit-decisions.md:177-180`. `.github/workflows/ci.yml:28` has `node-version: 24`. `artifacts/issue-325/audit-node22-node24.log` shows the same 14 findings and advisories on Node 22 and Node 24. | Met |

Honest done-state: the run record (`docs/knowledge/wiki/work-lite-2026-12-23-325-audit-record-lows.md`) says that the #324 comment is not posted and that Node 26 did not run. Both are true.

## Findings

### L1 (low): test 7 matches only "Accepted" with a capital A

- **Where:** `tests/audit-decisions.test.ts:127` (`/\bAccepted\b/`).
- **What:** a row with "accepted by an agent" and "Yes" passes. The record writes "Accepted" in each row now, so the risk is small.
- **Proof:** own mutant "lower case accepted + Yes", test exit 0.

### L2 (low): any line in the file can free a chain package, not only an Evidence bullet

- **Where:** `tests/audit-decisions.test.ts:88`. The filter reads the whole `doc`, not `section("Evidence")`.
- **What:** the test name and the failure message say "Evidence". A bullet "The loop has no line for `x`." in another section also frees `x`. The bullet needs no reason after its first sentence.
- **Proof:** own mutant "bullet in Recheck", test exit 0. This is a known escape hatch by design. A reviewer must still read each such bullet.

### L3 (low): the npm 10 fix-hint list in Recheck step 1 is not complete

- **Where:** `docs/security/audit-decisions.md:180`.
- **What:** the line says npm 10.9.9 shows `fixAvailable: true` for `css-select` and `parse5`. The log `artifacts/issue-325/audit-node22-node24.log` shows `true` for 6 packages: `cheerio-select`, `css-select`, `css-what`, `parse5` and the two `parse5` adapters.
- **Related, older text:** `docs/security/audit-decisions.md:50` says "npm offers only `cheerio` 0.22.0 as a fix" for `css-what`. That is true for npm 11.19.1, not for npm 10.9.9. The diff did not add this line.

### L4 (low): Owner steps do not say what follows a "yes" to the optional overrides

- **Where:** `docs/security/audit-decisions.md:151-166`.
- **What:** step 1 covers where to answer each item. Steps 2 to 4 cover the rows, the rule and the vinext page. The item "Decide on the optional `fflate` and `parse5` overrides" (`:10`) has no next step. #325 asks only for "what follows a reject", so this is outside the done-when text.

## Checked with no finding

- Tests are not over-fit. Test 4 reads the package names from the table and the loop. It does not list names. Test 7 reads the last two cells of each row. No test is skipped, deleted or loosened. Test 4 keeps the old first-package check (`:92`).
- The `cheerio-select` bullet change (`docs/security/audit-decisions.md:120`) is needed. Without it, the extended test 4 fails on `master` (`artifacts/issue-325/red-slice1.log`).
- The 8 in-page anchors resolve to headings: `decisions`, `evidence`, `owner-steps`, `recheck`, `vinext-advisories` and the three "Why" headings.
- The Node facts are correct: CI uses Node 24. `engines` allows `^22.23.0 || ^24.22.0 || ^26.12.0`. The log names Node 22.23.5 / npm 10.9.9 and Node 24.22.3 / npm 11.19.1.
- `artifacts/issue-325/comment-324.md` matches the Owner steps. The versions in it (`vinext` 1.4.9, `@vinext/cloudflare` 1.5.1) match the **Base** line.
- `mutants.mjs` writes only to a new temp folder and exits 2 when a mutation does not apply. No product file changes. `package.json` and the lockfile do not change.
