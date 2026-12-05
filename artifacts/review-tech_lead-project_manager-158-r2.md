---
reviewed_head_sha: 00a718296d472706b9f6acf56b51fab9e34dcf81
---
# PR #158 review, round 2 (tech_lead + project_manager)

Scope: `git diff 0b4ba98..00a7182` (fix commits a31659d, 459e7a9; 00a7182 adds the round-1 record only).
Copy under test: `.worktrees/seat-158-r2` at 00a7182. All mutants restored (`git status` clean except the `node_modules` link).

## Verdict

**PASS.** Both round-1 medium findings are closed. No open high or medium finding.

## Findings

| # | Rank | Where | Finding |
|---|------|-------|---------|
| R1-1 | closed (was medium) | lib/not-found.ts:8-10, tests/course-pages.test.ts:186-204 | The 404 decision is in `unknownPageResponse(pathname, pages)`. The test calls it with unknown course, unknown program and two real pages. Six mutants fail the suite (table below). |
| R1-2 | closed (was medium) | artifacts/local-check-110.txt, PR body | Records now say 532 bytes. My live run gives the same numbers. The PR body links the round-1 review and says its findings are fixed. |
| 1 | low | tests/course-pages.test.ts:203 | The regex pins the exact `return unknownPageResponse(url.pathname, pages) ?? vinext.fetch(request, env, ctx);` text. A harmless reformat (line break before `??`) fails the suite (mutant `w_reformat`). This is a false red, not a false green, so it is safe. Acceptable for a one-line worker. |
| 2 | low | PR body | The body links `review-tech_lead-project_manager-158-r2.md` and `review-user_advocate-158.md` before they are committed. The r2 file exists now (this file). Make sure the user_advocate file is committed before merge, or the link is dead. The body also has a "Generated with Claude Code" line in the middle, before the appended review section. Cosmetic. |

## Refactor equivalence (check 2)

Old (0b4ba98, worker.ts): `if (isUnknownProgramPath(url.pathname, pages)) return unknownPageResponse(); return vinext.fetch(...)`.
New (00a7182, worker.ts:21): `return unknownPageResponse(url.pathname, pages) ?? vinext.fetch(...)`, with the same predicate inside lib/not-found.ts:9.

- Same predicate, same arguments, same order after the legacy 308 check. The `Response` is always an object, so `??` never falls through on a 404.
- No method check before or after. HEAD and POST get the static 404 in both versions.
- The bundle gets no new import: `lib/course-pages` was already imported by worker.ts at 0b4ba98. It now comes through lib/not-found.ts.
- What reaches vinext: unchanged. Live run below confirms each path class.

| Path class | Old | New (live, port 3158) |
|---|---|---|
| unknown course `<program>/courses/zz-9999` | static 404 | 404, 532 bytes, text/html, `public, max-age=300` |
| unknown program `/zz/yy` | static 404 | 404, 532 bytes, same headers |
| real course `<program>/courses/cs-5800` | vinext | 200, 31137 bytes (vinext) |
| real program `<program>` | vinext | 200, 61271 bytes (vinext) |
| non-program `/nothing` | vinext | 404, 6694 bytes, `global-not-found` (vinext) |
| trailing slash `<program>/courses/cs-5800/` | 308 | 308 to `<program>/courses/cs-5800` |
| legacy slash `<program>/courses/` | 308 | 308 to `<program>/courses` |
| HEAD unknown course | static 404 | 404 |
| POST unknown course | static 404 | 404, 532 bytes |

## Mutant runs (full `npm test`, each restored with `git checkout -- lib worker.ts`)

| Mutant | Change | Result |
|---|---|---|
| invert | lib/not-found.ts: `if (isUnknownProgramPath(...)) return null` | exit 1, 370 pass / 1 fail |
| falseand | lib/not-found.ts: `if (false && !isUnknownProgramPath(...))` | exit 1, 370 / 1 |
| alwaysnull | lib/not-found.ts: `return null;` always | exit 1, 370 / 1 |
| w_vinextonly | worker.ts: `return vinext.fetch(...)` only | exit 1, 370 / 1 |
| w_reorder | worker.ts: `vinext.fetch(...) ?? unknownPageResponse(...)` | exit 1, 370 / 1 |
| w_reformat | worker.ts: line break before `?? vinext.fetch` (harmless) | exit 1, 370 / 1 (finding 1) |

Note: the worker.ts mutants fail only through the source regex. No test runs worker.ts `fetch` itself. The live run covers that gap for this head.

## Evidence (commands and exit codes, in seat-158-r2)

- `npm test`: exit 0, 371 pass, 0 fail, 0 skipped.
- `npx tsc --noEmit`: exit 0.
- `npm run build`: exit 0 ("Build complete.").
- `npx wrangler dev --config dist/server/wrangler.json --port 3158` plus `curl` per path: results in the table above. Process stopped by PID.
- `gh api repos/johnyuencm/CoursesPlanner/pulls/158 --jq '.head.sha, .body'`: head 00a7182; body starts `Refs #110`.

## Scope and done-state (project_manager)

- "Refs #110" is correct. The live CPU target (unknown-course 404 p50 6 ms or lower) is not measured. This session has no Cloudflare credentials, so the `wrangler tail` measurement stays an owner step after deploy. The PR body says so.
- No scope creep. The diff touches only lib/not-found.ts, worker.ts, one test and the records.
