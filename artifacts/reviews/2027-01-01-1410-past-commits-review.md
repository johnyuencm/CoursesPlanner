# CoursesPlanner commit review — plan card layout (`462f6160..d4ba29f7`), 2027-01-01 1410

- Base: `462f61607f6f8f36f29bafd79b1be202ae25053e` (head of the report `2027-01-01-0519-past-commits-review.md`)
- Head: `d4ba29f7d9d19161bdcdd02b655ed8be201f9029` (`origin/master`)

Scope: 9 commits, 49 files, 10064 added and 12 removed lines, 1 pass.
The product change is 3 files: `app/globals.css`, `components/planner-board.tsx`, `tests/planner-page.test.ts`.
The other files are records, logs and screenshots. They put the range above 3,000 lines.

Method: detached worktree. Repository checks. `ocr delegate preview` and `ocr delegate rule` (I did the review).
`/code-review medium` on PR #400. `/open-code-review:review`: skipped on a cloud host.
`/simplify`: one pass, no subagents (no Agent tool). No change proposed.
Architecture pass: `2027-01-01-1410-architecture-review.html`.

Intent sources: issue #388, PR #400, issue #401, the three `2026-12-31-388-*.md` review records, the merge-run record 0852.

## Verdict

**Ship. No new product defect.** The highest severity is LOW. One record has wrong words (F3).

## Commits

| Commit | Summary |
|--------|---------|
| `e6ac96f` | The plan card parts stay inside the card (#388). |
| `8965fd1`, `ec4415c`, `d61d366` | Implementer record, reviews and logs for #388. |
| `3c002f7`, `eda1f77` | Review report 0519 (#399). Records only. |
| `80a8a28` | Merge-run 0852 records, direct commit. |
| `c658542` | Merge of `master` into the #388 branch. `--remerge-diff` shows a conflict in `app/globals.css`. |
| `d4ba29f` | Merge of PR #400. |

`c658542` keeps the branch code: `git diff d61d366 c658542 -- app components tests lib` is empty.
`git diff 462f616 80a8a28 -- app components tests lib` is also empty. Thus the resolution lost no code.

## Dependents of the change

| Changed thing | Dependent | State |
|---------------|-----------|-------|
| `.plan-course-head` wrapper | card grid, tests that read the card HTML | `npm test` exit 0. |
| `.plan-course-credits` in the base rule | phone rule, #330 test | Updated. |
| `.plan-course > .credit-select` in the base rule | `components/ui.tsx:222` | Same class. |
| `.compact-select` | `components/planner-board.tsx:160` only | Updated. |

## Findings

### F1 LOW (CONFIRMED, `/code-review`) — the closed Move select cuts its text
- `app/globals.css`, `.compact-select select`; `components/planner-board.tsx:160`.
- At 390 px the select shows "Move tc" (`logs-388/after-column-390.png`).
- **Covered by #401.**

### F2 LOW (PLAUSIBLE, `/code-review`) — "Unknown credits" passes the card at 200% text
- `app/globals.css`, `.plan-course-credits`. The defect is older than #388.
- **Covered by #401.**

### F3 LOW (CONFIRMED, `/code-review`; also TLPM388-2) — the implementer record has wrong words
- `artifacts/reviews/2026-12-31-work-lite-388-plan-card-layout.md:33`.
- The record says the select shows "Move to". `logs-388/after-column-390.png` shows "Move tc". I opened the image.
- The tech lead review asked for this correction. The merge did not include it.
- Fix: correct the words. A fix PR follows this report.

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | none | The 4 items of #388 against the CSS diff. Item 2 has the limit of F1. |
| 2 | Authority | read | none | No route or guard changed. |
| 3 | Dependents | read | none | The table above. |
| 4 | Weakened proof | diff | none | One #330 assertion moved to the base rule and stays strict. 653 tests became 654. |
| 5 | One-way doors | diff | none | No migration, deletion or external call. |
| 6 | Order and repetition | read | none | CSS and one wrapper element. |
| 7 | Boundaries | read | none | Token and key pattern search on added lines: 0 matches. |
| 8 | Assumptions about input | read | F2 | Long code, long credit text, large text size (from the #388 probes). |
| 9 | Weight added | diff | none | Logs and screenshots are the evidence of the #388 run. |
| 10 | Worth copying | diff | none | |

## Checks that passed

Node 22.24.0 (CI uses Node 24).

| Command | Exit | Note |
|---------|------|------|
| `npm ci` | 0 | |
| `npm run typecheck` | 0 | |
| `npm test` | 0 | 654 pass, 0 fail |
| `npm run build` | 0 | |
| `git diff --check` outside `artifacts/` | 0 | |

## Verification

- CI at head: "Typecheck, test, and build" = success.
- Independent reviewer: none as a separate agent. This session has no Agent tool. `/code-review` ran in a forked context.
- `/code-review` read the head through `gh api`, because its checkout did not have the diff. It named PR #400 of this repository.

## Not checked

- A browser check. I used the screenshots and measurements of #388 (Chromium only).
- Safari and Firefox.
- The probe scripts and logs under `artifacts/`: not read line by line.
- The repository has no lint or format script.
