# Pull-tickets run 2026-12-21 18:52 UTC

Routine `pull-tickets (all repos)`, round AC. Harness source `johnyuencm/harness` at `a0eecdaa` (private clone, `origin/HEAD`). Limit 2 tickets. No carry-over: johnyc-infra#100 had merged, and CoursesPlanner#286 was open with a clean merge state. The boot hook gave no FAILED repo. Postgres 16 started for TravelBuddy-Pro.

| Rank | Repo | Ticket | Score | Result | PR |
|------|------|--------|-------|--------|----|
| 1 | TravelBuddy-Pro | #666 [security] Update next to 16.5.3 | 210 (security, fix-pr: PR #669 had a conflict with main, assigned) | Full panel: PM and TL PASS-WITH-NITS at `b6af57d`, UA PASS-WITH-NITS at `f19f1a1` | TravelBuddy-Pro#669 (head `a16cb44`) |
| 2 | CoursesPlanner | #162 Catalog refresh banner hides under the top bar; load CLS above 0.1 | 90 (ready-for-agent, bug; tie with TravelBuddy-Pro#751, lower number wins) | Not finished in this round. Round AD (21:52) finished it as its carry-over item. | this PR |

Claims: TravelBuddy-Pro#666 comment 7923113948, CoursesPlanner#162 comment 7923113651.

```mermaid
flowchart LR
  A[#669 conflict] -->|merge main 24e63891| B[next 16.5.3 + happy-dom stopgap]
  B -->|PM, TL PASS-WITH-NITS| C[review records]
  C -->|UA PASS-WITH-NITS| D[#669 head a16cb44]
  D -.-> E[#822, #823]
  F[#162 at 7522629] -->|implementer| G[78f0629]
  G -->|PM, TL PASS-WITH-NITS| H[fix round: round AD]
```

## TravelBuddy-Pro#669 (issue #666)

- Commits on the PR branch: merge of `origin/main` `24e63891`, `next` and `eslint-config-next` `^16.5.3` (lockfile through `npx -y npm@11.21.3 ... --package-lock-only`), `fastq` back to 1.20.3, the `happy-dom` `"dev": true` stopgap (#682), artifacts, journal.
- Verify: `npm ci` 0, lint, format and typecheck 0, `npm test` 258 files, 5135 pass, 1 skip. First-run build 0, `cf:build` 0, dry-run size 15244 KiB. `npm audit --omit=dev`: 8 to 6 packages, 7 `next` advisories gone.
- The PR body has the numbered deploy steps (UA-M1). There are no Cloudflare credentials in this session, so no deploy. #666 stays open for the human `cf:deploy` and the smoke test.
- Order change: #669 goes before #682 (comment on #714, 7924055268). Stopgap on the #682 undo list (comment 7924054919).

## New issues

- TravelBuddy-Pro#822: signed-out protected pages answer 200 with a streamed redirect, not 307 (UA-L2).
- TravelBuddy-Pro#823: quick add with no rate to the home currency hides all balances; the "session ended" alert has no sign-in link.

## Skipped candidates

- TravelBuddy-Pro#786: needs a human Cloudflare deploy. #714 part 3: waits for #669 and #682. #751: lost the tie.
- OpenApps#187: its head is already on main; workspace#13 covers it.
- CoursesPlanner#249 (design), #242 (dated 2027-01-05).
- CoursesPlanner#278, #229, #279–#285, harness#427, SImpleFP#204, #206, zscore#1: limit 2.
- Past-commit review PRs: CI is blocked by billing; not taken (limit 2).
- GitHub Projects: no REST form (GraphQL blocked).

## Notes

- Nothing was merged in this run. The merge routine owns merges.
