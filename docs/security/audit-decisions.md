# npm audit decisions

- **Scope:** `npm audit --omit=dev`. npm counts these packages as the production tree. The Worker runs only the code that the build writes to the Worker bundle, `.cloudflare/output/v1/workers/default/bundle` (`dist/server` before #269).
- **Date:** 2026-12-15. **Issue:** [johnyuencm/harness#262](https://github.com/johnyuencm/harness/issues/262). This record also answers [#201](https://github.com/johnyuencm/CoursesPlanner/issues/201).
- **Base:** `master` at `af504f7`: `next` 16.5.1, `vinext` 1.4.8, `@vinext/cloudflare` 1.5.1, `wrangler` 4.171.1.
- **Result:** 10 moderate findings before. 9 moderate findings after. No high or critical finding. `npm audit` with the dev tree gives the same 9 findings.
- **Owner decision** (delegated to an agent, 2026-12-05, on harness#262): accept `ws`, `fflate` and `terser` as dev/build only. Recheck on 2027-01-05, or at the next `vinext` or `wrangler` bump, whichever is first. This record adds `@vinext/cloudflare` and `cheerio` to the triggers; follow the list in [Recheck](#recheck).
- **Open owner items:** the `css-what` acceptance ([Why `css-what` stays](#why-css-what-stays)), the optional `fflate` override ([Why `fflate` stays](#why-fflate-stays)), and the routine prompt step ([johnyuencm/harness#385](https://github.com/johnyuencm/harness/issues/385)).
- **Next recheck:** [#242](https://github.com/johnyuencm/CoursesPlanner/issues/242).

## Decisions

npm lists each package on a vulnerable chain as a separate finding. This table has one row for each chain.

| Finding | Advisories | Version | Decision | In the Worker bundle? |
|---|---|---|---|---|
| `ws` (high) | GHSA-37g9-w4hg-h9qr | 8.21.0 and 8.22.0 → 8.23.1 | Fixed on `master` before this record. The Dependabot group bump `a23961d` (2026-12-10) moved `ws` out of the range `>=8.0.0 <8.23.0`. No action. | No |
| `terser` (moderate) | GHSA-6jpm-p5cq-9q44 | 5.51.2 → 5.51.4 | Upgraded in the lockfile only. `vite` (peer `^5.16.0`) and `minimizer-webpack-plugin` (`^5.51.0`) allow 5.51.4. | No. It is a build tool. |
| `fflate` (moderate), with `satori`, `@vercel/og`, `vinext` and `@vinext/cloudflare` | GHSA-px8p-9vwx-vf98 | 0.7.3 | Accepted as build only. See [Recheck](#recheck). | No |
| `css-what` (moderate), with `css-select`, `cheerio-select` and `cheerio` | GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff | 6.2.2 | Accepted as local operator tools only. See [Recheck](#recheck). | No |

```mermaid
flowchart LR
  V["vinext 1.4.8"] -->|"pins 1.0.3"| O["@vercel/og"] -->|"pins 0.33.5"| S["satori"] -->|"pins 0.7.3"| F["fflate"]
  C["cheerio 1.2.0"] -->|"^2.1.0"| CS["cheerio-select 2.1.0"] -->|"^5.1.0"| SEL["css-select 5.2.2"] -->|"^6.1.0"| W["css-what 6.2.2"]
```

### Why `fflate` stays

- The fix is `fflate` 0.7.5. `satori` 0.33.5 pins `fflate` 0.7.3, and its dependency `@shuding/opentype.js` asks for `^0.7.3`.
- npm offers only `vinext` 0.2.1 as a fix. That is a major downgrade.
- `vinext` 1.4.9 (2026-12-14, the latest) also pins `@vercel/og` 1.0.3. It does not clear the finding.
- The app imports no `next/og`, `@vercel/og` or `ImageResponse`. The build leaves `satori` and `fflate` out of the Worker bundle (see [Evidence](#evidence)).
- The advisory needs a malformed ZIP64 archive in `unzipSync`. The Worker does not contain that code.
- Owner option (not done): a scoped override in `package.json`, `"overrides": { "satori@0.33.5": { "fflate": "0.7.5" } }`. A test in a scratch copy cleared the 5 findings of this chain. The lockfile change was the `fflate` entry only. The test did not run the build or the tests. The override is not done, because the owner accepted `fflate`. Also, each `vinext` bump must then check the override.

### Why `css-what` stays

- The fix is `css-what` 8.1.0. `cheerio-select` 2.1.0 is the latest version, and it asks for `css-what` ^6.1.0 and `css-select` ^5.1.0. `cheerio` 1.2.0 is the latest version. So no non-major fix exists.
- npm offers only `cheerio` 0.22.0 as a fix. That is a major downgrade.
- npm shows `fixAvailable: true` for `css-select`. `npm audit fix --dry-run` does not change it, because `css-select` 7.0.0 is outside the `cheerio-select` range.
- The 2026-12-06 audit did not show `css-what` (harness#262 lists the 10 findings of that day). So the owner decision does not name it. This record applies the same rule: no non-major fix, and not in the Worker.
- Only local operator tools load `cheerio`: `scraper/parser.ts`, `catalog-service/courseleaf.ts` and `catalog-service/adapters.ts`. They run with `npm run catalog:refresh`, `npm run catalog:serve` and `npm run dev`. The Worker has no crawler (see "Production vs local" in the README).
- `app/api/catalog/route.ts` imports `@/scraper/refresh` only when `NODE_ENV` is `development`. The production build removes that branch.
- The advisories need a selector from an attacker. All selectors are repo constants: literals in the code, and `catalog-service/courseleaf/northeastern.json`, which `parseCourseLeafConfig()` checks.

### Evidence

Commands on `f767997` (the `terser` update), with Node 22.23.5 and npm 10.9.9:

```bash
npm ci
npm audit --omit=dev
npm run build
for p in fflate 'invalid zip data' node_modules/ws WebSocketServer 'Invalid WebSocket frame' \
  258EAFA5-E914-47DA-95CA-C5AB0DC85B11 terser minify_sync satori @vercel/og ImageResponse \
  cheerio css-what 'Unmatched selector'; do
  printf '%s: %s\n' "$p" "$(grep -rlF -- "$p" .cloudflare/output/v1/workers/default/bundle | wc -l)"
done
```

Output of the loop (the number of files in the Worker bundle that contain the string). The 2026-12-15 run used `dist/server`. The 2026-12-17 run on `.cloudflare/output/v1/workers/default/bundle` (#269) gave the same output:

```text
fflate: 0
invalid zip data: 0
node_modules/ws: 0
WebSocketServer: 0
Invalid WebSocket frame: 0
258EAFA5-E914-47DA-95CA-C5AB0DC85B11: 0
terser: 0
minify_sync: 0
satori: 0
@vercel/og: 0
ImageResponse: 0
cheerio: 0
css-what: 0
Unmatched selector: 0
```

- Each string is a package name or a string from the package code. The base `af504f7` gave the same output.
- Control for the strings: they are in the packages. `invalid zip data` is in 6 files of `node_modules/fflate`. The WebSocket GUID is in 1 file of `node_modules/ws`. `minify_sync` is in 6 files of `node_modules/terser`. `Unmatched selector` is in 2 files of `node_modules/css-what`.
- Control for the grep: `vinext` is in 824 of the 929 files in `dist/server` (2026-12-15), and in 55 of the 153 files in the bundle (2026-12-17). Since #269, `dist/server` holds only prerender data. Do not grep it for Worker code.
- A bare `grep -rlw ws` on `dist/server` (2026-12-15) or on the bundle (2026-12-17) finds 3 files. Each match is a short name that the minifier made, for example `function ws(e)`. It is not the `ws` package.
- `vinext-externals.json` is `[]`. Since #269 it is in `.cloudflare/output/v1/workers/default/`, before that in `dist/server`. The build bundles all Worker code, so no npm package stays external.

## vinext advisories

The Worker bundle holds vinext code, not Next.js server code. A `next` advisory alone does not show the production risk. Each advisory check must also cover `vinext` and `@vinext/cloudflare`.

- Read https://github.com/cloudflare/vinext/security/advisories and the vinext release notes.
- Ask the npm bulk advisory endpoint. It uses data from the GitHub Advisory Database:

```bash
curl -s -X POST -H 'content-type: application/json' \
  --data "{\"vinext\":$(npm view vinext versions --json),\"@vinext/cloudflare\":$(npm view @vinext/cloudflare versions --json)}" \
  https://registry.npmjs.org/-/npm/v1/security/advisories/bulk
```

- On 2026-12-15 the result was `{}`. The endpoint has no advisory for any of the 98 `vinext` versions or the 32 `@vinext/cloudflare` versions.
- Control: the same endpoint gives GHSA-px8p-9vwx-vf98 for `fflate` 0.7.3 and GHSA-6jpm-p5cq-9q44 for `terser` 5.51.2. It gives no advisory for `fflate` 0.7.5, `terser` 5.51.4 or `next` 16.5.1.
- In `npm audit`, a GHSA link under `vinext` or `@vinext/cloudflare` is an advisory of that package. "Depends on vulnerable versions of ..." is an inherited finding.

### The security review routine

- The routine that filed harness#259 on 2026-12-01 has no definition in a repo of this workspace. A check of the first page of the account's cloud scheduled tasks did not find it. A cloud session cannot list desktop-local scheduled tasks. This record does not change a routine or a scheduled task. [johnyuencm/harness#385](https://github.com/johnyuencm/harness/issues/385) tracks the owner action.
- The "Security advisories" section of [`AGENTS.md`](../../AGENTS.md) points each agent in this repo to this file.
- Owner action: add this step to the prompt of that routine: "For CoursesPlanner, check advisories for `vinext` and `@vinext/cloudflare`, not only `next`. Follow `docs/security/audit-decisions.md`."

## Recheck

Recheck on 2027-01-05, or at the next bump of `vinext`, `@vinext/cloudflare`, `wrangler` or `cheerio`, whichever is first.

[#242](https://github.com/johnyuencm/CoursesPlanner/issues/242) tracks the next recheck.

1. Run `npm ci`, then `npm audit --omit=dev`.
2. Upgrade each finding that has a non-major fix (a patch or minor version in range). Do not run `npm audit fix --force`: today it installs `vinext` 0.2.1 and `cheerio` 0.22.0, which are major downgrades.
3. For a finding with no non-major fix:
   - Accept it, with a row in the table, only when the package is not in the Worker bundle (step 4) and the advisory is not in `vinext` or `@vinext/cloudflare`.
   - Otherwise stop. Open an issue for the owner with the advisory, the chain and the step 4 result.
4. Run `npm run build`, then the Worker bundle loop in [Evidence](#evidence). Each count must be 0. Add the package names of new findings to the loop. A count above 0 means the code is in the Worker: open an owner issue as in step 3.
5. Do the [vinext advisories](#vinext-advisories) check. The pass result is `{}`. Any advisory: open an owner issue.
6. Update this file: the date, the result, the table and the next recheck date. Open a new recheck issue for that date.
