# Pull-tickets run 2026-12-16 21:52 UTC

Routine `pull-tickets (all repos)`, round W. Harness source `johnyuencm/harness` at `ca894659` (private clone, `origin/HEAD`). Limit 2 tickets. Round V PRs (johnyc-infra#80, CoursesPlanner#254) merged before this run, so there was no carry-over. The boot hook gave no FAILED repo. Base: CoursesPlanner `master` at `7589da5`.

| Rank | Repo | Ticket | Score | Result | PR |
|------|------|--------|-------|--------|----|
| 1 | CoursesPlanner | #236 Roadmap selector: a retry that fails again looks like nothing happened | 110 (ready-for-agent, bug, small) | TL+PM PASS-WITH-NITS, fix round `ee313b2`, UA PASS-WITH-NITS | #259 |
| 2 | CoursesPlanner | #246 Course card footers wrap to 3 rows at 1181–1379 px | 110 (ready-for-agent, bug, small) | TL+PM PASS-WITH-NITS, fix round `003fb73`, UA PASS-WITH-NITS | this PR |

Claims: CoursesPlanner#236 comment 7787006798, CoursesPlanner#246 comment 7787007525. Round V: johnyc-infra#83 closed with comment 7787002754.

```mermaid
flowchart LR
  A[#236 at 5140512] -->|TL+PM PASS-WITH-NITS| B[fix ee313b2: L1 L3 L5]
  B -->|UA PASS-WITH-NITS| C[PR #259]
  C -.-> D[#258]
  E[#246 at f61e579] -->|TL+PM PASS-WITH-NITS| F[fix 003fb73: findings 2 3]
  F -->|UA PASS-WITH-NITS| G[this PR]
  E -.-> H[#256]
  F -.-> I[#257]
```

## Merge note

- #259 changes `components/roadmap-selector.tsx`, `tests/roadmap-retry-focus.test.ts` and review files. This PR changes `app/globals.css`, `tests/course-grid.test.ts`, review files and the run records. The two PRs share no file.
- `git merge-tree` of each PR with `master` (`7589da5`), with each other, and with open PRs #157, #167, #171, #176 and #193: no conflict.
- Merge in any order. After the merge, run `npm test` (463 + 1 = 464 expected with both: #259 adds 5, this PR adds 1 to base 458).

## New issues

- CoursesPlanner#256: the explore toolbar and grid are 7.1 px wider than `.page-main` at 1181 px (DejaVu Sans, 17 px scrollbar). Also on base.
- CoursesPlanner#257: card footers wrap to 3 rows at 1380–1599 px with a 20 px browser default font (#246 TL+PM finding 1; base is worse).
- CoursesPlanner#258: "Still unable" can be false for a university that fails for the first time after a list retry (#236 UA U3, with notes U1 and U2).

## Skipped candidates

- harness#386 and #389 (PR #383): another session is active on that branch (update at 21:03 UTC), and an owner decision is pending.
- TravelBuddy-Pro#751: paused ("Implementation remains paused until resumed").
- CoursesPlanner#249: needs a design decision.
- CoursesPlanner#247, #162, #214, #253, #255, johnyc-infra#85: lower scores.
- CoursesPlanner#242: dated recheck on 2027-01-05.
- GitHub Projects: no REST form (GraphQL blocked).
- Default-branch CI: not checked (Actions blocked by billing). Local runs: typecheck, test, build and the live proofs.

## Notes

- Records were written only after the last review record (`3d8940a`). Check the seat range with `review-commit-check.mjs --head 3d8940a`.
- #236: the retry flag names the load it was for (`list universities`, `list programs`, `programs`, `roadmap`). Back keeps the flag (TL+PM L2): no user impact today, as each select change clears it. L4 (status after a parent error) cannot happen with the current parent.
- #236 UA U4: CLS 0.245 on the explore page is older than #236. #162 covers it.
- #246 UA lows, record only: the 3 stat boxes still wrap to 2 rows at 1181 px (fit from 1240 px; base worse; outside the issue). The 1379 → 1380 px step reflows cards from 355 to 233 px wide.
- A container restart in this run kept the worktrees. The #246 implementer's wrangler server was lost after its proofs had finished.
- Playwright for the live proofs: `NODE_PATH=/usr/local/lib/node_modules_global` or `/opt/node22/lib/node_modules`; `npm root -g` did not hold it.
- No real screen reader, Firefox or Safari was used.
