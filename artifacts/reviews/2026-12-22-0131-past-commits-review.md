# Past-commit review: CoursesPlanner, 2026-12-22 01:31

- Base: `7522629368bdb5ad0b1addd87e47d60927b42b46`
- Head: `34d6a6e238f6e09d7e68d20d07ca3e388e5bcb0a` (`origin/master`)
- Range: 4 first-parent commits (3 merges and 1 direct records commit), 25 files, +1166 / -12 lines. The clone was deepened first.
- Verdict: PASS. Highest severity: LOW (F1, F2, F3). All three are covered by open issues. Next action: decide issue #290, then issue #293.

## Method

- Skill: `review-past-commits` (harness `7ef95e7`). One pass. Code is far under the read budget: 3 components (+32 / -10) and 2 test files. The rest is records and a live-proof script.
- Line-level pass: `ocr delegate preview` (5 reviewable files of 25). This agent did the review. `ocr delegate rule` needs a path argument in OCR v1.14.17; this run did not apply the generic OCR rules.
- `/code-review` once on PR #286, the only new code PR. It ran forked with the PR URL. #288 and #289 were written and reviewed by run 2026-12-21: tree check only. #289 adds only records.
- `/simplify`: single pass in a throwaway worktree (`reset --soft` to base), inline, without the Agent tool. It applied no change. The worktree is removed.
- `/open-code-review:review`: skipped on a cloud host.
- Architecture pass: [2026-12-22-0131-architecture-review.html](2026-12-22-0131-architecture-review.html).
- Step 6 substitution: no Agent tool for a separate reviewer. The forked `/code-review` of #286 gave the independent second look. This agent graded its results.
- Open work was listed first (`gh api .../pulls` and `.../issues`, per_page=100). No `fix(review)` PR is open. The open `refactor(arch)` PRs #176 and #193 are already in `master` (stacked).

```mermaid
flowchart LR
  B["7522629"] --> M1["#288 b958323f -> 4761c01"]
  M1 --> M2["#286 5ee06369 -> bf2cfba"]
  M2 --> M3["#289 f8b551ac -> caaebff"]
  M3 --> R["34d6a6e merge-run records (direct)"]
```

## Intent ledger

| Slice | Intent | Result |
|-------|--------|--------|
| PR #288 (fix PR of run 2026-12-21) | F1: a same-words search speaks; F2: correct the 2026-12-20 record | `--remerge-diff` empty. The F1 test passes at head. |
| PR #286 (issue 247) | Current target hint; Set and Clear target speak; `keepUndo` keeps a live Undo | Met. `--remerge-diff` empty. Three LOW candidates (F1-F3), all covered. |
| PR #289 | Review records of run 2026-12-21 | Records only. `--remerge-diff` empty. |
| `34d6a6e` (direct push) | Merge-run records | Every claim checked is true (see below). |

## Findings

| Id | Severity | Grade | Origin | Claim | Evidence | Status |
|----|----------|-------|--------|-------|----------|--------|
| F1 | LOW | PLAUSIBLE | `/code-review` #286 | After Mark completed, then Set as target, the toast reads "CS 5010 is your target. CS 5010 marked completed..." with a plain "Undo". A user can think Undo reverses the target. | `components/app-provider.tsx:213` puts the target text first. Read only. | Covered by #284 (comment of 2026-12-20 22:50) |
| F2 | LOW | PLAUSIBLE | `/code-review` #286 | `keepUndo` merges a target message into the Pathways reset toast. That toast keeps its id, so the Pathways unmount clears the target message. | `pathways-workspace.tsx:58` and `:122`; `app-provider.tsx:214` returns `kept.id`. Read only. | Covered by #290 (same root cause). New evidence added as a comment. |
| F3 | LOW | PLAUSIBLE | `/code-review` #286 | The hint says "Change it in My Target at the top.", but the field's accessible name is "Target course". | `components/target-path.tsx:45` has `aria-label="Target course"`. | Covered by #284 (L1) |

No fix PR: every finding is covered by an open issue.

## Earlier findings (run 2026-12-21)

| Id | Status |
|----|--------|
| F1 (same-words search is silent) | Fixed in PR #288. The new test in `tests/explore-loaded-status.test.ts` passes at head. |
| F2 (record said #263 and #264 stay open) | Fixed in PR #288 (correction section). |
| R1, R2 | Still covered by #279, #280 and #281. |
| Arch C1 | Still open as issue #287. |

## Merge-run record check (`34d6a6e`)

| Claim | Check | Result |
|-------|-------|--------|
| #288, #286, #289 merged at the pinned heads | `gh api .../pulls/N`: `merged: true`, heads `b958323f`, `5ee06369`, `f8b551ac`; merge commits `4761c01`, `bf2cfba`, `caaebff` | True |
| All three merges clean | `git show --remerge-diff` prints 0 lines for each | True |
| #157, #167, #171, #176, #193 are in `master` | `git merge-base --is-ancestor <head> 34d6a6e` exits 0 for each | True |
| No PR changes `package.json`, the lock file, a workflow or `docs/JOURNAL.md` | `git diff --stat 7522629 caaebff -- ...` is empty | True |
| `npm ci`, typecheck, 479 tests, build exit 0 | Re-run at head (below) | True |
| Closing keywords | #286 says "Fixes #247"; #247 closed at merge, as meant. No other keyword in the range bodies or commits. | No trap |

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | none | Each #286 claim against the diff and tests; #288 F1 and F2. |
| 2 | Authority | read | none | No route, guard or storage change. |
| 3 | Dependents | read | F2 | Every `announce(` caller (19 outside the provider); `TARGET_HINT_ID` is rendered once in `app-shell.tsx`. |
| 4 | Weakened proof | diff | none | No test removed or skipped; 478 -> 479 tests. |
| 5 | One-way doors | diff | none | No migration, deletion or deploy. |
| 6 | Order and repetition | read | none | Two `keepUndo` messages in a row replace each other (`undoMessage`); a later plan change still withdraws Undo (test). |
| 7 | Boundaries | read | none | No secret, no `/tmp` link, no private data in records. |
| 8 | Assumptions about input | read | F2 | `keepUndo` assumes every action toast is a plan Undo. |
| 9 | Weight added | diff | none | `docs/reviews/2026-12-20-issue247-live-proof.cjs` is a local proof script, used by the PR. |
| 10 | Worth copying | diff | see below | |

## Worth copying

1. `components/app-provider.tsx` `announce` comment: it states why the kept id and plan version stay. A later reader sees the Undo rule without a test run.

## Architecture

Top: C1, one toast module with toast kinds. Rated "Worth exploring", because the kinds are a UX decision (issue #290). No refactor PR. Issue #293.

## Verification

Worktree at `34d6a6e`, Node 22.23.5 (CI uses Node 24).

- `npm ci`: exit 0.
- `npm run typecheck`: exit 0.
- `npm test`: exit 0. 479 tests, 479 pass.
- `npm run build`: exit 0.
- `git diff --check 7522629 34d6a6e`: exit 0.
- CI at `34d6a6e`: check run "Typecheck, test, and build" completed, success.
- Independent reviewer: forked `/code-review` of #286. Added F1, F2, F3. Rejected: none.

## Not checked

- The #247 live proof: it needs `vite preview` and Playwright against the built Worker.
- A real screen reader (NVDA or VoiceOver).
- F2 on a live page: graded PLAUSIBLE from reading only.
