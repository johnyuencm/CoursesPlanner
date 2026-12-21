---
reviewed_head_shas: [aeb63aa1f1b9c09d6784b8745b1bd4a3be1669e0, 623d9b4ee47e41fe5f44851203ea87191dcc4a32, e12125aace652f5ee3b9409189c741f3256ba18b, a106468b11fa24d5c9ba726b61d6892c70d847ab, 71da96d58ee1235d18e359b841180c083da870a9]
---
# Final heads — pull-tickets run 2026-12-20 21:52 UTC

| PR | Panel reviewed | Final head | Change after the panel |
|----|----------------|------------|------------------------|
| CoursesPlanner (#247, this PR) | `aeb63aa`: combined tech_lead and project_manager seat, PASS-WITH-NITS; fix `623d9b4` (L2); `623d9b4`: user_advocate, FAIL (M1); fix round `4d3bfc3..e12125a`; `e12125a`: user_advocate re-check with a shared-code tech_lead check, PASS-WITH-NITS, M1 closed | this records commit | (1) Re-check record. (2) `tests/fake-dom.ts` copied byte for byte from PR #283, so both PRs merge clean (parameter name and comment only). (3) Merge of `origin/master` `7522629` (it holds #282, #283, #271, #274), so the wiki lines merge clean. On the merge: `npm ci` 0, `npm test` 478/478, typecheck 0, build 0; live proofs on `vite preview` #247 52/0, #243 345/0, #255 56/0. (4) Run records. |
| johnyc-infra#100 (#85) | `a106468`: combined seat, PASS-WITH-NITS; fix `d9d4da1..71da96d` (L1); `71da96d`: user_advocate, PASS-WITH-NITS | `0e9b058` | UA record only. |

`review-commit-check.mjs --base e12125a --head a85bfce` gives ok on this PR. It fails on the later commits (2) and (3) by design: they touch work paths after the panel. Their checks are in the table. `review-commit-check.mjs --base 71da96d` gives ok on johnyc-infra#100.
