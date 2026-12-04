# work-lite 2026-12-04: #160 a plan issue says its reason one time, with a flat rule

- **Goal:** fix johnyuencm/CoursesPlanner#160. A plan issue for an unverified requirement said its reason two times. A Map-tier nested rule (CY 5200) was about 700 characters of `((((… OR …)`.
- **Root cause:** a plan issue joined the rule label and all reasons, and the first reason repeats the label. Labels used the raw nested rule, not the flat one from `simplifyRequirement`.
- **Shipped:** branch `fix/160-plan-issue-text`, stacked on PR #161 (`fa449d5`).
  - `lib/validation.ts`: `getEligibility` and `auditPlanCourses` flatten each rule. An issue is "<headline>: <label>." plus the reasons after the first. An unmet OR adds no reasons for its alternatives. An unmet AND names its unmet parts only when another part is met.
  - `lib/requirement-logic.ts:51`: an empty OR stays an empty OR, so it fails closed (TL L1).
  - `components/course-graph.tsx`: the graph "catalog rule:" label uses the same flat label (PM M2).
  - Tests in `tests/validation.test.ts` and `tests/roadmaps-selector.test.ts`, including a corequisite flatten test that kills two mutations (TL L2).
- **Verify:** `npm test` 0 (379 pass; base 373); `npm run typecheck` 0; `npm run build` 0. Scan of 5 catalogs: plan-issue repeats 0 (base 48/49/59/18/44); "((((" 0; longest issue DADS 7305 4075 to 402, CY 5200 1028 to 209, EECE 2150 5022 to 662. Eligibility: 0 differences over 11438 scenarios (base vs head, status, missing and audit set).
- **Review:** TL r1 PASS and PM r1 PASS at `850148a`. The fix round answered TL L1, TL L2 and PM M2. UA r1 PASS at `281008f`, with a live walk at 390 and 1280 px.
  - Records: `docs/reviews/2026-12-04-issue160-{tech_lead,project_manager,user_advocate}.md`.
- **Architecture:** one candidate, done: plan issues, the drawer, the Add-course dialog, path "why" texts and the graph label all use one flat label. No other candidate in this diff.
- **Leftovers:** #165 (parser leftover "with a minimum grade of D-"; it also removes UA L1 for EECE 2150). #166 (UA L2 to L4, older: graph "not in this catalog", plan card vs issue rail words, 13 repeated View buttons). PM L3: the `components/course-dialogs.tsx:87` fallback cannot be reached; left as is.
