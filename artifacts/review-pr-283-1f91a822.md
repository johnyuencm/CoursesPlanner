---
reviewer: this agent, which did not write the PR (no subagent tool; read-only review of the pinned head)
reviewed_head_sha: 1f91a8224747a6b5e58bfe1114ded5f2bb00b608
base_main: 1462b095
verdict: PASS
date: 2026-12-20
---

# Review PR #283 at 1f91a822

**Kind:** a11y fix for #255 (3 components, CSS, tests, proof scripts, run records for #255 and #256).

**Verdict:** PASS.

**Checked:**

- Scope: `components/ui.tsx` gets `QuietStatus` and a new hook `useQuietStatus(text, failed)`. `components/course-graph.tsx` keeps the visible count per key and speaks a settled text after 500 ms; Enter and Previous/Next speak at once. `components/roadmap-selector.tsx` moves the status line into `StatusLine`; the `role=status` child stays the retry focus target (#220), and an error speaks with no user event.
- Edge cases read: a cleared search settles at once; zero matches say "No match in N courses"; the timer is cleared on each key; `id=graph-find-status` moves to the outer span, so no caller loses it. `QuietStatus` lost its `id` prop; typecheck passes, so no caller uses it.
- Tests: `tests/explore-loaded-status.test.ts` and `tests/roadmap-retry-focus.test.ts` assert the spoken and the plain text in a fake DOM. They assert real behaviour.
- The wiki index and log lines conflicted with PR #274. The merge keeps all lines of both sides.
- No secret, no conflict marker, no `/tmp` link, no remote script.
- After all merges of this run: `npm ci`, `npm run typecheck`, `npm test` (471 pass, 0 fail) and `npm run build` exit 0 (Node 22; CI uses Node 24).

**Findings:** none.

**Not checked:** the live browser proofs (`docs/reviews/2026-12-20-issue255-live-proof.cjs`) and a real screen reader. Follow-ups #278 and #279 stay open.
