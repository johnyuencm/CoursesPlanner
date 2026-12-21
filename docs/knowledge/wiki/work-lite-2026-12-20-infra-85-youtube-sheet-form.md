# work-lite 2026-12-20: johnyc-infra#85 one header form and one title per line in the YouTube sheets

- **Goal:** fix johnyuencm/johnyc-infra#85 (the #83 UA follow-ups). The four `blog/video/reels/scripts/*-youtube.md` sheets used three header forms. One sheet put two titles on one line with " / ".
- **Shipped:** johnyc-infra PR #100. All 4 sheets use `File:`, `Upload:`, `Made for kids:`, `Altered content:`, `Cover options:`, then `## Title` (one line), `## Other titles` (one per line), `## Description` (unchanged). `blog/test/youtube-sheets.test.mjs` enforces it.
- **Verify:** `cd blog && npm test` 102 tests, 100 pass, 0 fail, 2 todo (older). Descriptions byte-identical. TL+PM mutants: 17; 3 gaps closed in `71da96d`.
- **Review:** TL+PM PASS-WITH-NITS at `a106468`, UA PASS-WITH-NITS at `71da96d`.
- **Follow-ups:** johnyc-infra#98 (owner answers, reserve File path), #99 (rendered line breaks, test messages, Upload state), johnyuencm/harness#437 (skill template).
- This record lives in CoursesPlanner because the run records go in the last PR of the run.
