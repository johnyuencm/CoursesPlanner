---
reviewed_head_shas: [0da02a45183cacd707ba44b7300664d46e2c7639, d58f7dea8573810b6cadde9454f1e8d4d2213aed, 688ba998cedef027923b5d215ad19112adaaf0c9]
---
# Final heads — pull-tickets run 2026-12-24 18:52 UTC

| PR | Panel reviewed | Final head | Change after the panel |
|----|----------------|------------|------------------------|
| SImpleFP#271 (#250) | `0da02a4`: TL+PM PASS-WITH-NITS, user_advocate PASS | `9435b80` | Review records and UA logs only. On `0da02a4`: tsc, lint, audit, build 0; `npm test` 851, 0 fail, 23 skipped. |
| CoursesPlanner (#328, this PR) | `d58f7de`: TL+PM and user_advocate PASS-WITH-NITS; RCA; fix round 1; `688ba99`: re-check PASS-WITH-NITS | this records commit | Review records, #321 notes and run records only. On `688ba99`: typecheck 0; `npm test` 613/613; `mutants.mjs` 31/31; #242 runner 10/10. |

Guard notes:
- SImpleFP#271: `review-commit-check.mjs --base 0da02a4` flags commits `7fdc079` and `9435b80`. They add the UA logs under `artifacts/issue-250/`, then move them to `artifacts/reviews/2026-12-24-250-ua-logs/`. The net diff after `0da02a4` is `artifacts/reviews/**` only.
- CoursesPlanner: `--base 688ba99` fails on the run records commits by design: the wiki pages, the journal entry, this file and the #321 notes. They change no code, test or proof.
