---
reviewers: tech_lead (round 1), project_manager (round 2), user_advocate (fresh final gate, ran the merge); no seat wrote the PR
reviewed_head_sha: c0fe79dc6bcda72651763ce00b69b39c0cb7ec8f
base_master: 9efbfc82
verdict: PASS (TL and PM at 6eb2508: FAIL, no high, fix round done; UA at c0fe79d: PASS, three LOW)
date: 2026-12-23
---

# Review of PR #323 at `c0fe79d`

PR #323 fixes #242 ("Recheck npm audit decisions") and closes #201. It updates `docs/security/audit-decisions.md` for the 2026-12-23 recheck (14 findings: 6 moderate, 8 high). It adds 6 tests in `tests/audit-decisions.test.ts`. It changes no `package.json` and no lockfile.

It is a security item, so a full panel reviewed it. Each seat was read-only. No seat wrote a commit on the PR branch. Scratch logs are not committed.

```text
9c2c495/6eb2508 --TL FAIL (2 medium)--> --PM FAIL (3 medium)--> fix round 6eb2508..c0fe79d --UA PASS (3 LOW)--> merge
```

The full TL and PM files are also in the branch: `docs/reviews/review-pr-323-6eb2508-tech_lead.md` and `docs/reviews/review-pr-323-6eb2508-project_manager.md`.

## Seat 1: tech_lead (head 6eb2508) - FAIL, no high

- **Head:** `6eb2508928402a0cb67bbc9c2617b16e1f47961c`, branch `claude/242-audit-recheck`. **Base:** `origin/master` at `9efbfc82`.
- **Seat:** tech_lead (security and correctness). Round 1, independent pass.
- **Verdict: FAIL.** No high finding. Two medium findings are fix-now inside the #242 scope.

```text
Reachability claim ......... TRUE (independent rebuild + npm ls + grep)
Advisory data .............. matches npm audit (14 = 6 moderate + 8 high)
"No non-major fix" ......... literally true, but a tested parse5 override exists (TL323-1)
New tests .................. guard shape, not record consistency (TL323-2)
```

### Commands that I ran (worktree read-only)

