---
reviewed_head_sha: 84fa74982b2be2389dea09636afbd647bde8618e
---
# Issue 262 review: tech_lead and project_manager (combined seat)

- Ticket: [johnyuencm/harness#262](https://github.com/johnyuencm/harness/issues/262).
- Range: `af504f7..84fa749` (branch `claude/262-audit-decisions`).
- Seat: `.worktrees/seat262a`, detached at `84fa749`. Node 22.23.5, npm 10.9.9.

## Verdict

**PASS-WITH-NITS.** No high finding. One medium finding is about the done-state of the ticket, not about the repo change.

```text
audit --omit=dev   base af504f7: 10 moderate --(terser 5.51.2 -> 5.51.4)--> head: 9 moderate
                   mutant (base lockfile in seat): 10 moderate, terser back
build              head: exit 0, dist/server 929 files, 14 strings = 0, vinext = 824
```

## Findings

| # | Severity | Seat | Location | Finding |
|---|---|---|---|---|
| 1 | medium | project_manager | `docs/reviews/2026-12-15-issue262-verification.md:23`, `docs/security/audit-decisions.md` "The security review routine" | Criterion 3 ("the security routine checks vinext advisories") is not met. Only the repo pointer (`AGENTS.md`) and an owner action text exist. The record says "Met in the repo". Do not close harness#262 as fully done. Post the owner action on the issue (or a follow-up issue) when the ticket closes, so the routine prompt change is tracked. |
| 2 | low | project_manager | `docs/security/audit-decisions.md` table row `css-what` | The owner decision of 2026-12-05 names `ws`, `fflate` and `terser` only. The `css-what` chain (4 findings) is accepted by the agent under the same rule. The doc says this openly. The owner should see this in the closing comment. The rule itself holds: no non-major fix exists (see Checks). |
| 3 | low | tech_lead | `docs/security/audit-decisions.md` "Evidence" | The Evidence section names `f767997` as the commit of the run. The file is at `84fa749`. Only docs changed after `f767997`, so the numbers stay true. No change needed. |

No other finding. The architecture does not change: one lockfile entry and docs.

## Checks I ran

### Audit

- `npm audit --omit=dev --json` at head: 9 moderate, 0 high. The same 9 with `--package-lock-only`. Packages: `@vercel/og`, `@vinext/cloudflare`, `cheerio`, `cheerio-select`, `css-select`, `css-what`, `fflate`, `satori`, `vinext`. This matches the record.
- Each `fixAvailable` is a major downgrade (`vinext` 0.2.1, `@vinext/cloudflare` 0.2.1, `cheerio` 0.22.0). `css-select` shows `true`, as the record says.

### Truth of each decision

- `terser`: registry integrity of 5.51.4 is `sha512-VPi1Ck...Rvw==`. It is the same as the lockfile. 5.51.4 was published 2026-11-20 (older than 2 weeks). Its dependencies are the same as the lockfile entry. Dependents: `vite` peerOptional `^5.16.0`, `minimizer-webpack-plugin` `^5.51.0`. Both allow 5.51.4.
- Lockfile diff: 3 lines (`version`, `resolved`, `integrity` of `node_modules/terser`). No unrelated change.
- `fflate`: the fix is 0.7.5. `satori` 0.33.5 pins 0.7.3. `@vercel/og` 1.0.3 (latest) pins `satori` 0.33.5. `vinext` 1.4.8 and 1.4.9 (latest) pin `@vercel/og` 1.0.3. `satori` 0.65.0 has `fflate` 0.7.5, but no `@vercel/og` uses it. So no non-major fix through the normal tree. True.
- `css-what`: the fix is 8.1.0. `cheerio` 1.2.0 (latest) needs `cheerio-select` ^2.1.0. `cheerio-select` 2.1.0 (latest) needs `css-what` ^6.1.0 and `css-select` ^5.1.0. True.
- `ws`: the lockfile has 8.23.1. It is outside the advisory range. No `ws` finding. True.
- `cheerio` users: only `scraper/parser.ts`, `catalog-service/courseleaf.ts`, `catalog-service/adapters.ts` and 2 tests. `app/api/catalog/route.ts:85-88` imports `@/scraper/refresh` only in `development`. No `next/og`, `@vercel/og` or `ImageResponse` in `app/`, `lib/` or `components/`. True.
- vinext advisory check: the bulk endpoint gives `{}` for 98 `vinext` and 32 `@vinext/cloudflare` versions. Control: it gives GHSA-px8p-9vwx-vf98 for `fflate` 0.7.3 and the terser advisory for 5.51.2. True.
- `docs/deploy.md:13` names `vinext` 1.4.8 and `@vinext/cloudflare` 1.5.1. The head lockfile has the same versions. Criterion 2 is met (by `2d02e48`, before this branch).

### Build

- `npm run build` at head: exit 0, `Build complete.`.
- The 14-string loop on `dist/server`: 0 for each string. Control `vinext`: 824 of 929 files. `vinext-externals.json` is `[]`. `Unmatched selector` is in 2 files of `node_modules/css-what` (string control). This matches the record.
- I deleted `dist/`, `.vinext/` and `.wrangler/` after the build. `git status` was clean except the `node_modules` symlink.

### Conventions

- `docs/security/audit-decisions.md` has the same shape as `SImpleFP/docs/security/audit-decisions.md`: Scope, Date, Result, Decisions table, Evidence. It adds a Recheck procedure and a recheck date (2027-01-05). It is actionable.
- `AGENTS.md`: the new section starts at line 15. The generated block ends at line 9 (`<!-- END:nextjs-agent-rules -->`). `next dev` cannot overwrite it.
- `docs/README.md` index line is present.

## Mutants

| Mutant | Expected | Result |
|---|---|---|
| Put the base lockfile (`terser` 5.51.2) in the seat, run `npm audit --omit=dev --package-lock-only` | 10 moderate, `terser` listed | 10 moderate, `terser` listed. Killed. |
| String control for the `dist/server` grep (`vinext`) | count > 0 | 824. The grep finds strings that are present. |

I restored the head lockfile after the mutant. `git diff` was empty.

## What I did not check

- `npm test` and `npm run typecheck`. The change touches no source code and only a build tool version. The implementer reports 447/447 and exit 0.
- The GitHub advisory pages and the vinext release notes.
- The scoped `fflate` override option. It is not done, so it is not part of this change.
- The security routine prompt and the account scheduled tasks. I relied on the record for "not found".
- A build with npm 11 / Node 24 (the CI versions).
