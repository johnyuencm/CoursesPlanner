# Past-commit review 2026-12-15 01:31 UTC

- Base: `bc4ce646d66b5c7f9a595781df4072da6dad7162` (head of the 2026-12-14 1654 review).
- Head: `af504f702555480c919d9c31a50676fb34bd20ff` (`origin/master` at the start of this run, "merge run 2026-12-14 2100").
- Size: 46 commits, 52 files, +3516/-100. 8 first-parent commits: 7 merges and 1 direct push (the merge-run records).
- Verdict: **ship, with one MEDIUM fix**. Highest severity: MEDIUM (F1, CONFIRMED). Fix PR #240 is open. No CRITICAL or HIGH finding.

## Scope and slices

The range is one merge run. Each merge is a slice. The product code diff is 88 added and 34 removed lines in 8 files, so the range fits one pass.

```mermaid
flowchart LR
  B["bc4ce64"] --> M1["a5f318f #225 retry copy (#220)"]
  M1 --> M2["6a69ee6 #227 loading delay (#212)"]
  M2 --> M3["f99d5ba #234 explore tests (#218)<br/>conflict"]
  M3 --> M4["69030ff #230 0131 fixes<br/>2 conflicts"]
  M4 --> M5["988b792 #222 weekly tidy<br/>conflict"]
  M5 --> M6["b4a8f50 #231 record"]
  M6 --> M7["736f7da #232 record"]
  M7 --> R["af504f7 records (direct push)"]
```

## Method

- Skill: `review-past-commits` (harness `f1e4977`). Brief: run 2026-12-15 0131.
- Checks ran in a detached worktree at `af504f70` after `npm ci` (exit 0).
- Line-level pass: `ocr delegate preview --format json --from bc4ce646 --to af504f70` (exit 0, 12 reviewable files of 52). `ocr delegate rule` for the 8 code files (exit 0, system rules only; the repo has no `.opencodereview/rule.json`). This agent did the review with those rules.
- `/code-review` (medium, PR URL as target) for each PR that no earlier run reviewed: #225, #227, #234, #222. Each ran as a forked agent. The #222 run says that it used `gh pr diff`; it did not report a refusal.
- `/code-review` not run for #230 (reviewed by the 0131 and 1654 runs; this run checked only its merge tree), #231 and #232 (review records only).
- `/simplify`: ran once in a throwaway worktree (`git reset --soft bc4ce646`). The Agent tool was not available, so it was a single pass, not the 4-agent fan-out. It applied no change. Its one note (the loaded-status copy in two views) is issue #228. The worktree is removed.
- `/open-code-review:review`: skipped on a cloud host.
- Architecture pass: ran. Report: [`artifacts/reviews/2026-12-15-0131-architecture-review.html`](2026-12-15-0131-architecture-review.html).
- Independent verifier (step 6): no subagent tool in this run. Substitution: the four forked `/code-review` agents had a fresh context and read the PRs without this agent's notes. F1 came from one of them. This agent then graded each of their items with a probe, a test or a reading (table below).

## Merge checks

| Merge | PR head | Check | Result |
|-------|---------|-------|--------|
| `a5f318f` | #225 `fb3af337` | `git diff <head> <merge> -- <PR files>` | empty |
| `6a69ee6` | #227 `2ee245e1` | same | empty |
| `f99d5ba` | #234 `3c094495` | `git show --remerge-diff` | `tests/explore-loaded-status.test.ts`: keeps the #218 `speaking()` check, then the #212 delay checks. Correct. |
| `69030ff` | #230 `c85916f1` | same | `components/roadmap-selector.tsx`: keeps the #230 retry-only guard (`retrying`) and the #225 rule (a failed retry keeps focus on the status line). `tests/planner-loaded-status.test.ts`: keeps the #227 `fetch` stub with `fail` and the #230 `t.after` that unmounts first. Correct. |
| `988b792` | #222 `2d02e48e` | same | `docs/knowledge/wiki/log.md`: keeps all lines of both sides. Correct. |
| `b4a8f50` | #231 `77e9a8e5` | `git diff` | empty |
| `736f7da` | #232 `675dd262` | `git diff` | empty |
| `af504f7` | none (direct push) | `git diff --stat af504f7^ af504f7` | 10 files, records only: 7 PR review files, the merge record, a journal entry and 8 `docs/JOURNAL.md` index lines. No code. |

Each PR: `gh api repos/…/pulls/N` gives `merged=true`, and `merge_commit_sha` and `head.sha` match the table.

