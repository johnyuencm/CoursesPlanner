# work-lite 2026-12-20: #247 Set as target says how to change the target and confirms a new target

- **Goal:** fix johnyuencm/CoursesPlanner#247 (the #243 UA follow-ups). The "Current target" button gave no hint how to change the target. No live message confirmed a new target.
- **Shipped:** branch `claude/247-target-hint-announce` (this PR).
  - `components/target-path.tsx`: the Current target button has `aria-describedby="course-target-hint"`. One hidden span in the top-bar My Target field says "Change it in My Target at the top.". Set as target speaks "CS 5010 is your target.". Clear target speaks "CS 5010 is no longer your target.". The top-bar field stays silent, because it shows the code.
  - `components/app-provider.tsx`: `announce(message, { keepUndo: true })`. When the toast as shown has a live Undo, the target sentence joins that toast and the Undo stays (UA M1). Only the two target buttons opt in. A later plan edit still withdraws the Undo.
  - `docs/reviews/2026-12-20-issue247-live-proof.cjs`: live proof, steps A–F at 1280 and 390 px.
- **Verify:** `npm test` 478/478 on the merge with master `7522629` (472 before the merge). Typecheck 0. Build 0. Live proofs on `vite preview` of the merged build: #247 52/0, #243 345/0, #255 56/0. Mutants: 6 (TL+PM), 4 (L2 guard), 4 (M1) and 2 (re-check), all caught.
- **Review:** TL+PM PASS-WITH-NITS at `aeb63aa` (L2 test added). UA FAIL at `623d9b4` (M1: the target toast removed the Undo of Mark completed). Fix round 2 `4d3bfc3..e12125a`. Re-check (UA plus shared-code TL check) PASS-WITH-NITS at `e12125a`, M1 closed.
- **Follow-ups:** #284 (field accessible name, focus after Clear target, Clear target Undo, Undo name), #285 (tabbing through an unchanged semester name withdraws every Undo).
