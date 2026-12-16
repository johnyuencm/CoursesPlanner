---
reviewer: this agent, which did not write the PR (no subagent tool; read-only review of the pinned head)
reviewed_head_sha: 31ceacb7b5641e0340e709f0cd73aa73ca2e0fd6
base_main: 3420ed92
verdict: PASS
date: 2026-12-16
---

# Review PR #254 at 31ceacb7

**Kind:** fix (#233), UI: `components/course-graph.tsx`, `app/globals.css`, tests, run records of pull-tickets round V.

**Verdict:** PASS.

**Checked:**

- Scope: `MapSummary` becomes `QuietStatus({ text, className, id })`. The summary, zoom readout, find status and full screen status use it. Each region is in the page, empty, and gets text only after a user event.
- Correctness: `#graph-find-status` is now always in the page, so `aria-describedby` always points to an element. The CSS selector moves from `> span[role="status"]` to `> .graph-fullscreen-status`, because the role is now on the inner span. The `:has()` rules only adjust spacing; old browsers get a small shift (the PR accepts it, review L2).
- Tests: `regions()` now counts `aria-live` regions too, so the old zoom readout bug is visible. Three new tests check zoom, find and full screen regions: empty at mount, text after a user action, same node.
- Conflict with #250 (expected, the body names it): `tests/explore-loaded-status.test.ts`, wiki `index.md` and `log.md`. I kept both sides (see merge record).
- No secret, no `/tmp` link, no conflict marker. `git diff --check`: 0.
- On the integration tip: `npm test` 458 pass, typecheck 0, build 0.

**Not checked:** real screen reader, Firefox and Safari. The #218 browser proof issue (#253) is open.

**Findings:** none.
