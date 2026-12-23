# Project manager review: PR #323 (fixes #242, closes #201)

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

## Inputs that I read

- Issue #242 body and 4 comments (fix-review items 1-7, RCA plan, 2026-12-17 trigger, claim).
- Issue #201, issue #321, PR #323 body (`gh api`), harness#262 body and comments (owner decision text).
- `git diff origin/master...HEAD` (5 files), old and new `docs/security/audit-decisions.md`, `tests/audit-decisions.test.ts`.
- `docs/reviews/2026-12-23-issue242-verify-head.log`, `-mutant.log`, `-mutants.mjs`. `AGENTS.md` (section "Security advisories").
- Tech lead review `review-pr-323-6eb2508-tech_lead.md`. I did not re-run its commands. I accept its command evidence as data.

## Per-criterion map

### #242 done-when

| Criterion | Status | Evidence |
|---|---|---|
| New date | met | `docs/security/audit-decisions.md:4` (2026-12-23) |
| Result | met | `:6` (14 findings, 6 moderate, 8 high); verify log line `npm audit --omit=dev exit 1 (14 findings...)` |
| Next recheck date | met | `:11`, `:150` (2027-01-23); #321 open |
| Each new finding has a decision | met, provisional | `:23`, `:24` "Accepted by an agent ... Owner to confirm". Step 6 (`:165-168`) defines this form. The owner delegated decisions to an agent (harness#262 comment of 2026-12-05). |

### #242 fix-review items (comment 7747094949)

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

### #201

| Criterion | Status | Evidence |
|---|---|---|
| Decide on an upgrade or an override | met | `terser` upgraded (`:20`), `fflate` owner accept (`:21`), `css-what` agent accept, owner to confirm (`:22`) |
| Run `npm ci`, typecheck, test, build | met | verify log: all exit 0, 518/518 on Node 22 and 24, build 153 files |

## Stance on each tech_lead finding

| TL id | TL severity | My stance | Reason |
|---|---|---|---|
| TL323-1 | medium, fix-now | **Agree. Fix as documentation only. Do not apply the override.** | See below. |
| TL323-2 | medium, fix-now | **Agree, keep the fix small.** | The PR offers these tests as the guard of the procedure. The RCA root cause was "no check" and "no single source". A record whose table says "No" while its own loop output shows `bundle 3` passes CI today. Two assertions close it. |
| TL323-3 | low | Agree, low. Defer to #321. | Today the `cheerio` line plus the single parent in `npm ls` carries the proof. The gap affects only a future package. |
| TL323-4 | low | Agree, low. Fix in the same edit if cheap. | The fix round edits `:59-66` for TL323-1 anyway. The conclusions do not change. |
| TL323-5 | low | Agree, low. | Reword `:59` to the claim the evidence supports: "the 2026-12-17 audit of the same lockfile did not show them". The vinext page read is an owner item (PM323-1). |
| TL323-6 | low | Agree, low. Fold the `B=` path mutant into the TL323-2 fix. | One assertion (`B=` equals the bundle path of `:3`). Skip the step-6 citation mutant: low value. |

### TL323-1: documentation fix, not the override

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

## Own findings

### PM323-1 (medium, fix-now: yes): after merge, no owner-facing open issue tracks the owner items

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

### PM323-2 (low, fix-now: yes, with PM323-1): the owner item lists do not agree

- **Where:** `docs/security/audit-decisions.md:10` vs PR body "Open items".
- **Reason:** `:10` lists the `fflate` override but not the vinext page read. The PR body lists the vinext page read but not the `fflate` override. `:139` names the 403 but not as an owner item.
- **Fix:** one list, the same in `:10`, the PR body and the PM323-1 issue. Cost: a few words. It rides on the PM323-1 edit.

### PM323-3 (low, fix-now: yes, with the fix round): the PR body goes stale after the fix round

- **Where:** PR body "Summary" (bullet "No non-major fix") and "Test plan" (commits `9c2c495` / `9a5a621`).
- **Reason:** after TL323-1 the summary must name the `parse5` override option. After TL323-2 the test count (518) and the mutant count (5) change.
- **Fix:** update the PR body and the two verify logs to the new head.

### PM323-4 (low, fix-now: no): #321 does not carry the deferred lows

- **Where:** issue #321 body.
- **Reason:** #321 is well formed: date 2027-01-23 (one month, per `:170`), the trigger list of `:150`, the same done-when as #242, a link to #242, label `ready-for-agent`. It does not link PR #323 or its review. The deferred lows (TL323-3, and TL323-4/5/6 if not fixed) then live only in a review file.
- **Follow-up:** no new issue. Add one comment to #321, like #242 comment 1: "Do these review items first: TL323-3 (prove each control string survives tree-shaking, for example a bundle probe of `import { load } from "cheerio"`), plus any TL323-4/5/6 item the fix round did not fix." The strongest low is TL323-3.

## Design and goal alignment

- **Design:** the new Recheck list follows the RCA plan of #242 comment 2 (one ordered list, status in the table only, items 5-7). No silent fork.
- **Goal:** the change moves the goal forward. It records the new highs, the evidence and a working procedure. No side-quest.
- **Scope honesty:** no TODO, no deleted test, no mocked behavior. The 3 new tests are an addition that #242 did not ask for. They are useful, but they guard shape, not consistency (TL323-2).
- **Gold-plating:** none. The mutant runner in `docs/reviews/` is a verify record, not product code. `npm test` (`package.json:11`, `tests/*.test.ts`) does not run it.
- **PR body vs verify record:** accurate. 518/518 on Node 22 and Node 24, 14 findings (6 moderate, 8 high), build exit 0 with 153 files, 5 wrong-fix mutants plus 1 baseline (6 results). The head `6eb2508` adds only the two logs to `9c2c495`.
- **Cheaper alternatives:** none better. Moving `cheerio` to `devDependencies` would hide the findings from `npm audit --omit=dev`. It is not a fix. I do not recommend it.

## Combined fix-now list (one fix round)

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
