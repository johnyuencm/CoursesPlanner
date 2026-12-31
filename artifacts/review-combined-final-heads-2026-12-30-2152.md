---
reviewed_head_shas: [0c61097c013fcd34b3d0dd29196756bf85c9389e, eb1244568972c41d107ee932dd7cbe4341ea648f, 561dea9281624944a599f36de306e155ab95e6bf]
---
# Final heads — pull-tickets run 2026-12-30 21:52 UTC

| PR | Panel reviewed | Final head | Change after the panel |
|----|----------------|------------|------------------------|
| CoursesPlanner (#330, this PR) | `0c61097`: TL+PM PASS-WITH-NITS; `eb12445`: user_advocate PASS-WITH-NITS; `561dea9`: re-check PASS-WITH-NITS | this records commit | Review records, logs and run records only. On `561dea9`: typecheck 0; `npm test` 651/651; build 0; mutants 9/9; live check 60/60 three times. |

Guard notes:
- `review-commit-check.mjs --base 561dea9` passes on the review record commits (`d00e9f9`, `7f6d5d9`).
- It fails on the run records commit by design: the wiki page, the wiki index and log, the journal entry and this file. They change no code, test or proof.
