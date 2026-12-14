# work-lite 2026-12-13: #220 roadmap selector: retry noun, error read once, plain error text

- **Goal:** fix johnyuencm/CoursesPlanner#220 (U1-U3 from the #156 UA review).
- **Shipped:** branch `claude/220-retry-copy-role`, PR #225.
  - `components/roadmap-selector.tsx`: `listNoun` ("programs" or "universities") in the loading text, the list error and its button.
  - The error spans have no `tabIndex`. After a failed retry, focus stays on the `role="status"` line, so the live region reads the error once. No named `generic` node.
  - `loadErrorText`: a fetch `TypeError` gives "Could not reach the server. Check your connection and retry."; a `SyntaxError` (HTML 502, CPU-limit page) gives "The server sent an answer that could not be read. Retry later."; server reasons stay.
- **Verify:** `npm test` 440/440 (base 437); typecheck 0; build 0. Live proof `docs/reviews/2026-12-13-issue220-live-proof.cjs` 130 PASS, 0 FAIL (base build fails all 3 old bugs).
- **Review:** TL+PM PASS-WITH-NITS at `595f4b8` (N1 raw `SyntaxError` text, fixed in `75f352f`). UA PASS-WITH-NITS at `8577935`.
- **Leftovers:** #223 (`ready-for-human` screen reader check), #224 (UA lows).
