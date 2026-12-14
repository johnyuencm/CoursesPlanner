---
reviewer: this agent, which did not write the PR (no subagent tool; read-only review of the pinned head)
reviewed_head_sha: fb3af337e5f040434c2eaac25c04371cd2bbfe21
base_main: bc4ce646
verdict: PASS
date: 2026-12-14
---

# Review PR #225 at fb3af337

**Kind:** feature fix in `components/roadmap-selector.tsx`, tests, review records and a local browser proof script (#220).

**Verdict:** PASS.

**Checked:**

- Scope: the diff matches the body (U1 noun, U2 no focus on the error span, U3 plain error text). Nothing else changes.
- Correctness: `loadErrorText` maps `TypeError` and `SyntaxError` only. A server reason (`Error` from `jsonError`) keeps its text. The focus effect now leaves focus on the status line when `errorText` is set.
- Tests: the 4 retry tests assert the new focus target and the exact text. 3 new tests cover a network failure, an HTML error page and the noun after a lost list.
- The proof script `docs/reviews/2026-12-13-issue220-live-proof.cjs` drives a local URL only. It loads no remote script.
- No secret, no conflict marker, no `/tmp` path, no generated file.

**Not checked:** real screen reader speech (#223, needs a human). The live proof was not re-run.

**Findings:** none.
