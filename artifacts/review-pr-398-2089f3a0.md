# Review of PR #398 at `2089f3a0` (dependabot npm-minor-patch group)

- Head: `2089f3a0b766b67722f316842efc40d92c6df1ff`. Base: `master` at `dd6286e1`. Merge base: `dd6286e1`.
- Author: `dependabot[bot]`. Reviewer: merge-run agent 2026-12-31 2052 (group B). The reviewer wrote no commit on this PR.
- Intent: bump 6 packages in the `npm-minor-patch` group. No linked issue. No comments.

## Delta

| Package | Old | New | Field |
|---------|-----|-----|-------|
| `lucide-react` | 1.94.0 | 1.96.0 | dependencies |
| `@cloudflare/vite-plugin` | 2.2.1 | 2.2.3 | devDependencies |
| `@vitejs/plugin-react` | 6.3.1 | 6.4.0 | devDependencies |
| `cf` | 1.2.0 | 1.4.0 | devDependencies |
| `vite` | 8.4.5 | 8.4.6 | devDependencies |
| `wrangler` | 4.176.2 | 4.177.0 | devDependencies |

Lockfile: transitive bumps (`rolldown` 1.5.1 -> 1.6.0 and its bindings, `@oxc-project/types`, `@rolldown/pluginutils`, `@cloudflare/runtime-types` 1.0.8).
The 650 removed lines are the `cloudflare` SDK 5.2.0 tree (`node-fetch`, `form-data`, `agentkeepalive` and their helpers).
`cf` 1.4.0 no longer depends on it. Its dependencies are now `@cloudflare/build-output-utils`, `@cloudflare/config`, `@cloudflare/runtime-types` and `miniflare`.
Nested `miniflare` and `undici` copies under `@cloudflare/runtime-types` and `@cloudflare/vite-plugin` are gone (deduplicated).

Every added lockfile entry resolves from `https://registry.npmjs.org/` with an `integrity` hash.
The 6 entries without `resolved` are the bundled `@tailwindcss/oxide-wasm32-wasi` children, as on `master`.
No `package.json` script, override or engine field changes. Versions stay exact (no range).

## Checks

On the merged tip (`#398` then `#397`), Node 22 (CI uses Node 24):

| Command | Exit |
|---------|------|
| `npm ci` | 0 |
| `npm run typecheck` | 0 |
| `npm test` (653 of 653 pass) | 0 |
| `npm run build` | 0 |
| `npm audit` | 1 (20 findings: 6 moderate, 14 high, 0 critical) |

PR check "Typecheck, test, and build" at the head: success.

`npm audit --package-lock-only` on the `master` lockfile gives the same 20 findings for the same 20 packages.
The bump adds no finding and removes none.
The 20 findings are more than the 14 in `docs/security/audit-decisions.md` (2026-12-25). New `ws` advisories (for example GHSA-rx28-c24h-x234) make the `ws` -> `miniflare` -> `wrangler` chain high.
`ws` is in the accepted dev/build class of the owner decision.

## Findings

- **LOW (process).** `AGENTS.md` and `docs/security/audit-decisions.md` say a `wrangler` bump starts the npm audit recheck. This PR bumps `wrangler`. The recheck is not part of a merge run. A comment on issue #361 asks for the early recheck and gives the 20 findings.

No high or medium finding.

## Verdict

**PASS.** Logs: `artifacts/reviews/logs-merge-run-2026-12-31-2052/`.
