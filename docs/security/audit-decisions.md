# npm audit decisions

- **Scope:** `npm audit --omit=dev`. npm counts these packages as the production tree. The Worker runs only the code that the build writes to the Worker bundle, `.cloudflare/output/v1/workers/default/bundle` (`dist/server` before #269).
- **Date:** 2026-12-23. **Issue:** [#242](https://github.com/johnyuencm/CoursesPlanner/issues/242), the recheck of [johnyuencm/harness#262](https://github.com/johnyuencm/harness/issues/262). The first record (2026-12-15) also answers [#201](https://github.com/johnyuencm/CoursesPlanner/issues/201).
- **Base:** `master` at `9efbfc8`: `next` 16.5.1, `vinext` 1.4.9, `@vinext/cloudflare` 1.5.1, `wrangler` 4.173.1, `cheerio` 1.2.0.
- **Result:** 14 findings: 6 moderate and 8 high. No critical finding. `npm audit` with the dev tree gives the same 14 findings.
- **What changed:** the 8 high findings come from `domutils` and `parse5` advisories that the 2026-12-17 audit did not show. The lockfile has the same versions as on 2026-12-17. `npm audit fix` changes nothing.
- **History:** on 2026-12-15, 10 moderate findings before and 9 after the `terser` update. On 2026-12-17, the same 9 findings after the `vinext` 1.4.9 bump ([#263](https://github.com/johnyuencm/CoursesPlanner/pull/263)).
- **Owner decision** (delegated to an agent, 2026-12-05, on harness#262): accept `ws`, `fflate` and `terser` as dev/build only. Recheck on 2027-01-05, or at the next `vinext` or `wrangler` bump, whichever is first. The `vinext` 1.4.9 bump on 2026-12-17 came first. It started this recheck. This record adds `@vinext/cloudflare` and `cheerio` to the triggers; follow the list in [Recheck](#recheck).
- **Open owner items:** [#324](https://github.com/johnyuencm/CoursesPlanner/issues/324) tracks this list. Answer each item in a comment on #324 ([Owner steps](#owner-steps)). Confirm or reject the `css-what`, `domutils` and `parse5` rows in [Decisions](#decisions). Confirm or reject the rule "local operator tools only": `cheerio` is in `dependencies` (`package.json`), not in the dev/build class of the owner decision. Add a dated reminder or a scheduled task for the 2027-01-23 recheck ([#321](https://github.com/johnyuencm/CoursesPlanner/issues/321)). Read the GitHub advisory page of `vinext` ([vinext advisories](#vinext-advisories)); it gives agents HTTP 403. Decide on the optional `fflate` and `parse5` overrides ([Why `fflate` stays](#why-fflate-stays), [Why `domutils` and `parse5` stay](#why-domutils-and-parse5-stay)). Add the routine prompt step ([johnyuencm/harness#385](https://github.com/johnyuencm/harness/issues/385)).
- **Next recheck:** 2027-01-23, [#321](https://github.com/johnyuencm/CoursesPlanner/issues/321).

## Decisions

npm lists each package on a vulnerable chain as a separate finding. This table has one row for each package with an advisory. The row names the packages that depend on it.

| Finding | Advisories | Version | Decision | In the Worker bundle? |
|---|---|---|---|---|
| `ws` (high) | GHSA-37g9-w4hg-h9qr | 8.21.0 and 8.22.0 → 8.23.1 | Fixed on `master` before the first record. The Dependabot group bump `a23961d` (2026-12-10) moved `ws` out of the range `>=8.0.0 <8.23.0`. No action. | No |
| `terser` (moderate) | GHSA-6jpm-p5cq-9q44 | 5.51.2 → 5.51.4 | Upgraded in the lockfile only. `vite` (peer `^5.16.0`) and `minimizer-webpack-plugin` (`^5.51.0`) allow 5.51.4. | No. It is a build tool. |
| `fflate` (moderate), with `satori`, `@vercel/og`, `vinext` and `@vinext/cloudflare` | GHSA-px8p-9vwx-vf98 | 0.7.3 | Accepted as build only (owner decision). See [Why `fflate` stays](#why-fflate-stays). | No |
| `css-what` (moderate), with `css-select`, `cheerio-select` and `cheerio` | GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff | 6.2.2 | Accepted by an agent on 2026-12-15 as local operator tools only. Owner to confirm. See [Why `css-what` stays](#why-css-what-stays). | No |
| `domutils` (high), with `htmlparser2`, `css-select`, `cheerio-select` and `cheerio` | GHSA-42h4-gpjh-8xhf (high), GHSA-67qx-9g9r-35qr (high), GHSA-qx47-vpjg-465w, GHSA-f3vc-4w2g-4762, GHSA-5pwf-qwq7-cwxj, GHSA-pvqx-4ghw-x6gp | 3.2.2 | Accepted by an agent on 2026-12-23 as local operator tools only. Owner to confirm. See [Why `domutils` and `parse5` stay](#why-domutils-and-parse5-stay). | No |
| `parse5` (high), with `parse5-htmlparser2-tree-adapter`, `parse5-parser-stream` and `cheerio` | GHSA-wp8c-jm64-5g84 | 7.3.0 | Accepted by an agent on 2026-12-23 as local operator tools only. Owner to confirm. See [Why `domutils` and `parse5` stay](#why-domutils-and-parse5-stay). | No |

```mermaid
flowchart LR
  V["vinext 1.4.9"] -->|"pins 1.0.3"| O["@vercel/og"] -->|"pins 0.33.5"| S["satori"] -->|"pins 0.7.3"| F["fflate"]
  C["cheerio 1.2.0"] -->|"^2.1.0"| CS["cheerio-select 2.1.0"] -->|"^5.1.0"| SEL["css-select 5.2.2"] -->|"^6.1.0"| W["css-what 6.2.2"]
  C -->|"^3.2.2"| D["domutils 3.2.2"]
  C -->|"^10.1.0"| H["htmlparser2 10.1.0"] -->|"^3.2.2"| D
  SEL -->|"^3.0.1"| D
  C -->|"^7.3.0"| P["parse5 7.3.0"]
  C -->|"^7.1.0"| TA["parse5-htmlparser2-tree-adapter 7.1.0"] -->|"^7.0.0"| P
  C -->|"^7.1.2"| PS["parse5-parser-stream 7.1.2"] -->|"^7.0.0"| P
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
- npm 11.19.1 offers only `cheerio` 0.22.0 as a fix. That is a major downgrade.
- npm 10.9.9 shows `fixAvailable: true` for `css-what`, `css-select` and `cheerio-select`. `npm audit fix --dry-run` changes none of them. The fixed `css-what` 8.1.0 and `css-select` 7.0.0 are outside the ranges of `cheerio-select` 2.1.0.
- The 2026-12-06 audit did not show `css-what` (harness#262 lists the 10 findings of that day). So the owner decision does not name it. This record applies the same rule: no non-major fix, and not in the Worker.
- Only local operator tools load `cheerio`: `scraper/parser.ts`, `catalog-service/courseleaf.ts` and `catalog-service/adapters.ts`. They run with `npm run catalog:refresh`, `npm run catalog:serve` and `npm run dev`. The Worker has no crawler (see "Production vs local" in the README).
- `app/api/catalog/route.ts` imports `@/scraper/refresh` only when `NODE_ENV` is `development`. The production build removes that branch.
- The advisories need a selector from an attacker. All selectors are repo constants: literals in the code, and `catalog-service/courseleaf/northeastern.json`, which `parseCourseLeafConfig()` checks.

### Why `domutils` and `parse5` stay

- The 2026-12-17 audit of the same lockfile did not show these advisories. The lockfile still has `domutils` 3.2.2 and `parse5` 7.3.0.
- The first fixed versions are `domutils` 4.1.0 and `parse5` 8.1.1. Both are major versions. The latest `domutils` is 4.1.2.
- `cheerio` 1.2.0 is the latest version. It asks for `domutils` ^3.2.2, `htmlparser2` ^10.1.0 and `parse5` ^7.3.0. It also asks for `parse5-htmlparser2-tree-adapter` ^7.1.0 and `parse5-parser-stream` ^7.1.2. So no non-major fix exists.
- npm 10.9.9 shows `fixAvailable: true` for `parse5` and its two adapters. `npm audit fix --dry-run` changes none of them, because each fix is outside a `cheerio` range.
- npm offers only `cheerio` 0.22.0 as a fix for `domutils`. That is a major downgrade. It also installs `domutils` 1.5.1, which is still in the range of 4 of the 6 `domutils` advisories: GHSA-42h4-gpjh-8xhf (high), GHSA-f3vc-4w2g-4762, GHSA-5pwf-qwq7-cwxj and GHSA-pvqx-4ghw-x6gp.
- `cheerio` loads `domutils`, `htmlparser2` and `parse5`. Only local operator tools load `cheerio` (see [Why `css-what` stays](#why-css-what-stays)). The Worker bundle has none of their strings (see [Evidence](#evidence)).
- Five `domutils` advisories and the `parse5` advisory need a crafted HTML document: deep nesting, many nodes or bad surrogate pairs. The local crawler parses pages from the catalog site, which is outside this repo.
- So a crafted catalog page can make a local crawl slow, or stop it. The Worker does not contain these packages.
- GHSA-67qx-9g9r-35qr is about nested feed items in `getFeed()`. `cheerio` and the repo code do not call `getFeed()` or `parseFeed()`.
- Owner option (not done): an override in `package.json`, `"overrides": { "parse5": "8.1.1", "parse5-htmlparser2-tree-adapter": "8.0.2", "parse5-parser-stream": "8.1.1" }`. A test in a scratch copy gave 11 findings: 6 moderate and 5 high. The 3 `parse5` findings cleared. `tsc --noEmit` passed. The 7 test files that load `cheerio` code passed (140 of 140), and the full suite passed (518 of 518). The test did not run `npm run dev`, a live crawl or the build. The override is not done, because these versions are outside the `cheerio` ranges (`^7.x`). Also, the lockfile then has two `domhandler` majors (5.0.3 and 6.0.1), and each `cheerio` bump must check the override. See [the probe record](../reviews/2026-12-23-issue242-override-probe.log).
- The same test with `"domutils": "4.1.2"` added gives 9 findings, all moderate. But it breaks `cheerio`: the 7 test files fail to load with `adapter.isTag is not a function`, and the full suite fails. The `dist` files of 4.1.0 and 4.1.1 differ from 4.1.2 only in `feeds.js`. So no fixed `domutils` version works with `cheerio` 1.2.0.

### Evidence

Commands on `9efbfc8` (`master`, 2026-12-23), with Node 22.23.5 and npm 10.9.9:

```bash
npm ci
npm audit --omit=dev
rm -rf .cloudflare/output
npm run build
B=.cloudflare/output/v1/workers/default/bundle
test -n "$(ls -A "$B" 2>/dev/null)" || { echo "STOP: no Worker bundle at $B. Check that npm run build exited 0. If it did, look for the bundle in .cloudflare/output. Recheck step 4 gives the fix. If the cause is local, fix it and do Recheck step 4 again, one time only. Else stop at Recheck step 6."; false; } &&
while IFS='|' read -r pkg s; do
  printf '%s | %s | control %s | bundle %s\n' "$pkg" "$s" \
    "$(grep -rlF -- "$s" "node_modules/$pkg" | wc -l)" "$(grep -rlF -- "$s" "$B" | wc -l)"
done <<'EOF'
fflate|invalid zip data
satori|Class component is not supported.
@vercel/og|Failed to download dynamic font
ws|258EAFA5-E914-47DA-95CA-C5AB0DC85B11
terser|No symbol name could be generated in create_symbol()
cheerio|cheerio.load() expects a string
css-select|Pseudo-elements are not supported by css-select
css-what|Unmatched selector
domutils|samplingrate
htmlparser2|.write() after done!
parse5|surrogate-in-input-stream
parse5-htmlparser2-tree-adapter|x-attribsNamespace
parse5-parser-stream|Parser can work only with string streams.
EOF
```

Output of the loop. The control count is the number of files in `node_modules/<package>` that contain the string. The bundle count is the number of files in the Worker bundle that contain it.

```text
fflate | invalid zip data | control 6 | bundle 0
satori | Class component is not supported. | control 8 | bundle 0
@vercel/og | Failed to download dynamic font | control 4 | bundle 0
ws | 258EAFA5-E914-47DA-95CA-C5AB0DC85B11 | control 1 | bundle 0
terser | No symbol name could be generated in create_symbol() | control 2 | bundle 0
cheerio | cheerio.load() expects a string | control 4 | bundle 0
css-select | Pseudo-elements are not supported by css-select | control 2 | bundle 0
css-what | Unmatched selector | control 2 | bundle 0
domutils | samplingrate | control 4 | bundle 0
htmlparser2 | .write() after done! | control 3 | bundle 0
parse5 | surrogate-in-input-stream | control 4 | bundle 0
parse5-htmlparser2-tree-adapter | x-attribsNamespace | control 2 | bundle 0
parse5-parser-stream | Parser can work only with string streams. | control 2 | bundle 0
```

- Each string is in the package code, for example an error message. A bundler drops unused code, and the strings in it. `tests/audit-loop-strings.test.ts` builds each package and checks that its string stays wherever code of the package stays.
- Positive control (2026-12-25): a scratch copy got one route that uses the packages of the loop. The loop then found 13 of the 13 strings in the Worker bundle. With `cheerio.load()` as the only use of `cheerio`, it found 12. The bundler then drops all code of `parse5-parser-stream`, so no string of that package can stay. See [the log](../../artifacts/issue-321/positive-control.log).
- The loop has no line for `vinext` and `@vinext/cloudflare`. They are the Worker runtime, so the bundle holds their code. Their finding comes from `@vercel/og`, and the loop checks `@vercel/og`, `satori` and `fflate`.
- The loop has no line for `cheerio-select`. `cheerio-select` has no string that only it uses. It loads `css-select` and `css-what`, and the loop checks both.
- Control for the grep: the `vinext` string `App Route Handler tracing completed without a result` is in 1 of the 153 files in the bundle. So the build keeps such strings. `vinext` is in 55 of the 153 files.
- Since #269, `dist/server` holds only prerender data. Do not grep it for Worker code.
- The 2026-12-15 run (on `dist/server`) and the 2026-12-17 run (on the bundle) used an older loop: 14 package names and code strings, with no control count. Each count was 0.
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

- On 2026-12-15 and on 2026-12-23 the result was `{}`. The endpoint has no advisory for any of the 98 `vinext` versions or the 32 `@vinext/cloudflare` versions.
- Control: the same endpoint gives GHSA-px8p-9vwx-vf98 for `fflate` 0.7.3 and GHSA-6jpm-p5cq-9q44 for `terser` 5.51.2. It gives no advisory for `fflate` 0.7.5, `terser` 5.51.4 or `next` 16.5.1. On 2026-12-23 it also gives the 6 `domutils` advisories for 3.2.2 and GHSA-wp8c-jm64-5g84 for `parse5` 7.3.0.
- The 2026-12-23 cloud session could not open the GitHub advisory page: the session proxy gave HTTP 403. So the bulk endpoint was the only advisory check of that day. No `vinext` release came after 1.4.9 (2026-12-14).
- In `npm audit`, a GHSA link under `vinext` or `@vinext/cloudflare` is an advisory of that package. "Depends on vulnerable versions of ..." is an inherited finding.

### The security review routine

- The routine that filed harness#259 on 2026-12-01 has no definition in a repo of this workspace. A check of the first page of the account's cloud scheduled tasks did not find it. A cloud session cannot list desktop-local scheduled tasks. This record does not change a routine or a scheduled task. [johnyuencm/harness#385](https://github.com/johnyuencm/harness/issues/385) tracks the owner action.
- The "Security advisories" section of [`AGENTS.md`](../../AGENTS.md) points each agent in this repo to this file.
- Owner action: add this step to the prompt of that routine: "For CoursesPlanner, check advisories for `vinext` and `@vinext/cloudflare`, not only `next`. Follow `docs/security/audit-decisions.md`."

## Owner steps

[#324](https://github.com/johnyuencm/CoursesPlanner/issues/324), the owner issue, tracks the open owner items. These steps say how to answer them, and what each answer starts. [Issue states](#issue-states) gives each state of #324 and #321, and who acts next.

1. Write each answer as a comment on #324. Name the item and the answer, for example "`parse5` row: confirm". A ticked box alone does not record an answer.
2. The owner does not need to edit this file. The next recheck ([#321](https://github.com/johnyuencm/CoursesPlanner/issues/321)) reads the comments and updates this file ([Recheck](#recheck), step 7).
   - Confirm: the agent replaces "Owner to confirm" in the row with "Confirmed by the owner on YYYY-MM-DD" and a link to the comment.
   - Reject: the agent replaces the whole Decision cell with "Rejected by the owner on YYYY-MM-DD", a link to the comment and the fix issue. The row must not still say "Accepted by an agent". It also opens a fix issue with the label `ready-for-agent`.
   - A "yes" to an optional override (`fflate` or `parse5`): the agent opens a fix issue with the label `ready-for-agent`, as for a reject. The fix issue starts from the "Owner option (not done)" bullet of [Why `fflate` stays](#why-fflate-stays) or [Why `domutils` and `parse5` stay](#why-domutils-and-parse5-stay). A "no" changes nothing.
   - The agent writes the answer about the rule "local operator tools only" in the **Owner decision** line.
   - When each item has an answer, the merge routine closes the owner issue only after the pull request that applies the answers merges. Its close comment links the merged change. The label `ready-for-human` stays until then ([Issue states](#issue-states)).
   - To start the recheck before 2027-01-23, edit the #321 body: replace the whole sentence that starts with "Start on 2027-01-23" with "Start now." A comment on #321 does not start it.
   - After a recheck stops, answer its stop issue first. Then replace the label `ready-for-human` with `ready-for-agent` on the recheck issue. A pull-tickets run does not take an issue with `ready-for-human` ([Issue states](#issue-states), row Stopped).
   - The pull-tickets routine reads the open issues and their bodies. Its next run can then take #321. A run takes at most 2 tickets, so other tickets can come first.
3. A reject of the rule "local operator tools only" is also a reject of the `css-what`, `domutils` and `parse5` rows. The fix issue starts from these facts:
   - The `parse5` override clears the 3 `parse5` findings ([Why `domutils` and `parse5` stay](#why-domutils-and-parse5-stay)).
   - No fixed `domutils` version works with `cheerio` 1.2.0. The latest `cheerio-select` does not allow the fixed `css-what` 8.1.0.
   - So the fix issue must replace `cheerio` in the local operator tools, or wait for a `cheerio` release that allows the fixed versions.
4. The pass result of the vinext advisory page ([vinext advisories](#vinext-advisories)): no advisory lists the `vinext` or `@vinext/cloudflare` version of the **Base** line as affected.
   - If an advisory lists one of these versions, write its GHSA ID in the #321 body. Also replace the whole sentence that starts with "Start on 2027-01-23" with "Start now." The next pull-tickets run can then do the recheck, with that advisory as a new finding.

## Recheck

Recheck on 2027-01-23, or at the next bump of `vinext`, `@vinext/cloudflare`, `wrangler` or `cheerio`, whichever is first.

[#321](https://github.com/johnyuencm/CoursesPlanner/issues/321) tracks the next recheck. [Issue states](#issue-states) gives each state of #321 and #324, and who acts next.

Do the steps in this order. Step 6 uses the results of steps 4 and 5.

1. Run `npm ci`, then `npm audit --omit=dev`. Write down each finding: the package, the advisories and the chain.
   - Use Node 24, as CI does (`.github/workflows/ci.yml`). Write the Node and npm versions in [Evidence](#evidence).
   - Another Node version in `engines` gives the same findings, because `npm ci` installs the lockfile versions and the advisories come from the registry.
   - On 2026-12-23, Node 22.23.5 and Node 24.22.3 gave the same 14 findings, with the same advisories.
   - The npm version can change the fix hints. npm 10.9.9 (Node 22) shows `fixAvailable: true` for 6 packages: `cheerio-select`, `css-select`, `css-what`, `parse5`, `parse5-htmlparser2-tree-adapter` and `parse5-parser-stream`. For the same 6, npm 11.19.1 (Node 24) shows only the `cheerio` 0.22.0 downgrade. With both versions, `npm audit fix --dry-run` changes no package.
2. Run `npm audit fix`, without `--force`. It installs only versions that the dependency ranges allow. If the lockfile changes, run `npm run typecheck` and `npm test`.
   - `npm audit fix` does not change a version that `package.json` pins. If a direct dependency has a fixed version in the same major, set that version in `package.json`. Then run `npm install`, `npm run typecheck` and `npm test`.
   - A finding that stays after `npm audit fix` and has no such version needs a fix outside a dependency range. Step 6 treats it as a finding with no non-major fix, also when npm shows `fixAvailable: true`.
   - Do not run `npm audit fix --force`. On 2026-12-23 it installs `vinext` 0.2.1, `@vinext/cloudflare` 0.2.1 and `cheerio` 0.22.0.
   - It also downgrades `css-what` to 2.1.3, `css-select` to 1.2.0 and `domutils` to 1.5.1. These are major downgrades.
   - `domutils` 1.5.1 is still in the range of 4 of the 6 `domutils` advisories, one of them high. So `--force` does not even clear the `domutils` finding.
3. Add each package of a new finding to the loop in [Evidence](#evidence). Use a string from the package code, not the package name.
   - A bundle often has no package names. So a zero count for a name is weak proof.
   - `npm test` checks that a bundler keeps the string. If it says that no build has code of the package, add a module to `USES` in `tests/audit-loop-strings.test.ts`.
4. Run `rm -rf .cloudflare/output`, then `npm run build`, then the loop in [Evidence](#evidence). The build must exit 0. Each control count must be above 0. Each bundle count must be 0.
   - A `STOP` line means that the build wrote no Worker bundle at `$B`. Then the loop prints no counts, and the step fails. Step 6 says when you can do this step again.
   - If the build exited 0, look for the bundle in `.cloudflare/output`. A new bundle folder is a local cause. The fix: write the new folder in `B=`, in the **Scope** line and in [How it works](../deploy.md#how-it-works).
5. Do the [vinext advisories](#vinext-advisories) check. The pass result is `{}`.
6. For each finding that has no non-major fix:
   - Accept the finding only when step 4 and step 5 pass. Add or update its row in [Decisions](#decisions).
   - The owner decision names only `ws`, `fflate` and `terser`. For another package, write "Owner to confirm" in its row.
   - Keep "Confirmed by the owner on YYYY-MM-DD" in a row while its advisories stay the same. Do not change it back to "Owner to confirm". If the row gets a new advisory, write "Owner to confirm" again.
   - Keep "Rejected by the owner on YYYY-MM-DD" and its links in a row while the finding stays. Do not accept that row again.
   - If step 4 or step 5 fails, stop, also when no finding needs this step. If the cause is local, first fix it and do the failed step again, one time only. A local cause is, for example, no `npm ci` or a network error. On a stop, do the issue actions of the row that goes to Stopped in [Issue states](#issue-states). These actions put the advisory, the chain and the output of steps 4 and 5 in a stop issue. A stop skips steps 7 and 8.
7. Read the owner answers on the owner issue (now #324), also when no finding is left. Skip this step when step 6 stopped the recheck.
   - Update the rows and the **Owner decision** line from the answers, as [Owner steps](#owner-steps) says.
   - When each owner item has an answer, ask in the pull request body to close the owner issue after the merge. Keep the label `ready-for-human` on the owner issue until then, so that a pull-tickets run does not take it.
   - The merge routine closes the owner issue only after the pull request that applies the answers merges to `master`. Its close comment links the merged change ([Issue states](#issue-states)).
8. Update this file: the date, the base, the result, the table, the evidence and the next recheck date. Skip this step when step 6 stopped the recheck.
   - The next recheck date is one month after this recheck. Open a new recheck issue for that date, and link it in this file.
   - Then open the pull request. Do the issue actions of the row that goes to Answers PR open in [Issue states](#issue-states).

## Issue states

This table gives each state of the recheck issue, now [#321](https://github.com/johnyuencm/CoursesPlanner/issues/321), and of the owner issue, now [#324](https://github.com/johnyuencm/CoursesPlanner/issues/324). A stop issue is an issue that [Recheck](#recheck) step 6 opens when the recheck stops. Each state has at least one exit: a row that goes to another state. The steps in [Owner steps](#owner-steps) and [Recheck](#recheck) follow this table.

- **Owner:** the repository owner, a person.
- **Recheck agent:** the agent that does the [Recheck](#recheck) steps. It is a pull-tickets run that takes the recheck issue, or the agent that bumps a package that Recheck names.
- **Merge routine:** the merge-branches-to-master run that merges the pull request. It reads the pull request body. If a person merges the pull request, that person does the actions of the merge routine.

| State | Event | Actor | Issue action | Next state |
|---|---|---|---|---|
| Waiting | Each owner item has an answer in a comment on the owner issue ([Owner steps](#owner-steps)). | Owner | No change to the labels. The owner issue keeps `ready-for-human`, so a pull-tickets run does not take it. | Owner answered |
| Waiting | The start date in the recheck issue body comes, the body says "Start now.", or an agent bumps a package that [Recheck](#recheck) names. | Recheck agent | Assign the recheck issue to the run. | Recheck running |
| Owner answered | The start date in the recheck issue body comes, the body says "Start now.", or an agent bumps a package that [Recheck](#recheck) names. | Recheck agent | Assign the recheck issue to the run. The answers wait for step 7. | Recheck running |
| Recheck running | Step 4 or step 5 fails from a local cause, for example no `npm ci` or a network error. | Recheck agent | No issue action. Fix the cause and do the failed step again, one time only. | Recheck running |
| Recheck running | Step 4 or step 5 fails again, or from a cause that is not local. | Recheck agent | Stop at step 6. Write the advisory, the chain and the output of steps 4 and 5 on the stop issue. If a stop issue is open, write them in a comment on it. Else open a stop issue with them and the label `ready-for-human`. On the recheck issue, write a comment that links the stop issue. Replace the label `ready-for-agent` with `ready-for-human` on the recheck issue. On the owner issue, write a comment that links the stop issue. The comment says: answer the stop issue first, and the next recheck applies your answers. | Stopped |
| Recheck running | Step 4 and step 5 pass. | Recheck agent | Do steps 6 to 8. Open the pull request, and ask in its body for the actions of the Merged row. Write a comment that links the pull request on the recheck issue and on the owner issue. | Answers PR open |
| Stopped | The owner writes a fix or a decision on the stop issue. | Owner | Replace the label `ready-for-human` with `ready-for-agent` on the recheck issue. Keep the stop issue open until a recheck passes. | Waiting |
| Answers PR open | The review of the pull request passes. | Merge routine | Merge the pull request to `master`. | Merged |
| Answers PR open | The owner closes the pull request without a merge. | Owner | Write the reason in a comment on the recheck issue. Close the new recheck issue that step 8 opened. | Waiting |
| Merged | The merge routine reads the pull request body after the merge. | Merge routine | Write a comment that links the merged change on the owner issue, on the recheck issue and on an open stop issue. Close the recheck issue and the stop issue. Close the owner issue only when each owner item has an answer. | Waiting |
