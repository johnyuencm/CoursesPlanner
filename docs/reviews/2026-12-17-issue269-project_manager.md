---
reviewed_head_sha: ee4911cadc0980844d59c5695a550eb15a48889b
---
# Issue 269 review: project manager seat

- Ticket: [#269](https://github.com/johnyuencm/CoursesPlanner/issues/269). It replaces Dependabot PR [#264](https://github.com/johnyuencm/CoursesPlanner/pull/264).
- Range: `git diff 78f0f31..ee4911c` (branch `claude/269-vite-plugin-2`, stacked on PR [#271](https://github.com/johnyuencm/CoursesPlanner/pull/271)).
- Seat: detached worktree `.worktrees/pm269`, Node 22.23.5. The seat used the `node_modules` of the item worktree (symlink).
- Other seats: tech_lead runs in parallel. user_advocate runs after. This is the round 1 pass.

## Verdict

**PASS-WITH-NITS.** No high finding. Fix M1 before merge. Do L1 and L2 when the PR opens.

```mermaid
flowchart LR
  A["78f0f31 (#271)"] --> B["ee4911c (#269)<br/>build 0, start OK, docs current"]
  B --> C["merge #271, then #269"]
  C --> D["close #264"]
  C --> E["johnyc-infra#91"]
  C --> F["owner: first cf deploy"]
```

## Per-criterion map

| Criterion (issue #269 and merge-run brief) | State | Evidence |
|---|---|---|
| `npm run build` passes with plugin 2.0.3 | met | Seat run: exit 0, "Build complete." 823 files in `assets/`, 153 in `bundle/`, the same counts as the record. |
| Own PR, not a small merge fix | partial | Branch exists, stacked on #271. No PR is open yet (`gh api .../pulls?head=...269-vite-plugin-2` gives none). See L1. |
| Production runtime checked (`npm run build`, `npm start`) | met | Seat run of `npm start -- --port 8841 --strictPort`. Results in "Commands and results". Bytes and status match the record. |
| Worker settings kept (name, date, flags, entry, assets, custom domain, no workers.dev, no preview URLs) | met | Built `worker.config.json` has `"domains":["coursesplanner.johnyc.com"]`, `"workersDev":false`, `"previewUrls":false`, the same 5 `runWorkerFirst` patterns, `env.ASSETS`. |
| Operator docs current (deploy, login, retry, rollback) | met | `docs/deploy.md:113-136`: `npx cf auth login`, `npx cf deploy --prebuilt --mode production`, a warning against `npx wrangler deploy`, rollback with `--name coursesplanner`. `npx cf auth login --help` exists in `cf` 1.1.0. |
| No current doc still names `wrangler.jsonc` or `dist/server/wrangler.json` | met | grep (below). Only hits: the `cloudflare.config.ts:3` comment ("It replaces wrangler.jsonc"), past local checks in `docs/deploy.md:187,262,348`, and old wiki records. All are history, not current steps. |
| Infra source of truth updated | missing in this repo, tracked | `johnyuencm/johnyc-infra` README line 14 still says "`routes` in its `wrangler.jsonc`". Issue [johnyc-infra#91](https://github.com/johnyuencm/johnyc-infra/issues/91) is open with a "Done when" for after the merge. This is the correct track. |
| $0 Workers Free, no paid add-on, no Observability | met | See "Owner rules". |

## Spot-checks of the verification record

| Record claim | Seat command | Result |
|---|---|---|
| Head build exits 0; 823 static files; 153 Worker files | `npm run build`, then `find .cloudflare/output/v1/workers/default/{assets,bundle} -type f \| wc -l` | exit 0; 823; 153. Backed. |
| Live matrix: `/` 200 27854 B, `<p>` 200 46586 B, `/nope-404` 404 6699 B, `POST /api/catalog` 401 | curl on port 8841 | The same status and byte counts. Backed. |
| `@vinext/cloudflare` refuses `--config` for a `cloudflare.config.ts` project (`deploy.js:1278`) and picks `cf` when the file exists | `sed -n 1270,1285p` and `grep -n cloudflare.config` on `node_modules/@vinext/cloudflare/dist/deploy.js` | Line 1278 has the `--config` error. Line 414 returns `"cf"` when `cloudflare.config.ts` exists. Backed. |
| Plugin 2.0.3 reads only `cloudflare.config.ts` (`index.mjs:957`) | `sed -n 950,962p node_modules/@cloudflare/vite-plugin/dist/index.mjs` | The error of the issue is there; the plugin does not read Wrangler files. Backed. |

Each claim of the record has a command and a result, or is listed under "What was not checked". The record is honest about the unverified real deploy.

## Scope

- The deploy tool change is forced, not gold-plating. Plugin 2 stops on `wrangler.jsonc` alone. `vinext-cloudflare deploy` uses `cf` when `cloudflare.config.ts` exists. So the bump needs both the new config and the new deploy path.
- Deleting `wrangler.jsonc` is correct. A kept file would be config that no step reads, and it could drift.
- Cheaper option not taken: stay on plugin 1.72.1 and close #264. The issue asks for the fix, so the bump is in scope.
- No TODO, mock or deleted test in the diff. `wrangler` stays a devDependency; the rollback commands use it.
- No new logic, so no new unit test. The build (red, then green) and the live matrix are the test seams. Acceptable.

## Owner rules

- `cloudflare.config.ts` sets `domains` (custom domain), `workersDev: false`, `previewUrls: false`. The built config has the same values. No `workers.dev` URL.
- No paid binding. `env` holds only `ASSETS`.
- No Observability. `cf` sends `observability` only when the config sets it (`node_modules/cf/dist/create-worker-upload-form-*.mjs`, `...j&&{observability:j}`). The config does not set it. Base `wrangler.jsonc` did not set it either.
- The local `vite preview` prints a local "observability" explorer under `/cdn-cgi/local/`. It is local Miniflare only. No cost.
- The upload gets smaller (record: 1754 KiB against 12640 KiB). More margin under the Free size limit.

## Findings

### M1 (medium): `engines` is lower than the build needs

- `package.json` `engines.node` is `>=22.0.0`.
- `cf` 1.1.0 needs `^22.23.0 || ^24.22.0 || ^26.12.0` (`node_modules/cf/package.json:106-108`).
- `cloudflare.config.ts` imports `cf/config`, so `npm run build` now loads `cf`, not only `npm run deploy`. Base `wrangler` and `miniflare` already needed `>=22.19.0`, so the field was already wrong.
- Risk: an operator on Node 22.0 to 22.22 gets only an npm warning, then a build or deploy failure.
- Fix: set `engines.node` to `^22.23.0 || ^24.22.0 || ^26.12.0` in this PR. One line. CI uses Node 24 (`.github/workflows/ci.yml`), which is in range. Run `npm ci` and `npm run build` again after the edit.

### L1 (low): PR not open; merge story not written yet

When the PR opens, put these in the body:

1. "Closes #269" and "Replaces #264".
2. Merge order: #271 first, then this PR. Retarget the base to `master` after #271 merges.
3. After the merge, close #264 with a comment that links the merged PR. Dependabot will not close it, because the lockfile differs.
4. Link johnyc-infra#91. Do that README update after the merge.
5. Add a wiki run record in `docs/knowledge/wiki/` at merge time, as for other runs (for example `work-lite-2026-12-15-262-audit-decisions.md`).

### L2 (low): first real deploy is unverified (owner step)

- No login, no upload. `cf deploy` ran only with `--dry-run`. This is correct: deploy needs the owner.
- The first `npm run deploy` uses a new tool and applies the custom domain again. ETags can change one time.
- Fix: add a short post-deploy check to the PR body (or to `docs/deploy.md`):
  1. Run `npx cf auth login`, then `npm run deploy`.
  2. Curl `https://coursesplanner.johnyc.com/`, one program page and `/nope-404`. Expect 200, 200, 404.
  3. In the dashboard, confirm that the `workers.dev` route and preview URLs stay off.
- Accept the ETag change: browsers revalidate one time. No user impact beyond one fetch.

### L3 (low): two logins for deploy and rollback

- Deploy needs `cf auth login`. Rollback needs `npx wrangler login` (`docs/deploy.md:135`). The doc says so.
- Accept. Optional: name `cf workers deployments` as the `cf` way, after one check of its rollback flags.

### Record risks: decision

| Risk in the record | Decision |
|---|---|
| `engines` against the `cf` Node range | Fix in this PR (M1). |
| ETag change at first deploy | Accept. Name it in the post-deploy check (L2). |
| `npm start` is now `vite preview` | Accept. The seat run gave the same status, bytes and `cache-control` as `wrangler dev` for the checked routes. `AGENTS.md`, `README.md` and `docs/deploy.md:131` say so. |

## Commands and results

```bash
git diff --stat 78f0f31..ee4911c          # 12 files, +427 -342
npm run build                              # exit 0, "Build complete."
cat .cloudflare/output/v1/workers/default/worker.config.json
# "domains":["coursesplanner.johnyc.com"],"workersDev":false,"previewUrls":false,"env":{"ASSETS":{"type":"assets"}}
setsid npm start -- --port 8841 --strictPort &
```

| Request (port 8841) | Status | Bytes | Headers |
|---|---|---|---|
| `GET /` | 200 | 27854 | `x-vinext-cache: HIT`, `s-maxage=31536000, stale-while-revalidate` |
| `GET /northeastern/computer-science-mscs-976b977119` | 200 | 46586 | `x-vinext-cache: HIT` |
| `GET <p>/courses/cs-2000` | 200 | 28139 | `x-vinext-cache: HIT` |
| `GET /nope-404` | 404 | 6699 | `private, no-cache, no-store, max-age=0, must-revalidate` |
| `GET <p>/courses/NOPE9999` | 404 | 532 | `public, max-age=300` |
| `GET /favicon.ico` | 200 | 4286 | `public, max-age=0, must-revalidate` |
| `GET /api/roadmaps` | 200 | 16781 | `no-store` |
| `POST /api/catalog` | 401 | | |

```bash
kill -TERM -- -16519                      # process group of npm start; port 8841 then gave 000
rm -rf dist .vinext .next .cloudflare .wrangler
grep -rn "wrangler.jsonc\|dist/server/wrangler.json\|wrangler dev\|wrangler deploy" (md, ts, json, yml; not docs/reviews)
# only history lines and the cloudflare.config.ts comment (see criterion map)
npx cf auth login --help                  # command exists
gh api repos/johnyuencm/johnyc-infra/issues/91   # open, tracks README line 14
```

## Not checked

- No real deploy, no login, no `cf deploy --dry-run` in the seat (the record ran it).
- `npm test` and `npm run typecheck` did not run in the seat. The tech_lead seat covers code checks.
- The full 19-request matrix did not run again; 8 requests ran.
