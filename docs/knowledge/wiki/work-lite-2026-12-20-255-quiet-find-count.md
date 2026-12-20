# work-lite 2026-12-20: #255 Explore find count and selector status speak only when they should

- **Goal:** fix johnyuencm/CoursesPlanner#255. The find count spoke on each key. The roadmap selector status spoke "Loading universities…" at page load.
- **Shipped:** branch `claude/255-quiet-find-count` (this PR).
  - `components/course-graph.tsx`: the visible count is the same. The spoken text waits until the search text is unchanged for 500 ms. A zero result says "No match in N courses". Enter, arrows and Previous/Next speak the new position at once.
  - `components/ui.tsx`: `QuietStatus` and the new hook `useQuietStatus` (review C2). Error text skips the quiet-at-mount rule, so a load error at page load speaks.
  - `components/roadmap-selector.tsx`: the status line has no live role. A `role=status` child holds the spoken text and is the retry focus target (#220).
- **Verify:** `npm test` 470/470 (base 465). Typecheck 0. Build 0. #255 proof 56/0 (old code: 4 FAIL). #220 130/0. #236 32/0 (edited to accept the new layout). Mutants M1–M10 caught.
- **Review:** TL+PM PASS-WITH-NITS at `dc8c098` (fix round: Enter speaks at once; remount comment). UA PASS-WITH-NITS at `d96bc4e`, with M1 (a silent load error) fixed in `e09ff84`. UA re-check PASS-WITH-NITS at `2f71fde`.
- **Follow-ups:** #278 (stale #156 proof), #279 (one message per step, wording, Escape focus).
