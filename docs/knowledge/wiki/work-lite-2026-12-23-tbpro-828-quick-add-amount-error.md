# work-lite 2026-12-23: TravelBuddy-Pro#828 quick-add amount error

- **Goal:** the quick-add refusal error must go away when the user changes the amount (johnyuencm/TravelBuddy-Pro#828).
- **Shipped:** TravelBuddy-Pro#842 (head `02f4c3b`). The refusal holds the refused body and shows only while the body is the same.
- **Verify:** CI chain 01-09 exit 0. `npm test` 5222 pass, 1 skip. Mutants 8/8 killed. Live walk head 5/5, base 2/5.
- **Review:** TL+PM PASS-WITH-NITS at `1ae2d4c`, UA PASS-WITH-NITS at `6391ad6`.
- **Follow-ups:** TravelBuddy-Pro#841.
