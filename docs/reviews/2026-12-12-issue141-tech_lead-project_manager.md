---
reviewed_head_sha: 3a8f5c7469230dea35f2a824878b45904f8b2a43
---

# Issue #141 review: tech_lead + project_manager (one seat)

- Issue: #141 "Planner: one name for the plan checks; "term order only" undercounts them".
- Head: `3a8f5c7`. Base: `origin/master` `7029015`.
- Review copy: detached worktree `.worktrees/seat141`. No code file was changed. Mutants were reverted with `git checkout -- .`.
- Role: independent review. The implementer record is `docs/reviews/2026-12-12-issue141-verification.md`. This review checks its claims.

## Verdict

**FAIL** (one blocker, B1). The core change is correct and well tested. B1 is small and fixable in this branch.

```mermaid
flowchart LR
  K["lib/types.ts<br/>PlanIssue kind: 5 kinds"] -->|Record type| C["lib/validation.ts<br/>PLAN_CHECKS, PLAN_CHECK_LIST"]
  C --> H["Map heading: OK (N2 length)"]
  C --> S["Map status card: OK"]
  C --> M["Map meta description: OK (N1 length)"]
  C --> R["Rail, empty plan, both tiers: OK"]
  C --> T["Chain toast: OK"]
  V["Plan validity card<br/>'catalog-based checks'"] -. "B1: not wired, 6th name" .- C
```

## Commands run (in the seat)

