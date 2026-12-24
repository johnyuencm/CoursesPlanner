# work-lite 2026-12-24: SImpleFP#250 Rivian net income uses NetIncomeLoss

- **Goal:** show the correct net income for Rivian (johnyuencm/SImpleFP#250). `ProfitLoss` (includes the noncontrolling interest) competed with `NetIncomeLoss`.
- **Shipped:** SImpleFP#271 (open, code head `0da02a4`). `metric-policy.ts` adds the opt-in flag `laterConceptsAreFallbacks`, set only on `net_income`. `normalize-metric.ts` `pickLatestCompatible` makes the earlier concept win at any filed date. For one concept, the later filing still wins.
- **Verify:** tsc 0, lint 0, `audit:next` 0, build 0. `npm test` 851 tests, 828 pass, 0 fail, 23 skipped (DB). Mutants 5/5 killed. Snapshot diff: 19 changed keys, all Rivian net income. Walk at 390 px: 26 checks PASS.
- **Review:** TL+PM PASS-WITH-NITS, UA PASS at `0da02a4`.
- **Guard note:** `review-commit-check.mjs` flags two log-only commits (UA logs added under `artifacts/issue-250/`, then moved to `artifacts/reviews/`). The net diff after `0da02a4` is review paths only.
- **Follow-ups:** SImpleFP#270 (growth across concepts, other mixed concept lists, cross-unit edge, UA U1 label), SImpleFP#272 (Report tab growth dash has no reason). Flake note on SImpleFP#204.
