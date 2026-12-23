---
reviewers: tech_lead + project_manager (one combined seat), then user_advocate (last seat); neither wrote the PR
reviewed_head_sha: 65b85f09b0d94a16d38e540d1a03d191fc09d73d
base_master: de65748
verdict: PASS (TL+PM: two LOW; UA: one LOW)
date: 2026-12-23
---

# Review of PR #311 at `65b85f09`

PR #311 fixes #258. After "Retry loading programs", "Still unable" now shows only for a university that also failed before the retry. The next step ("If this continues, try again later.") shows only when one university fails again.

Two seats reviewed the pinned head, read-only. No seat wrote a commit on the PR branch. The scratch logs of both seats are not committed. The committed PR records are in `docs/reviews/2026-12-23-issue258-*`.

## Kind

Code fix plus test and records. 6 files, +342/-2. Product change: `components/roadmap-selector.tsx` (+6/-2).

```
press "Retry loading programs"
        |
        v
retryList(load) --> setFailedBefore(ids in listErrors now)   (replace, not grow)
        |       --> retry(): retrying=true, setRetried(load), focus status line
        v
answer lands
   |-- 5xx / network / bad shape --> "Still unable to load programs: ..." (#236, unchanged)
   |-- list with lost lists ------> per entry: id in failedBefore ? "Still unable" : "Unable"
   |                                 next step only if one entry is in failedBefore
   `-- no lost list --------------> line goes away, focus to the University select
```

## Seat 1: tech_lead + project_manager - PASS, two LOW

### Checked

- `npm run typecheck`: exit 0. `npx tsx --test tests/roadmap-retry-focus.test.ts`: exit 0, 23 tests, 23 pass.
- The implementer mutants M1, M2, M3 (`docs/reviews/2026-12-23-issue258-mutant.log`) each fail the tests. The log text matches the code.
- Input space by code read (`components/roadmap-selector.tsx:122-131`, `:209-210`, container `:257-273`): all fail again, none fail, mixed (both orders), recovered, repeated retries, press while loading (not possible: the button goes away), 5xx vs network vs bad shape, first-load failure, stale state after a select change, unmount. Each case gives the right text.
- Focus and aria-live code is unchanged. The #156, #220 and #236 focus tests pass.
- The next-step change is in scope of #236: "If this continues" has no meaning for a failure that just started.
- Acceptance of #258: both points MET (`:210`; tests 11 and 12 in `tests/roadmap-retry-focus.test.ts`).

### Mutations (seat 1, scratch copy)

| Mutation | Result |
|---|---|
| A: `failedBefore` grows (union) in place of a replace | Test 12 fails (Northeastern says "Still unable" after it loaded). Killed. |
| B: the error-branch button uses plain `retry(listLoad, onRetryUniversities)` | 23 of 23 pass. Survived. Equivalent today (TLPM311-1). |

## Seat 2: user_advocate - PASS, one LOW

### Live walk on the production runtime

`npm run build` (exit 0), then `npx vite preview --port 4311 --strictPort` (workerd). Playwright Chromium 158, `deviceScaleFactor` 1. The walk edits the real `/api/roadmaps` answer to the reader status for a lost `programs.json`, as `docs/reviews/2026-12-23-issue258-live-walk.cjs` does.

| Step | Live text | 390x844 touch | 1280x800 keyboard |
|---|---|---|---|
| First load, Northeastern fails | "Unable ... Northeastern", no next step | PASS | PASS |
| Retry 1: Georgia Tech fails first time, Northeastern recovered | "Unable ... Georgia Tech", no next step | PASS | PASS |
| Retry 2: MIT new, Georgia Tech again | "Unable ... MIT" + "Still unable ... Georgia Tech" + next step once | PASS | PASS (Space) |
| Retry 3: Georgia Tech again | "Still unable ... Georgia Tech" + next step | PASS | PASS |
| Retry 4: all load | "Select a university ...", focus to `#roadmap-university` | PASS | PASS |
| Control: no failure | no error line, no Retry | PASS | PASS |
| Double tap / double click, slow answer | 1 request, "Loading programs…" within 3 ms, Retry hidden | PASS | PASS (mouse) |

- Screen reader: after each retry, the `role=status` region holds the whole line, and exactly one live region holds the error text. So the line is spoken once.
- Keyboard: focus goes to the status region on each retry. Tab from there goes to Retry. Enter and Space both work. Focus ring `solid 2px rgb(29, 78, 216)`.
- Contrast on white: error text 7.61:1, Retry 7.82:1. Retry is bold, so it is not shown by color alone. Target 147x44 px at 390, 147x24 px at 1280.
- The server was stopped by its process group (npm exec, sh, vite, workerd). After the stop, no process was left and port 4311 did not answer. Build output was deleted.

### Stress walk (`designing-ux-mechanics/stress-walk.mjs`)

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| D1 | No empty state before the first answer | Roadmap university list | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Roadmap university list | PASS | CLS 0.000 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

Manual checklist: D3, D4, A1, A2 PASS. N1-N6, L2-L4, D2, D5, A3-A6, M2-M5 NOT TESTED: the change adds no screen, layer, form, cache or transition.

## Findings

| ID | Severity | Finding | Fix-now |
|----|----------|---------|---------|
| TLPM311-1 | LOW | `components/roadmap-selector.tsx:209`: the error-branch `retryList` has no effect today and no test (mutation B survives). If a later change clears `universities` on error, it would set `failedBefore` to `[]` silently. | no |
| TLPM311-2 | LOW | `components/roadmap-selector.tsx:209`: a list retry that does not reach the server still says "Still unable" for the whole list. This is #236 behaviour, kept on purpose (test 12 step 1), outside #258. | no |
| UA311-1 | LOW | The lost-list line gets long: each entry repeats "to load programs for X: The program list (programs.json) is missing." Two universities give five lines of red text at 390 px. A student cannot act on a file name. The sentence form predates #258. | no |

None of the LOW findings blocks the merge. U1 of #258 (from the third press on, the text does not change) is still true for a pure repeat; #258 lists it as record only.
