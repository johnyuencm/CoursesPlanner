---
reviewed_head_sha: f542aea4b8d952cd28efd50dd1df3870f4bdb75e
---

# Issue #269: user advocate review

- Seat: user advocate (runs last).
- Change: `git diff 78f0f31..f542aea`. The Cloudflare Vite plugin goes to 2.0.3. `cloudflare.config.ts` replaces `wrangler.jsonc`. `npm start` is `vite preview`. `npm run deploy` uploads with `cf`.
- Users: students on coursesplanner.johnyc.com, and the operator who deploys and rolls back.

## Verdict

**PASS-WITH-NITS**

Students see no change. Every page, status, body size, content type and cache header is the same as on base `78f0f31`, except the build hashes. The operator steps in `docs/deploy.md` are correct and in order. Three low nits are about operator text. No high or medium finding.

```mermaid
flowchart LR
  S[student request] --> W[Worker from cloudflare.config.ts] --> P[same pages and headers as base]
  D[npm run deploy] --> V[vinext-cloudflare] --> C["cf deploy (login: cf auth login)"]
  R[rollback or tail] --> X["wrangler --name coursesplanner (login: wrangler login)"]
```

## Findings

| # | Severity | Finding | Evidence | Fix |
| --- | --- | --- | --- | --- |
| F1 | low | The "First deploy with `cf`" checklist logs in only to `cf` (step 1). Step 3 runs `npx wrangler deployments list`, which needs a separate Wrangler login. The checklist does not say so. The Rollback section says it, but it comes after the checklist. | `docs/deploy.md:139-141`. Without a login, `npx wrangler deployments list --name coursesplanner` stops with "it's necessary to set a CLOUDFLARE_API_TOKEN". | In step 1, add `npx wrangler login` next to `npx cf auth login`. Or say in step 3 that it needs a Wrangler login. |
| F2 | low | The doc does not give the free preflight. `npx cf deploy --prebuilt --dry-run --mode production` runs with no login and checks the Build Output and bindings. Today the operator finds a config problem only after `npm run deploy` built and tried to upload. | Command below, exit 0, "Total Upload: 1754.12 KiB / gzip: 523.57 KiB", "env.ASSETS Assets", "--dry-run: exiting now." | Add the dry-run command to the Deploy section, before `npm run deploy`. |
| F3 | low | Old evidence paragraphs still say "`npm run build`, then `wrangler dev`". A new operator can copy them. `wrangler dev` with no config file does not run the built Worker now. Step 2 of the checklist also says "one program page" with no URL. | `docs/deploy.md:199`, `:274`, `:360` (records), `:140`. | Add one line above the CPU section: "Old records use `wrangler dev`; today use `npm start`." Give the program URL in step 2. |

Not a finding:

- `npm start` with no build gives a clear recovery text: "No Build Output was found to preview. Build the project, then preview it again."
- `npm start -- --port 8861` expands to `--port 3000 --port 8861`. The last flag wins, so the server listens on 8861. This works but looks odd in the log.
- The Vite "configLoader: 'native'" warning (about 35 lines) shows on every build and start. Base `78f0f31` shows the same warning, so it is not new.
- `wrangler` 4.173.1 stays a devDependency. `wrangler tail [worker]` takes the Worker name as a positional, so the CPU steps (`npx wrangler tail coursesplanner --format json`) still work with no config file. `cf` has no rollback command (`cf cli search` found none), so rollback with Wrangler is the right choice.

## Student view (live)

Both builds ran on the same machine:

- Head: `npm run build` (exit 0), then `npm start -- --port 8861 --host 127.0.0.1` (`vite preview`, workerd).
- Base: temporary worktree at `78f0f31`, `npm ci` (exit 0), `npm run build` (exit 0), then `npx wrangler dev --config dist/server/wrangler.json --port 8862 --ip 127.0.0.1 --inspector-port 9362`.

### HTTP (curl)