| Command | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npx tsx --test tests/audit-decisions.test.ts` (the repo runner is `tsx --test`, not vitest) | exit 0, 3 of 3 pass |
| `npm audit --omit=dev` | exit 1, 14 findings: 6 moderate, 8 high, 0 critical |
| `npm ls domutils parse5 htmlparser2 css-what css-select cheerio --all` | the only parent of all of them is `cheerio@1.2.0` |
| `npm run build` in a scratch copy (`git archive HEAD`, `node_modules` symlink) | exit 0, 153 bundle files, `vinext-externals.json` = `[]` |
| `git status --porcelain` at the end | empty |

### Reachability (confirmed)

- Importers of `cheerio`: only `scraper/parser.ts:1`, `catalog-service/courseleaf.ts:8`, `catalog-service/adapters.ts:2`. No file in `app/`, `lib/`, `components/`, `worker.ts`, `vite.config.ts` or `cloudflare.config.ts` imports `scraper/` or `catalog-service/` code, except one dynamic import.
- The dynamic import is `app/api/catalog/route.ts:88` (`await import("@/scraper/refresh")`), behind `NODE_ENV !== "development"` at line 85.
- My rebuild: the bundle has the route (`Catalog service is unreachable` in 1 file) and the fail-closed throw (`in-process refresh is disabled outside development` in 1 file). It has no `scraper/refresh` string, no `"cheerio"` or `'cheerio'` import specifier, and no `removeSubsets`. So the build removed the branch and no chunk or external import of `cheerio` remains.
- `next.config.ts:7` has `serverExternalPackages: ["cheerio"]`. vinext does not use it (`vinext-externals.json` is `[]`). An external `cheerio` would also fail in the Worker, because the Worker has no `node_modules`.
- My rerun of 4 record loop lines gave the same counts as the record (`cheerio` 4/0, `domutils` 4/0, `parse5` 4/0, `parse5-parser-stream` 2/0).
- `catalog-service/server.ts:14,62` listens on loopback only. The crawl targets come from repo config. The exposure is a crafted page from the third-party catalog site, which can slow or stop a local crawl. The record says this correctly (`docs/security/audit-decisions.md:65-66`).

### Findings

#### TL323-1 (medium, fix-now: yes): the record does not show the tested `parse5` override option

- **Where:** `docs/security/audit-decisions.md:59-66` ("So no non-major fix exists"), table row line 24.
- **Reason:** for `fflate` the record documents a scoped override as an owner option (line 45). For `parse5` it does not. The owner confirms the `parse5` row without that option.
- **Repro (scratch copy, not the worktree):** add `"overrides": {"parse5":"8.1.1","parse5-htmlparser2-tree-adapter":"8.0.2","parse5-parser-stream":"8.1.1"}`, then `npm install`.
  - `npm audit --omit=dev`: 11 findings (6 moderate, 5 high). The 3 `parse5` highs (GHSA-wp8c-jm64-5g84 chain) clear.
  - `npx tsc --noEmit`: exit 0.
  - The 7 test files that load `cheerio` code (`catalog-service`, `course-code`, `courseleaf`, `graph`, `requirement-display`, `roadmaps`, `scraper`): exit 0, 140 of 140 pass.
  - Not checked: `npm run dev`, a live crawl, the full suite. The override is outside the `cheerio` ranges (`^7.x`), so it is an unsupported combination.
- **Contrast (supports the `domutils` accept):** the same override with `domutils` 4.1.2 makes all 7 files fail: `northeastern.json.selectors.programIndexLinks is not a valid selector: adapter.isTag is not a function`. The record can cite this as proof that no `domutils` override works with `cheerio` 1.2.0.

#### TL323-2 (medium, fix-now: yes): the new tests do not check that the record agrees with itself

- **Where:** `tests/audit-decisions.test.ts:40-51` (test 2).
- **Reason:** the tests check the step order, the loop line format and the owner-items wording. They do not check that each Decisions package has a loop line, or that the recorded loop output passes the gate of step 4.
- **Repro:** my mutants on a scratch copy of the head record. Each one passes the 3 tests (exit 0):
  - Remove the line `domutils|samplingrate` from the loop. The `domutils` row still says "No" for the Worker bundle.
  - Change the output line to `domutils | samplingrate | control 0 | bundle 3`. The record then shows a failed check next to an accepted row.
- **Rot for #321:** low. The tests depend on structure (headings, the here-document, the owner-items line), not on dates or counts.

#### TL323-3 (low, fix-now: no): the control-string argument names the minifier, not tree-shaking

- **Where:** `docs/security/audit-decisions.md:115` ("A minifier keeps string literals").
- **Reason:** a bundler can drop unused modules. A control string in an unused module then gives bundle 0 even when the package is in the bundle.
- **Probe:** I bundled `import { load } from "cheerio"` with the repo `vite` (SSR, `noExternal`). The strings for `cheerio`, `domutils`, `parse5`, the tree adapter, `htmlparser2`, `css-what` and `css-select` stay. `Parser can work only with string streams.` (`parse5-parser-stream`) is dropped.
- **Impact today:** none. The `cheerio` line plus the single parent in `npm ls` carries the proof. A future package can give a false 0.

#### TL323-4 (low, fix-now: no): small inaccuracies in the advisory text

- `docs/security/audit-decisions.md:63`: `domutils` 1.5.1 is also in the range of GHSA-f3vc-4w2g-4762 (`>=1.1.0`) and GHSA-pvqx-4ghw-x6gp (`>=1.5.0`), not only GHSA-5pwf-qwq7-cwxj. The conclusion is the same.
- `docs/security/audit-decisions.md:65`: GHSA-67qx-9g9r-35qr is about nested feed items in `getFeed()`, not deep HTML nesting. `cheerio` does not call `getFeed()`.
- `docs/security/audit-decisions.md:60`: the first fix is `domutils` 4.1.0. The latest is 4.1.2. This is correct, but the record can name both.

#### TL323-5 (low, fix-now: no): two record claims I could not verify

- "The advisories are new since 2026-12-17" (line 59): the GitHub `/advisories/...` API gave HTTP 403 in this session, so I could not read the publish dates. The lockfile is the same and the 2026-12-17 audit (#242 comment 3) shows 9 moderate, so the claim is a sound inference.
- The vinext GitHub advisory page: the record says this already (line 139) and lists it as an owner item.

#### TL323-6 (low, fix-now: no): two more mutants survive the tests

- Change `B=.cloudflare/output/v1/workers/default/bundle` to `B=dist/server` (the path that line 119 says not to use). Exit 0. The loop then always gives bundle 0.
- Change step 6 to "Accept the finding only when step 1 passes". Exit 0. Test 1 checks the position of the gate, not the steps that it cites.

### Checked and correct

- Counts: 14 = 6 moderate (`@vercel/og`, `@vinext/cloudflare`, `css-what`, `fflate`, `satori`, `vinext`) + 8 high (`cheerio`, `cheerio-select`, `css-select`, `domutils`, `htmlparser2`, `parse5`, two `parse5` adapters).
- GHSA ids and ranges in lines 22-24 match `npm audit --json`. `parse5` fix 8.1.1 and `domutils` first fix 4.1.0 match `npm view ... versions`. `cheerio` 1.2.0 and `cheerio-select` 2.1.0 are the latest versions, with no pre-release.
- The 7 anchor links resolve to headings. `../../AGENTS.md` exists and its "Security advisories" section points to this file.
- Fix-review items 1-7 of #242 are present in the record (lines 10, 22, 154-170).
- CI (`.github/workflows/ci.yml:38`) runs `npm test`, which includes the new test file.
- The vinext string control (1 of 153 files) matches my rebuild.

Scratch evidence: scratch logs are not committed (`audit.json`, `build.log`, `override/t.log`, `override/t2.log`, `mut/m1.log`-`m4.log`).

## Seat 2: project_manager (head 6eb2508) - FAIL, no high

- **Head:** `6eb2508928402a0cb67bbc9c2617b16e1f47961c`, branch `claude/242-audit-recheck`. **Base:** `origin/master` at `9efbfc8`.
- **Seat:** project_manager (scope, acceptance, honest done-state). Debate round 2 (one turn), after tech_lead round 1.
- **Verdict: FAIL.** No high finding. Three medium findings are fix-now inside the #242 scope: TL323-1, TL323-2, PM323-1.

```text
#242 done-when (date, result, next date, decision per finding) ... MET (agent part)
#242 fix-review items 1-7 ......................................... 6 met, item 2 owner step
#201 (decide, then ci/typecheck/test/build) ....................... MET, css-what owner confirm open
Owner items after merge ........................................... NO owner-facing open tracker (PM323-1)
PR body vs verify record .......................................... accurate
```

### Inputs that I read

- Issue #242 body and 4 comments (fix-review items 1-7, RCA plan, 2026-12-17 trigger, claim).
- Issue #201, issue #321, PR #323 body (`gh api`), harness#262 body and comments (owner decision text).
- `git diff origin/master...HEAD` (5 files), old and new `docs/security/audit-decisions.md`, `tests/audit-decisions.test.ts`.
- `docs/reviews/2026-12-23-issue242-verify-head.log`, `-mutant.log`, `-mutants.mjs`. `AGENTS.md` (section "Security advisories").
- Tech lead review `review-pr-323-6eb2508-tech_lead.md`. I did not re-run its commands. I accept its command evidence as data.

### Per-criterion map

#### #242 done-when

| Criterion | Status | Evidence |
|---|---|---|
| New date | met | `docs/security/audit-decisions.md:4` (2026-12-23) |
| Result | met | `:6` (14 findings, 6 moderate, 8 high); verify log line `npm audit --omit=dev exit 1 (14 findings...)` |
| Next recheck date | met | `:11`, `:150` (2027-01-23); #321 open |
| Each new finding has a decision | met, provisional | `:23`, `:24` "Accepted by an agent ... Owner to confirm". Step 6 (`:165-168`) defines this form. The owner delegated decisions to an agent (harness#262 comment of 2026-12-05). |

#### #242 fix-review items (comment 7747094949)

| Item | Status | Evidence |
|---|---|---|
| 1. One status for `css-what` | met | Status only in table `:22`; owner items `:10` link to `#decisions`; test 3 (`tests/audit-decisions.test.ts:53-59`) |
| 2. Dated reminder or scheduled task | owner step, not done | `:10`; PR body "Open items". No owner-facing issue tracks it after merge (PM323-1). |
| 3. Checks before the accept gate | met | `:156-168` (build/loop step 4, vinext step 5, accept step 6); test 1 (`:30-38`); mutants 1-2 |
| 4. Positive control per package | met, with limits | Loop `:76-94`, output `:99-113`, all controls > 0. Limits: TL323-2 (tests do not check consistency), TL323-3 (tree-shaking). |
| 5. `npm audit fix` without `--force` | met | `:157` |
| 6. `--force` names the downgrades | met | `:158-160` |
| 7. Split the long accept line | met | `:166-168`, each line under 20 words |
| RCA plan: one independent review of the whole procedure | in progress | This panel |

