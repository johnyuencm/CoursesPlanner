# Pull-tickets run 2026-12-20 21:52 UTC

Routine `pull-tickets (all repos)`, round AB. Harness source `johnyuencm/harness` at `814aa8d3` (private clone, `origin/HEAD`). Limit 2 tickets. No carry-over: round AA PRs (#282, #283) were open at the start and merged during this run (merge run 2026-12-20 22:35). The boot hook gave no FAILED repo. Bases: CoursesPlanner `master` at `1462b09`, johnyc-infra `main` at `829a5e3`.

| Rank | Repo | Ticket | Score | Result | PR |
|------|------|--------|-------|--------|----|
| 1 | CoursesPlanner | #247 Set as target: say how to change the target, and confirm a new target to screen readers | 110 (ready-for-agent, a11y bug, small) | TL+PM PASS-WITH-NITS, fix `623d9b4`, UA FAIL (M1), fix round `4d3bfc3..e12125a`, re-check PASS-WITH-NITS | this PR |
| 2 | johnyc-infra | #85 YouTube sheets: one header form and one title per line | 70 (ready-for-agent, small, docs) | TL+PM PASS-WITH-NITS, fix `71da96d`, UA PASS-WITH-NITS | johnyc-infra#100 (head `0e9b058`) |

Claims: CoursesPlanner#247 comment 7895290815, johnyc-infra#85 comment 7895290979. PR link on johnyc-infra#85: comment 7895608852.

```mermaid
flowchart LR
  A[#247 at aeb63aa] -->|TL+PM PASS-WITH-NITS| B[fix 623d9b4: L2 test]
  B -->|UA FAIL: M1 Undo lost| C[fix e12125a: keepUndo]
  C -->|re-check PASS-WITH-NITS| D[merge master 7522629]
  D --> E[this PR]
  E -.-> F[#284, #285]
  G[infra #85 at a106468] -->|TL+PM PASS-WITH-NITS| H[fix 71da96d: L1]
  H -->|UA PASS-WITH-NITS| I[infra PR #100]
  I -.-> J[infra #98, #99, harness #437]
```

## Merge note

- This PR already holds `origin/master` `7522629`. `tests/fake-dom.ts` equals the #283 version, so no conflict with master.
- `git merge-tree --write-tree` against open PRs #157, #167, #171, #176, #193, #263 and #264: no conflict (checked before the master merge).
- johnyc-infra#100: no conflict with `main` and open PRs #93, #94, #55, #48, #43, #37 (after `git fetch --deepen=300`; the shallow clone first gave false "unrelated histories" results).
- Do not merge before you read the reviews. The merge routine owns merges.

## New issues

- CoursesPlanner#284: My Target field accessible name differs from its visible label; focus drops to BODY after Clear target (#247 TL+PM L1, L3). Comments add Clear target Undo (UA L1) and an Undo name (re-check L1).
- CoursesPlanner#285: tabbing through an unchanged semester name withdraws every Undo (re-check M2, older than #247), plus the `shown` ref note (re-check L2).
- johnyc-infra#98: owner answers for altered content and the reserve sheet; reserve File path (#85 TL+PM L2–L4).
- johnyc-infra#99: rendered line breaks, test messages that say the fix, Upload state, Studio order (#85 UA-1..UA-4).
- johnyuencm/harness#437: `science-explainer-script` must use the johnyc-infra sheet layout (#85 TL+PM L5).

## Skipped candidates

- harness#427, SImpleFP#206, SImpleFP#204, zscore#1, CoursesPlanner#278, #229, #265, #266: not taken (limit 2).
- Decide items: SImpleFP#202, harness#395, CoursesPlanner#249 (design), #242 (dated recheck 2027-01-05).
- harness#394: open linked PR SImpleFP#207. harness#433: open linked PR harness#434. harness#423: open PR harness#431.
- Review-eligible past-commit and refactor PRs: not taken (limit 2).
- GitHub Projects: no REST form (GraphQL blocked).
- Default-branch CI: not checked (Actions blocked by billing). Local runs: typecheck, test, build and the live proofs.

## Notes

- #247 M1 is a regression that the first fix caused: only one toast shows at a time, so the new target toast removed the Undo of Mark completed. The fix is opt-in (`keepUndo`), because a default change would break about 45 callers (implementer list in the fix commits).
- After the #247 panel, two work-path commits landed: the `tests/fake-dom.ts` alignment with #283 and the master merge. See the final-heads file for their checks.
- Since #274, the local production runtime is `vite preview` (`npm run start`), not `wrangler dev --config dist/server/wrangler.json`. Proofs ran on `vite preview --port 8857 --host 127.0.0.1`.
- A failed `git cherry-pick -q` (`-q` is not a cherry-pick flag) let the `||` branch remove the #85 TL+PM seat early. The record commit was still in the object store, so it was cherry-picked again. No loss.
- No real screen reader was used. Only Chromium was used. No YouTube Studio upload was done.
