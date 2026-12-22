---
reviewed_head_shas: [576639455b53bb98ac47c30ab6b3d0d56f01a941, 33309f89380b307d6bb5d34805614b0e1a41d1c5, 876d309ca129c5159d3cfa28cc2e3eac997ad64c, 23358e644ed96ba45c675e1b1542ca69e565e672, bb8dd242c7029fee778f0aa73da6a00a32b04eb9]
---
# Final heads — pull-tickets run 2026-12-21 21:52 UTC

| PR | Panel reviewed | Final head | Change after the panel |
|----|----------------|------------|------------------------|
| CoursesPlanner (#162, this PR) | `78f0629`: PM and TL, PASS-WITH-NITS; fix round 2 and merge of `master` `34d6a6e`; `5766394`: tech_lead re-check PASS, user_advocate PASS-WITH-NITS; fix round 3; `33309f8`: user_advocate re-check PASS | this records commit | Review records and run records only. On `33309f8`: `npm test` 491/491, typecheck 0, build 0; live proofs on `vite preview`: #162 96/0 (base `34d6a6e` 30/58), #149 34/0, #243 345/0, #255 56/0, #247 52/0. |
| SImpleFP#212 (#206) | `876d309`: TL+PM PASS-WITH-NITS; `23358e6`: user_advocate PASS-WITH-NITS; `bb8dd24`: user_advocate re-check PASS | `798024c` | Review record only (`review-commit-check.mjs --base bb8dd24`: ok, 1 commit, review paths only). On `bb8dd24`: `npm test` 717/717, lint 0, tsc 0, `audit:next` 0. |

`review-commit-check.mjs --base 33309f8 --head ddf18fc` gives ok on this PR: 1 commit, review paths only. It fails on the next commit (`35f8664`, the run records) by design: that commit adds the journal entries and the wiki pages for rounds AC and AD. It changes no code, test or proof. `git merge-tree --write-tree` against `master` `34d6a6e` and against the open PRs #157, #167, #171, #176 and #193 gives no conflict.
