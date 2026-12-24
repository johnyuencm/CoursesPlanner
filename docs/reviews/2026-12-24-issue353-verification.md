# Issue 353 verification (implementer run)

The implementer ran these checks in the worktree `.worktrees/tp-353`.
The branch is `claude/353-walk-race-journal-index`. The base is `2fcb2e04` (`origin/master`).
The code head is `8d57d858`. The commit that adds this record changes only `docs/`.
This record is not an independent review.

## What changed

```mermaid
flowchart LR
  subgraph Before
    A1["newPage()"] --> B1["goto, step 1"]
    B1 --> C1["Promise.all: waitForEvent('filechooser') + press Enter"]
    C1 -- "press wins" --> D1["chooser opens before interception: event lost, timeout, exit 2"]
  end
  subgraph After
    A2["newPage()"] --> L2["page.on('filechooser'): interception on"]
    L2 --> B2["goto, step 1"]
    B2 --> C2["Promise.all: waitForEvent + press Enter"]
    C2 --> D2["event caught: 36 of 36 checks, exit 0"]
  end
```

- `docs/reviews/2026-12-24-issue77-live-walk.cjs`: one page listener for `filechooser` right after `newPage()`, with a one-line comment.
  Playwright turns on file chooser interception only while a listener exists.
  The listener now exists before the page loads, so each of the three file chooser waits finds interception on.
- `docs/reviews/2026-12-24-issue353-mutants.sh`: runs a copy of the walk with one change: `none`, `no-listener`, `late-listener` or `long-timeout`.
- `docs/JOURNAL.md`: 21 new index lines and a new `## 2026-12-18` section. Merge runs use the " — merged" form.
  The other lines use the colon form of `a0f3da3c`. Each line is in date and time order in its section.

## Acceptance criteria

| Criterion (issue #353 "Done when") | Proof |
|---|---|
| The walk script passes twice as committed | `docs/reviews/2026-12-24-issue353-live-walk.log`: RED 2 of 2 runs exit 2 at `2fcb2e04`. GREEN 4 of 4 runs exit 0 at `1773a8be` (2 on Node 24, 2 on Node 22), 36 of 36 checks each |
| Every entry file has an index line | `docs/reviews/2026-12-24-issue353-verify-head.log`: 21 `MISSING` lines at `2fcb2e04`, 0 at the head, 0 `DANGLING` |

## Test first

1. RED: the committed walk at `2fcb2e04` timed out at step 2 in 2 of 2 runs (exit 2, `docs/reviews/2026-12-24-issue77-live-walk.cjs:75`).
2. GREEN: with the listener after `newPage()`, the walk passed 2 of 2 runs before the commit and 4 of 4 runs after it.
3. Journal RED: the index check gave 21 `MISSING` lines. GREEN: 0 lines.

## Mutations

The bug is a race, so one run proves little. The mutant script repeats each change.

| Change | Runs | Exit 0 | Exit 2 |
|---|---|---|---|
| `none` (the fix) | 11 | 11 | 0 |
| `no-listener` (no fix) | 5 | 1 | 4 |
| `late-listener` (listener just before the Enter press) | 6 | 2 | 4 |
| `long-timeout` (no listener, 60 s wait) | 6 | 4 | 2 |

- The walk catches each wrong fix in some runs. With the fix, it passed 17 of 17 runs (11 here, 2 before the commit, 4 after it).
- A failed `long-timeout` run waits the full 60 s. So the event never comes, and a longer wait cannot fix it.
- The race hits both sizes: some failed runs stop in the narrow walk (4 checks pass), others in the wide walk (22 checks pass).
- Journal mutations: a dropped line gives one `MISSING` line. A wrong file name gives one `MISSING` and one `DANGLING` line.
- Log: `docs/reviews/2026-12-24-issue353-mutant.log`.

## Full verify (the steps of `.github/workflows/ci.yml`, run locally)

| Step | Node 24.22.3 | Node 22.23.5 |
|---|---|---|
| `npm ci` | 0 | 0 |
| `npm run typecheck` | 0 | 0 |
| `npm test` | 0 (608 of 608 pass) | 0 (608 of 608 pass) |
| `npm run build` | 0 | 0 |

- `node --check` of the walk script: 0. `bash -n` of the mutant script: 0. `git diff --check 2fcb2e04 HEAD`: 0.
- The build output (`dist/`, `.next/`) was deleted after the verify.
- Log: `docs/reviews/2026-12-24-issue353-verify-head.log`.

## Decisions

- The fix keeps the `Promise.all` lines. Only the listener is new. The steps 4 and 5 waits (tap, click) also use the listener.
- Only this script waits for a file chooser in the repo (`grep -rn filechooser`), so no other script needs the fix.
- The issue names entries of 2026-12-23 and 2026-12-24. Its "Done when" says every entry file, so the 21 lines also cover 2026-12-16 to 2026-12-22.
- The "this PR" numbers in old run entries come from the GitHub API (`pulls/<n>`, title and close keyword): #267, #274, #283, #286, #292 and #329.
