---
reviewer: this agent, which did not write the PR (no subagent tool; read-only review of the pinned head)
reviewed_head_sha: f6c8d28f330b51fd54beb69a738f24c59b2921a2
base_main: af504f7
verdict: PASS
date: 2026-12-15
---

# Review PR #240 at f6c8d28f

**Kind:** review fixes (past-commit review 2026-12-15 0131): F1 map summary speaks only after a user event; F2 README text.

**Verdict:** PASS.

**Checked:**

- Scope: `MapSummary` in `components/course-graph.tsx`, one README cell, 2 tests, a journal fragment and a live-proof script. It matches F1 and F2.
- Correctness: capture listeners on `document` set `userActed` before React handlers run. They are removed in the effect cleanup and once `userActed` is true. Before a user event the plain text follows each change. After it, the first change moves the text to the status region.
- Tests: 2 new tests assert that no status region speaks at landing (career target; a program without CS 5010), and that one region speaks after a user change.
- No secret, no conflict marker, no `/tmp` link. Each cited commit SHA is a real commit (`git cat-file -t`, or `gh api` for harness SHAs).
- This repo has no generated aggregate. `docs/JOURNAL.md` and the wiki index and log are hand-written.
- Integration tip: `npm ci`, `npm run typecheck`, `npm test` (451 pass) and `npm run build` exit 0.

**Findings:** none.

**Not checked:** real screen reader.
