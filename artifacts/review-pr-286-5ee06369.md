---
reviewer: this agent, which did not write the PR (no subagent tool; read-only review of the pinned head)
reviewed_head_sha: 5ee06369dcb339614f06e55a42c9a4da040772ae
base_main: 7522629
verdict: PASS
date: 2026-12-21
---

# Review PR #286 at 5ee06369

**Kind:** a11y fix for #247 (21 commits, 13 files, +786 / -11): `components/app-provider.tsx`, `components/target-path.tsx`, tests, a live-proof script and review records.

**Verdict:** PASS.

**Checked:**

- Scope: the "Current target" hint, the "Set as target" and "Clear target" toasts, and the `keepUndo` option. This matches #247 and the body.
- `announce(..., { keepUndo: true })`: when the shown toast has a live Undo, the new message goes in front of the Undo message. The id, the action and `planVersion` stay, so a later plan change still withdraws the Undo. A second `keepUndo` message replaces the first one (it uses `undoMessage`). Without a live Undo, `announce` works as before.
- The `stale` and `liveNotice` code moved up so that `announce` can read the shown toast. The logic did not change.
- `aria-describedby="course-target-hint"` points to a `hidden` span in `CourseTargetControl`. `components/app-shell.tsx` renders it one time, so the id is unique.
- Tests: red-then-green cases for each part, including "a later plan change still withdraws the kept Undo".
- `docs/reviews/2026-12-20-issue247-live-proof.cjs` is a local Playwright script. It needs a URL argument. It runs nothing on import of the app.
- Records cite real commits. No secret, no conflict marker, no `/tmp` link.
- `npm ci`, typecheck, 479 tests and build exit 0 on the integration tip.

**Findings:** none. The follow-ups #284 and #285 already exist.

**Not checked:** the live proof (it needs `vite preview` and Playwright). A real screen reader.
