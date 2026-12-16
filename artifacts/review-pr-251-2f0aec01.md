---
reviewer: this agent, which did not write the PR (no subagent tool; read-only review of the pinned head)
reviewed_head_sha: 2f0aec01ae2119b53520fe3ef8d5ef97d8cfd2ae
base_main: 3420ed92
verdict: PASS
date: 2026-12-16
---

# Review PR #251 at 2f0aec01

**Kind:** fix(review): `components/roadmap-selector.tsx`, one test file, one journal fragment.

**Verdict:** PASS.

**Checked:**

- Scope: one helper `getJson()` replaces three copies of the fetch, parse and error code. It adds `.catch(unreachable)` on `response.json()` (F1) and a shape check per load (F2).
- Correctness: a non-JSON error page still gives a `SyntaxError`, as before. An abort still re-throws (`unreachable` maps only `TypeError`). A non-ok answer still uses `jsonError(data, fallback)`. The shape checks match what each caller reads (`universities`, `programs`, `courses` and `programCourseCodes`).
- Tests: two new cases drive all three loads with a dropped body and a `{}` answer. They assert the exact status text, that the map gets no roadmap, and that nothing is logged.
- No secret, no `/tmp` link, no conflict marker. `git diff --check`: 0.
- On the integration tip: `npm test` 458 pass, typecheck 0, build 0.

**Not checked:** a real network drop in a browser.

**Findings:** none.
