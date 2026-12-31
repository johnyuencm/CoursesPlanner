# work-lite 2026-12-30: #330 unverified and placeholder follow-ups

- **Goal:** settle the 33 low items of johnyuencm/CoursesPlanner#330. They come from the review panels of PR #326, #332, #335 and #337. Done when each item is fixed or closed with a written reason, and a test pins each changed text.
- **Shipped:** branch `claude/330-unverified-placeholder-lows` from `dff6587`. Code head `561dea9` after 2 fix rounds.
  - The message rules are in one place, `lib/validation.ts` (`ruleSeverity`). Each surface calls the same helper.
  - New: `lib/placeholder-course.ts`, and the `Placeholder course` entry in `GLOSSARY.md`.
  - Also changed: `lib/catalog-view.ts`, `lib/plan.ts`, `components/planner-board.tsx`, `components/course-dialogs.tsx`, `components/target-path.tsx`, `components/app-provider.tsx`, `components/courses-explorer.tsx`, `app/globals.css`.
- **Verify at `561dea9`:** typecheck 0, `npm test` 651/651, build 0, mutants 9/9, live check 60/60 three times (Chromium, vite preview on workerd).
- **Records:** `artifacts/reviews/2026-12-30-work-lite-330-unverified-placeholder.md` and the panel records next to it.

| Result | Items |
|---|---|
| Fixed in the code | 20 items: 1-6, 9-12, 14-18, TP337-2, 844x390, UA337-1 to UA337-3 |
| Fixed with a test only | 5 items: 7 (TL326-1, TL326-2), TP335-1, TP335-2, TP337-1 |
| Already fixed on master | UA335-2 (`5be66d1`) |
| Closed with a reason | TL326-6 (R1), TP335-3 (R3), TP335-4 (R4), UA335-1 (R5), UA335-3 (kept Tab order), TP337-3 (R6) |
| Moved to an owner issue | 13, to #384 |

Panel: TL+PM PASS-WITH-NITS at `0c61097`, user_advocate PASS-WITH-NITS at `eb12445`, user_advocate re-check PASS-WITH-NITS at `561dea9`. New follow-up issues: #385, #386, #387, #388.

```mermaid
flowchart LR
  I["#330: 33 low items"] --> C["0c61097"]
  C --> T["TL+PM: PASS-WITH-NITS"]
  T --> F1["Fix round 1: eb12445"]
  F1 --> U["user_advocate: PASS-WITH-NITS"]
  U --> F2["Fix round 2: 561dea9"]
  F2 --> R["re-check: PASS-WITH-NITS"]
  R --> P["PR, no merge"]
  F1 --> O["Item 13 to owner issue #384"]
  R --> N["Follow-ups #385 to #388"]
```