#### #201

| Criterion | Status | Evidence |
|---|---|---|
| Decide on an upgrade or an override | met | `terser` upgraded (`:20`), `fflate` owner accept (`:21`), `css-what` agent accept, owner to confirm (`:22`) |
| Run `npm ci`, typecheck, test, build | met | verify log: all exit 0, 518/518 on Node 22 and 24, build 153 files |

### Stance on each tech_lead finding

| TL id | TL severity | My stance | Reason |
|---|---|---|---|
| TL323-1 | medium, fix-now | **Agree. Fix as documentation only. Do not apply the override.** | See below. |
| TL323-2 | medium, fix-now | **Agree, keep the fix small.** | The PR offers these tests as the guard of the procedure. The RCA root cause was "no check" and "no single source". A record whose table says "No" while its own loop output shows `bundle 3` passes CI today. Two assertions close it. |
| TL323-3 | low | Agree, low. Defer to #321. | Today the `cheerio` line plus the single parent in `npm ls` carries the proof. The gap affects only a future package. |
| TL323-4 | low | Agree, low. Fix in the same edit if cheap. | The fix round edits `:59-66` for TL323-1 anyway. The conclusions do not change. |
| TL323-5 | low | Agree, low. | Reword `:59` to the claim the evidence supports: "the 2026-12-17 audit of the same lockfile did not show them". The vinext page read is an owner item (PM323-1). |
| TL323-6 | low | Agree, low. Fold the `B=` path mutant into the TL323-2 fix. | One assertion (`B=` equals the bundle path of `:3`). Skip the step-6 citation mutant: low value. |

