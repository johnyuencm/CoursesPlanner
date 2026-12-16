# Past-commit review 2026-12-16 01:31 UTC

- Base: `af504f702555480c919d9c31a50676fb34bd20ff` (head of the 2026-12-15 0131 review).
- Head: `3420ed924d08681c44dc41ff9bb2f1d559bbbece` (`origin/master` at the start of this run, "merge run 2026-12-15 2100").
- Size: 44 commits, 61 files, +3567/-104. 7 first-parent commits: 6 merges and 1 direct push (the merge-run records).
- Verdict: **ship**. Highest severity: LOW. Two LOW findings (1216-F1, 1216-F2) are fixed in PR #251. No CRITICAL, HIGH or MEDIUM finding.

## Scope and slices

The range is one merge run. Each merge is a slice. 17 files are code or proof scripts; 44 are records.

```mermaid
flowchart LR
  B["af504f7"] --> M1["baedfcb #239 loading SSR (#226)"]
  M1 --> M2["b4f590e #244 target button fit (#235)"]
  M2 --> M3["0e05d4e #240 0131 fixes"]
  M3 --> M4["40bcb05 #237 selector text (#224)"]
  M4 --> M5["77f2d4b #245 audit decisions<br/>conflict"]
  M5 --> M6["99911a5 #241 0131 review"]
  M6 --> R["3420ed9 records (direct push)"]
```

## Method

- Skill: `review-past-commits` (harness `fe417db`). Brief: run 2026-12-16 0131.
- Checks ran in a detached worktree at `3420ed92` after `npm ci` (exit 0).
- Line-level pass: `ocr delegate preview --format json --from af504f70 --to 3420ed92` (exit 0). `ocr delegate rule` for 5 files (exit 0). This agent did the review with those rules.
- `/code-review` for each PR that no earlier run reviewed: #245, #237, #244, #239.
- `/code-review` not run for #240 and #241: earlier runs reviewed them. This run checked only their merge trees. The direct push `3420ed9` adds records only.
- `/simplify`: one pass in a throwaway worktree (`git reset --soft af504f70`). It applied no change. Its one note (a `getJson<T>()` helper in `components/roadmap-selector.tsx`) is the same as architecture candidate C1. The worktree is removed.
- `/open-code-review:review`: skipped on a cloud host.
- Architecture pass: ran. Report: [`artifacts/reviews/2026-12-16-0131-architecture-review.html`](2026-12-16-0131-architecture-review.html). Checked in Chromium at 1200 px and 390 px: `scrollWidth` equals the viewport, no request leaves `file:`.

## Merge checks

| Merge | PR | Result |
|-------|----|--------|
| `baedfcb` | #239 | Merge delta equals the PR delta. |
| `b4f590e` | #244 | Merge delta equals the PR delta. |
| `0e05d4e` | #240 | Differs only in context lines. `--remerge-diff` is empty. |
| `40bcb05` | #237 | Differs only in context lines. `--remerge-diff` is empty. |
| `77f2d4b` | #245 | Conflict in `docs/knowledge/wiki/index.md` and `log.md`. The resolution keeps all 4 lines. Correct. |
| `99911a5` | #241 | Merge delta equals the PR delta. |

## Claims of the merge-run records

- `3420ed9`: SHAs, merge order, merged states and the test count (451) are true. Only #245 changes `package-lock.json`. No deletions.
- `287491a`: comment ids 7746227887, 7747094949 and harness 7746228315 are true. Issues #242, #243 and harness#385 exist.
- Closing keywords closed only the intended issues (#224, #226, #235). No issue was closed by mistake.
- The heads of #157, #167, #171, #176 and #193 are ancestors of `master`, but these PRs are still open. The record says so. The owner can close them.

## Findings

| Id | Severity | Grade | Where | Status |
|----|----------|-------|-------|--------|
| 1216-F1 | LOW | CONFIRMED | `components/roadmap-selector.tsx` (#237) | Fixed in PR #251 |
| 1216-F2 | LOW | CONFIRMED | `components/roadmap-selector.tsx` (mostly before #237) | Fixed in PR #251 |
| 1216-R1 | NIT | CONFIRMED | record `3420ed9`, conflict table | Fixed in PR REVPR (this report) |
| #245 a-c | LOW | PLAUSIBLE | `docs/security/audit-decisions.md` | Covered by #242 |
| #239 a-b | LOW | PLAUSIBLE | `components/ui.tsx` loading box | Covered by #238 and PR #250 |
| C2 | arch | PLAUSIBLE | `components/course-graph.tsx` | Covered by #233 |
| C3 | arch | PLAUSIBLE | planner board and Explore | Covered by #228 |

### 1216-F1: a dropped connection shows the wrong text

- Review question: does each failure show the text of its cause?
- Problem: the server answers 200, then the connection drops while the body downloads. `response.json()` rejects with a TypeError. `unreachable` wraps only `fetch()`, so the student sees "The server sent an answer that could not be read" and not the network text.
- Evidence: a new test answers with a body stream that errors. Before the fix, it failed with the unreadable-answer text.
- Fix: `response.json()` goes through `unreachable` too, in `getJson()`. Fixed in PR #251.

### 1216-F2: a 200 answer `{}` passes the shape check

- Review question: is the #237 comment true? It says that a wrong shape throws a TypeError. This is true only for `null`.
- Problem: `{}` passes the null check. `setUniversities(undefined)` crashes the render. The roadmap load gives `{}` to the map. The current API does not send `{}`, so the severity is LOW.
- Evidence: a new test answers `{}`. Before the fix, it failed with `Cannot read properties of undefined (reading 'filter')`. The grade went from PLAUSIBLE to CONFIRMED.
- Fix: each load gives a shape rule to `getJson()` (`universities`, `programs`, or `courses` and `programCourseCodes` must be arrays). Fixed in PR #251.

### 1216-R1: conflict table names the wrong side

- The conflict table in the `3420ed9` record says "#245 onto #239".
- Correct text: "#245 onto merge `40bcb05` (#237)". The conflicting lines came from #239, but the other side of the merge was `40bcb05`.
- This report records the correction. The record stays as it is: records are history.

### Covered findings

- #245 (3 items): the recheck step order; a zero grep count with no positive control; the css-what status "Accepted" against "open owner item". Covered by #242.
- #239 (2 items): the loading box fades in again on remount; the `h2` is in the accessibility tree at opacity 0. Covered by #238 and PR #250.
- #244: no finding.

## Architecture

- Top: C1, one read module for the roadmap requests (`getJson`). Strength: Strong.
- C1 is the same change as the fix for F1 and F2, so it is implemented in fix PR #251. No separate refactor PR.
- Open arch PRs #176 (`lib/roadmap-reader.ts`) and #193 (`tests/css-clips*`) do not touch these files. Their heads are already in `master`.

## Verification

| Check | Head `3420ed92` | Fix branch |
|-------|-----------------|------------|
| `npm ci` | 0 | 0 |
| `npm run typecheck` | 0 | 0 |
| `npm test` | 0 (451 pass) | 0 (453 pass) |
| `npm run build` | 0 | 0 |
| lint | no script | no script |

- Mutants on the fix branch: remove the roadmap shape rule, or remove `.catch(unreachable)` on `response.json()`. Each mutant makes its new test fail.
- Open PR #250 does not change `components/roadmap-selector.tsx`. Open PR #248 does not change it either.

## Not checked

- No real browser or screen reader run of the selector errors. Issue #223 tracks the screen reader check.
