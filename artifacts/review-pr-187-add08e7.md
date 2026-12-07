---
reviewer: this agent, which did not write the PR
reviewed_head_sha: add08e76ad962f525b9637eec8194b45058473a0
base_main: be32359
verdict: PASS
date: 2026-12-07
---

# Review of PR #187 at `add08e7`

- **Kind:** fix, with its review records and run records.
- **Verdict:** PASS. No HIGH finding.

## Checked

- Scope: the diff does what the body says. The operator views (`--list-*`, catalog service `/universities` routes) read the list with `readServedPrograms`. The crawler keeps `readPrograms` (`readState` default argument, `catalog-service/roadmaps.ts:136`).
- Callers: `readCrawlDirectory` has two callers, `catalog-service/cli.ts` and `catalog-service/server.ts`. Both are operator views.
- Tests: `tests/snapshot-manifest.test.ts` asserts the 404 body, the CLI text, the queued state and the 503 cause. `tests/snapshot-assets.test.ts` asserts the Worker guard error and the retry. `tests/roadmaps.test.ts` proves a published reset still discovers again.
- Commits after the panel head `f7010cb` touch only review records, journal entries and wiki records. `ce5bc26` changed `docs/deploy.md`, and `add08e7` reverted it.
- Cited SHAs: each SHA of this repo resolves with `git cat-file -t`. `47fdb5c`, `504b4e4` and `fa8d4ea` are OpenApps SHAs. `8e9c812` is the harness clone.
- No secret, no conflict marker, no `/tmp` link, no script in HTML.
- `docs/JOURNAL.md` does not change. The wiki log gets one appended line, as `docs/README.md` asks.
- Merge result: `npm ci` 0, `npm run typecheck` 0, `npm test` 0 (407/407), `npm run build` 0.

## Findings

- LOW: one lost published list fails the whole `--list-universities` and `GET /universities` view. Tracked in #186 (C3).
- LOW: the panel lows (operator text, log assert, test fake scope). Tracked in #188.

## Not checked

- Node 24 (CI). Local runs use Node 22.23.5.
- A deploy to the Worker.
