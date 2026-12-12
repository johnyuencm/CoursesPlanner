# Issue #141 verification: one name and one list for the plan checks

- Issue: #141. Source: `artifacts/architecture-126-map-tier-text.html` (C1 and C3) and user_advocate F2 in `docs/reviews/2026-11-20-126-user_advocate.md`.
- Base: master `7029015`. Branch: `claude/141-plan-check-name`.
- Date: 2026-12-12. Node 22.23.5, Linux cloud container, Chromium 158 through Playwright 1.63, wrangler 4.171.1.
- Role: implementer record. It is not an independent review.

## Cause

The planner named its checks in five ways (C1 evidence table). The Map-tier status card said "Plan checks prerequisites and term order only". That was false.

- `auditPlanCourses` raises five kinds of plan issue on every tier: prerequisite, corequisite, duplicate, unknown and credits.
- "Term order" is not a separate check. The prerequisite check needs an earlier term. The corequisite check needs the same or an earlier term.
- The claim was in `lib/requirements-v2.ts` (`MAP_TIER_CHECKS`), away from the checks that it named.
- The rail of an empty plan named four of the five kinds. It did not name "unknown".

## Change

```mermaid
flowchart LR
  K["lib/types.ts<br/>PlanIssue kind: 5 kinds"] -->|Record type| C["lib/validation.ts<br/>PLAN_CHECKS, PLAN_CHECK_LIST"]
  A["auditPlanCourses<br/>raises the 5 kinds"] -.->|unit test compares the kinds| C
  C --> H["Map heading"]
  C --> S["Map status card"]
  C --> M["Map page description"]
  C --> R["Rail of an empty plan<br/>both tiers"]
  C --> T["Chain toast<br/>both tiers, same text"]
```

- `PLAN_CHECKS` gives one name for each `PlanIssue` kind. Its type is `Record<PlanIssue["kind"], string>`. So a new kind fails the typecheck until it has a name.
- `PLAN_CHECK_LIST` joins the names in one sentence. It does not use `Intl.ListFormat`, so the server and the browser render the same text.
- `MAP_TIER_CHECKS` is gone.
- Each name tells what the check looks at. The list says "credit values", not "credits": the Map text must not seem to count credits against degree rules (C1).

| Place | Tier | Before | After |
|---|---|---|---|
| Status card, `components/planner-board.tsx` | Map | The model does not cover every catalog rule. Plan checks prerequisites and term order only. | The model does not cover every catalog rule. Plan checks: prerequisites, corequisites, duplicate courses, courses not in the catalog, and credit values. |
| Heading, `components/planner-board.tsx` | Map | Arrange semesters. The planner checks prerequisites and term order as you go. | Arrange semesters. The planner checks prerequisites, corequisites, duplicate courses, courses not in the catalog, and credit values as you go. |
| Page description, `app/[universityId]/[programId]/planner/page.tsx` | Map | Plan your (program) terms. The planner checks prerequisites and term order, and saves the plan only in your browser. | Plan your (program) terms. The planner saves the plan only in your browser. The planner checks prerequisites, corequisites, duplicate courses, courses not in the catalog, and credit values. (Sentence order from the fix round.) |
| Rail heading, empty plan | both | No prerequisite, corequisite, duplicate, or credit issues found. | No plan check issues found. |
| Rail line, empty plan | both | Modeled plan checks are clear. Offerings are still unverified. | Checked: prerequisites, corequisites, duplicate courses, courses not in the catalog, and credit values. Offerings are still unverified. |
| Chain toast, `components/app-provider.tsx` | both | ... for prerequisites and corequisites. | The same text. The two names come from `PLAN_CHECKS`. |

The Audit-tier heading, status cards, "Review audit" button and notes summary do not change. The fix round changes two Audit-tier texts: the page description order and the Plan validity card. See Fix round.

`GLOSSARY.md` is new. It is the optional item of the issue. It keeps "plan check" (every tier) apart from "degree audit" (Audit tier only), and it defines the two tiers.

## Acceptance

