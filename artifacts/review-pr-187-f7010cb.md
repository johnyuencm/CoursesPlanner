---
reviewed_head_sha: f7010cb2423b754f9abda0615e149a7ac74259bb
---
# Review: PR #187 (issue #155), head f7010cb

Seat: tech_lead + project_manager (2-seat panel, small ticket). Base: be32359. Diff: 7 files, +135/-22.

## Verdict

**PASS.** No high or medium findings. Three low findings. None blocks the merge.

## Flow after the change

```
--list-* / GET /universities* -> readCrawlDirectory -> readState(read = readServedPrograms)
                                                        lost + published   -> throws missing-programs (404, same text as app)
                                                        absent + unpublished -> queued
                                                        absent + status ready -> "Completed discovery is missing its program directory" (CLI) / generic 503 (service)
crawlRoadmaps (roadmaps.ts:136)  -> readState(default read = readPrograms)  -> missing list = discover again (#117, unchanged)
```

## Findings

| Severity | File:line | Finding |
|---|---|---|
| low | tests/snapshot-manifest.test.ts:144-162 | The service checks the 404 body for the three `/universities` routes. It does not check the log line for those 404 answers. Only the 503 case checks the log (`log.mock.calls.at(-1)`). `roadmapReadAnswer` (lib/roadmap-reader.ts:43-48) logs `missing-programs`, so the code is correct. The log text for the lost-list path is not pinned in this test for the service. |
| low | tests/snapshot-assets.test.ts:11-24 | The test fakes `cloudflare:workers` with `module.register` and a `globalThis.fakeAssets`. The hook stays for the whole process. It is safe because `tsx --test` runs each file in its own process (package.json:11). If the suite moves to `--test-isolation=none`, the hook leaks into other files. |
| low | catalog-service/roadmaps.ts:71, catalog-service/server.ts:97, catalog-service/cli.ts:52 | One lost published list now fails all of `--list-universities` and `GET /universities` (404). Before, that university showed "queued". This matches the app (`/api/roadmaps` with no query also gives 404, tests/snapshot-manifest.test.ts:121). The per-university shape is out of scope and is filed as #186 (C3). Noted, not a defect of this PR. |

## Correctness checks

- Crawler path unchanged (#117): `crawlRoadmaps` calls `readState(university, rootDir, now)` at catalog-service/roadmaps.ts:136. The default `read` is `readPrograms`. The #117 reset test now also writes `data/published.json` (tests/roadmaps.test.ts:387-388). So a mutant that gives `readServedPrograms` to the crawler fails that test. Good.
- One rule, no copy: `readServedPrograms` is exported and reused (lib/roadmap-reader.ts:160). No text or rule is copied into catalog-service.
- Order in `readState`: the status file is parsed first, then the list is read. A broken status file still names its path. A published lost list throws before the "ready" check, so the true cause ("missing") wins over the status text. Correct.
- Worker guard (lib/snapshot-assets.ts:34): the new test kills the mutant that removes `.catch`. That mutant gives a `SyntaxError`, and the test asserts `name: "Error"` plus the message prefix. The test also checks that a failed fetch is forgotten (memo) and that a valid JSON asset still works. An unlisted file gives `undefined`.
- Old test change (tests/snapshot-manifest.test.ts:283-287): it asserted `programs: []` for a deleted published folder. It now asserts the lost-list error. This is the intended behavior change for #155, not a loosened test.

## Docs vs code

docs/deploy.md:61-68 matches the code:
- "The app and the catalog service answer 404 with ..." : matches `ROADMAP_READ_ERRORS["missing-programs"]` and the new test.
- "`--list-*` fails with 'Completed discovery is missing its program directory'" : matches catalog-service/roadmaps.ts:56 and the test.
- "The catalog service answers the generic 503 and logs that text" : matches lib/roadmap-reader.ts:48-49 and the test.
- The `shortcut:` comment on `isPublished` points to "Published snapshots" in docs/deploy.md. That heading exists (docs/deploy.md:47).

## Acceptance map

| # | Acceptance item | Evidence | State |
|---|---|---|---|
| 1 | CLI `--list-*` and catalog service give the same lost text as the app; reuse `readServedPrograms` | catalog-service/roadmaps.ts:71; lib/roadmap-reader.ts:160 export; test "the CLI --list-* commands and the catalog service tell a lost list from a queued one" | Done. Service body = app text. CLI gives the detail text with the path, as `--roadmap` does (#136 convention). |
| 2 | Record the decision for the unpublished-crawl case | docs/deploy.md:64-68 (keep "queued", reason, recovery, revisit trigger); shortcut comment lib/roadmap-reader.ts:140-142; test pins both answers | Done |
| 3 | Test for the Worker guard at lib/snapshot-assets.ts:34 | tests/snapshot-assets.test.ts (new, 2 tests) | Done |
| 4 | typecheck, test, build pass | typecheck and test re-run by this seat (below). Build not re-run by this seat (instruction: skip). Implementer reports build exit 0. | Done for typecheck and test. Build: implementer claim only. |
| - | Out of scope C3/C4 | Filed as #186 | Correctly split |

## Commands run

| Command | Where | Result |
|---|---|---|
| `git diff be32359 f7010cb` | review copy | 7 files, +135/-22, read in full |
| `gh api repos/johnyuencm/CoursesPlanner/issues/155` | - | acceptance read |
| `gh api repos/johnyuencm/CoursesPlanner/issues/186` | - | C3 and C4 present |
| `npm run typecheck` | review copy at f7010cb | exit 0 |
| `npm test` | review copy at f7010cb | 407 tests, 407 pass, 0 fail, 0 skipped, 0 todo; exit 0 |

Not run: `npm run build` (skipped as instructed), `next dev` (not allowed), a live catalog server.
