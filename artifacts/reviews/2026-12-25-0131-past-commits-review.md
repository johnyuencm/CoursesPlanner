# Past-commit review: CoursesPlanner, 2026-12-25 01:31 UTC

- Base: `323f9a0e147d3d91d89a194cafe0dc8b84864be7` (head of the 2026-12-24 1340 report)
- Head: `f5c7c5c36ff19f257f674e3624114d76f334b6ca` (`master`)
- Range: 55 commits (9 first-parent), 74 files, +4830 / -365. The clone was deepened first (`git fetch --depth=1000`).
- Verdict: **PASS with one MEDIUM**. R1 is fixed in PR #357. No high finding.
- Method: harness skill `review-past-commits`. Line-level pass: `ocr delegate preview` plus `ocr delegate rule` (this agent did the review), and `/code-review` per PR. No Agent tool in this host, so step 6 (a second reviewer) ran inline: the `/code-review` forks gave the independent pass, and this agent graded their candidates.

```mermaid
flowchart LR
  B["323f9a0"] --> P349["#349 issue 77<br/>5033103"] --> R1["41acba8 records"] --> P348["#348 1340 fixes<br/>df4cfea"] --> R2["2fcb2e0 records"]
  R2 --> P355["#355 issue 353<br/>4c4b22b"] --> P354["#354 deps<br/>a039d51"] --> P356["#356 issue 328<br/>5e40dd8"] --> P347["#347 records<br/>a2b4561"] --> R3["f5c7c5c records"]
```

## Slices and intent

The range fits one pass for code (about 300 changed code lines). The rest is records and logs. Slices follow the merge commits.

| Slice | Intent | Code? | Line-level pass |
|---|---|---|---|
| #349 (`5033103`) | Plan backup names its catalog key and catalog edition; restore refuses another program and warns on another edition (issue 77) | `lib/plan.ts`, `components/app-provider.tsx`, `components/plan-backup.tsx`, tests | `/code-review` PR 349: no important finding |
| #348 (`df4cfea`) | Fixes of the 1340 review: Explore map view takes late map code (L2) | `components/explore-workspace.tsx`, test | Not run again. The merge run reviewed it: `artifacts/review-pr-348-79e79b5.md` |
| #355 (`4c4b22b`) | File chooser race in the issue-77 walk, journal index lines (issue 353) | review scripts only | `/code-review` PR 355: no important finding |
| #354 (`a039d51`) | Dependabot minor and patch group, 7 updates | `package.json`, `package-lock.json` | `/code-review` PR 354: no important finding |
| #356 (`5e40dd8`) | Audit record lifecycle table and test (issue 328) | `docs/security/audit-decisions.md`, `tests/audit-decisions.test.ts`, mutant scripts | `/code-review` PR 356: 3 candidates (R1 to R3) |
| #347, `41acba8`, `2fcb2e0`, `f5c7c5c` | Review and merge-run records | records only | No `/code-review`: records only |

## Findings

| Id | Severity | Grade | Question | Location | Disposition |
|---|---|---|---|---|---|
| R1 | MEDIUM | PLAUSIBLE | 3 Dependents | `docs/security/audit-decisions.md`, Owner steps vs Issue states row "Stopped" | Fixed in PR #357 |
| R2 | - | REJECTED | 6 Order | Issue states, assignee after a stop | None |
| R3 | - | REJECTED | 6 Order | Issue states, row "owner closes the PR" | None |
| S1 | - | Covered | 9 Weight | `lib/plan.ts` `CATALOG_KEY` copies `SAFE_ID` of `lib/catalog.ts` | Covered by #350 |

**R1.** The Stopped row tells the owner: "Replace the label `ready-for-human` with `ready-for-agent` on the recheck issue." Owner steps does not have this action. The comment on issue 324 (`artifacts/issue-328/comment-324.md`) says only "Answer the stop issue first". The pull-tickets skill drops each issue with `ready-for-human` (`plugin/skills/pull-tickets/SKILL.md` line 61). So after a stop, the recheck issue can stay out of every run. Evidence: new test 17 fails on `f5c7c5c` with `Owner steps must say: "Replace the label ...`. Nothing executed a real stop, so the grade is PLAUSIBLE.
Fix: one Owner steps bullet, and test 17 checks each owner label change of the table against Owner steps. This follows the RCA `docs/reviews/2026-12-24-rca-audit-record-loop.md`: the test extends the table check, not only the prose.

**R2 (rejected).** The claim: a run that stops keeps its assignment, and pull-tickets skips assigned issues. The pull-tickets skill drops only "assigned to someone else". Runs claim with the owner login, and "Assignee @me" scores +10 (lines 61 and 156). So the assignment does not block the next run.

**R3 (rejected).** The claim: when the owner closes the answers PR, the owner issue keeps a stale link and the answers stay unapplied. The owner is the actor of that row, so the owner knows. Recheck step 7 reads the answers again at the next recheck. The unassign part is R2.