| Item | Evidence |
|---|---|
| The Map-tier status card lists every check the planner runs. | Page test (#141) and the live walk on 4 Map-tier programs. |
| The Audit tier keeps its meaning. | The #126 Audit test passes. The fix round changed one of its strings: the sentence order of the page description (N1). The live walk on MSCS Seattle shows the same heading, status card and page description. The rail now names all five checks on both tiers. |
| `npm test`, `npm run typecheck` and `npm run build` pass. | Checks table below. |

## Neighbor check

Each other place that names the checks. Search words: "plan check", "audit", "term order", "checks prerequisites", "prerequisites and".

| Place | Text | Verdict |
|---|---|---|
| `app/[universityId]/[programId]/planner/page.tsx:27`, about text, both tiers | "The planner checks each course against its prerequisites and corequisites in the catalog." | Keep. It is true and has no "only". It tells how one course is checked against the catalog. The issue does not name it. The full list there would show the list a fourth time on a Map page. |
| `components/program-summary.tsx:32`, degree rules, Map | "...so the planner checks prerequisites but gives no degree audit." | Keep. It is true. Its point is "no degree audit". |
| `app/page.tsx:51`, home intro | "The planner checks prerequisites. For a program marked Audit, it also checks the degree rules." | Keep. It is true and has no "only". |
| `components/program-picker.tsx:14-15, 61` | "plan checks" | Keep. It uses the one name. |
| `components/course-dialogs.tsx:87`, Add course dialog | "resolve the plan check warnings" (Map), "audit warnings" (Audit) | Keep. It uses the one name on the Map tier. |
| `components/planner-board.tsx`, button and notes | "Review plan checks", "What the plan checks cannot verify" (Map) | Keep. They use the one name. |
| `components/planner-board.tsx:325`, Plan validity card, both tiers | "Keep resolving catalog-based checks." | Fixed in the fix round (B1). See Fix round. |
| `README.md:49`, `docs/ia.md:67` | "plan checks" | Keep. They use the one name. |
| `docs/specs/2026-11-07-multi-college.md:81` | Story 27: "check prerequisites and term order" | Keep. It is a dated spec, not product text. |
| `tests/requirements-v2.test.ts:405` | Test name: "still checks prerequisites and term order" | Keep. The test puts a prerequisite in the wrong term order. The name tells what it tests. |

## Test seam

Two seams, as the issue and the #126 records name them.

1. The exports of `lib/validation.ts`, through `validatePlan` (`tests/validation.test.ts`). One plan raises each kind of plan issue. The test expects the keys of `PLAN_CHECKS` to be the kinds that the planner raises. It also expects the literal text of `PLAN_CHECK_LIST`.
   - It catches: a name for a check that the planner never raises, a kind with no name (the typecheck also catches it), and a change of the list text.
   - It misses: the rendered text.
2. The planner page render (`tests/planner-page.test.ts`, `plannerText`) for MSCS Seattle (Audit) and MSCS Boston (Map).
   - It catches: the rail of an empty plan on both tiers, the Map status card, heading and page description, and "term order" in any text on both tiers. The #126 test still checks the word "audit" in all Map text, so it also reads the new text.
   - It misses: text that shows only after a click or only in the browser. The toast has its own literal test (#126).

## TDD runs

| Step | Commit | Result |
|---|---|---|
| Red 1 | `b712276` | `tests/validation.test.ts` exit 1: "The requested module '../lib/validation' does not provide an export named 'PLAN_CHECKS'". |
| Green 1 | `1131cdb` | `tests/validation.test.ts`: 22 pass, 0 fail. Typecheck exit 0. |
| Red 2 | `2f89b1d` | `tests/planner-page.test.ts`: 16 pass, 1 fail: "Audit tier: the issue rail of an empty plan names every check". |
| Green 2 | `3733a88` | `tests/planner-page.test.ts` and `tests/validation.test.ts`: 39 pass, 0 fail. Typecheck exit 0. |
| Glossary | `f5ab6e3` | Docs only. |

## Mutation checks

The code was changed on purpose, then restored with `git checkout`. Each change fails the right check.

| Mutation | Typecheck | Unit test (#141) | Page test (#141) |
|---|---|---|---|
| M1: remove the `unknown` name from `PLAN_CHECKS` | fail, TS2741 | fail | fail (rail) |
| M2: status card back to "Plan checks prerequisites and term order only." | not run (text only) | pass | fail: "Map tier: no text names term order as a separate check" |
| M3: rail heading back to "No prerequisite, corequisite, duplicate, or credit issues found." | not run (text only) | pass | fail (rail) |
| M4: a sixth `PlanIssue` kind with no name | fail, TS2741 | not run | not run |
| M5: a sixth kind with a name, but no check raises it | pass | fail | fail (rail lists six names) |

M5 shows why the unit test is necessary: the typecheck alone passes.

## Checks

| Check | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm test` | exit 0, 421 pass, 0 fail. The base `7029015` has 419 pass, 0 fail. The 2 new tests are the difference. |
| `npm run build` | exit 0, "Prerendered 387 routes (2 skipped)." |
| Lint | The repo has no lint script. GitHub Actions does not run for this org, so the checks ran locally. |

The build writes `dist/`, `.vinext/`, `.next/` and `.wrangler/`. All four are in `.gitignore`. No build output is committed.

## Live walk (production runtime)

Method: `npm run build`, then `wrangler dev` on `127.0.0.1:3141` (local, no deploy). Port 3141 kept clear of a sibling worktree on port 3000. Chromium through Playwright loaded the planner of each of the 5 published programs at 1280x900 and 390x844 (10 loads). The walk aborted each request to a host other than `127.0.0.1`. There were 0 such requests. It waited for the rail heading, which shows after the catalog loads. Script: `docs/reviews/2026-12-12-issue141-live-walk.cjs`.

| Program | Tier | Heading | Status card | Rail, empty plan | Page description | "term order" | Console errors and warnings |
|---|---|---|---|---|---|---|---|
| MSCS Seattle | Audit | Unchanged | "Requirement groups met 0 / 3", unchanged | New text | Unchanged (163 characters) | none | none |
| MSCS Boston | Map | New text | New text | New text | New text (216 characters) | none | none |
| MSCS Align | Map | New text | New text | New text | New text (222 characters) | none | none |
| Cybersecurity | Map | New text | New text | New text | New text (211 characters) | none | none |
| Data Science (Portland) | Map | New text | New text | New text | New text (212 characters) | none | none |

All 10 loads answered 200. No page scrolled sideways at 390 px. On the Map tier, `main` has "audit" in two sentences only: "No degree audit" and "...gives no degree audit."

## Not changed on purpose

- The renames of `auditPlanCourses`, `PlanCourseAudit`, `AuditPanel` and the `audit-*` CSS classes (C3). They change no behavior and touch about six files. `GLOSSARY.md` now records the two terms for that later change.
- The rail labels (`CS 2100: prerequisite`, `ZZ 9999: unknown`, `CS 5001: credits`). They show the kind ids, not the check names. A change there is a separate copy decision.
- The neighbor texts in the table above.
- The catalog load code and the live regions (the `!catalog` branch, the toast in `components/app-shell.tsx`). Issue #153 changes them in another branch.

## Risk

1. Merge conflict with `claude/153-board-loaded-live` (tip `8f356b1`). `git merge-tree` reports a conflict in `components/planner-board.tsx` only. #153 adds `{loadedStatus}` on the line after the main `PageHeading`. This branch changes that `PageHeading` line. To resolve, keep the `PageHeading` line of this branch, then the `{loadedStatus}` line of #153. A trial merge with that resolution passed: typecheck exit 0, `npm test` exit 0 with 422 pass and 0 fail. The trial merge was then aborted. The #153 test and proof script assert no text that this branch changes. The fix round repeated the trial merge and also ran the build. See Fix round.
2. Fixed in the fix round (B1). The Plan validity card said "Keep resolving catalog-based checks." in each state that was not satisfied. On the Map tier, it said it also with 0 issues. Now the text follows the plan state.
3. Fixed in the fix round (N1). The page description is 171 to 230 characters, and a search result can cut it after about 160 characters. The browser-only sentence now comes first and ends by character 120.
4. The Map-tier heading is longer (142 characters). The live walk shows no sideways scroll at 390 px, but the heading wraps to more lines on a phone.
5. The list is new product copy. A reviewer can want other words, for example "unknown course codes" for "courses not in the catalog". Change the words in `PLAN_CHECKS` only. The tests hold the literal text, so they show each change.

## Not checked

- A screen reader pass.
- The rail with issues in the browser. The page test renders it with all 5 kinds, and its text did not change.
- The chain toast in the browser. Its text did not change, and the #126 literal test passes.
- A live walk of the merged tree with #153. The fix round ran its typecheck, tests and build.

## Fix round

- Trigger: the TL+PM review at `3a8f5c7` gave FAIL (`docs/reviews/2026-12-12-issue141-tech_lead-project_manager.md`). It names blocker B1 and note N1.
- Note N2 (heading length) stays as it is, as the coordinator asked. The TL+PM record is not changed.
- Start: `0d72aa8`. Code head: `07d0810`. `5669953` changes only the walk script.

| Step | Commit | Result (`tests/planner-page.test.ts`) |
|---|---|---|
| B1 red | `a5b436f` | exit 1, 16 pass, 2 fail: 4 of 5 card states show "Keep resolving catalog-based checks.", and "Audit tier: no text names "catalog-based checks"". |
| B1 green | `ef4c0b3` | exit 0, 18 pass, 0 fail. |
| N1 red | `9edba1d` | exit 1, 16 pass, 3 fail: the #126 Audit literal, the #141 Map literal, and the 160-character test (all 5 programs). |
| N1 green | `07d0810` | exit 0, 19 pass, 0 fail. |
| Walk script | `5669953` | Docs only. The walk prints the Plan validity card and flags "catalog-based checks". |

### B1: Plan validity card

Before, each state that was not satisfied showed "Keep resolving catalog-based checks.". A Map-tier plan is never satisfied, so the card showed it also with 0 issues. Now the text follows the plan state:

```mermaid
flowchart TD
  S{"satisfied?"} -->|yes| A["Modeled requirements are satisfied.<br/>(not changed)"]
  S -->|no| I{"1 or more issues?"}
  I -->|yes, both tiers| B["Resolve the plan check issues."]
  I -->|no| T{"tier"}
  T -->|Map| C["No plan check issues found."]
  T -->|Audit| D["No plan check issues found.<br/>Some degree requirements are still open."]
```

The Audit text is true. `validatePlanV2` sets `satisfied` to `tier === "audit" && root.satisfied && !hasBlockingIssue(issues)`. With 0 issues on the Audit tier, "not satisfied" means `root.satisfied` is false, so a degree requirement group is not met.

The new test renders the board (`loadedBoard`) in 5 states with real plans, not a forced `satisfied` value. The states are: all Seattle degree rules completed (satisfied), an empty plan, and `PLAN_WITH_ISSUES` (5 issues), on MSCS Seattle and MSCS Boston.

### N1: page description

| Tier | Before | After | Browser-only sentence ends at character |
|---|---|---|---|
| Audit (Seattle) | Plan your (program) terms. The planner checks prerequisites and degree rules, and saves the plan only in your browser. | Plan your (program) terms. The planner saves the plan only in your browser. The planner checks prerequisites and degree rules. | 163 before, 120 after |
| Map (4 programs) | ... The planner checks (list), and saves the plan only in your browser. | ... The planner saves the plan only in your browser. The planner checks (list). | 211-222 before, 105-116 after |

The descriptions are now 171 to 230 characters, 8 more than before. The cut at about 160 characters now drops part of the check list, not the browser-only fact. The new test reads `generateMetadata` for each program of `programParams()` (5 programs).

### Mutation checks

| Mutation | Result |
|---|---|
| M6: the tier test inverted (the Audit text shows on the Map tier) | The card test fails. |
| M7: the "1 or more issues" branch removed | The card test fails. |

### Checks

| Check | At `07d0810` | Trial merge with #153 tip `8f356b1` |
|---|---|---|
| `npm run typecheck` | exit 0 | exit 0 |
| `npm test` | exit 0, 423 pass, 0 fail (421 at `3a8f5c7`, plus 2 new tests) | exit 0, 424 pass, 0 fail |
| `npm run build` | exit 0, "Prerendered 387 routes (2 skipped)." | exit 0, "Prerendered 387 routes (2 skipped)." |

- Prerendered HTML: the Seattle and Boston planner pages have the new description. The card shows after the catalog loads, so it is not in the prerendered HTML.
- Trial merge: `git merge --no-commit --no-ff` of `8f356b1`. One conflict, in `components/planner-board.tsx` at the main `PageHeading` line, as in round 1. The B1 line merged with no conflict. Resolution: the `PageHeading` line of this branch, then the `{loadedStatus}` line of #153. #153 changed nothing else on that line (compared with the merge base). The merged build has both "Resolve the plan check issues" and "Course map loaded.". Then `git merge --abort`.
- After each build, `dist/` and `.vinext/` were deleted.

### Live walk (production runtime)

The same method and script as in round 1: `wrangler dev` on `127.0.0.1:3141`, 5 programs at 1280x900 and 390x844, at `07d0810`.

| Program | Tier | Plan validity card, empty plan | Description length |
|---|---|---|---|
| MSCS Seattle | Audit | No blocking issues No plan check issues found. Some degree requirements are still open. | 171 |
| MSCS Boston | Map | No blocking issues No plan check issues found. | 224 |
| MSCS Align | Map | No blocking issues No plan check issues found. | 230 |
| Cybersecurity | Map | No blocking issues No plan check issues found. | 219 |
| Data Science (Portland) | Map | No blocking issues No plan check issues found. | 220 |

All 10 loads answered 200. No page shows "catalog-based checks" or "term order". There were 0 console errors or warnings, 0 requests to other hosts, and no sideways scroll at 390 px.

Not checked in the fix round: the satisfied and "issues" card states in the browser (the page test renders them), and a live walk of the merged tree.
