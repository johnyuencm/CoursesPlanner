---
reviewed_head_sha: 81584d1ff6858dde16838ede822d8f599dbb3b24
---

# Issue #141 review: user_advocate

- Issue: #141 "Planner: one name for the plan checks; "term order only" undercounts them".
- Head: `81584d1`. Base: `origin/master` `7029015`.
- Review copy: detached worktree `.worktrees/seat141`. No product file was changed.
- Earlier seat: TL+PM gave FAIL at `3a8f5c7` (B1, N1-N3). The fix round is `a5b436f..81584d1`.
- Role: independent review of the student job. I checked the claims myself.

## Verdict

**PASS-WITH-NITS.** B1 and N1 are closed. The fix adds no false text. The nits are copy choices. None of them stops a student.

```mermaid
flowchart LR
  P["Planner page"] --> H["Heading (Map): The planner checks 5 checks as you go."]
  P --> S["Status card (Map): Plan checks: 5 checks."]
  P --> V{"Plan validity"}
  V -->|"0 issues, Map"| V1["No plan check issues found."]
  V -->|"0 issues, Audit"| V2["... Some degree requirements are still open. (N-a)"]
  V -->|"1 or more issues"| V3["Resolve the plan check issues."]
  P --> R1["Rail, empty: Checked: 5 checks. Offerings are still unverified."]
  P --> R2["Rail, issues: ZZ 9999: unknown (kind id, N-b)"]
```

## Commands and results

| Command | Result |
|---|---|
| `npm test` | 423 tests, 423 pass, 0 fail, 0 skipped. |
| `npx tsc --noEmit` (`npm run typecheck`) | exit 0. |
| `npm run build` (2 times) | exit 0, "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json --port 3157 --ip 127.0.0.1` | Local only, no deploy. Port 3157, so 3141 and 3000 stay free. Stopped by PID after each walk. 0 processes left on port 3157. |
| Cleanup | `dist/` and `.vinext/` deleted. `git status --short` shows only the `node_modules` symlink. |

## Live walk (production runtime)

- Script: own Playwright script (session scratchpad, not committed). It is the repo walk script plus a second state.
- States: an empty plan, and a plan with `ZZ 9999` planned 2 times (one `unknown` and one `duplicate` issue). The plan goes in through `localStorage` key `coursesplanner:v2:<catalog key>:plan`.
- Programs: the 5 published programs. Widths: 1280x900 and 390x844. Total 20 loads.
- The walk aborted each request to a host other than `127.0.0.1`. There were 0 such requests.

| Program | Tier | Plan validity, empty | Plan validity, 2 issues | Heading lines at 1280 / 390 | Description length |
|---|---|---|---|---|---|
| MSCS Seattle | Audit | No blocking issues. No plan check issues found. Some degree requirements are still open. | 2 issues. Resolve the plan check issues. | 2 / 2 | 171 |
| MSCS Boston | Map | No blocking issues. No plan check issues found. | 2 issues. Resolve the plan check issues. | 3 / 4 | 224 |
| MSCS Align | Map | Same as Boston | Same as Boston | 3 / 4 | 230 |
| Cybersecurity | Map | Same as Boston | Same as Boston | 3 / 4 | 219 |
| Data Science (Portland) | Map | Same as Boston | Same as Boston | 3 / 4 | 220 |

On all 20 loads:

- HTTP status 200.
- Rail heading, empty plan: "No plan check issues found." With issues: "Plan checks that need attention."
- Rail line, empty plan: "Checked: prerequisites, corequisites, duplicate courses, courses not in the catalog, and credit values. Offerings are still unverified."
- Rail labels with issues: "ZZ 9999: unknown", "ZZ 9999: duplicate".
- "term order" in the page text: none. "catalog-based" in the page text: none.
- Console errors, warnings and page errors: 0.
- Sideways scroll at 390 px: none.

Description cut at 160 characters (search result):

- Seattle: "...The planner saves the plan only in your browser. The planner checks prerequisites and de"
- Boston: "...The planner saves the plan only in your browser. The planner checks prerequisites, corequisites, d"
- The browser-only fact stays in the cut on all 5 programs. The check list is cut. That is the correct trade (N1 asked for it).

## B1 and N1: closed

| Item | Check | Result |
|---|---|---|
| B1, Plan validity card | `components/planner-board.tsx:325` has 4 branches: satisfied, 1 or more issues, Audit with 0 issues, Map with 0 issues. Live: Map with 0 issues shows "No plan check issues found." The old false "Keep resolving" text is gone. | Closed. |
| B1, new Audit text | "No plan check issues found. Some degree requirements are still open." `lib/requirements-v2.ts:536`: `satisfied = tier === "audit" && root.satisfied && !hasBlockingIssue(issues)`. With 0 issues, not satisfied means `root.satisfied` is false. So a degree group is not met. The text is true. The Requirement groups card shows "0 / 3" on the same screen, so the two cards agree. | True. Word choice: N-a. |
| B1, issues branch | "Resolve the plan check issues." shows for errors and for warnings. A warning (for example a course not in the catalog) is resolvable: the student removes or replaces the course. | True. |
| N1, description | `app/[universityId]/[programId]/planner/page.tsx:16`. The browser-only sentence comes before the list. Live cut above. | Closed. |

## Student job