| Path | Base 8862 | Head 8861 |
| --- | --- | --- |
| `/` | 200, 27854 B | 200, 27854 B |
| `<program>` | 200, 46586 B | 200, 46586 B |
| `<program>/explore` | 200, 33166 B | 200, 33158 B (only chunk hash names differ) |
| `<program>/courses`, `/planner`, `/pathways`, `/courses/cs-5800` | 200, same bytes | 200, same bytes |
| `<program>/courses/zz-9999` | 404, 532 B, `cache-control: public, max-age=300` | same |
| `/nothing` | 404, 6694 B, `private, no-cache, no-store` | same |
| `/favicon.ico`, `/icon.svg` | 200, static asset | 200, static asset (ETag changed, as `docs/deploy.md` says) |
| `/api/catalog`, `/api/roadmaps` | 200, `no-store` | 200, `no-store` |
| `POST /api/catalog` | 401 | 401 |
| `/sitemap.xml`, `/robots.txt`, `/_snapshots/manifest.json` | 200 | 200, same bytes |
| `/_next/static/chunks/*.js` | `public, max-age=31536000, immutable` | same |

`<program>` = `/northeastern/computer-science-mscs-976b977119`.

- Prerendered pages answer `X-Vinext-Cache: HIT` on both.
- Neither build sends security headers (CSP, HSTS, X-Frame-Options). No change.
- Head adds `Vary: Origin` on static and 404 responses. `vite preview` adds it locally. Production behavior with `cf deploy` is not checked.

### Browser (Playwright, Chromium)

| Check | Base | Head |
| --- | --- | --- |
| h1 on `/`, overview, courses, pathways, course page | correct | same |
| Explore map | 7 nodes | 7 nodes |
| Find "CS 5800" + Enter | 1 node selected | 1 node selected |
| Planner: "Plan" on CS 5010, "Add to semester", reload | CS 5010 in the stored plan, page text same after reload | same |
| Fresh profile has no CS 5010 (control) | not run | false (so the add above is real) |
| Unknown course | 404, "Page not found", link to `/` | same |
| Console errors | 1 (the expected 404 resource on the 404 page) | 1 (same) |

## Operator view (docs/deploy.md, no login, no deploy)

| Step in the doc | Result |
| --- | --- |
| Deploy: `npm ci`, typecheck, test, `npm run deploy` | Order is clear. Login need (`npx cf auth login`) is given. Not run (needs login). |
| Upload again: `npx cf deploy --prebuilt --mode production` | Dry-run of the same command passes without login (F2). |
| "Do not use `npx wrangler deploy`" | Clear, with the reason. |
| Local run: `npm run build`, `npm run start` | Works (above). `inspectorPort` note is correct: `vite preview` has no `--inspector-port`. |
| First deploy with `cf`, steps 1-5 | In order, with closure (step 5 records the result). Step 3 login gap (F1). |
| Rollback: `npx wrangler rollback --name coursesplanner` | Login need is given. `wrangler deployments list --name` gives a clear login error without a token. Rollback of a `cf`-uploaded version is not tested (needs a deploy). |
| CPU steps: `npx wrangler tail coursesplanner` | `wrangler tail [worker]` takes the name. Still works. |

## Interaction design (CLI and docs)

The student GUI does not change, so `designing-ux-mechanics` stress-walk does not apply: the page HTML, routes and scripts are the same apart from hash names. The operator surface is the CLI and `docs/deploy.md`.

- Consistency: `cf` uploads, `wrangler` reads and rolls back. The doc says which tool does which job. Two tools and two logins is a cost (F1).
- Shortcuts: `npm run deploy` and `npm start` stay the same names. Good.
- Informative feedback: the dry-run prints files, size and bindings. The no-build error tells the fix.
- Closure: first-deploy step 5 records date, version and results.
- Simple error handling: the missing Build Output error gives the next step.
- Easy reversal: rollback with Wrangler by Worker name is given. Vercel fallback is unchanged.
- Locus of control: deploy stays manual. No surprise upload.
- Memory load: the operator must remember two logins (F1).
- Clarity and hierarchy: Deploy, Local run, First deploy, Rollback are in a good order. Old records mention `wrangler dev` (F3).
- Accessibility: plain text and code blocks. No information by color only.

## Not checked

- A real `cf deploy`, a real rollback, and production headers after the move. They need a Cloudflare login. The owner checklist covers them.

## Cleanup

- Both servers stopped by process group (`kill -TERM -- -<pgid>`). No listener left.
- Removed `dist .vinext .next .cloudflare .wrangler` in the seat. Removed the base worktree `.worktrees/uabase269`.
