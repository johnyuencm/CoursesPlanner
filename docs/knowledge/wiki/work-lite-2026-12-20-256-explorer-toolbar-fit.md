# work-lite 2026-12-20: #256 explorer toolbar and grid stay inside .page-main

- **Goal:** fix johnyuencm/CoursesPlanner#256. At 1181 px with DejaVu Sans and a 17 px scrollbar, the /courses toolbar and grid were 7.1 px wider than `.page-main`.
- **Cause:** `.filter-bottom-row` did not wrap. Its min-content width set the `.page-main` grid column.
- **Shipped:** PR #282, branch `claude/256-explorer-toolbar-fit`. `app/globals.css` only: `flex-wrap: wrap`, `.switch-row { flex: 1 1 0 }`, and in the 620 px block `container-type: inline-size` plus `max-width: 100cqi` on the sort select.
- **Verify:** #256 proof base 112/17, head 129/0. #246 194/0. #235 75/0. `npm test` 465/465. Typecheck 0. Build 0. Mutants (no wrap, no `flex: 1 1 0`, `100%` cap) caught. The proof exits 3 when DejaVu Sans is missing.
- **Review:** TL+PM PASS-WITH-NITS at `f6407c1` (fix round M1, L1–L3). UA PASS-WITH-NITS at `e909441` (L1 comment fixed).
- **Follow-ups:** #280 (320 px sideways scroll; no cap above 620 px), #281 (label styles, sort label), #162 comment (phone CLS).
