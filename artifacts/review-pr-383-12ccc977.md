# Review of PR #383 at `12ccc977` (keyboard drag moves one term, #360)

Base: `6926abad`. Reviewer: merge-run agent (group B), not the author. Verdict: **PASS**. No high finding.

## Checked

- `lib/drag-keyboard.ts`: the coordinate getter picks the nearest term rect to the left or right. It does not use map order. Up and Down return `undefined`.
- The drop message calls `moveCourseToSemester`, the same function that `dragEnd` uses through `moveCourse`. A refused drop says "Not moved". No false "Dropped" text.
- `courseDragData` and `termDropData` keep `kind`, `semesterId` and `code`. So `dragStart` and `dragEnd` still read the same fields.
- `scrollBehavior: "instant"` stops a lost second press.
- `tests/drag-keyboard.test.ts`: 15 behaviour tests. They cover edge terms, no term, `preventDefault`, duplicate and full term.
- No generated file. No dependency change. No secret in the added logs.

## Low notes (not blocking)

- The PR adds about 15,000 lines of logs under `artifacts/reviews/logs-360*`. `git diff --check` flags trailing spaces only in these logs.
- UA lows are already in #382. Focus after drop is in #306. Route animation race is in #381.

Checks on the integration tip: see `artifacts/reviews/2026-12-30-2052-merge-open-prs.md`.