The job: plan terms, and trust what the planner says it checks.

- The Map tier now names all 5 checks. The old "term order only" claim was false. The new list is true and complete (`PLAN_CHECKS` is typed on `PlanIssue["kind"]`, and a unit test ties it to the raised kinds).
- The student can now tell "plan checks" (every tier) from "degree audit" (Audit tier only). The Map tier says "No degree audit" in the status card.
- The empty-plan rail no longer claims a vague "Modeled plan checks are clear". It says what it checked.

## Interaction design (Shneiderman, plus clarity and access)

The surface is the planner page text. The change is copy only. No control, flow or layer changed.

| Rule | Note |
|---|---|
| Consistency | Better. One list on heading, status card, rail and description. Two gaps: the rail labels use kind ids (N-b), and "still open" uses a new word for "not met" (N-a). |
| Shortcuts | No change. "Review plan checks" still moves focus to the rail. |
| Informative feedback | Better. Plan validity text now follows the plan state. |
| Closure | Better. With 0 issues, the Map card says "No plan check issues found." It no longer asks the student to keep working on nothing. |
| Simple error handling | No change. Issue messages and "Suggested" fixes are unchanged. |
| Easy reversal | No change. |
| Internal locus of control | Better. The card does not give a false instruction. |
| Short-term memory load | Mixed. The 5-item list shows 3 times on one Map screen: heading, status card and empty rail (N-c). |
| Clarity | Good. "courses not in the catalog" and "credit values" are plain. |
| Visual hierarchy | The Map heading wraps to 4 lines at 390 px (N2, accepted by TL+PM). It pushes the status cards down. |
| Accessibility | No color-only change. The success color on Plan validity still has text ("No blocking issues"). No new contrast or keyboard surface. A screen reader pass was not done. |

## App UI mechanics (designing-ux-mechanics)

`stress-walk.mjs` ran against the live build on port 3157. Config: Boston planner as home, "View on map" as one screen, and the empty-plan rail on Boston and Seattle as lists (API `/api/catalog`, throttle 2500 ms, empty selector `#plan-issue-rail .audit-clear`). The D1 row is the important one: "No plan check issues found" must not show before the catalog loads.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Map planner, open View on map | PASS | 1 press(es) |
| D1 | No empty state before the first answer | Map planner rail (Boston) | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Map planner rail (Boston) | PASS | CLS 0.058 |
| D1 | No empty state before the first answer | Audit planner rail (Seattle) | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Audit planner rail (Seattle) | PASS | CLS 0.004 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

Manual checklist items:

| Item | Result | Reason |
|---|---|---|
| N1, N4, N5, N6 | NOT TESTED | No navigation change in this diff. |
| N3 | NOT TESTED | No form submit in this diff. |
| L2, L3, L4 | NOT TESTED | No layer change in this diff. |
| D2 | NOT TESTED | Catalog caching is not in this diff (#153 owns the load path). |
| D3 | PASS | M1 rows: CLS 0.058 and 0.004. Text appears with the catalog. |
| D4, D5 | NOT TESTED | No error or offline path changed. |
| A1-A6 | NOT TESTED | No send action in this diff. |
| M2-M5 | NOT TESTED | No count or animation change. |

## Findings

No blocker.

### N-a. "Some degree requirements are still open." uses a new word

- Place: `components/planner-board.tsx:325` (Audit branch, 0 issues).
- Problem: the next card says "Requirement groups met". `GLOSSARY.md` and the rest of the page say "met". "Open" can also read as "open for enrollment", because the planner talks about offerings. The text is true, but it is a second word for one idea.
- Fix: "No plan check issues found. Some degree requirements are not met yet." Update the literal in `tests/planner-page.test.ts`.

### N-b. Rail issue labels use kind ids, not the check names

- Place: `components/planner-board.tsx:214`, `{issue.courseCode}: {issue.kind}`.
- Live: "ZZ 9999: unknown" next to the list item "courses not in the catalog". "unknown" alone does not tell the student what is wrong. The message below it does.
- The implementer lists it as out of scope ("a separate copy decision"). I agree it is not a blocker. It is the last place where the one list is not used.
- Fix: a follow-up ticket, or show a label from a singular form of `PLAN_CHECKS` (for example "ZZ 9999: not in the catalog").

### N-c. The same 5-item list shows 3 times on one Map screen (relates to accepted N2)

- Place: `components/planner-board.tsx:317` (heading), `:324` (status card), `:215` (empty rail).
- Live at 390 px: the heading is 4 lines. The student reads the same list, then reads it again in the card and in the rail.
- Fix (optional, same as TL+PM N2): shorten the Map heading to "Arrange semesters. Plan checks run as you go." Keep the list on the status card and the rail. The AC needs the list on the status card only.

### Observation (no finding). Audit description names 2 checks

- `app/[universityId]/[programId]/planner/page.tsx:12`: Audit says "The planner checks prerequisites and degree rules." It does not use the 5-item list. It has no "only", so it is not false. The issue asks that the Audit tier keep its meaning. Leave it.

## Not checked

- The "satisfied" card state in the browser. The page test renders it.
- A screen reader pass.
- The chain toast in the browser. Its text is the same, and its literal test passes.
- The merged tree with #153 (TL+PM N3). The fix round ran typecheck, test and build on a trial merge. I did not repeat it.
