# work-lite 2026-12-17: #268 and #269 make dependabot PRs #263 and #264 build

- **Goal:** fix johnyuencm/CoursesPlanner#268 (`npm ci` ERESOLVE on #263) and #269 (`npm run build` fails on #264, `@cloudflare/vite-plugin` 2.0.3).
- **Shipped:**
  - PR #271 (`claude/268-lockfile-vinext`): #263 plus one lockfile line. The `vinext` peer range of `@vinext/cloudflare` 1.5.1 is `^1.4.8`, as in the published tarball.
  - This PR (`claude/269-vite-plugin-2`): `@cloudflare/vite-plugin` 2.0.3 and `cf` 1.1.0. `cloudflare.config.ts` replaces `wrangler.jsonc` (same name, compatibility date, entry, custom domain, workers.dev off, preview URLs off, assets and `runWorkerFirst`). `npm start` = `vite preview`; `npm run deploy` = `vinext-cloudflare deploy` (runs `cf deploy`). `engines.node` = `^22.23.0 || ^24.22.0 || ^26.12.0`.
- **Verify:** `npm ci` 0; typecheck 0; tests 458 (465 after the master merge); build 0. Live: 19 requests the same on base and head (status, bytes, cache-control). `cf deploy --prebuilt --dry-run`: 837 assets, gzip 524 KiB (was 989 KiB).
- **Review:** #268 TL+PM and UA PASS-WITH-NITS. #269 TL and PM PASS-WITH-NITS at `ee4911c`; fix round `f542aea`; UA PASS-WITH-NITS.
  - Records: `docs/reviews/2026-12-17-issue268-*.md`, `docs/reviews/2026-12-17-issue269-*.md`.
- **Leftovers:** #272 (owner: first real `cf deploy`), #273 (deploy.md checklist), johnyc-infra#91 (infra README).