| Command | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm test` | 421 tests, 421 pass, 0 fail, 0 skipped, 0 todo |
| `npm run build` | exit 0, "Build complete." Then `dist/` and `.vinext/` deleted. `git status` shows only the `node_modules` symlink. |
| `grep -rn MAP_TIER_CHECKS` (ts, tsx, md) | No code hit. Only history docs (`docs/knowledge/wiki/...126...`, the #141 verification record). |
| `git merge-tree --write-tree 3a8f5c7 origin/claude/153-board-loaded-live` (`8f356b1`) | One conflict, `components/planner-board.tsx` line 322 (`PageHeading`). The #153 side still uses `MAP_TIER_CHECKS` on that line. No other #153 file uses it. |

## Mutants (own runs, all reverted)

| Mutant | Result |
|---|---|
| Map status card text: `Plan checks: {PLAN_CHECK_LIST}.` to `Plan checks {PLAN_CHECK_LIST} only.` | Killed. `tests/planner-page.test.ts` test 3 (#141) fails. |
| `PLAN_CHECKS.credits`: `"credit values"` to `"credits"` | Killed. Unit test (#141) and page test (#141) both fail. |
| Rail line: `Checked: {PLAN_CHECK_LIST}.` to `Checked: prerequisites.` | Killed. Page test (#141) fails. |

Type check by reading: `Record<PlanIssue["kind"], string>` requires each of the 5 kinds. A missing key or an excess key in the object literal fails `tsc`. The unit test also ties the keys to the kinds that `validatePlan` raises at run time. So a named kind that no check raises also fails. The implementer M5 claim is correct.

## Tech lead checks

| Item | Result |
|---|---|
| Correctness | `PLAN_CHECK_LIST` is a module constant. Object key order is fixed. The join is correct for 5 items. |
| Types | `Record` over `PlanIssue["kind"]` is correct. The single source of truth is the type union in `lib/types.ts:223`. |
| SSR and client parity | No `Intl.ListFormat`, no locale API. The same constant renders on server and client. `Array.prototype.at` passes `tsc` for the configured lib. |
| Dead code | `MAP_TIER_CHECKS` is removed from `lib/requirements-v2.ts`, `components/planner-board.tsx` and `app/[universityId]/[programId]/planner/page.tsx`. No import is left. |
| Dependencies | `package.json` and the lockfile do not change. No new dependency. |
| Tests | The page test asserts literal full sentences on both tiers. It also bans "term order" on both tiers. No test was skipped, deleted or loosened. Four old literals were removed from the #126 test. The new #141 test asserts their replacements, so coverage did not drop. |
| Security, operations | Text only. No trust boundary, no data path. Rollback is a plain revert. |

## Findings

### B1. Plan validity card keeps a sixth name and a false instruction

- Place: `components/planner-board.tsx:325`.
- Text: `{progress.satisfied ? "Modeled requirements are satisfied." : "Keep resolving catalog-based checks."}`.
- Problem 1: "catalog-based checks" is one more name for the plan checks. The issue asks for one name, "used by the status card, the heading, the rail and the toasts". This card is a status card.
- Problem 2: a Map-tier plan is never satisfied (`lib/requirements-v2.ts:512`). So with 0 issues the card shows "No blocking issues" and then "Keep resolving catalog-based checks." There is nothing to resolve. This is the same class of false text that #141 removes.
- The implementer records it as Risk 2 and defers it, because the text also shows on the Audit tier. That reason is weak. The words "plan checks" are correct on both tiers (`GLOSSARY.md`). The Audit-tier meaning does not change.
- Fix: in that `<p>`, show `"Modeled requirements are satisfied."` when `progress.satisfied`. Else show `"Resolve the plan check issues."` when `progress.issues.length > 0`. Else show `"No plan check issues found."` on the Map tier (or keep the Audit-tier "requirements not yet met" sense, for example `"Some degree requirements are not met yet."`, when `progress.tier === "audit"`). Add the Map 0-issue sentence to the #141 page test, and assert that "catalog-based checks" does not occur.

### N1. Map meta description is 211 to 222 characters

- Place: `app/[universityId]/[programId]/planner/page.tsx:15`.
- Problem: a search result can cut after about 160 characters. Then "saves the plan only in your browser" drops off. That is the privacy fact of the page.
- Fix: put the privacy fact first. For example: `Plan your ${name} terms. The plan saves only in your browser. The planner checks ${checks}.` Update the literal in `tests/planner-page.test.ts:111`.

### N2. Map heading is 142 characters

- Place: `components/planner-board.tsx:317`.
- The live walk shows no sideways scroll at 390 px. The heading wraps to more lines on a phone. Accept. Optional fix: `Arrange semesters. Plan checks run as you go.` and keep the full list on the status card only. This does not block, because the AC asks for the list on the status card only.

### N3. Merge conflict with #153 (PR #213)

- Place: `components/planner-board.tsx:317` (this branch) against the #153 `{loadedStatus}` line.
- Confirmed with `git merge-tree`. The proposed resolution is correct: keep this branch's `PageHeading` line, then the #153 `{loadedStatus}` line. Taking the #153 side would bring back `MAP_TIER_CHECKS` and fail `tsc`.
- Fix: whichever branch merges second resolves this way and reruns typecheck, test and build on the merged tree. The implementer ran typecheck and tests on a trial merge, but not the build. Run the build too.

## Acceptance criteria (#141)

| AC | Code | Evidence | Result |
|---|---|---|---|
| The Map-tier status card lists every check the planner runs. | `components/planner-board.tsx:324` uses `PLAN_CHECK_LIST`. | Page test (#141) literal. Unit test ties list to raised kinds. Own mutant killed. | Met. |
| The Audit tier keeps its meaning. | Audit heading, Requirement groups card, "Review audit" button, notes summary and meta description unchanged. Rail now names the five checks on both tiers. | #126 Audit test unchanged and passes. | Met. |
| `npm test`, `npm run typecheck`, `npm run build` pass. | n/a | Own runs: 421/421, exit 0, exit 0. | Met. |
| Expected: one name and one list in `lib/validation.ts`, used by status card, heading, rail and toasts. | All named places use it, except the Plan validity card. | Read of `components/planner-board.tsx:325`. | Not fully met (B1). |
| Expected: a test ties the list to every `PlanIssue` kind. | `tests/validation.test.ts` (#141) plus the `Record` type. | Own mutant killed. | Met. |
| Optional: `GLOSSARY.md` for "plan check" vs "degree audit". | `GLOSSARY.md` added. | Read. | Met. |

## Honest done-state (PM)

- The verification record is accurate. Its counts, mutants and the merge conflict match my own runs.
- The record names B1 as a risk instead of fixing it. Under the project rule "finish every fixable item", B1 is fixable in this branch and is not a human decision. So it blocks.
- Not checked by me: the live walk in a browser, and a screen reader pass. I relied on the static render in `tests/planner-page.test.ts`.