## Claims of the merge-run record (`artifacts/reviews/2026-12-14-2100-merge-open-prs.md`)

| Claim | Evidence | True? |
|-------|----------|-------|
| 7 PRs merged with the listed heads | `gh api` per PR | yes |
| Four conflicts, each combined as described | remerge-diff above | yes. The record names the last one "#222 onto #227"; the other side is `69030ff` (lines from #225 and #227). The resolution is correct. |
| #157, #167, #171, #176, #193 heads are ancestors and stay open | `git merge-base --is-ancestor` exit 0 each; each PR `state=open` | yes |
| typecheck 0, `npm test` 447 pass, build 0 | this run at `af504f70`: typecheck exit 0, `npm test` exit 0 (447 pass, 0 fail), build exit 0 | yes |
| `tests/explore-loaded-status.test.ts`: 6 pass | 6 tests in the file at head, all pass | yes |
| Journal index links | each new link in `docs/JOURNAL.md` points at a file that exists | yes |
| Open items #223, #226, #228, #229, #233, #162 | `gh api` per issue: all open | yes. The list leaves out #214, #224, #236 and #238, which are also open. |

Closing-keyword trap: PR bodies say `Closes #220` (#225), `Closes #212` (#227), `Closes #218` (#234). Each close is intended. No commit message in the range has a closing keyword. The only issues closed since 2026-12-14 are #212, #218 and #220. No issue needs a reopen. Note: the launch message lists #212 and #220 as open; they closed correctly at the merge.

## Findings

Origin: `code-review` means a forked `/code-review` agent (fresh context). `first pass` means this agent.

### F1 MEDIUM (CONFIRMED, code-review of #234): the map summary speaks at landing when the map changes it itself

- `components/course-graph.tsx` `MapSummary` (added by #234).
- Failure: `MapSummary` sends any text change after mount to its status region. The map changes the text in its own effects just after it lands: a saved career target sets the entire program and the persona overlay, and a program without CS 5010 selects its first course (#74). So the region fills with no user action. A screen reader hears the summary at landing, also for a fast load that must say nothing (#212). This is the noise that #218 meant to remove.
- Evidence: probe test at `af504f70` (speaking regions after landing: `["114 courses. 80 relationships. Selected CS 5010, 6 in focus. Robotics Software Engineer overlay."]`, and `["2 courses. 1 relationship. Selected ARTG 5150, 2 in focus."]` for the data science program). Live check on the production runtime (`npm start`, Chromium, 1200 and 390 px): the region holds the summary at landing on `af504f70`.
- **Fixed in PR #240.** The region speaks only for a change after a user event (pointer, key, click, input or change). Two new tests, red first. Live check on the branch: the region is empty at landing and speaks after a scope change.

### F2 LOW (PLAUSIBLE, code-review of #222): README says that a published key is enough to show a university

- `README.md:105` (production column of the roadmap selector row).
- Failure: an operator adds only a key to `data/published.json`. The build reads only tracked files (`tests/published-copy.ts`, #127), and `.gitignore` ignores `data/catalogs/**` unless a file is named. The roadmap does not ship.
- **Fixed in PR #240.** The text now names both steps.

### F3 LOW (PLAUSIBLE, code-review of #225): a non-JSON 404 shows "could not be read" and offers Retry

- `components/roadmap-selector.tsx` (each read parses JSON before it checks `response.ok`).
- Failure: a route or deploy fault sends an HTML 404. The student sees the unreadable-answer text and a Retry that cannot work. The current API cannot send this answer.
- Not fixed here: it is product text, and open PR #237 changes the same lines. **Issue #236** (comment added to its item 2).

### F4 LOW (PLAUSIBLE, code-review of #227, older than the range): the loading text fades in again when a new loading element mounts

- `app/globals.css:343` (`.loading-state` fade with a 300 ms delay; the same at `bc4ce646`).
- Failure: on Explore, the fallback loading state unmounts when the map code lands, and `CatalogState` mounts a new one. The visible text goes to opacity 0 and fades in again. The screen reader already read it.
- Not a regression of this range. **Issue #238** (comment added; open PR #239 changes the same rule).

### Items that duplicate an open issue

| Item (origin) | Open issue |
|---------------|------------|
| Every `TypeError` reads as a network failure (#225) | #224, open PR #237; parent errors in #236 |
| Empty box in the server HTML until hydration + 300 ms (#227) | #226, open PR #239 |
| Real-time waits and test order in the #212 tests (#227) | #226 (N6), open PR #239 |
| Two copies of the 300 ms value (#227) | #226 |
| `#graph-find-status` speaks when it mounts (#234) | #233 |
| Loaded-status logic copied in two views (`/simplify`) | #228 |

### Rejected items

| Item (origin) | Evidence |
|---------------|----------|
| Retry noun comes from the list, not the pressed button (#225) | A documented `shortcut:` comment. No control reloads the list while it shows, so no path gives the wrong noun today. |
| Proof script leaves a page open after a failed flow (#225) | Each flow has its own page and its own `page.route`. A leaked page does not change another page. `browser.close()` runs at the end. |
| A fast Try again says two messages (#227) | Accepted decision N7 in `docs/reviews/2026-12-13-issue212-tech_lead-project_manager.md`. Tests pin it. |
| `SlowLoadContext` default keeps the loading state empty (#227) | Every non-quiet `CatalogState` and the Explore fallback are inside a provider (`planner-board.tsx:270`, `explore-workspace.tsx`, `course-graph.tsx:702` through the Explore provider). |
| Nested status span takes the flex rule and lays out differently (#234) | Chromium probe with `app/globals.css` at 390 px: plain text and nested span both give height 47.8 px, width 334 px. |
| Wiki log line links `docs/deploy.md`, not a `[[page]]` (#222) | The 2026-12-06 tidy line uses the same form. `log.md` is append-only. |

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | F1 | #225 (#220 texts, focus), #227 (300 ms delay, `shown` gate), #234 (test order, silent summary), #230 merge tree, #222 doc claims. All met, except the #234 claim "summary silent at mount" fails for effect changes (F1). |
| 2 | Authority | read | none | No route, token or guard changed. `lib/catalog.ts` still checks the allowed origins through `roadmapOrigins`. |
| 3 | Dependents | read | F2 | `LoadingState` callers (5; 2 quiet), `SlowLoadContext` providers, `MapSummary` CSS selector, `PLAN_CHECK_LIST` on the planner page, README vs `.gitignore`. |
| 4 | Weakened proof | diff | none | No test removed or skipped. 437 → 447 tests at head, all pass. Merge resolutions keep all assertions of both sides. |
| 5 | One-way doors | diff | none | No migration, no deletion, no deploy. Storage keys unchanged. |
| 6 | Order and repetition | read | F4 | Remount of the loading state, the timer cleanup, a retry during a retry (`retrying` ref), test order in the Explore file (#226). |
| 7 | Boundaries | read | none | No secret or private path in the records or proof scripts. Proof scripts abort every request that leaves 127.0.0.1. |
| 8 | Assumptions about input | read | F3 | `loadErrorText` on `TypeError` and `SyntaxError`; a non-JSON error status. |
| 9 | Weight added | diff | none | `useSlowLoad` and `SlowLoadContext` both have two users. |
| 10 | Worth copying | diff | see below | |

## Worth copying

1. `components/ui.tsx` `useSlowLoad` with `SlowLoadContext`: one clock per view, read by every loading state below it, so a remount does not start a new wait.
2. `tests/explore-loaded-status.test.ts` `loadMapCodeFirst`: each test loads what it needs, so it also passes alone (#218).

## Verification

- `npm ci`: exit 0.
- `npm run typecheck` at `af504f70`: exit 0.
- `npm test` at `af504f70`: exit 0. 447 tests, 447 pass, 0 fail.
- `npm run build` at `af504f70`: exit 0.
- Fix branch `claude/review-fixes-2026-12-15-0131` (`8c3c2fa`, then `f6c8d28` for a comment): typecheck exit 0, `npm test` exit 0 (449 pass) at both; build exit 0 at `8c3c2fa`, `git diff --check` exit 0. `git merge-tree` with open PRs #239 and #237: no conflict.
- Continuous integration at `af504f70`: not used. GitHub Actions on this org is blocked by billing, so all checks ran locally.
- Node 22 in this container. CI config names Node 24.
- Independent reviewer: substitution (see Method). Rejected: the six items above. Added: F1 to F4 came from the forked reviewers; this agent graded them.

## Not checked

- Real screen reader speech (NVDA, VoiceOver): issue #223 tracks it. The fake DOM and Chromium show only the region text.
- Firefox and WebKit.
- Whether a user event from a screen reader in browse mode always fires one of the five events. A `click` or `change` covers the usual cases; a screen reader that sends only focus would leave the summary plain.
