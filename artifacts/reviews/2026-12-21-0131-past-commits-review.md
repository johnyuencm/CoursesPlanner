# Past-commit review: CoursesPlanner, 2026-12-21 01:31

- Base: `1462b095b393b0e3e4e99a04a802fc99158efb0d`
- Head: `7522629368bdb5ad0b1addd87e47d60927b42b46` (`origin/master`)
- Range: 7 first-parent commits, 56 files, +3756 / -563 lines (clone deepened to 1000 first). This range also covers the missed runs of 2026-12-19 16:54 and 2026-12-20 01:31.
- Verdict: PASS WITH FIXES. Highest severity: MEDIUM (F1). Next action: merge fix PR #288 after review.

## Method

- Skill: `review-past-commits` (harness `a0eecda`). One pass. Code is under the read budget: 3 components, 1 CSS file, build config and 3 test files. The rest is records and proof scripts.
- Line-level pass: `ocr delegate preview` (15 reviewable files of 56) and `ocr delegate rule`. This agent did the review. The generic OCR rule "no nested ternary" is not a repo rule. The repo uses nested ternaries on purpose, so this review did not count them.
- `/code-review` once per merged PR that changes code: #283, #282, #271, #274. The first #283 run read the wrong repo (fork cwd is the workspace root, and `gh pr diff` gave 404). It ran again with the PR URL and the local diff command. #276 was reviewed in run 2026-12-18 (merge tree check only). #277 adds only records, so it got no `/code-review`.
- `/simplify`: single pass in a throwaway worktree (`reset --soft` to base), inline, without the Agent tool. It applied no change. The worktree is removed.
- `/open-code-review:review`: skipped on a cloud host.
- Architecture pass: [2026-12-21-0131-architecture-review.html](2026-12-21-0131-architecture-review.html).
- Step 6 substitution: no Agent tool for a separate reviewer. The four forked `/code-review` runs gave the independent second look. This agent graded their results.

```mermaid
flowchart LR
  B["1462b095"] --> M1["#276 -> e6b4545"]
  M1 --> M2["#282 -> 0c7b472"]
  M2 --> M3["#283 -> 2eb0b8d"]
  M3 --> M4["#271 -> c7f4f60 (holds #263)"]
  M4 --> M5["#274 -> f206118 (wiki conflict)"]
  M5 --> M6["#277 -> 23f801d"]
  M6 --> R["7522629 merge-run records (direct)"]
```

## Intent ledger

| Slice | Intent | Result |
|-------|--------|--------|
| PR #276 (fix PR of run 2026-12-18) | F1 and F2 of run 2026-12-18 | Merge tree equals PR head `9bc30956`. Reviewed before. |
| PR #282 (issue 256) | Explorer toolbar and grid stay inside `.page-main` | Met. `/code-review`: no finding. Lows in #280 and #281. |
| PR #283 (issue 255) | Find count speaks once the typing stops; selector status silent at mount; errors speak | Met, with one gap: F1. |
| PR #271 (issue 268) | `npm ci` passes with the `@vinext/cloudflare` peer range; holds Dependabot #263 | Met. `npm ci` exit 0 at head. |
| PR #274 (issue 269) | `@cloudflare/vite-plugin` 2.0.3 with `cloudflare.config.ts` | Met. Built `worker.config.json` keeps the name, the custom domain `coursesplanner.johnyc.com`, `workersDev: false`, `previewUrls: false`, `ASSETS` and the 5 `runWorkerFirst` patterns. |
| PR #277 | Review records of run 2026-12-18 | Records only. |
| `7522629` (direct push) | Merge-run records | Claims true except F2. |

## Merge trees and records

- `git show --remerge-diff` is empty for #276, #282, #283, #271 and #277. Each merge diff has the same patch id as its PR diff (merge base to head).
- #274 conflicted in `docs/knowledge/wiki/index.md` and `log.md`. The resolution keeps both sides. The index stays newest first, and the log stays in date order. Each line occurs once. Correct.
- Record `2026-12-20-2235-merge-open-prs.md`: the 6 pinned heads, the 6 merge commit ids and `merged: true` are true (GitHub REST). "471 tests, 471 pass" is true: this run got 471 at head. "#263 merged by SHA" is true.
- False claim: "#264 and #263 stay open on GitHub". See F2.
- Closing-keyword scan of the range commit messages and the 6 PR bodies: the bodies of #271, #274, #282 and #283 close #268, #269, #256 and #255 on purpose. #274 also says "Close #264 (and #263) by hand", and GitHub closed #264 on that keyword. That close matches the intent, so this run did not reopen it. No issue closed by mistake.
- #263 and #264 are closed, as the launch note says. An earlier audit listed them as open. That was wrong.

