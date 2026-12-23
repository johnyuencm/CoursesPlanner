# Review: PR #305 at `f78fa7b780b447e3cd8b764818f67c7e8743a7e9`

- PR: #305 `fix(toast): Escape closes the toast and returns focus (#291)`
- Branch: `claude/291-toast-escape-focus` → `master`
- Merge base: `2f5bfcaa11dfe83402916aa9ca23b5da63cbcc24` (= `master` at review time)
- Kind: UI fix (`components/app-shell.tsx` `Toast`), tests, records
- Reviewer: usage-loop merge agent, group E. It wrote no commit on this PR, so the review is independent. It reviewed the pinned head itself, read-only.

## Verdict

PASS. No high or medium finding. One low note (R1). The panel seat records (`docs/reviews/2026-12-22-issue291-tl-pm.md`, `docs/reviews/2026-12-22-issue291-user_advocate.md`) say PASS-WITH-NITS with low findings only. The PR has no GitHub comments and no reviews, so no open high finding and no "work in progress" note.

## Scope

11 files, +835/-3. Code: `components/app-shell.tsx` (+27/-3) and `tests/app-provider.test.ts` (+121/-1). The rest are records and the live walk script under `artifacts/issue-291/`.

## Correctness

- `onFocus` on the toast root keeps `cameFrom` only when focus comes from outside the toast (`relatedTarget` not inside). A Tab inside the toast keeps the first place.
- `close()` moves focus only when focus is inside the toast. A mouse Dismiss with focus elsewhere does not move focus. Then it calls `dismiss()`, as before.
- When `cameFrom` is gone or cannot take focus, focus goes to the dialog `h2`, else to `main h1`, with `tabIndex = -1`. This is the same pattern as `catalog-state`.
- Escape on the toast root calls `preventDefault()`, so a native `<dialog>` does not also close. Other Escape handlers: `components/course-graph.tsx` listens on `window` in the capture phase, but `lib/graph.ts` acts only for targets inside `.graph-layout` / `.graph-panel`. The toast is in the app shell, so one Escape does not also change the graph view. The profile menu handler acts only inside its `<details>`.
- `if (!notice) cameFrom.current = null` writes a ref in render (panel L2). It is idempotent, and the file uses the same pattern already. Low.
- The tests cover Escape, Dismiss, the fallback heading, Tab inside the toast, Undo and a mouse Dismiss, and `preventDefault` (L1 fix in `8f3e0de`).

## Notes (low)

| ID | Where | Note |
|----|-------|------|
| R1 | `components/app-shell.tsx:210` | Escape is caught on the toast root, so it works only when focus is in the toast. That is the scope of #291. An Escape with focus elsewhere does not close the toast. No change needed. |

Known limits are filed: #302, #303, #304, and L3 as a comment on #299.

## Acceptance criteria (#291)

| Criterion | Result |
|-----------|--------|
| Escape in the toast closes it | Met (unit test, live walk) |
| Focus goes back to where it was | Met (`cameFrom`, tests) |
| No focus drop to `<body>` when the place is gone | Met (heading fallback, test) |
| Escape in a dialog closes only the toast | Met (`preventDefault`, test) |

## Safety

No secret, personal path, dependency or workflow change. No generated file.

## Checks on the merged tree (`2f5bfcaa` + #305)

Node 22.23.5 (CI uses Node 24). Exit codes come from each command, with output in a log file.

| Command | Exit | Result |
|---------|------|--------|
| `npm ci` | 0 | |
| `npm run typecheck` | 0 | |
| `npm test` | 0 | 503 tests, 503 pass |
| `npm run build` (`vite build`, no deploy) | 0 | output deleted with the worktree |

## Correction (past-commit review 2026-12-23 0131, RC1)

The line counts of the code files above are wrong. `gh api repos/johnyuencm/CoursesPlanner/pulls/305/files` and `git diff --numstat 2f5bfca f78fa7b` both give:

- `components/app-shell.tsx`: +25/-2 (not +27/-3).
- `tests/app-provider.test.ts`: +120/-1 (not +121/-1).

The file count (11) and the total (+835/-3) are true. The verdict does not change.