#### TL323-1: documentation fix, not the override

- **#242 scope:** the done-when asks for "a decision" per finding. It does not ask for zero findings. The owner rule is "no non-major fix, and not in the Worker". `parse5` 8.1.1 is a major version outside the `cheerio` 1.2.0 ranges, so `:61` ("no non-major fix exists") stays true.
- **Why not apply it in this round:**
  - It is an unsupported combination (`cheerio` asks for `^7.x`). The test covered `tsc` and 140 unit tests only. No `npm run dev`, no live crawl, no full suite.
  - It changes `package.json` and the lockfile. The fix round then needs a full re-verify, a new audit and a new record. That turns a docs fix round into a dependency change.
  - It clears 3 of 8 highs (11 findings, 5 high remain). The `domutils` highs stay, so the risk class does not change.
  - The exposure is a local crawl that a crafted third-party page can slow or stop. The Worker does not contain the code.
- **Precedent:** `fflate` has the same pattern: "Owner option (not done)" with the test result (`:45`). `parse5` needs the same bullet so the owner can confirm `:24` with all options in view.
- **Required content of the fix:**
  1. A bullet "Owner option (not done)" in "Why `domutils` and `parse5` stay": the `overrides` JSON, the results (11 findings, 5 high; `tsc` exit 0; 140/140 in the 7 `cheerio` test files), what was not tested, and why it is not done.
  2. The `domutils` 4.1.2 contrast (`adapter.isTag is not a function`) as proof that no `domutils` override works with `cheerio` 1.2.0.
  3. `:10`: add "Decide on the optional `parse5` override".
  4. The implementer re-runs the override test in a scratch copy and commits the output under `docs/reviews/`. Do not cite the tech_lead scratch path: it is not in the repo.

### Own findings

#### PM323-1 (medium, fix-now: yes): after merge, no owner-facing open issue tracks the owner items

