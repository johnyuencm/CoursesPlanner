# CoursesPlanner commit review — picker height, drag messages, #330 follow-ups (`dff65871..dd6286e1`), 2026-12-31 1654

- Base: `dff65871166c60aa74ad2dd1a112d3761964f923` (head of the report `2026-12-31-0512-past-commits-review.md`)
- Head: `dd6286e1244c90ba6950c16ff1860ce667b5942e` (`origin/master`)

Scope: 51 commits (46 without merges), 217 files, 48415 added lines, 1 pass.
The code is 29 files, with 587 added and 150 removed lines. The other files are records, logs and walk scripts under `artifacts/` and `docs/`.
The code fits the read budget. The logs were searched, not read line by line.

Method: detached worktree. Repository checks. `ocr delegate preview` and `ocr delegate rule` (I did the review).
`/code-review medium` on PR #393, PR #391 and PR #389, each in a forked context.
`/simplify`: one pass with no Agent tool, in a throwaway worktree. The raw diff is not committed.
`/open-code-review:review`: skipped on a cloud host.
Architecture pass: inline, no sub-agent.

Intent sources: issues #386, #330, #360, #394, #395; PR bodies #389, #390, #391, #393; the merge-run record 0852.

## Verdict

**Ship. No fix PR.** The highest severity is LOW. All 3 findings go to an issue: 2 to the open issue #395, 1 to the new issue #396.

## First-parent history

```mermaid
flowchart LR
  B[dff6587 base] --> M393[b768b39 PR 393 picker height]
  M393 --> M391[1c1f53d PR 391 drag messages]
  M391 --> M390[cd389ab PR 390 review records]
  M390 --> R[7946211 merge-run 0852 records, direct commit]
  R --> M389[dd6286e PR 389 issue 330 follow-ups]
```

