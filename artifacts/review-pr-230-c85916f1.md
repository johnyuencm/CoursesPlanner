---
reviewer: this agent, which did not write the PR (no subagent tool; read-only review of the pinned head)
reviewed_head_sha: c85916f16bae0410e559bdc3eab0a2d03dca182c
base_main: bc4ce646
verdict: PASS
date: 2026-12-14
---

# Review PR #230 at c85916f1

**Kind:** review fixes N1 to N4 (planner page text, roadmap selector focus guard, test cleanup, `lib/catalog.ts` simplify).

**Verdict:** PASS.

**Checked:**

- Scope: the diff matches the body (N1 to N4). It closes no issue.
- Correctness: N4 is equal behaviour. `roadmapOrigins` calls `httpsOrigin` first and returns the source origin when `allowedOrigins` is undefined, as the old code did. N2: the `retrying` ref makes only a retry move focus. N1: `PLAN_CHECK_LIST` is already imported in the page.
- Tests: the N1 and N2 tests assert the new text and the kept focus. N3 moves the unmount into `t.after` before the globals go back. A second `root.unmount()` is a no-op.
- Overlap: #225 changes the same `useLayoutEffect`. The body gives the combined guard. This run uses that guard.
- No secret, no conflict marker, no `/tmp` path.

**Not checked:** the mutant runs in the review record (not re-run).

**Findings:** none.