## The review questions

| # | Question | Answer and what was looked at |
|---|---|---|
| 1 | Intent | Met. Issue 77: export writes `catalogKey` and `edition`; restore refuses another key and warns on an old or missing edition (`lib/plan.ts` `parsePlanBackup`). Issue 353: `page.on('filechooser')` before the press. Issue 328: one Issue states table and test 16. #354: the 7 bumps of its body. |
| 2 | Authority | None. Restore reads a local file only. The key check runs before `parsePlan`, so a file of another program cannot reach the plan. |
| 3 | Dependents | R1. `parsePlanBackup`, `serializePlanBackup` and `createPlanBackupDownload` changed signature: each caller (`components/plan-backup.tsx`, `components/app-provider.tsx`, `tests/plan*.test.ts`) is updated; typecheck exit 0. |
| 4 | Weakened proof | None. Tests went 607 → 613 in the range. No test was removed or skipped. |
| 5 | One-way doors | The backup file format gets 2 optional fields. Old files still restore, with a warning. No migration. |
| 6 | Order and repetition | R2 and R3, both rejected. The Explore late-effect fix keeps the state of a view that had the map on its first render (test `tests/explore-map-late-effect.test.ts`). |
| 7 | Boundaries | None. A token and private-key search of the added records found nothing. |
| 8 | Input | Restore checks the key format, the edition length and trim, and the size cap before it parses. The recovery download stays raw text by design. |
| 9 | Weight added | S1, covered by #350. `/simplify` also proposed to turn one nested ternary in `parsePlanBackup` into an early return; not applied, because the code base has 64 such lines and no rule against them. |
| 10 | Worth copying | Test 17 pattern (`tests/audit-decisions.test.ts`): check a doc table against the prose that must follow it. |

## Merge trees and records

| Merge | PR head | Result |
|---|---|---|
| `5033103` #349 | `d122b43` | tree equals PR head |
| `df4cfea` #348 | `79e79b5` | `--remerge-diff` empty |
| `4c4b22b` #355 | `5e9a87a` | tree equals PR head |
| `a039d51` #354 | `862c4f2` | `--remerge-diff` empty |
| `5e40dd8` #356 | `11d9cf3` | `--remerge-diff` empty |
| `a2b4561` #347 | `3ed7bfc` | `--remerge-diff` empty |

Record claims checked against GitHub and git:
- `2026-12-24-1707-merge-pr349.md`: base `323f9a0e`, head `d122b43f`, merge `5033103c`, issues #350 to #352: true.
- `2026-12-24-1826-merge-pr348.md`: base `41acba80`, head `79e79b53`, merge `df4cfeae`, comment 8042307631 on #340: true.
- `2026-12-24-2052-merge-open-prs.md`: base `2fcb2e0`, the 4 heads and merge commits, 613 tests, 14 audit findings, comments on #321 (8046577664) and #324 (8046577292): true.
- Closing keywords: PR bodies close only #77, #353 and #328, as meant. No commit message in the range has one. No issue closed by mistake.

## Checks

On a detached worktree at the head, Node 22.23.5:

| Command | Exit |
|---|---|
| `npm ci` | 0 |
| `npm run typecheck` | 0 |
| `npm test` (613 tests, 613 pass) | 0 |
| `npm run build` | 0 |
| `npm audit --omit=dev` | 1 (14 findings: 6 moderate, 8 high) |
| `npm audit --omit=dev --package-lock-only` on the base lockfile | 1 (the same 14 findings) |
| `npm ls --all` | 0 |
| GitHub check run "Typecheck, test, and build" on `f5c7c5c` | success |

#354 lockfile: each new `resolved` URL is on `registry.npmjs.org`. The audit result does not change. The `wrangler` bump starts the recheck of issue 321; the merge run wrote that on #321.
On PR #357: typecheck 0, test 0 (614 pass), build 0, both mutant runners 0.

## Other passes

- `/simplify`: ran in a throwaway worktree (soft reset to the base). One proposal (question 9). The diff was not committed.
- `/open-code-review:review`: skipped on a cloud host.
- Architecture: `2026-12-25-0131-architecture-review.html`. Top: one catalog identity rule for the catalog check and the plan backup. Covered by #350 (open, `ready-for-agent`), so no arch PR and no new issue.
- Open work first: no open PR at the start. No open fix(review) or refactor(arch) PR.

## Not checked

- The Evidence loop of the audit record (bundle counts). The 2052 merge run reports it as exit 0.
- Node 24. CI on GitHub passed on the head with its own Node.
- The live walks (`docs/reviews/2026-12-24-issue77-live-walk.cjs`, `...-pr348-live-walk.cjs`) did not run again.
- A real recheck stop (R1) did not run. Only the test shows the gap.