- **Where:** PR body lines "Fixes #242" / "Closes #201"; `docs/security/audit-decisions.md:10`; issue #321 body.
- **Reason:**
  - The merge closes #242 and #201. Item 2 of #242 (dated reminder) is open. The `css-what`, `domutils` and `parse5` confirmations are open. The vinext page read is open.
  - The only open trackers are #321 and harness#385. #321 is `ready-for-agent` and starts on 2027-01-23. It names only the row confirmations. harness#385 covers only the routine prompt.
  - So 8 high findings rest on an agent rule ("local operator tools only"). The owner has not confirmed that rule since 2026-12-15 (harness#262: "Owner check ... Please confirm or reject it"). `cheerio` is in `dependencies` (`package.json:26`), not in the owner's "dev/build only" class.
- **Decision on the closing keywords:** keep "Fixes #242" and "Closes #201". The agent part of each done-when is met. Do not keep #242 open: its title date (2027-01-05) is past and #321 replaces it. A stale `ready-for-agent` issue is a poor owner tracker.
- **Fix:** open one `ready-for-human` issue (precedent: #272) titled like "Owner: confirm npm audit decisions of 2026-12-23 (8 high, local operator tools)". List as checkboxes:
  - Confirm or reject the `css-what`, `domutils` and `parse5` rows (with the 8-high count and the agent rule).
  - Decide on the optional `fflate` override and the optional `parse5` override.
  - Add a dated reminder or a scheduled task for 2027-01-23 (#321).
  - Read https://github.com/cloudflare/vinext/security/advisories (403 in the cloud session).
  - Routine prompt step: link harness#385.
- Link the new issue from `:10` and from the PR body. Add one line "Owner items: #NNN" to #321.

#### PM323-2 (low, fix-now: yes, with PM323-1): the owner item lists do not agree

- **Where:** `docs/security/audit-decisions.md:10` vs PR body "Open items".
- **Reason:** `:10` lists the `fflate` override but not the vinext page read. The PR body lists the vinext page read but not the `fflate` override. `:139` names the 403 but not as an owner item.
- **Fix:** one list, the same in `:10`, the PR body and the PM323-1 issue. Cost: a few words. It rides on the PM323-1 edit.

#### PM323-3 (low, fix-now: yes, with the fix round): the PR body goes stale after the fix round

- **Where:** PR body "Summary" (bullet "No non-major fix") and "Test plan" (commits `9c2c495` / `9a5a621`).
- **Reason:** after TL323-1 the summary must name the `parse5` override option. After TL323-2 the test count (518) and the mutant count (5) change.
- **Fix:** update the PR body and the two verify logs to the new head.

#### PM323-4 (low, fix-now: no): #321 does not carry the deferred lows

- **Where:** issue #321 body.
- **Reason:** #321 is well formed: date 2027-01-23 (one month, per `:170`), the trigger list of `:150`, the same done-when as #242, a link to #242, label `ready-for-agent`. It does not link PR #323 or its review. The deferred lows (TL323-3, and TL323-4/5/6 if not fixed) then live only in a review file.
- **Follow-up:** no new issue. Add one comment to #321, like #242 comment 1: "Do these review items first: TL323-3 (prove each control string survives tree-shaking, for example a bundle probe of `import { load } from "cheerio"`), plus any TL323-4/5/6 item the fix round did not fix." The strongest low is TL323-3.

### Design and goal alignment

- **Design:** the new Recheck list follows the RCA plan of #242 comment 2 (one ordered list, status in the table only, items 5-7). No silent fork.
- **Goal:** the change moves the goal forward. It records the new highs, the evidence and a working procedure. No side-quest.
- **Scope honesty:** no TODO, no deleted test, no mocked behavior. The 3 new tests are an addition that #242 did not ask for. They are useful, but they guard shape, not consistency (TL323-2).
- **Gold-plating:** none. The mutant runner in `docs/reviews/` is a verify record, not product code. `npm test` (`package.json:11`, `tests/*.test.ts`) does not run it.
- **PR body vs verify record:** accurate. 518/518 on Node 22 and Node 24, 14 findings (6 moderate, 8 high), build exit 0 with 153 files, 5 wrong-fix mutants plus 1 baseline (6 results). The head `6eb2508` adds only the two logs to `9c2c495`.
- **Cheaper alternatives:** none better. Moving `cheerio` to `devDependencies` would hide the findings from `npm audit --omit=dev`. It is not a fix. I do not recommend it.

### Combined fix-now list (one fix round)

1. **TL323-1:** add the `parse5` "Owner option (not done)" bullet and the `domutils` 4.1.2 contrast in `docs/security/audit-decisions.md:57-66`. Re-run the override test in a scratch copy. Commit its output under `docs/reviews/`. Do not change `package.json` or the lockfile.
2. **TL323-2 (+ TL323-6 path mutant):** in `tests/audit-decisions.test.ts`, assert:
   - each Decisions row with "No" in the last cell has a loop line for its package;
   - the output block has the same packages as the loop, and each line has control > 0 and bundle 0;
   - `B=` equals the bundle path of `:3`.
   Add the TL mutants to `docs/reviews/2026-12-23-issue242-mutants.mjs`. Re-run and update the mutant log.
3. **PM323-1 + PM323-2:** open one `ready-for-human` owner issue with the single owner-item list. Link it from `:10`, the PR body and #321.
4. **PM323-3:** re-run the CI chain on the new head. Update the verify log and the PR body (summary, test counts, mutant count).
5. Optional, same edit: TL323-4 wording at `:60`, `:63`, `:65`; TL323-5 rewording of `:59`.

Not fix-now: TL323-3 and PM323-4 (comment on #321).

## Fix round (6eb2508..c0fe79d)

The implementer fixed each fix-now item in one round. There is no second fix round.

| Item | Change |
|---|---|
| TL323-1 | `parse5` "Owner option (not done)" bullet and the `domutils` 4.1.2 contrast (record lines 68-69). Probe record `docs/reviews/2026-12-23-issue242-override-probe.log`. |
| TL323-2, TL323-6 | Tests 4, 5 and 6, and an extended test 1. The 4 review mutants are in `docs/reviews/2026-12-23-issue242-mutants.mjs` (10 of 10 PASS on Node 22 and 24). |
| TL323-4, TL323-5 | Record lines 7, 59, 60, 63, 65, 67 and 163. Line 63 names 4 `domutils` 1.5.1 advisories, with GHSA-42h4-gpjh-8xhf (high). |
| PM323-1, PM323-2 | Owner issue #324 (`ready-for-human`). The same 6 items are in record line 10, #324 and the PR body. #321 comment 8002707190 links #324. |
| PM323-3 | PR body and `docs/reviews/2026-12-23-issue242-verify-head.log` for the new head (521 of 521 tests). |
| TL323-3, PM323-4 | Not fixed (low). Item 1 of #321 comment 8002707190. |

## Seat 3: user_advocate (head c0fe79d) - PASS, three LOW

- **Head:** `c0fe79dc6bcda72651763ce00b69b39c0cb7ec8f`, branch `claude/242-audit-recheck`. **Base:** `origin/master` at `9efbfc82` (not moved at review time).
- **Seat:** user_advocate, fresh final gate. It also checks the one fix round (`6eb2508..c0fe79d`).
- **Verdict: PASS.** No high or medium finding. Three low findings, none fix-now.

```text
Fix round (TL323-1, -2, -4, -5, -6, PM323-1, -2, -3) ... DONE, each item checked
package.json / package-lock.json ...................... unchanged (git diff --quiet exit 0)
New tests catch a wrong record ......................... YES (own mutant M1 red; runner 10/10 PASS)
#324 ................................................... open, ready-for-human, 6 items = record line 10 = PR body
GHSA-42h4 claim ......................................... TRUE (npm bulk endpoint: >=1.3.0 <=4.0.2, high)
Live check (scratch copy of head) ...................... npm ci 0, build 0, 153 files, loop = record, audit 14 (6 mod, 8 high)
```

### Strict fix check

| Item | Required | Status | Evidence |
|---|---|---|---|
| TL323-1 | `parse5` "Owner option (not done)" bullet, `domutils` 4.1.2 contrast, committed probe | done | `docs/security/audit-decisions.md:68-69`; `docs/reviews/2026-12-23-issue242-override-probe.log` (probe 1: 11 findings, 5 high, tsc 0, 140/140, 518/518; probe 2: `adapter.isTag is not a function`). The override is not applied. |
| TL323-2 | a loop line for each "No" row; output = loop, control > 0, bundle 0 | done | `tests/audit-decisions.test.ts` tests 4 and 5. Runner mutants "loop line removed, row still No" and "output with control 0 and bundle 3" are red. |
| TL323-6 | `B=` equals the Scope path; gate cites steps 4 and 5 | done | test 6 and the extended test 1. Runner mutants "B= is dist/server" and "accept gate cites only step 1" are red. |
| TL323-4 | 4 advisories for `domutils` 1.5.1; `getFeed()` scope; name 4.1.2 | done | record lines 60, 63, 65, 67, 163. Line 63 also adds GHSA-42h4-gpjh-8xhf (high), which the TL review missed. |
| TL323-5 | reword "new since 2026-12-17"; vinext page as owner item | done | record lines 7, 59, 10. |
| PM323-1 | `ready-for-human` owner issue, linked from line 10, PR body, #321 | done | #324 (open, label `ready-for-human`); record line 10; PR body "Owner items (#324)"; #321 comment 8002707190 "Owner items: #324." |
| PM323-2 | one owner list in 3 places | done | The 6 items are the same, in the same order, in record line 10, #324 and the PR body. |
| PM323-3 | PR body and verify logs for the new head | done | PR body test plan (521/521 on Node 22 and 24, 10/10 mutants); `docs/reviews/2026-12-23-issue242-verify-head.log`. |
| PM323-4 / TL323-3 | comment on #321, do not fix | done | #321 comment 8002707190, item 1. |

- **Own mutants** (scratch copy, record restored after, `cmp` equal):
  - M1, `css-what` output `bundle 1`: test 5 fails (red). Correct.
  - M4, `domutils` control string replaced by the package name in loop and output: test 2 fails (red). Correct.
  - M2 and M3 pass the tests. See UA323-1.
- **Mutant runner** (from the worktree, `TMPDIR` in the scratch folder): exit 0, 10 of 10 `RESULT: PASS`. The worktree stayed clean.
- **GHSA-42h4 claim:** the npm bulk endpoint for `domutils` 1.5.1 and 3.2.2 gives 6 advisories. 1.5.1 is in the range of GHSA-42h4-gpjh-8xhf (high, `>=1.3.0`), GHSA-f3vc-4w2g-4762 (`>=1.1.0`), GHSA-5pwf-qwq7-cwxj (`>=1.0.0`) and GHSA-pvqx-4ghw-x6gp (`>=1.5.0`). It is not in GHSA-qx47 (`>=3.1.0`) or GHSA-67qx (`>=2.8.0`). So "4 of the 6, one of them high" is correct. `domutils` has no 4.0.3, so 4.1.0 is the first fixed version.

### Live check

Scratch copy of `c0fe79d` (`git archive`), Node 22.23.5, npm 10.9.9. Scratch logs are not committed.

| Step | Result |
|---|---|
| `npm ci` | exit 0 |
| `npm run build` | exit 0, no SecurityFatalError, 153 files in the Worker bundle, `vinext-externals.json` = `[]`. Output deleted after. |
| Bundle loop, extracted from the record text (`B=` line to `EOF`) and run as is | exit 0, 13 lines. `diff` with the record output block: exit 0 (same). |
| Grep control | the vinext string is in 1 of 153 files |
| End-user check | `"cheerio"`, `'cheerio'`, `scraper/refresh`, `removeSubsets`: 0 files each. The fail-closed throw text: 1 file. |
| `npm audit --omit=dev` | exit 1, 14 findings: 6 moderate, 8 high, 0 critical |
| `npx tsx --test tests/audit-decisions.test.ts` | 6 of 6 pass |

### Users and job-to-be-done

```text
owner ------> #324 (6 checkboxes) ---> record line 10 + Decisions + "Why ... stays"
maintainer -> record "Recheck" steps 1-7 ---> Evidence loop (copy-paste runs) ---> #321
end user ---> Worker bundle: 0 cheerio / domutils / parse5 code strings
```

- **Owner:** #324 gives the count (8 high), the rule under question, and why it is outside the owner decision. Each option has its test result in the record. The owner can decide from one issue and one file. Gaps are low (UA323-2).
- **Maintainer:** I repeated the loop from the record text alone, and got the same output. The probe log header gives the exact probe command. Steps 1-7 are ordered, and step 6 names its inputs.
- **End user:** the Worker bundle has no code of the vulnerable chain. The live check confirms it.

### Interaction design (docs, issue text and test messages; no GUI or TUI)

- **Consistency:** one owner list in 3 places, same order. The same row form ("Accepted by an agent ... Owner to confirm") for all 3 agent accepts. PASS.
- **Shortcuts for frequent users:** the loop is one copy-paste block. The mutant runner is one command. PASS.
- **Informative feedback:** each test assertion names the package and the value, for example `css-what: the Worker bundle has the string in 1 files`. PASS.
- **Closure:** #324 has checkboxes, but no item says how to record the decision or what a reject starts. Low (UA323-2).
- **Simple error handling:** step 6 says "If step 4 or step 5 fails, stop. Open an owner issue". PASS.
- **Easy reversal:** the PR changes docs and tests only. Both overrides stay "not done", so nothing in the dependency tree needs a reversal. PASS.
- **Internal locus of control:** the owner keeps each decision. The agent marks its accepts as provisional. PASS.
- **Reduced memory load:** the record links each owner item to its section. #324 names the file but gives no link. Low (UA323-2).
- **Clarity and hierarchy:** the summary block first, then the table, then one "Why" section for each chain. Status words are only in the table (test 3). PASS.
- **Accessibility:** plain Markdown. The Mermaid chart repeats the table text. No information by color alone. PASS.

### Findings

#### UA323-1 (low, fix-now: no): the tests do not guard the chain packages or the last table column against an "Accepted" decision

- **Evidence:** own mutants on a scratch copy, each `npx tsx --test tests/audit-decisions.test.ts` exit 0 (6 of 6 pass):
  - M3: delete the `htmlparser2` line from the loop and from the output. The `domutils` row still names `htmlparser2` in its chain.
  - M2: change the last cell of the `domutils` and `parse5` rows from `No` to `Yes`. The decision cell still says "Accepted by an agent".
- **Impact:** a later recheck can drop a chain package from the proof, or record a "Yes" next to an accept, and CI stays green. Today the record is correct (live check).
- **Why low:** the lead package of each row is still guarded (test 4). Step 6 forbids an accept when step 4 fails. #321 does not track this gap.

#### UA323-2 (low, fix-now: no): #324 does not say how to record a decision or what a reject starts

- **Evidence:** #324 body, items 1, 2 and 4.
  - Items 1 and 2 say "Confirm or reject". They do not say where to record the answer (a comment on #324, or an edit of the Decisions row), or who changes "Owner to confirm" after the answer.
  - A reject of the rule "local operator tools only" has no next step (for example: the `parse5` override, or an owner issue for `cheerio`).
  - Item 4 ("Read the vinext advisory page") gives no pass result. The record's bulk check has one (`{}`).
  - The body names `docs/security/audit-decisions.md` but gives no link to it.
- **Impact:** the owner can still finish each item. The next agent may not see a decision that the owner wrote only as a ticked box.
- **Why low:** the facts for each decision are in one linked file. The owner can act today.

#### UA323-3 (low, fix-now: no): the record does not say which Node and npm versions the counts depend on for the next recheck

- **Evidence:** record line 73 names Node 22.23.5 and npm 10.9.9 for `9efbfc8`. CI uses Node 24 (`docs/reviews/2026-12-23-issue242-verify-head.log` line 1). Step 1 of Recheck does not name a Node version.
- **Impact:** small. My Node 22 run matched the record. A different npm can print a different audit summary format, but not different advisories.
- **Why low:** the advisories come from the registry, not from the local npm. No action needed now; note it for #321.

### Lows of the panel: right as lows?

- TL323-3 (tree-shaking): yes, low. The `cheerio` line plus the single parent carries the proof. My grep for `"cheerio"`, `scraper/refresh` and `removeSubsets` gives 0 files.
- PM323-4: yes, low. #321 comment 8002707190 now carries TL323-3.

### Not checked

- I did not read the GitHub advisory page of `vinext` (an owner item; agents get HTTP 403).
- I did not run `npm run dev` or a live crawl with any override. The overrides are not applied.
