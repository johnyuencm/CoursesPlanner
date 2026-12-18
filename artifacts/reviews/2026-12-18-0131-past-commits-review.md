# Past-commit review: CoursesPlanner, 2026-12-18 01:31

- Base: `7589da54de7cacfde90fa33db2a84d51f6815c7c`
- Head: `1462b095b393b0e3e4e99a04a802fc99158efb0d` (`origin/master`)
- Range: 39 commits, 41 files, +2602 / -35 lines (clone deepened to 1000 first).
- Verdict: PASS. Highest severity: LOW. Next action: merge fix PR #276 after review.

## Method

- Skill: `review-past-commits` (harness `9ce2095`). One pass: the range is under the read budget for code (2 app files, 3 test files, 4 proof scripts). The rest is records.
- Line-level pass: `ocr delegate preview` (8 reviewable files of 41) and `ocr delegate rule`. This agent did the review.
- `/code-review` (medium) once per merged PR that changes code: #259, #260, #261, #267. PR #262 adds only records, so it got no `/code-review`.
- `/simplify`: single pass in a throwaway worktree (`reset --soft` to base). It ran inline, without the Agent tool. Diff kept outside the repo, not committed.
- `/open-code-review:review`: skipped on a cloud host.
- Architecture pass: [2026-12-18-0131-architecture-review.html](2026-12-18-0131-architecture-review.html).
- Step 6 substitution: no Agent tool for a separate reviewer. The four forked `/code-review` runs gave the independent second look. This agent graded their results.

```mermaid
flowchart LR
  B["7589da54"] --> M1["#259 -> 2d4f563"]
  M1 --> M2["#260 -> 7682ab3"]
  M2 --> M3["#261 -> 5df87a5"]
  M3 --> M4["#267 -> 54bd674 (wiki conflict)"]
  M4 --> M5["#262 -> ebecaee"]
  M5 --> R1["14b992e records (direct)"]
  R1 --> R2["1462b09 issue 249 note (direct)"]
```

## Intent ledger

| Slice | Intent | Result |
|-------|--------|--------|
| PR #259 (issue 236) | A retry that fails again says "Still unable" and a next step; parent errors stay uncaught | Met. Tests pin each path. |
| PR #260 (issue 246) | 2 course columns up to 1379 px | Met. `tests/course-grid.test.ts` pins the widths. |
| PR #261 (fix PR of run 2026-12-17) | "Current target" shows no press effect | Met. Cascade checked: tie at 0,3,0, source order wins. |
| PR #267 (issue 253) | The #218 proof holds the map code; fast-load case | Met. Proof scripts run by hand only. |
| PR #262 | Review records of run 2026-12-17 | Records only. |
| `14b992e`, `1462b09` (direct pushes) | Merge-run records | Claims true (see below). |

## Merge trees and records

- Each merge has the PR head as second parent. `git show --remerge-diff` is empty for #259, #260, #261 and #262.
- #267 conflicted in `docs/knowledge/wiki/index.md` and `log.md`. The resolution keeps both sides, in the right order. Correct.
- Record `2026-12-17-2100-merge-open-prs.md`: the pinned heads, the merge order, `merged: true` for 5 PRs and the 5 stacked heads (all ancestors of base) are true. "465 pass, 0 fail" is true: this run got 465 at head.
- Issue 249: commit `7ba3c013` ("not fixed: #249") closed it again at 21:06:48 UTC. The merge run reopened it at 21:08:20 UTC. It is open now. This run did not change it.
- Closing-keyword scan of all 39 commit messages and 5 PR bodies: only `7ba3c013` has the trap. The bodies of #259, #260 and #267 close #236, #246 and #253 on purpose.

## Findings

| Id | Sev | Grade | Origin | Finding | Evidence | Status |
|----|-----|-------|--------|---------|----------|--------|
| F1 | LOW | CONFIRMED | `/simplify` + probe | `tests/course-grid.test.ts` strips comments and splits braces itself. A `{` in a CSS string makes it throw a false error. `tests/css-clips.ts` has `plainCss` for this. | Probe: `Error: The column reader cannot read this at-rule around .course-grid: .x::after`. New test failed first. | Fixed in PR #276 |
| F2 | LOW | CONFIRMED | first pass | `tests/roadmap-retry-focus.test.ts`: the comment "goes back and chooses the university again" sits above a Retry press, not above the Back press. | Read at lines 243-247. | Fixed in PR #276 |
| R1 | LOW | CONFIRMED | merge-run review | CSS comment says the reset rule "beats" `.button:active`; the selectors tie. | Specificity read. | Covered by #270 |
| R2 | LOW | PLAUSIBLE | `/code-review` #267 | The fast-load proof fails on a slow server, and passes when `.loading-state` matches nothing. | Read of `docs/reviews/2026-12-14-issue218-browser-proof.cjs`. | Covered by #266 |
| R3 | LOW | PLAUSIBLE | issue | One retry flag covers every university on the lost-list text. | Read. | Covered by #258 |

Rejected:

- `/code-review` #259: "`retried` is not cleared on success or Back, so a later first failure says Still unable." REJECTED. Each later failure of the same key needs a new choice in a select, and each `onChange` clears the flag. No route or prop reloads a list or a roadmap. Back clears the errors, and the next load needs a select choice.

## Review questions

| # | Question | Answer |
|---|----------|--------|
| 1 | Intent | Met for each slice (ledger). |
| 2 | Authority | None. No new route, no new data access. |
| 3 | Dependents | `.course-grid` has one user (`components/courses-explorer.tsx`). `onRoadmapChange` has one user. `plainCss` export: new user in the fix PR only. |
| 4 | Weakened proof | None. Old assertions became stricter (`assert.equal` on full text). F1 was a false-fail risk, not a weak check. |
| 5 | One-way doors | None. CSS and text only. |
| 6 | Order and repetition | Old roadmap answer does not reach the map (new test). Retry twice: covered by #258 notes. |
| 7 | Boundaries | No secret, no `/tmp` link, no private path in the range. |
| 8 | Assumptions about input | Grid reader assumed no braces in strings (F1). |
| 9 | Weight added | None. |
| 10 | Worth copying | `unhandledRejections(t)` in `tests/roadmap-retry-focus.test.ts` (keeps the node:test listener). The `page.route` hold with a "no script matched" exit 2 in the #218 proof. |

## Checks (worktree at head `1462b095`)

| Command | Exit |
|---------|------|
| `npm ci` | 0 |
| `npm run typecheck` | 0 |
| `npm test` (465 pass, 0 fail) | 0 |
| `npm run build` | 0 |
| `git diff --check 7589da54..1462b095` | 0 |
| `ocr delegate preview` / `ocr delegate rule` | 0 / 0 |

Fix branch `claude/review-fixes-2026-12-18-0131`: typecheck 0, `npm test` 0 (466 pass), build 0, `git diff --check` 0. The repo has no lint script. CI on the head was not read: GitHub Actions is blocked by billing for this org.

## Architecture

- Top: C1, one request module for the roadmap selector loads. "Worth exploring". Issue #275. No refactor PR.
- C2: one CSS reader for the test guards. Covered by #196. PR #276 moves the grid reader onto `plainCss`.
- C3: breakpoints named once. Speculative. No action.

## Not checked

- The proof scripts against `wrangler dev` (manual, need a built server).
- A live Chromium check of the "Current target" press and the card footers at 20 px font (issue 257).
- Screen reader reading of "Still unable" (issue 223).
