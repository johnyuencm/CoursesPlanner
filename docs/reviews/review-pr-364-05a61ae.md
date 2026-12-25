---
reviewers: tech_lead, project_manager, user_advocate (last seat, ran the merge); no seat wrote the PR
reviewed_head_sha: 05a61ae00f60bbe89a3caf3b80ea4eb194be79e8
base_master: 0ef39617
verdict: PASS (TL PASS, 6 LOW; PM PASS, 5 LOW; UA PASS, 4 LOW; fix-now list empty)
date: 2026-12-25
---

# Review of PR #364 at `05a61ae`

PR #364 does the monthly npm audit recheck of [#321](https://github.com/johnyuencm/CoursesPlanner/issues/321). It changes the audit record, its tests, one mutant runner and run notes. It does not change the app.

A 3-seat panel reviewed it. No seat wrote a commit on the PR branch. Scratch logs are not committed.

```text
05a61ae --TL PASS (6 LOW)--> --PM PASS (5 LOW)--> --UA PASS (4 LOW)--> merge 1a357fa6
```

No high or medium finding exists, so no fix round ran.

| Findings | Where they go |
|---|---|
| TL364-1 to TL364-5, PM364-2 to PM364-4, UA364-1 to UA364-3 | A comment on the next recheck issue, [#361](https://github.com/johnyuencm/CoursesPlanner/issues/361) |
| TL364-6, PM364-5 | An edit of the body of the owner issue, [#324](https://github.com/johnyuencm/CoursesPlanner/issues/324) |
| PM364-1 | An edit of the PR body, before the merge |
| UA364-4 | No work |

## 1. Tech lead review

- **Verdict: PASS.** No high or medium finding. Six low findings. Fix-now list: empty.
- **Head:** `05a61ae00f60bbe89a3caf3b80ea4eb194be79e8`. Last code commit: `71a7ea97`. Base `master`: `0ef3961`. The PR was open at the start of this review.
- **My runs:** Node 22.23.5 and npm 10.9.9, in a scratch copy of the head. The PR logs use Node 24.22.3 and npm 11.19.1.

### What I ran

| Check | Result |
|---|---|
| `npm ci`, `npm run typecheck` | exit 0, exit 0 |
| `npm test` at the head | 617 pass, 0 fail, 0 skipped |
| `git merge-tree` with `0ef3961` | no conflict |
| Typecheck and `npm test` of the merge result | exit 0; 620 pass, 0 fail |
| `npm audit --json`, with and without the dev tree | 14 findings: 6 moderate, 8 high |
| `npm audit fix --dry-run` | the lockfile did not change |
| npm bulk advisory endpoint, 98 `vinext` and 32 `@vinext/cloudflare` versions | `{}` |
| `npm run build` (one time), then the loop of the record | exit 0; 13 controls above 0, 13 bundle counts 0; 153 bundle files |
| `artifacts/issue-325/mutants.mjs` | exit 0, 49 of 49 PASS (this count includes the 2 control cases) |
| `docs/reviews/2026-12-23-issue242-mutants.mjs` | exit 0, 10 of 10 PASS (this count includes 1 control case) |
| CI check run of the head ("Typecheck, test, and build") | success |

Between the recheck base `c97a4e3` and `master` at `0ef3961`, `package.json` and the lockfile did not change. So the record is current.

### Advisory table

Each package has one installed copy, at `node_modules/<package>`. Each id, severity and version agrees with the record. Nothing is missing, new, or different in severity.

| Package | Severity | Advisories | Installed | First fixed | Fix without a major change? |
|---|---|---|---|---|---|
| `fflate` | moderate | GHSA-px8p-9vwx-vf98 | 0.7.3 | 0.7.5 | Only with an override. `satori` 0.33.5 pins 0.7.3. The record gives the reason not to do it. |
| `satori`, `@vercel/og`, `vinext`, `@vinext/cloudflare` | moderate | inherited from `fflate` | 0.33.5, 1.0.3, 1.4.9, 1.5.1 | none | No. The latest `vinext` (1.4.9) pins `@vercel/og` 1.0.3. |
| `css-what` | moderate | GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff | 6.2.2 | 8.1.0 | No. 6.2.2 is the last 6.x version. |
| `domutils` | high | GHSA-42h4-gpjh-8xhf (high), GHSA-67qx-9g9r-35qr (high), GHSA-qx47-vpjg-465w, GHSA-f3vc-4w2g-4762, GHSA-5pwf-qwq7-cwxj, GHSA-pvqx-4ghw-x6gp | 3.2.2 | 4.1.0 | No. 3.2.2 is the last 3.x version. |
| `parse5` | high | GHSA-wp8c-jm64-5g84 | 7.3.0 | 8.1.1 | No. 7.3.0 is the last 7.x version. |
| `htmlparser2`, `css-select`, `cheerio-select`, `cheerio`, `parse5-htmlparser2-tree-adapter`, `parse5-parser-stream` | high | inherited | 10.1.0, 5.2.2, 2.1.0, 1.2.0, 7.1.0, 7.1.2 | none for `cheerio` | No. `cheerio` 1.2.0 and `cheerio-select` 2.1.0 are the latest versions. |

**Are the accept reasons true?** Yes.

- Only `scraper/parser.ts`, `catalog-service/courseleaf.ts` and `catalog-service/adapters.ts` import `cheerio`. No app code imports `@vercel/og`, `next/og` or `satori`.
- `app/api/catalog/route.ts` imports the crawler only when `NODE_ENV` is `development`.
- Untrusted HTML reaches `domutils` and `parse5` only in a local crawl. The record says this openly. The effect is a slow or stopped local crawl.
- The catalog service refuses a host that is not loopback.

### Bundle proof

The loop is a valid proof.

- **Controls:** each of the 13 strings is in the package source at the installed version.
- **Other markers:** I also searched the real bundle for `removeSubsets`, `DomHandler`, `scriptingEnabled`, `unzipSync`, `opentype`, `resvg`, `WebSocketServer`, `cheerio` and `parse5`. Each count is 0.
- **Positive control:** the PR log shows 13 of 13 strings in a real Worker build that uses the packages. I did not repeat that build, because this review allows one build. The new test does the same check in memory, and it passes.
- **`parse5-parser-stream`:** the PR reason is true. My own vite build of `cheerio.load()` keeps 0 bytes of this package. It keeps code of `parse5` and of the tree adapter. So a zero count is correct there, and TL323-3 needs no new string.

### Findings

| Id | Severity | Place | Finding | Fix now | Follow-up |
|---|---|---|---|---|---|
| TL364-1 | low | `docs/security/audit-decisions.md`, Issue states, rows "Answers PR open" | No row covers a package bump while the pull request of the recheck is open. In that time the old and the new recheck issue are both open with `ready-for-agent`. The body of the new issue also starts at "the next bump". So a second run can start on #361 before #364 merges, or the bump gets no recheck. No such bump is open now. | no | #361 |
| TL364-2 | low | same table, row "Waiting" to "Recheck running" | Note 4 is done as written, but the claim is weak. All runs use one login, so the assignee does not show that a different run has the issue. The protection is the comment with the pull request link. | no | #361 |
| TL364-3 | low | `tests/audit-decisions.test.ts` | The tests do not check the facts of the audit. A wrong severity, a wrong total, a missing GHSA id, a removed Decisions row and a wrong date all pass (see the mutation table). An offline test can compare the Result line with the packages and severities of the Decisions table. | no | #361 |
| TL364-4 | low | `tests/audit-decisions.test.ts`, test 18 | The test pins exact words. A sentence with the same meaning fails it: "When the **Open owner items** line has no item left, close the owner issue." The failure text gives the wanted words, so the cost is small. | no | #361 |
| TL364-5 | low | same table, rows "Merged" and "owner closes the pull request" | Two issue actions have no test: "Close the old recheck issue and the stop issue." and "Close each issue that the recheck opened". Without them, two recheck issues can stay open. I removed each one and the tests passed. | no | #361 |
| TL364-6 | low | issue #324, body and first owner comment | The body still names "the 2027-01-23 recheck (#321)", and an old comment tells the owner to edit the #321 body. After the merge #321 is closed, so that edit starts nothing. The comment of 2026-12-25 corrects this, but the body does not. | no | At the merge: change the #324 body to #361 and 2027-01-25. |

### My mutations of the record

I ran `tests/audit-decisions.test.ts` and `tests/audit-loop-strings.test.ts` on each one.

| Mutation | Tests |
|---|---|
| None (control) | pass |
| Wrong date: next recheck 2027-02-25 | pass, not caught (TL364-3) |
| Wrong date: record date 2026-12-23 | pass, not caught (TL364-3) |
| Wrong severity: `domutils` (moderate) | pass, not caught (TL364-3) |
| Result line: 7 moderate and 7 high | pass, not caught (TL364-3) |
| Close keyword before #324 | fail, caught by test 14 |
| Removed Decisions row: `parse5` | pass, not caught (TL364-3) |
| Removed GHSA-67qx-9g9r-35qr | pass, not caught (TL364-3) |
| Removed Issue states row: the review asks for changes | fail, caught by test 18 |
| Merged row without the close of the old recheck issue | pass, not caught (TL364-5) |
| Closed pull request without the close of the new recheck issue | pass, not caught (TL364-5) |
| Merged row with other words and the same meaning | fail (TL364-4) |

The PR does not claim that the tests check the audit facts. My own audit run shows that the facts are correct now. So TL364-3 is low.

### Dates and process

- **Next recheck:** 2027-01-25 is one month after 2026-12-25. The record and #361 agree. #361 is open, has `ready-for-agent`, and has the start sentence that step 8 wants.
- **Issue states:** each state has an exit. No two actors do the same step. Owner steps has no copy of an issue action.
- **#324 stays open.** The Merged row closes the owner issue only when the "Open owner items" line has no item left. The line has items now. The PR body says to keep #324 open.
- **#321:** the merge closes it through the PR body, which is correct.

### Notes of #321

| Note | Result |
|---|---|
| 1, close request in words | Done. Row "Step 4 and step 5 pass" forbids a close keyword before the owner issue number. |
| 2, bisect skip | Done in the run record. The 4 commits are on `master`. |
| 3, STOP line with a fix | Done, in the STOP line and in Recheck step 4. |
| 4, claim and link | Done as written. See TL364-2. |
| 5, test of the retry words | Done, test 8. |
| 6, row for requested changes | Done. |
| 7, closed pull request loops | Done. The next state is Stopped, with `ready-for-human`. |
| 8, new owner issue | Done. |
| 9, test of the Stopped row | Done, test 17. |
| TL323-3 | Done with a test. No string replaced, and the reason is true. |
| TPC357-1 to TPC357-3 | Done. Owner steps points to the table. |

### Close keywords and records

- The PR body has one close keyword with an issue number: `Fixes #321`. The commit texts have none.
- The added lines have no machine path, secret, email or name of a private app repo. The logs use `<temp>`.

### Not checked

- The positive control in a real Worker build (I read its log).
- The GitHub advisory page of `vinext`. The PR records HTTP 403 for it. It is an owner item of #324.
- The audit on npm 11.19.1. The record says that only the fix hints differ, and my npm 10.9.9 hints agree with the record.

## 2. Project manager review

- **Verdict: PASS.** No high or medium finding. Five low findings. Fix-now list: none.
- **Head:** `05a61ae00f60bbe89a3caf3b80ea4eb194be79e8`. Last code commit: `71a7ea97`. Base `master`: `0ef39617`. The PR is open, not merged, and `mergeable_state` is `clean`.
- **At the merge:** 5 small text or check actions, no code. See [Actions at the merge](#actions-at-the-merge).

### What I ran

I used a scratch copy of the head, with Node 22.23.5 and npm 10.9.9.

| Check | Result |
|---|---|
| `npm ci`, `npm run typecheck` | exit 0, exit 0 |
| `npm test` | exit 0; 617 pass, 0 fail, 0 skipped |
| `npm audit --omit=dev --json` | 14 findings: 6 moderate, 8 high. Packages and GHSA ids agree with the record. |
| `npm audit fix --dry-run` | the lockfile did not change |
| The 2 test files of the record, with the record of `0ef39617` | tests 8, 14, 15, 17, 18 and 19 fail, as the PR body says |
| `tsc --noEmit` on the 4 bisect commits | each exits 2 with TS7022 and TS7006. `fdc3545` exits 0. |
| `git diff c97a4e3 0ef39617 -- package.json package-lock.json` | empty, so the recheck is current |
| `curl` on the `vinext` advisory page | HTTP 403 |
| Size of the record | 228 lines and 4350 words (231 and 4338 before). Owner steps: 395 words (517 before). |

### Acceptance of #321

| Point | Result | Evidence |
|---|---|---|
| New date | Met | Record, **Date** line: 2026-12-25 |
| New result | Met | **Result** line, and my own audit |
| Next recheck date | Met | **Next recheck** line: 2027-01-25, #361. The body of #361 agrees. |
| Each new finding has a decision | Met | There is no new finding. The 4 accepted rows cover all 14 findings. |
| Early start at a bump | Met | PR #354 bumped `wrangler`. The **What changed** line says so. |
| Note 1, close request in words | Met | Row "Step 4 and step 5 pass"; test 18. The PR body has one close keyword, for #321 only. |
| Note 2, bisect | Met | Run record, "Commits that fail the typecheck"; my `tsc` runs |
| Note 3, `STOP` line with a fix | Met | `STOP` line and Recheck step 4 (`B=`, **Scope**, "How it works"); test 8 |
| Note 4, claim and link | Met as written | Row "Waiting" to "Recheck running"; test 18. #321 has an assignee and a comment that links #364. The protection is weak (TL364-2, PM364-3). |
| Note 5, test of the retry words | Met | Test 8 checks the `STOP` line and step 6 |
| Note 6, row for requested changes | Met | Row "The review asks for changes"; test 18 |
| Note 7, closed pull request loops | Met | The next state is Stopped, with `ready-for-human`; test 17 |
| Note 8, new owner issue | Met | Row "Step 4 and step 5 pass" and row Merged; test 18 |
| Note 9, test of the Stopped row | Met | Test 17 |
| TL323-3, loop strings | Met in another way | `tests/audit-loop-strings.test.ts` passes. The PR does not replace the `parse5-parser-stream` string, and it says why. The tech_lead build agrees. |
| TPC357-1 | Met | The row says "Replace the label ..."; test 17 |
| TPC357-2, TPC357-3 | Met | Owner steps points to the table. The Stopped row has the start date and the stop issue. Tests 15 and 19. |
| "Then delete this section" | Not yet | The PR says that the notes stay until the merge. But its list "After the merge" does not have this step. See action 4. |

### Findings

| Id | Severity | Place | Finding | Fix now | Where |
|---|---|---|---|---|---|
| PM364-1 | low | PR body, Summary | "The Worker bundle has none of the 13 audited packages" is not exact. The 13 are the packages of the loop. The loop includes `ws` and `terser`, which are not findings now. It leaves out `vinext`, `@vinext/cloudflare` and `cheerio-select`. The bundle does hold `vinext` code. The record says this correctly in Evidence. Also, the PR body does not say that the advisory page gave HTTP 403. The record and the run record say it plainly. | no | PR body, at the merge |
| PM364-2 | low | Record, **Owner decision** line | The line still says "Recheck on 2027-01-05". The PR removed the 2 sentences that said why that date is over (the `vinext` bump of 2026-12-17 came first). Now a reader sees 2027-01-05 and 2027-01-25 and can think that the recheck is late. It is not late. | no | #361 |
| PM364-3 | low | Issue states, "Recheck running" | This is the one state with no clear next step. If a run stops with no pull request, the issue stays assigned. No row says who takes it, or when. The state can stay blocked. | no | #361 |
| PM364-4 | low | Issue states, "Waiting" to "Recheck running" | The row does not say how to see a bump. Dependabot is not an agent, so it does not do the recheck. A comment of a merge run started this one. The next run must know to compare the **Base** line with `package.json`. | no | #361 |
| PM364-5 | low | #324 body | The body has check boxes, but it does not say that a ticked box alone is not an answer. That rule is in the second comment and in the record. An owner who reads only the body can answer in a way that no recheck reads. | no | #324 body, at the merge (with TL364-6) |

### Honest record

- **True:** 14 findings (6 moderate, 8 high), 617 tests, no decision change, the red tests, the sizes and the bisect commits.
- **Not exact:** the "13 audited packages" sentence of the PR body (PM364-1).
- **Not checked, and said plainly:** the advisory page (HTTP 403). The record says it 2 times, and the run record says it 1 time. It is an owner item of #324. The PR body leaves it out.
- **Scope:** no app code, no dependency change, no removed safeguard. The new tests come from the notes of #321.

### Next actor

| Reader | Next step in 1 minute? | Why |
|---|---|---|
| Person or agent with #361 on 2027-01-25 | Yes | The #361 body names the Recheck section. Steps 1 to 8 are in order. The table gives the issue actions. |
| Person or agent with #361 after an early bump | Partly | PM364-4 |
| Owner with #324, from the record | Yes | Owner steps, step 1 |
| Owner with #324, from the issue body | No | PM364-5 and TL364-6. The body names an old date and an old issue. Action 3 corrects it. |

State with no clear next step: "Recheck running" when the run stops with no result (PM364-3). Each other state has a clear actor and exit.

### Debate round 1 with the tech_lead

| Id | Severity | Fix now | My position |
|---|---|---|---|
| TL364-1 | low, agree | no, agree | A second run has no reason to start now. The date is 2027-01-25, and no bump is open: #364 is the only open pull request. The #361 body also says that it replaces #321 only when the pull request merges. The worst result is double work, and a person can undo it. But Dependabot runs each week, so the risk grows if the merge waits. Action 1 covers a bump before the merge. |
| TL364-2 | low, agree | no, agree | PM364-3 is the other side of it: the claim does not stop a second run, and a dead claim has no exit. One row can settle both. |
| TL364-3 | low, agree | no, agree | The facts are correct now: two seats ran the audit. The PR does not claim that the tests check them. A small offline test is possible: the 4 accepted rows name exactly 14 packages, 8 in high rows and 6 in moderate rows only. It cannot find a missing GHSA id. The audit run finds that. |
| TL364-4 | low, agree | no, agree | I ask for no work. The failure text gives the wanted words. |
| TL364-5 | low, agree | no, agree | Two more lines in the list of test 18 are sufficient. |
| TL364-6 | low, agree | no, agree | I make the edit larger, for PM364-5. |

No finding is in dispute. Both seats give PASS.

### Fix list before the merge

None.

### Actions at the merge

The user advocate + merge seat does these. They change no file of the PR.

**1. Before the merge, check that the recheck is still current.** Run `git diff c97a4e3 origin/master -- package.json package-lock.json`. The output must be empty. If it is not empty, do not merge. The recheck agent must do the recheck again on the branch.

**2. Before the merge, edit the PR body (PM364-1).**

Old:

```text
- The Worker bundle has none of the 13 audited packages. The npm bulk endpoint has no advisory for `vinext` or `@vinext/cloudflare`.
```

New:

```text
- The Worker bundle has none of the 13 packages of the bundle loop. The npm bulk endpoint has no advisory for `vinext` or `@vinext/cloudflare`.
- Not checked: the GitHub advisory page of `vinext`. It gives HTTP 403 in a cloud session. It is an owner item of #324.
```

**3. After the merge, edit the #324 body (TL364-6, PM364-5).** Make 2 replacements.

Old 1:

```text
- [ ] Add a dated reminder or a scheduled task for the 2027-01-23 recheck (#321).
```

New 1:

```text
- [ ] Add a dated reminder or a scheduled task for the 2027-01-25 recheck (#361).
```

Old 2:

```text
## Owner items

```

New 2 (keep one empty line after it):

```text
## Owner items

Write each answer in a comment on this issue. Name the item and the answer, for example "`parse5` row: confirm". A ticked box alone does not record an answer.

The next recheck (#361, on 2027-01-25) reads the comments and updates the record. To start it earlier, edit the #361 body: replace the whole sentence that starts with "Start on 2027-01-25" with "Start now."

```

**4. After the merge, delete the notes section of the #321 body,** from "## Notes for this recheck (from the #328 review)" to the end of item 9. The issue asks for it. The run record keeps the result of each note, and `artifacts/issue-328/recheck-notes-321.md` keeps the text.

**5. After the merge, write this comment on #361.** If the review file gets another name, correct the last line.

```text
Notes for this recheck from the review of PR #364. They are low. They do not ask for work now. Do them when this recheck runs.

1. **TL364-1, bump while the pull request is open.** No row of Issue states covers a package bump in the state "Answers PR open". In that time the old and the new recheck issue both have `ready-for-agent`. Add a row: the recheck agent does the recheck again on the branch of the open pull request, and the state stays "Answers PR open". Also say in Recheck step 8 that the new recheck issue does not start before that pull request merges.
2. **TL364-2 and PM364-3, claim of a run.** All runs use one login, so the assignee does not show which run has the issue. Also, no row says what to do when a run stops with no pull request. Then the state "Recheck running" has no exit. Say that the claim is a comment of the run with its date and branch. Add a row that says when another run can take the issue again.
3. **PM364-4, how to see a bump.** The row from Waiting to Recheck running does not say how to see a bump. Add: compare the versions of the **Base** line with `package.json`. Dependabot does not do the recheck.
4. **PM364-2, old date.** The **Owner decision** line says "Recheck on 2027-01-05", but not why that date is over. Add: "The `vinext` bump of 2026-12-17 came first, so this date is over. The **Next recheck** line gives the date now."
5. **TL364-3, audit facts.** No test checks the facts of the audit. A wrong severity, a wrong total, a removed Decisions row and a wrong date all pass. Add one offline test. The packages of the accepted rows must give the total, moderate and high counts of the **Result** line. A package in a high row and in a moderate row counts as high. The **Next recheck** date must be one month after the **Date** line. This test cannot find a missing GHSA id. Compare the ids with the `npm audit` output.
6. **TL364-5, two actions with no test.** Add these to the list of test 18: "Close the old recheck issue and the stop issue." (row Merged) and "Close each issue that the recheck opened" (row for a closed pull request).
7. **TL364-4, exact words.** Test 18 compares exact words. No work is necessary. If you change a sentence of the table, change the test at the same time.

Review: `docs/reviews/review-pr-364-05a61ae.md`
```

### Not checked

- `npm run build`, the bundle loop and the 2 mutant runners. The tech_lead ran them on this head.
- The positive control in a real Worker build. I read only the summary in the record.
- The merge result with `master`. The tech_lead ran it (620 of 620).
- The rules that the pull-tickets routine uses to pick an issue. They are not in this repo.

## 3. User advocate review

- **Verdict: PASS.** No high or medium finding. Four low findings. Fix-now list: empty.
- **Head:** `05a61ae00f60bbe89a3caf3b80ea4eb194be79e8`. Base `master`: `0ef39617`. The PR is open and the head did not move. The CI check of the head passed.
- **App:** no change. `git diff --stat origin/master...HEAD` lists 16 files. All are in `docs/`, `artifacts/` or `tests/`.

### Can each user do the job in 1 minute?

| User | Result | Why |
|---|---|---|
| Person or agent with #361 | Yes | The issue names the Recheck section and the start date. Steps 1 to 8 are in order. |
| Owner with #324 | Yes from the record. No from the issue body before the merge edit. | The body still names #321 and 2027-01-23 (TL364-6, PM364-5). The edit at the merge corrects it. |
| Reader who asks "is the app safe?" | Partly | The top gives "8 high" and no risk sentence. The answer is in the last column of Decisions (UA364-1). |

### Walk through Issue states

I read the text and followed it. I did not run a real recheck on 2027-01-25.

| Situation | Steps that I take | Where I must guess |
|---|---|---|
| Recheck day, no change | Read #361. Assign it (row 2). Do steps 1 to 5. Step 6 keeps the rows. Step 7 reads #324. Step 8 updates the file and opens the next recheck issue. Open the pull request and comment on 2 issues (row 5). The merge routine does row Merged. | How to claim the issue, because all runs use one login (TL364-2). |
| The owner answers one item | Write a comment on #324 with the item and the answer. Do nothing more, or write "Start now." in #361. The recheck updates that one row in step 7. #324 stays open, because the line still has items. | From the #324 body only: that a ticked box is not an answer (PM364-5). |
| The review asks for changes | Fix the pull request on its branch (row 8). The state does not change. | How the recheck agent learns of the review (UA364-2). |
| The audit has a new high advisory | Step 2 tries a fix. Step 3 adds the package to the loop. If steps 4 and 5 pass, accept it with "Owner to confirm" and comment on #324. If the package is in the bundle, stop: open a stop issue and change the label. | If the advisory appears between two rechecks: no row starts a recheck (UA364-3). |

Each situation has an exit. No step loses data. Each label or body edit can be undone.

### The record as GitHub shows it

I took the HTML that GitHub makes for this file at the head. I opened it with Playwright and a local style sheet that is close to the GitHub style. I did not open the GitHub page itself. The Mermaid diagram was not rendered.

| Check | 1280 px | 390 px |
|---|---|---|
| Decisions table | Readable, no sideways scroll | Scrolls sideways (564 px in 358 px) |
| Issue states table | Readable, no sideways scroll | Scrolls sideways (477 px in 358 px), 5728 px high |
| Page text | Fits | Two long paths and one long link go past the edge |

Links: all 11 page anchors, 5 file links and the `deploy.md` anchor have a target. I did not open the external links.

### Findings

| Id | Severity | Place | Finding | Fix now | Where |
|---|---|---|---|---|---|
| UA364-1 | low | Record, top lines and the `fflate` row | The top says "14 findings: 6 moderate and 8 high" but not that the vulnerable code is not in the deployed app. A reader can think that the live app has 8 high risks. Also, the `fflate` row names `vinext` and says "No" for the Worker bundle. Evidence says that the bundle holds `vinext` code. The "No" is true for `fflate` only. The PR did not add this text. | no | #361 |
| UA364-2 | low | Issue states, row "The review asks for changes" | The row does not say how the recheck agent sees the request. A pull-tickets run finds a formal GitHub review with "changes requested". The panels write a comment, because the author login cannot request changes on its own pull request. So a pull request with requested changes can wait. | no | #361 |
| UA364-3 | low | Recheck, the start rule | A recheck starts on a date, at a bump, or when the owner asks. A new high advisory between two rechecks starts nothing, and no text says so. The wait is one month at most. | no | #361 |
| UA364-4 | low | Issue states table, 390 px | On a phone the table is long and needs a sideways scroll. The users of this table work on a computer or are agents. | no | None. No work is necessary. |

### Interaction design

The surface is a document and GitHub issues. There is no app screen, so the stress walk does not apply.

| Rule | Note |
|---|---|
| Consistency | The table, Owner steps and Recheck use the same names for issues and states. |
| Shortcuts | "Start now." starts a recheck early with one edit. |
| Feedback | Weak for the owner: an answer shows no result until the next recheck. Owner steps, step 2, says this. |
| Closure | The Merged row gives the last actions. |
| Error handling | The `STOP` line gives the cause, the place to look and one retry. |
| Reversal | Each label, body and state change can be undone. |
| Control | The owner can start, continue or close a recheck. |
| Memory load | Good. The top lines link the two issues. PM364-2 (old date) is the one exception. |
| Accessibility | The tables have header cells. No information uses color alone. |

### Position on the other seats

I agree with TL364-1 to TL364-6 and PM364-1 to PM364-5: all are low, and none blocks the merge.

### Not checked

- A real recheck, a real stop and the GitHub page in a browser.
- `npm ci`, the tests and the build on the head. Two seats ran them. I run them on the merge result.