| Merge | PR head | Tree check | Conflict resolution |
|-------|---------|------------|---------------------|
| `b768b39` (#393) | `d0c0d101` | tree equals the PR head | none |
| `1c1f53d` (#391) | `e2776c2a` | `--remerge-diff` empty | none |
| `cd389ab` (#390) | `75f9665f` | `--remerge-diff` empty | none |
| `dd6286e` (#389) | `44bfcc04` | tree equals the PR head | none in the final merge |

PR #389 resolved its conflict with PR #393 on its own branch, in `bb379a1`. `git show --remerge-diff bb379a1` shows the resolution:

- It keeps the `.picker-status` region of #330 and the callout-first selection block of #386.
- The scroll target changes from the selection block to the status region, so the scroll goes to the last warning.
- `useQuietStatus` keeps "user acted" in a ref, not in state (see the Dependents row).

The resolution keeps both sides. Findings F1 and F2 are about the scroll rule that both sides share.

## Commits

| Commit(s) | Summary |
|-----------|---------|
| `d0c0d10` and its branch (#393) | The picker rows keep their content height, so the result list no longer collapses to 2 px. A click scrolls to the warnings. New CSS test. |
| `e2776c2` (#391) | Drag messages tell two terms with the same name apart. New test. |
| `07b92fc`, `75f9665` (#390) | Review report 0512 and its architecture page. Records only. |
| `7946211` | Merge-run 0852 records, pushed straight to `master`. Records only. |
| `6e26ead` .. `561dea9` (#389) | Issue 330 follow-ups: rail heading, short cause text, "Unknown credits", Credits filter, term total "+ unknown", path text, placeholder module. Each fix has a test. |
| `bb379a1`, `44bfcc0` (#389) | Merge of `master` into the branch (issue 394) and its review records. |
| Other #389 commits | Records and logs for the #330 review rounds. |

Changed public things and their dependents:

| Thing | Dependents | State |
|-------|-----------|-------|
| `isPlaceholderCourse` moved to `lib/placeholder-course.ts`; mark is now the full scraper sentence | 8 importers, `scraper/parser.ts`, `data/**/*.json` | updated. All 912 placeholder texts in `data/` hold the full mark. |
| `creditLabel` moved from `components/ui.tsx` to `lib/course-pages.ts` | 6 components, `creditsLabel` | updated; typecheck exit 0 |
| `getEligibility` reasons: new `corequisiteNote` | picker, path card, `blockedWhy` | updated |
| `evaluateRequirement` reason text for an unverified rule | rail, picker, path card, tests | updated |
| `useQuietStatus` (ref, not state) | `QuietStatus` (map summary, zoom, find, full screen), roadmap selector, picker | confirmed unaffected by reading. No unit test pins it: covered by #395 item 4. |
| Term column credit total in `SemesterColumn` | `semesterCreditTotal`, overload message, plan total | **differs**: finding F3 |

## Findings

### F1 LOW (PLAUSIBLE, `/code-review` of #393) — a term change adds a warning below the fold, with no scroll
- `components/course-dialogs.tsx:90-98` at head. The scroll effect runs only on `[picks]`.
- Failure: at 390x667, pick CS 5001 while the term holds CS 5003. Then choose an earlier term, or "Create" a new term. The corequisite callout or a new prerequisite line mounts below the fold. "Add to semester" stays on.
- Evidence: code reading. Not run in a browser.
- Covered by #395 (same root cause as its item 1: the scroll runs only on a pick). New evidence added as a comment on #395.

### F2 LOW (PLAUSIBLE, `/code-review` of #393) — a second pick does not scroll
- `components/course-dialogs.tsx:96-97` at head.
- Failure: after the first capped scroll, the list top is at the view top. `delta = Math.min(positive, 0)` is 0, so `delta > 0` fails. A second pick with a taller warning block does not scroll.
- Evidence: the arithmetic of the line; the #394 record shows the cap at 390x667. Not run in a browser.
- Covered by #395 (same root cause as its item 1: the cap at the list top). New evidence added as a comment on #395.

### F3 LOW (PLAUSIBLE, `/code-review` of #389) — two credit rules for one term
- `components/planner-board.tsx:209-212` against `lib/plan.ts:204-224` at head.
- Failure: a restored plan has `XYZ 1000` (4 saved credits, not in the catalog) and CS 5800 (4) in Fall. The column says "4 planned credits + unknown". A path add says "Fall would be 12 credits", because `semesterCreditTotal` counts the saved credits.
- Before PR #389 the column counted the saved credits, as `lib/plan.ts` does.
- Not fixed: which rule is correct is a product decision. Issue #396 (label `needs-triage`).

### Rejected candidates

| Candidate | Source | Why rejected |
|-----------|--------|--------------|
| `useQuietStatus` keeps 5 capture listeners after the first user event | `/simplify` | No failure path. Each listener only sets a ref. A handful of status regions mount at one time. |
| `blockedWhy` drops the reason when `course` is undefined and the status is "uncertain" | own read | `previewChainInsert` (`lib/plan.ts:267-269`) gives the status "locked" when the target is not in the catalog, so "uncertain" with no course cannot occur. |
| `creditsLabel` now tests `maxCredits !== undefined`, not truthiness | own read | Same output for every course in `data/`; `maxCredits: 0` does not occur. |

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | none | #386 "Done when" met (list keeps its height). #360 same-name terms met. #330 items met; the lows left over are in #395. |
| 2 | Authority | read | none | No guard, route, store or server code changed. |
| 3 | Dependents | read | F3 | The table above. |
| 4 | Weakened proof | diff | none | 653 tests run, 653 pass, as the #389 record says. Removed test lines are old texts of changed messages; each has a new assertion. |
| 5 | One-way doors | diff | none | No migration, deletion, storage key change or external call. |
| 6 | Order and repetition | read | F2 | Second pick, term change after a pick, first search text (#394). |
| 7 | Boundaries | read | none | Secret and home-path search on added lines: 0 matches. |
| 8 | Assumptions about input | read | F1, F3 | Catalog-absent plan codes, placeholders, term changes. |
| 9 | Weight added | diff | none | About 47800 lines of logs under `artifacts/`. They are the evidence of the #330 rounds, as in earlier runs. |
| 10 | Worth copying | diff | see below | |

## Worth copying

1. `lib/placeholder-course.ts`: the scraper writes the text and the app reads it through one constant.
2. `components/ui.tsx` `useQuietStatus`: the comment names why a ref, not state, keeps the first search text.

## Records check

| Claim (record) | Check | Result |
|----------------|-------|--------|
| Range `6926abad..dff65871` has 20 commits, 63 files, 15491 added lines (`artifacts/review-pr-390-75f9665f.md`) | `git rev-list --count`, `git diff --shortstat` | true |
| 638 of 638 tests pass on the merged tip (`2026-12-31-0852-merge-open-prs.md`) | `npm test` at `cd389ab` | true (638 pass, exit 0) |
| #391 head `e2776c2a`, merge `1c1f53d`; #390 head `75f9665f`, merge `cd389ab` | `gh api .../pulls/N` | true |
| #389 not merged at `75ec3b9c`, conflict in `components/course-dialogs.tsx` | branch log, `--remerge-diff bb379a1` | true |
| `npm test` 653/653 (PR #389 body update) | `npm test` at head | true |

Closing keywords: PR #389 says "Fixes" for issue 330 and PR #393 says "Closes" for issue 386. Both are intended. The owner closed issue 394 by hand after the merge. No record in the range has a closing keyword. No issue was closed by mistake.

## Simplify

One suggestion, rejected (see "Rejected candidates"). Single pass without the Agent tool.

## Architecture

Report: [2026-12-31-1654-architecture-review.html](2026-12-31-1654-architecture-review.html).
Top recommendation: one "planned credits of an item" rule in `lib/plan.ts`. Strength: Worth exploring. It needs the owner decision of F3 first. No arch PR. Issue #396.

## Verification

- At head, Node 22 (CI uses Node 24): `npm ci` exit 0, `npm run typecheck` exit 0, `npm test` exit 0 (653 pass, 0 fail), `npm run build` exit 0.
- `git diff --check` outside `artifacts/`: exit 0.
- CI at head: "Typecheck, test, and build" = success.
- Architecture page: opened in Chromium at 1200 px and 390 px. `scrollWidth` is 1200 and 390. No request leaves `file:`.
- Independent reviewer: none as a separate agent. This session has no Agent tool. The three `/code-review` runs ran in forked contexts and found F1, F2 and F3. PR #391 gave no finding.

## Not checked

- A browser walk of the picker scroll (F1, F2). `artifacts/issue-386/walk.cjs` at 390x667 with a term change and a second pick would settle it.
- A screen reader on the picker status line.
- The committed logs and screenshots: searched, not read line by line.
- The repository has no lint or format script.
