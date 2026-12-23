# Tech lead review: PR #323 (fixes #242, closes #201)

- **Head:** `6eb2508928402a0cb67bbc9c2617b16e1f47961c`, branch `claude/242-audit-recheck`. **Base:** `origin/master` at `9efbfc82`.
- **Seat:** tech_lead (security and correctness). Round 1, independent pass.
- **Verdict: FAIL.** No high finding. Two medium findings are fix-now inside the #242 scope.

```text
Reachability claim ......... TRUE (independent rebuild + npm ls + grep)
Advisory data .............. matches npm audit (14 = 6 moderate + 8 high)
"No non-major fix" ......... literally true, but a tested parse5 override exists (TL323-1)
New tests .................. guard shape, not record consistency (TL323-2)
```

## Commands that I ran (worktree read-only)

| Command | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npx tsx --test tests/audit-decisions.test.ts` (the repo runner is `tsx --test`, not vitest) | exit 0, 3 of 3 pass |
| `npm audit --omit=dev` | exit 1, 14 findings: 6 moderate, 8 high, 0 critical |
| `npm ls domutils parse5 htmlparser2 css-what css-select cheerio --all` | the only parent of all of them is `cheerio@1.2.0` |
| `npm run build` in a scratch copy (`git archive HEAD`, `node_modules` symlink) | exit 0, 153 bundle files, `vinext-externals.json` = `[]` |
| `git status --porcelain` at the end | empty |

## Reachability (confirmed)

- Importers of `cheerio`: only `scraper/parser.ts:1`, `catalog-service/courseleaf.ts:8`, `catalog-service/adapters.ts:2`. No file in `app/`, `lib/`, `components/`, `worker.ts`, `vite.config.ts` or `cloudflare.config.ts` imports `scraper/` or `catalog-service/` code, except one dynamic import.
- The dynamic import is `app/api/catalog/route.ts:88` (`await import("@/scraper/refresh")`), behind `NODE_ENV !== "development"` at line 85.
- My rebuild: the bundle has the route (`Catalog service is unreachable` in 1 file) and the fail-closed throw (`in-process refresh is disabled outside development` in 1 file). It has no `scraper/refresh` string, no `"cheerio"` or `'cheerio'` import specifier, and no `removeSubsets`. So the build removed the branch and no chunk or external import of `cheerio` remains.
- `next.config.ts:7` has `serverExternalPackages: ["cheerio"]`. vinext does not use it (`vinext-externals.json` is `[]`). An external `cheerio` would also fail in the Worker, because the Worker has no `node_modules`.
- My rerun of 4 record loop lines gave the same counts as the record (`cheerio` 4/0, `domutils` 4/0, `parse5` 4/0, `parse5-parser-stream` 2/0).
- `catalog-service/server.ts:14,62` listens on loopback only. The crawl targets come from repo config. The exposure is a crafted page from the third-party catalog site, which can slow or stop a local crawl. The record says this correctly (`docs/security/audit-decisions.md:65-66`).

## Findings

### TL323-1 (medium, fix-now: yes): the record does not show the tested `parse5` override option

- **Where:** `docs/security/audit-decisions.md:59-66` ("So no non-major fix exists"), table row line 24.
- **Reason:** for `fflate` the record documents a scoped override as an owner option (line 45). For `parse5` it does not. The owner confirms the `parse5` row without that option.
- **Repro (scratch copy, not the worktree):** add `"overrides": {"parse5":"8.1.1","parse5-htmlparser2-tree-adapter":"8.0.2","parse5-parser-stream":"8.1.1"}`, then `npm install`.
  - `npm audit --omit=dev`: 11 findings (6 moderate, 5 high). The 3 `parse5` highs (GHSA-wp8c-jm64-5g84 chain) clear.
  - `npx tsc --noEmit`: exit 0.
  - The 7 test files that load `cheerio` code (`catalog-service`, `course-code`, `courseleaf`, `graph`, `requirement-display`, `roadmaps`, `scraper`): exit 0, 140 of 140 pass.
  - Not checked: `npm run dev`, a live crawl, the full suite. The override is outside the `cheerio` ranges (`^7.x`), so it is an unsupported combination.
- **Contrast (supports the `domutils` accept):** the same override with `domutils` 4.1.2 makes all 7 files fail: `northeastern.json.selectors.programIndexLinks is not a valid selector: adapter.isTag is not a function`. The record can cite this as proof that no `domutils` override works with `cheerio` 1.2.0.

### TL323-2 (medium, fix-now: yes): the new tests do not check that the record agrees with itself

- **Where:** `tests/audit-decisions.test.ts:40-51` (test 2).
- **Reason:** the tests check the step order, the loop line format and the owner-items wording. They do not check that each Decisions package has a loop line, or that the recorded loop output passes the gate of step 4.
- **Repro:** my mutants on a scratch copy of the head record. Each one passes the 3 tests (exit 0):
  - Remove the line `domutils|samplingrate` from the loop. The `domutils` row still says "No" for the Worker bundle.
  - Change the output line to `domutils | samplingrate | control 0 | bundle 3`. The record then shows a failed check next to an accepted row.
- **Rot for #321:** low. The tests depend on structure (headings, the here-document, the owner-items line), not on dates or counts.

### TL323-3 (low, fix-now: no): the control-string argument names the minifier, not tree-shaking

- **Where:** `docs/security/audit-decisions.md:115` ("A minifier keeps string literals").
- **Reason:** a bundler can drop unused modules. A control string in an unused module then gives bundle 0 even when the package is in the bundle.
- **Probe:** I bundled `import { load } from "cheerio"` with the repo `vite` (SSR, `noExternal`). The strings for `cheerio`, `domutils`, `parse5`, the tree adapter, `htmlparser2`, `css-what` and `css-select` stay. `Parser can work only with string streams.` (`parse5-parser-stream`) is dropped.
- **Impact today:** none. The `cheerio` line plus the single parent in `npm ls` carries the proof. A future package can give a false 0.

### TL323-4 (low, fix-now: no): small inaccuracies in the advisory text

- `docs/security/audit-decisions.md:63`: `domutils` 1.5.1 is also in the range of GHSA-f3vc-4w2g-4762 (`>=1.1.0`) and GHSA-pvqx-4ghw-x6gp (`>=1.5.0`), not only GHSA-5pwf-qwq7-cwxj. The conclusion is the same.
- `docs/security/audit-decisions.md:65`: GHSA-67qx-9g9r-35qr is about nested feed items in `getFeed()`, not deep HTML nesting. `cheerio` does not call `getFeed()`.
- `docs/security/audit-decisions.md:60`: the first fix is `domutils` 4.1.0. The latest is 4.1.2. This is correct, but the record can name both.

### TL323-5 (low, fix-now: no): two record claims I could not verify

- "The advisories are new since 2026-12-17" (line 59): the GitHub `/advisories/...` API gave HTTP 403 in this session, so I could not read the publish dates. The lockfile is the same and the 2026-12-17 audit (#242 comment 3) shows 9 moderate, so the claim is a sound inference.
- The vinext GitHub advisory page: the record says this already (line 139) and lists it as an owner item.

### TL323-6 (low, fix-now: no): two more mutants survive the tests

- Change `B=.cloudflare/output/v1/workers/default/bundle` to `B=dist/server` (the path that line 119 says not to use). Exit 0. The loop then always gives bundle 0.
- Change step 6 to "Accept the finding only when step 1 passes". Exit 0. Test 1 checks the position of the gate, not the steps that it cites.

## Checked and correct

- Counts: 14 = 6 moderate (`@vercel/og`, `@vinext/cloudflare`, `css-what`, `fflate`, `satori`, `vinext`) + 8 high (`cheerio`, `cheerio-select`, `css-select`, `domutils`, `htmlparser2`, `parse5`, two `parse5` adapters).
- GHSA ids and ranges in lines 22-24 match `npm audit --json`. `parse5` fix 8.1.1 and `domutils` first fix 4.1.0 match `npm view ... versions`. `cheerio` 1.2.0 and `cheerio-select` 2.1.0 are the latest versions, with no pre-release.
- The 7 anchor links resolve to headings. `../../AGENTS.md` exists and its "Security advisories" section points to this file.
- Fix-review items 1-7 of #242 are present in the record (lines 10, 22, 154-170).
- CI (`.github/workflows/ci.yml:38`) runs `npm test`, which includes the new test file.
- The vinext string control (1 of 153 files) matches my rebuild.

Scratch evidence: scratch logs are not committed (`audit.json`, `build.log`, `override/t.log`, `override/t2.log`, `mut/m1.log`-`m4.log`).