## Checks

Node 22.23.5, detached worktree at head.

| Command | Exit |
|---------|------|
| `npm ci` | 0 |
| `npm run typecheck` | 0 |
| `npm test` (471 tests, 471 pass) | 0 |
| `npm run build` | 0 |
| CI on `7522629` ("Typecheck, test, and build") | success |

## Review questions

| # | Question | Answer |
|---|----------|--------|
| 1 | Intent | Met for each PR. One gap: F1. |
| 2 | Authority | None. Looked at: `cloudflare.config.ts` `runWorkerFirst` against the deleted `wrangler.jsonc`; same 5 patterns. |
| 3 | Dependents | `QuietStatus` lost its `id` prop: the only caller with an id (`graph-find-status`) now sets it on its own wrapper. `aria-describedby="graph-find-status"` still names it. References to `wrangler.jsonc` and `dist/client` are now only in history notes. No break. |
| 4 | Weakened proof | None. Tests went from 465 to 471. No test was removed or skipped. |
| 5 | One-way doors | `wrangler.jsonc` is deleted. The first `cf` deploy is open in #272 (owner). No deploy ran. |
| 6 | Order and repetition | F1: a repeated result with the same words is silent. |
| 7 | Boundaries | None. Looked at: build output config and the `.cloudflare/` ignore. |
| 8 | Assumptions about input | `StatusLine` finds an error by its class name. See architecture C3. |
| 9 | Weight added | None. |
| 10 | Worth copying | `useQuietStatus` in `components/ui.tsx`: one rule for all quiet live regions, with a `failed` flag for news. |

## Findings

| Id | Sev | Grade | Origin | Finding | Evidence | Status |
|----|-----|-------|--------|---------|----------|--------|
| F1 | MEDIUM | CONFIRMED | `/code-review` #283 | A new map search that settles on the same words as the last search speaks nothing. Example: "zzz", then "qqq", both "No match in N courses". `settledFind` does not change, so the live region does not change. Before #283, each key changed the region. | New test in `tests/explore-loaded-status.test.ts` fails on master, passes with the fix. | Fixed in PR #288 |
| F2 | LOW | CONFIRMED | first pass (record check) | The merge record says that #263 and #264 stay open. GitHub closed #264 at 22:44:08 UTC on the "Close #264" keyword in the #274 body, and marked #263 merged at 22:44:06 UTC. | `gh api .../issues/264/events`: `closed` at 22:44:08; `.../pulls/263`: `merged: true`. | Fixed in PR #288 (correction section) |
| R1 | LOW | PLAUSIBLE | open issue | #255 UA lows: two spoken messages per find step, mixed screen and speech words, Escape focus. | Read. | Covered by #279 |
| R2 | LOW | PLAUSIBLE | open issue | #256 lows at 620 px and less, and 17 px scroll at 320-336 px. | Read. | Covered by #280 and #281 |

Rejected:

- `/code-review` #271: "`engines.node` stays `>=22.0.0`, but wrangler 4.173.1 needs `>=22.19.0`." REJECTED at head. #274, in the same range, sets `engines.node` to `^22.23.0 || ^24.22.0 || ^26.12.0` in `package.json` and in the lockfile root.
- First pass: a click on a find hit within 500 ms of a key speaks its position only at the settle, while Enter speaks at once. REJECTED as a finding: the click moves focus to the hit, and the hit has `aria-current`. The position still speaks within 500 ms.

## Architecture

Top: C1, one find status module for the Explore map. Rated "Worth exploring", so no refactor PR. Issue #287.

## Not checked

- A real screen reader (NVDA or VoiceOver) with the F1 fix. The fake DOM shows only that the region gets a new node. Settle it with a manual check on Explore.
- The first real `cf` deploy after #274. It needs a Cloudflare login. Issue #272 (owner).
- Node 22.0 to 22.22 installs. `engines` now excludes them.

## Open work at start

- No `fix(review)` PR was open. Open `refactor(arch)` PRs: #193 and #176 (older runs; no overlap with this range).
- Open issues in scope: #275, #270, #266, #258, #249, #279, #280, #281. None has the root cause of F1 or F2.
