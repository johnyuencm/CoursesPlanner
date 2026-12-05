# Merge run 2026-12-05 21:00 UTC: open PRs of CoursesPlanner

Base: `master` at `5feabe7`. Integration branch: `merge-run/2026-12-05-2100`.

## Merge order

```mermaid
flowchart LR
  P152["#152"] --> P157["#157"] --> P161["#161"] --> P167["#167"] --> P171["#171"]
  P171 --> P154["#154"] --> P163["#163"] --> P159["#159"] --> P158["#158"]
  P158 --> P164["#164"] --> P47["#47"] --> P169["#169"]
```

## Review table

| PR | Pinned head | Kind | Verdict | Review file |
|----|-------------|------|---------|-------------|
| #152 | `341cbb2e` | fix | PASS | `artifacts/review-pr-152-341cbb2.md` |
| #157 | `80c6d1ba` | fix, stacked on #152 | PASS | `artifacts/review-pr-157-80c6d1b.md` |
| #161 | `fa449d59` | fix | PASS | `artifacts/review-pr-161-fa449d5.md` |
| #167 | `8fdabff7` | fix, stacked on #161 | PASS | `artifacts/review-pr-167-8fdabff.md` |
| #171 | `2ad77367` | fix, stacked on #167 | PASS | `artifacts/review-pr-171-2ad7736.md` |
| #154 | `fade9c86` | fix | PASS | `artifacts/review-pr-154-fade9c8.md` |
| #163 | `5daea0c4` | fix | PASS | `artifacts/review-pr-163-5daea0c.md` |
| #159 | `a9c68c6c` | fix | PASS | `artifacts/review-pr-159-a9c68c6.md` |
| #158 | `5e865710` | fix | PASS | `artifacts/review-pr-158-5e86571.md` |
| #164 | `b3fa5a2f` | dependency | PASS | `artifacts/review-pr-164-b3fa5a2.md` |
| #47 | `72ea23b0` | dependency (major type package) | PASS | `artifacts/review-pr-47-72ea23b.md` |
| #169 | `442234d2` | docs | PASS | `artifacts/review-pr-169-442234d.md` |

The reviewer was this agent, which did not write the PRs. No subagent tool was available.

## Not merged

None. All 12 PRs passed.

## Conflicts

- `docs/knowledge/wiki/index.md` and `log.md` (append-only run records): in #161, #167, #154, #163, #159, #169. Both sides kept.
- `tests/planner-page.test.ts` (#154 against #171): both new tests kept.
- `tests/fake-dom.ts` (#163 against #154): comment lines combined. One `get options` getter remains.
- `package.json` and `package-lock.json` (#47 against #164): kept #164, set `@types/node` to 26.6.6. The lock change equals the PR: `@types/node` and `undici-types` only (9 lines added, 9 removed).

## Contract audit

- Stack order kept. Each base head is an ancestor of its stacked head: #152 of #157, #161 of #167, #167 of #171.
- Later fixes remain: `withoutFinalPeriod` (#161) used in `lib/validation.ts` and `lib/course-pages.ts`; `isPlaceholderCourse` (#171) in `lib/course-pages.ts`.
- `worker.ts` uses `unknownPageResponse` (#158).
- `AGENTS.md` of this repo lists no generated file. The wiki index and log hold hand-written run records here.

## Verification (Node v22.23.5, local; CI workflow runs the same three steps on Node 24)

| Check | Tip with #164 | Final tip (with #47) |
|-------|---------------|----------------------|
| `npm ci` | exit 0 | exit 0 |
| `npm run typecheck` | exit 0 | exit 0 |
| `npm test` | exit 0 (400 pass, 0 fail) | exit 0 (400 pass, 0 fail) |
| `npm run build` | exit 0 | exit 0 |
| `git diff --check` | no output | no output |
| `git ls-files -u` | empty | empty |
| `merge-base --is-ancestor` for 12 heads | all ok | all ok |

## Open items

- Issue #174: `@types/node` 26 against `engines >=22` (owner decision).
- Issue #170: follow-ups of PR #158 (existing issue). Issue #110 holds the live CPU measure.
- Stacked PRs #157, #167 and #171 stay open on GitHub. Their heads are merged by SHA.
