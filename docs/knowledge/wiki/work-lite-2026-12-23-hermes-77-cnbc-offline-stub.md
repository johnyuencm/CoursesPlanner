# work-lite 2026-12-23: Hermes#77 sae test offline CNBC stub

- **Goal:** stop the live CNBC call in a stock-alpha-engine test (johnyuencm/Hermes#77).
- **Shipped:** Hermes#82 (merged, head `895a869`). The Hermes `conftest.py` reuses the zscore offline guards for the symlinked zscore tests.
- **Verify:** target file 56 passed (base 1 failed). Full sae suite 3 failed / 1732 passed (base 4 / 1731); the 3 old failures are #7 and #13. Mutant killed.
- **Review:** TL+PM PASS-WITH-NITS, UA PASS-WITH-NITS at `895a869`.
- **Follow-ups:** Hermes#81.
