# Review of PR #391 at `e2776c2a` (drag messages, terms with the same name)

Base: `dff65871`. Reviewer: merge-run agent (2026-12-31 0852), not the author. Verdict: **PASS**. No high finding.

## Checked

- `lib/drag-keyboard.ts`: a term gets its place only when another term has the same name. Other messages do not change.
- `courseDragData` and `termDropData` give `semesterId`, so the place lookup uses the correct term.
- A course move does not change the term order, so the place in the drop message stays correct.
- The new test fails against the `master` version of `lib/drag-keyboard.ts` (1 fail, 637 pass).
- No `master` change after the base touches the 2 code files.

## Not checked

- A screen reader or a browser drag.
