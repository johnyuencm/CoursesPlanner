---
reviewed_head_sha: 176a41e55fe8c836bd90488162c4bb12e2d53de8
---
# Issue 262 review: user_advocate (last seat)

- Ticket: [johnyuencm/harness#262](https://github.com/johnyuencm/harness/issues/262).
- Range: `af504f7..176a41e` (branch `claude/262-audit-decisions`).
- Seat: `.worktrees/seat262b`, detached at `176a41e`. Node 22.23.5, npm 10.9.9. `node_modules` is a symlink to the `262` worktree.
- Users: (a) the owner, who decides on accepted advisories. (b) A future agent or maintainer, who runs the next advisory check or bumps `vinext`, `wrangler` or `cheerio`.

## Verdict

**PASS-WITH-NITS.** No high finding. The doc solves the job: a user finds it, reads each decision in one pass, and the recheck commands run as written. Two medium gaps are about what a user does when the recheck does not pass, and about who starts the date-based recheck.

```text
start point          path to the doc                               result
AGENTS.md         -> "Security advisories" (line 15-17)         -> found
docs/README.md    -> "npm audit decisions" (line 13)            -> found
npm audit output  -> (no link possible; no CI audit step)       -> only via AGENTS.md / docs index
Dependabot PR     -> agent reads AGENTS.md -> recheck trigger   -> found
2027-01-05 date   -> (no issue, no scheduled task)              -> nobody is told
```

## Findings

| # | Severity | Location | Finding |
|---|---|---|---|
| 1 | medium | `docs/security/audit-decisions.md:112-116` | The recheck has no fail path. Step 3 says "Each count must be 0", but it does not say what to do when a count is not 0. Step 4 does not say which result passes (`{}`) or what to do with a hit. Step 2 does not say which new findings an agent can accept and which need the owner. The owner rule ("accept as dev/build only when no non-major fix exists and the code is not in `dist/server`") is only in the "Why" sections. A future agent can get stuck, or accept a production finding without the owner. |
| 2 | medium | `docs/security/audit-decisions.md:7`, `:110` | The date trigger (2027-01-05) has no reminder. No open issue and no scheduled task names the date. Only harness#262 names it, and #262 closes with this work. The bump triggers work, because Dependabot opens the PR and the agent reads `AGENTS.md`. The date trigger works only if a person opens this file. |
| 3 | low | `docs/security/audit-decisions.md:7` vs `:110` | Two trigger lists. Line 7 says "`vinext` or `wrangler` bump". Line 110 adds `@vinext/cloudflare` and `cheerio`. Line 7 quotes the owner decision, so the difference is correct, but the doc does not say that line 110 is the list to follow. A reader of the summary only sees the shorter list. |
| 4 | low | `docs/security/audit-decisions.md:113` | Step 2 gives no command. `npm audit` itself prints "To address issues that do not require attention, run: npm audit fix" and "npm audit fix --force". I ran `npm audit fix --dry-run`: it changes nothing today. `--force` installs `vinext` 0.2.1 and `cheerio` 0.22.0. Lines 29 and 38 call these "a major downgrade", but no line says "do not run `npm audit fix --force`". |
| 5 | low | `docs/security/audit-decisions.md:104-106` | The owner items are in three places: the `css-what` acceptance by the agent (line 40), the `fflate` override option (line 33), and the routine prompt step (line 106). The summary block (lines 1-7) shows none of them. Line 106 does not link [harness#385](https://github.com/johnyuencm/harness/issues/385), which now tracks the routine step. The owner must read the whole file to find what is open for them. |
| 6 | low | `docs/security/audit-decisions.md:104` | Overstated claim. The doc says the routine "is also not one of the cloud scheduled tasks of the account". harness#385 says the run checked only "the first page" of the cloud scheduled tasks. The doc should match the weaker claim. |

No hidden owner decision. The `css-what` acceptance by the agent is open in the doc (line 40), and the prior seat raised it. The `fflate` override is marked "Owner option (not done)". The decision comment on harness#262 (2026-12-05, "delegated by the owner to an agent") matches line 7.

## Recheck procedure, step by step

| Step | Command as written | Result in the seat |
|---|---|---|
| 1 | `npm ci` | Not run. `node_modules` is a shared symlink, and `npm ci` deletes `node_modules`. This is a seat limit, not a doc defect. |
| 1 | `npm audit --omit=dev` | Ran. `9 moderate severity vulnerabilities`. Packages: `@vercel/og`, `@vinext/cloudflare`, `cheerio`, `cheerio-select`, `css-select`, `css-what`, `fflate`, `satori`, `vinext`. This matches the table and line 6. |
| 1 | `npm audit` (dev tree) | Ran. 9 moderate. This matches line 6. |
| 2 | "Upgrade each finding that has a non-major fix" | No command (finding 4). `npm audit fix --dry-run`: no change. Each `fixAvailable` is a major version (`vinext` 0.2.1, `@vinext/cloudflare` 0.2.1, `cheerio` 0.22.0), except `css-select` `true`, as line 39 says. |
| 3 | `npm run build` | Exit 0, `Build complete.` |
| 3 | `dist/server` loop | Ran exactly as in Evidence. All 14 strings: 0. `dist/server` has 929 files. `vinext-externals.json` is `[]`. This matches the doc. |
| 4 | `curl ... /advisories/bulk` | Ran exactly as written. Output `{}`. `npm view vinext version` is 1.4.9 and `@vinext/cloudflare` is 1.5.1, as line 30 says. I did not read the GitHub advisory page. |
| 5 | "Update this file" | Not done (review only). The step is clear. |

After the build I deleted `dist/`, `.next/`, `.vinext/`, `.wrangler/` and `next-env.d.ts`. `git status --ignored` then showed only the `node_modules` symlink.

## Interaction design (docs and CLI text)

The user surface is a Markdown doc, a pointer in `AGENTS.md`, and `npm audit` text. There is no GUI, so the app UI mechanics walk (`stress-walk.mjs`) does not apply.

- Consistency: same shape as `SImpleFP/docs/security/audit-decisions.md`. Same terms across the doc ("finding", "chain", "`dist/server`"). Pass.
- Shortcuts for frequent users: the Recheck list is 5 steps with anchor links. Pass.
- Informative feedback: the Evidence loop prints one count for each string, with controls. Pass.
- Closure: step 5 closes the loop with a new date. Pass.
- Simple error handling: no fail path (finding 1). Fail, medium.
- Easy reversal: all steps are read-only except step 2 and the lockfile. `git checkout package-lock.json` reverses step 2. Pass.
- Internal locus of control: the user runs each step. The `npm audit fix --force` footgun is only implied (finding 4).
- Short-term memory load: the owner must collect open items from three places (finding 5).
- Clarity and hierarchy: summary, table, Mermaid chain, then reasons. One read is enough for each decision. Pass.
- Accessibility: no color-only information. The Mermaid chart has the same facts in the table. Pass.
- Language: ASD-STE100-like. Short sentences, active voice, imperative steps, exact commands. Consistent with `docs/deploy.md` and other docs in `docs/README.md`. Pass.

## What I did not check

- `npm ci` (shared `node_modules` symlink).
- `npm test` and `npm run typecheck`. The change touches no source code.
- The GitHub advisory page for `vinext` and the vinext release notes.
- The security routine prompt and the account scheduled tasks.
- A build with npm 11 / Node 24 (the CI versions).
- The scoped `fflate` override option.
