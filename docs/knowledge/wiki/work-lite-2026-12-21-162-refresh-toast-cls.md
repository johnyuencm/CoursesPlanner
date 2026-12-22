# work-lite 2026-12-21: #162 catalog refresh result as a toast, and load CLS near 0

- **Goal:** fix johnyuencm/CoursesPlanner#162. The refresh banner hid under the top bar. Load layout shift was above 0.1.
- **Shipped:** branch `claude/162-refresh-banner-cls` (this PR).
  - `components/app-provider.tsx`: the refresh result uses the shared `announce` toast. A failure is a warning with **Try again** in the `role="alert"` region. **Try again** ignores presses while its refresh runs. Under a live Undo, the result merges with `keepUndo` (#286); a merged failure takes the warning tone and says "Use Refresh catalog in the Local plan menu to try again.".
  - `components/app-shell.tsx`: focus stays on the same toast button when the toast changes region. Dismiss takes focus only when focus is lost.
  - Explore: `FocusedCourseGraph` (dynamic, `ssr: false`) reads `?focus=`, so the server HTML has the h1.
  - `app/globals.css`: a quiet loading box (100vh on Courses, Explore and Paths; fixed heights on Overview, a `shortcut:`), hidden under `@media (scripting: none)`. `.overview-stack { overflow-anchor: none; }`.
  - `docs/reviews/2026-12-21-issue162-live-proof.cjs` and its logs. `docs/reviews/2026-12-02-issue149-browser-proof.cjs` now checks the toast.
- **Verify:** `npm test` 491/491, typecheck 0, build 0. Live proofs: #162 96/0 (base 30/58), #149 34/0, #243 345/0, #255 56/0, #247 52/0. CLS: Overview 0 or 0.0031 at 5 sizes (base 0.06–0.56); a 23-size sweep has no size worse than base (max 0.0185 at 600x2400). Mutants: 26 node mutants caught; each browser mutant fails only its intended check.
- **Review:** PM and TL PASS-WITH-NITS at `78f0629`. TL re-check PASS and UA PASS-WITH-NITS at `5766394`. UA re-check PASS at `33309f8`.
- **Follow-ups:** #290 (`keepUndo` merges into any action toast), #291 (Escape and Dismiss focus).
