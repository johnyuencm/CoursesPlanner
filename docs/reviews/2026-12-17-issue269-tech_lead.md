---
reviewed_head_sha: ee4911cadc0980844d59c5695a550eb15a48889b
---
# Issue 269 tech lead review

- Ticket: [johnyuencm/CoursesPlanner#269](https://github.com/johnyuencm/CoursesPlanner/issues/269). Dependabot PR #264: `@cloudflare/vite-plugin` 1.72.1 to 2.0.3.
- Range: `78f0f31..ee4911c` (branch `claude/269-vite-plugin-2`, stacked on PR #271).
- Seat: detached worktree `.worktrees/tl269`. Node 22.23.5, npm 10.9.9.
- Seat role: durable correctness. The project_manager seat runs in parallel.

## Verdict

**PASS-WITH-NITS.** No high or medium finding. Three low findings. None blocks the merge.

```text
cloudflare.config.ts --vite build--> .cloudflare/output/v1/workers/default/
                                       |-- worker.config.json  (same settings as old wrangler.jsonc)
                                       |-- bundle/   (12 entries, Worker code)
                                       `-- assets/   (823 files)
npm run deploy -> vinext-cloudflare deploy -> cf deploy --prebuilt --mode production
npm start      -> vite preview --port 3000 (workerd)
```

## 1. Config parity

I built at head and read the emitted `worker.config.json`:

```json
{"name":"coursesplanner","compatibilityDate":"2026-11-01","compatibilityFlags":["nodejs_compat"],
 "assets":{"htmlHandling":"none","notFoundHandling":"none","runWorkerFirst":["/*","!/_next/static/*","!/*/_next/static/*","!/favicon.ico","!/icon.svg"]},
 "domains":["coursesplanner.johnyc.com"],"workersDev":false,"previewUrls":false,
 "env":{"ASSETS":{"type":"assets"}},"manifest":{"type":"partial","mainModule":"index.js","modules":{}}}
```

| `wrangler.jsonc` at `78f0f31` | Head | Result |
|---|---|---|
| `name` `coursesplanner` | same | OK |
| `compatibility_date` `2026-11-01` | same | OK |
| `compatibility_flags` `nodejs_compat` | same | OK |
| `main` `./worker.ts` | `entrypoint`, built to `bundle/index.js` | OK |
| route `coursesplanner.johnyc.com`, `custom_domain: true` | `domains: ["coursesplanner.johnyc.com"]` | OK. `@cloudflare/config` d.mts line 998: "Custom domains ... A string serves production traffic". |
| `workers_dev: false` | `workersDev: false` | OK. The cf deploy code sends `POST .../subdomain {enabled:false, previews_enabled:false}`. |
| `preview_urls: false` | `previewUrls: false` | OK. d.mts: Version URLs and workers.dev Preview URLs. Explicit, so no default applies. |
| `assets.directory` `dist/client` | not set; the plugin writes `assets/` | OK |
| `assets.binding` `ASSETS` | `env.ASSETS: bindings.assets()` | OK |
| `html_handling` / `not_found_handling` `none` | same | OK |
| `run_worker_first`, 5 patterns | same 5, same order (negations after `/*`) | OK |
| no `observability` | no `observability` | OK. The cf upload form adds `observability` only when it is set (`...j&&{observability:j}`). No change to the paid-feature state. |

## 2. Deploy path safety

- `vinext-cloudflare deploy` picks `cf` when `cloudflare.config.ts` exists (`@vinext/cloudflare/dist/deploy.js:414`). It refuses `--config` (`:1278`). So the script change is necessary.
- `cf deploy --prebuilt --dry-run --mode production` in the seat: exit 0. "Read 837 files", "Total Upload: 1754.12 KiB / gzip: 523.57 KiB", binding `env.ASSETS`. The Worker name comes from the Build Output, `coursesplanner`. So the deploy updates the same Worker. It does not make a new one.
- Custom domain sync in cf uses `override_scope: true`, `override_existing_origin: false`, `override_existing_dns_record: false`. This is the Wrangler behavior. The existing AAAA record belongs to the Worker custom domain, so the sync keeps it.
- The upload is 1754 KiB, not 12640 KiB: the 387 prerendered HTML text modules are not uploaded. `assets/_vinext/static-cache/` has 774 files (387 routes, HTML plus RSC). The implementer live matrix shows the same bytes. Low risk.
- No paid feature is added. No `observability`, `logpush`, `limits` or `placement` key is set.

## 3. Runtime and stale references

- `npm start` (`vite preview --port 3000`) smoke test in the seat: `/` 200 27854 B; unknown course 404 532 B; `/favicon.ico` 200 4286 B; `/api/roadmaps` 200 16781 B; `POST /api/catalog` 401. I stopped the server by process group. Port 3000 gave 000 after.
- `git grep` for `wrangler.jsonc`, `dist/server/wrangler`, `dist/client`, `dist/server`, `wrangler dev`, `inspector-port` (no `docs/reviews`, no lockfile): live hits are only the `cloudflare.config.ts` comment and past-run records (`artifacts/`, `docs/knowledge/wiki/`, `docs/deploy.md:187,262,348`). No script, test or CI step reads a removed path.
- `docs/deploy.md` live steps use `--name coursesplanner` for `wrangler rollback`, `deployments list` and `tail`. They work without a config file.

## 4. Lockfile

- Clean `npm ci --ignore-scripts` with npm 10.9.9 in a scratch copy: exit 0, "added 314 packages". `npm ls --all`: exit 0. The lockfile stays byte-equal after the install. `libc` count: 55.
- 13 added `resolved` entries, all on `registry.npmjs.org`. 13 `integrity` entries. One new `bin` (`cf`). No new `hasInstallScript`.
- Root devDependencies in the lockfile: `cf` 1.1.0, `@cloudflare/vite-plugin` 2.0.3. They match `package.json`.
- The `devOptional` to `dev` changes follow from the removed nested `wrangler` of plugin 1.72.1. I agree with the implementer analysis.

## 5. Gates

| Command | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm test` | exit 0: 458 tests, 458 pass, 0 fail, 0 skipped |
| `npm run build` | exit 0, "Build complete." |
| `npx cf deploy --prebuilt --dry-run --mode production` | exit 0 (see section 2) |
| scratch `npm ci` (npm 10.9.9) | exit 0 |
| Cleanup | `dist .vinext .next .cloudflare .wrangler` deleted; scratch copy deleted |

The change adds no test, and it removes no test. The red step (bump only, build fails) is in the implementer record. I did not rerun it.

## Findings

### L1 (low): `engines` is looser than the new tool needs

- `package.json` `engines.node` is `>=22.0.0`. `cf` 1.1.0 needs `^22.23.0 || ^24.22.0 || ^26.12.0`. `wrangler` already needs `>=22.19.0`.
- The repo has no `.npmrc` with `engine-strict`, so npm only warns. A user on Node 22.0 to 22.22, 23 or 25 installs, then `npm run deploy` can fail in `cf`.
- CI uses Node 24 (latest patch), so CI is not affected.
- Fix: set `engines.node` to `^22.23.0 || ^24.22.0 || >=26.12.0` in a follow-up. Do not add `engine-strict`.

### L2 (low): the first real `cf` deploy is not verified

- No seat can check it without a Cloudflare login. The code reading above shows the same domain and workers.dev behavior as Wrangler.
- Fix (human step at the first deploy): read the `cf deploy` output for the domain and subdomain lines. Then run `npx wrangler deployments list --name coursesplanner` and open https://coursesplanner.johnyc.com. Confirm in the dashboard that the Worker has no workers.dev URL and one custom domain. Record the result in `docs/deploy.md`.

### L3 (low): no documented local inspector path

- The old `npm start` (`wrangler dev`) took `--inspector-port`. `docs/deploy.md:262` records a profile made that way. `vite preview` has no such flag.
- The plugin has an `inspectorPort?: number | false` option (`@cloudflare/vite-plugin/dist/index.d.mts`), set in `vite.config.ts` `cloudflare({...})`.
- Fix: add one line in `docs/deploy.md` near line 131 that names the `inspectorPort` option for local CPU profiles.

## Not checked

- A real deploy, the custom domain apply step and `wrangler rollback` (need a login; not allowed for this seat).
- The base live matrix. I did a head smoke test only, with 5 requests.
- CI on GitHub Actions (blocked by org billing).
