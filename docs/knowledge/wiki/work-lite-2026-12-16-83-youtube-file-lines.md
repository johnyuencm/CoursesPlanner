# work-lite 2026-12-16: johnyc-infra#83 YouTube sheets keep the chapter rules

- **Goal:** fix the red blog test on johnyuencm/johnyc-infra PR #80 (`feat/video-pairs`). Three sheets used `File —`, and two had no length, so the last chapter went unchecked.
- **Shipped:** on PR #80. `0ade9c6`: `File:` lines with 6:42, 4:27, 2:48 (from `artifacts/video-pairs/reserve-story-run.md`). `2409d45`: the Martian Reserve sheet says What Backs Mars supersedes it for issue 81; File lines give `video/out/`.
- **Verify:** sheet test 1 fail at base, 0 fail at head. Blog `npm test` 90 pass, 0 fail, 2 todo.
- **Review:** TL+PM PASS-WITH-NITS at `0ade9c6` (PR #80 body named later commits: done). UA PASS-WITH-NITS at `d5df3be` (medium: which cut is current: fixed).
  - Records: `docs/reviews/2026-12-16-issue83-*.md` on `feat/video-pairs`.
- **Leftovers:** johnyc-infra#85 (one header form, one title per line).
