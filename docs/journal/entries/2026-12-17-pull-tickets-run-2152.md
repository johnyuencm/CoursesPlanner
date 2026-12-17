# Pull-tickets run 2026-12-17 21:52 UTC

Routine `pull-tickets (all repos)`, round Y. Harness source `johnyuencm/harness` at `9ce20958` (private clone, `origin/HEAD`). Limit 2 tickets. Round X PRs (CoursesPlanner#267, johnyc-infra#87) and round W PRs (#259, #260) merged before this run, so there was no carry-over. The boot hook gave no FAILED repo. Base: CoursesPlanner `master` at `1462b09`.

Rule "red CI first": the merge run of 2026-12-17 21:00 left dependabot PRs #263 and #264 out, because `npm ci` and `npm run build` failed. Issues #268 and #269 record the failures. Both are `fix-pr` items (+60) and outrank the rest of the frontier.

| Rank | Repo | Ticket | Score | Result | PR |
|------|------|--------|-------|--------|----|
| 1 | CoursesPlanner | #268 Dependabot #263: `npm ci` fails with ERESOLVE (stale peer range in the lockfile) | 100 (fix-pr, bug) | TL+PM PASS-WITH-NITS, UA PASS-WITH-NITS, no fix round | #271 |
| 2 | CoursesPlanner | #269 Dependabot #264: `@cloudflare/vite-plugin` 2.0.3 needs `cloudflare.config.ts`; build fails | 100 (fix-pr, bug; large: full panel) | TL PASS-WITH-NITS, PM PASS-WITH-NITS, fix round `f542aea`, UA PASS-WITH-NITS | this PR |

Claims: CoursesPlanner#268 comment 7822335317, CoursesPlanner#269 comment 7822335766.

```mermaid
flowchart LR
  A[#263 head 2376a81] --> B[#268 fix 78f0f31: one lockfile line]
  B -->|TL+PM, UA PASS-WITH-NITS| C[PR #271]
  B --> D[#269 at ee4911c: cloudflare.config.ts]
  D -->|TL + PM PASS-WITH-NITS| E[fix f542aea: engines, deploy.md]
  E -->|UA PASS-WITH-NITS| F[this PR]
  F -.-> G[#272 owner deploy]
  F -.-> H[#273 deploy.md]
  F -.-> I[infra #91]
```

## Merge note

- Merge #271 first, then this PR. This PR holds the #263 commit, the #271 fix and a merge of `master` (`1462b09`), so it also merges alone.
- After both merge, close dependabot PRs #263 and #264 by hand with a link (both carry a comment that names the replacement).
- `git merge-tree --write-tree` of this PR with `master` and with open PRs #157, #167, #171, #176, #193, #263, #264 and #271: no conflict (checked before the records commit).
- After the merge, `npm ci` then `npm test` (465 expected), typecheck and build.
- The first real `cf deploy` is an owner step: #272 (`ready-for-human`).

## New issues

- CoursesPlanner#272: first `cf deploy` after #269; the owner checks the custom domain and the workers.dev state (`ready-for-human`).
- CoursesPlanner#273: `docs/deploy.md` first-deploy checklist needs a Wrangler login, the dry-run preflight and a program URL (#269 UA F1–F3).
- johnyc-infra#91: the infra README row for CoursesPlanner still names `wrangler.jsonc`.
- No new issue for #268: its lows are in the PR body; the audit recheck evidence is on #242 (comment 7822513177).

## Skipped candidates

- CoursesPlanner#270 (review lows from the merge run), #266, #265, #258, #257: lower scores.
- CoursesPlanner#110: needs a deploy with Cloudflare credentials; this session has none.
- CoursesPlanner#249: needs a design decision. #242: dated recheck 2027-01-05 (evidence posted).
- harness#228, fanyou#26, OpenApps#176: score 90; not red CI, so below the two `fix-pr` items.
- harness#386, #389, #392: another session is active, and an owner decision is pending.
- TravelBuddy-Pro#751: paused.
- GitHub Projects: no REST form (GraphQL blocked).
- Default-branch CI: not checked (Actions blocked by billing). Local runs: `npm ci`, typecheck, test, build and live smoke tests.

## Notes

- Records come after the last review record (`0325037`) and the merge of `master` (`2f7ed46`). Check the seat range with `review-commit-check.mjs --base f542aea --head 0325037`.
- #268: a full `npm install --package-lock-only` with npm 10.9.9 rewrites about 200 lines (drops `libc`, flips `dev`). So the fix edits one line. npm 11.21.3 with an empty cache agrees.
- #269: `npx cf migrate --bundler vite` (the command the plugin error names) fails with "Unknown argument: bundler". The implementer ran `cf migrate` in a scratch copy and checked the output by hand.
- #269: a nested worktree picks up the main checkout's `wrangler.jsonc` from a parent folder until this PR merges. Only the worktree layout causes it.
- `wrangler` 4.173.1 prints a "USE `cf`" banner on each command (noise; `WRANGLER_HIDE_BANNER=true`).
- The cross-session trigger request from 2026-12-16 is still not applied: johnyuencm/workspace#12 tracks the owner decision.
- No real deploy, live site, real screen reader or mobile width was used.
