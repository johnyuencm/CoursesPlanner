# Pull-tickets run 2026-12-23 18:52 UTC

Routine `pull-tickets (all repos)`, round AG. Harness source `johnyuencm/harness` at `aa870066` (private clone, `origin/HEAD`). Limit 2 tickets. No carry-over from round AF. The boot hook gave no FAILED repo.

| Rank | Repo | Ticket | Signals | Result | PR |
|------|------|--------|---------|--------|----|
| 1 | Hermes | #77 sae test makes a live CNBC call (HTTP 403) | red test, bug, small | TL+PM PASS-WITH-NITS, UA PASS-WITH-NITS at `895a869` | Hermes#82 (merged 21:51 UTC, merge `2a96966b`) |
| 2 | TravelBuddy-Pro | #828 quick-add amount error stays after the amount changes | bug, small UI; linked PR #827 merged | not finished in round AG: a usage limit stopped the implementer. Carried over to round AH. | see round AH |

Claims: Hermes#77 comment 8004857101, TravelBuddy-Pro#828 comment 8004858320. PR link on Hermes#77: comment 8005756007.

```mermaid
flowchart LR
  A[Hermes #77] -->|fix 93cc5c5| B[verify 7eeff79]
  B -->|TL+PM PASS-WITH-NITS| C[UA PASS-WITH-NITS 895a869]
  C --> D[Hermes PR #82, merged]
  D -.-> E[Hermes #81]
  F[TB-Pro #828] -->|implementer stops: usage limit| G[round AH carry-over]
```

## Hermes#77

- Root cause: `stock-alpha-engine/tests/test_*.py` are symlinks into the zscore submodule. pytest reads the Hermes `conftest.py`, not `zscore/tests/conftest.py`. So the zscore offline guards did not apply, and one test called CNBC live (`HTTPError: HTTP Error 403: Forbidden`).
- Fix: the Hermes conftest imports `_no_live_cnbc_fetch` and `_no_live_es_fetch` from `zscore.tests.conftest` when the submodule is checked out.
- Verify: target file base 1 failed / 55 passed, head 56 passed. Full sae suite base 4 failed / 1731 passed, head 3 failed / 1732 passed. The 3 old failures are Hermes#7 and #13. A mutant that removes the import fails the test again.
- Follow-up: Hermes#81 (review lows).

## Notes

- The TravelBuddy-Pro#828 implementer stopped on a 5-hour usage limit (HTTP 429) after its last commit. The orchestrator checked the state: tree clean, branch pushed, test DB dropped.
- Workspace layout: run the zscore tests from Hermes `stock-alpha-engine/`. Alone they fail with `No module named 'config'`.
- Shallow clones: `git diff origin/main...HEAD` gives "no merge base". Run `git fetch --deepen=300 origin main` first.
- GitHub Projects: no REST form (GraphQL blocked). Default-branch CI: Actions blocked by billing; all checks ran locally.
