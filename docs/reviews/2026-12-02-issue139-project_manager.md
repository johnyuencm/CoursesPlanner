---
reviewed_head_sha: 9dbbcc5e7bb37da9dfb960fb279599e2263b5da9
ticket: 139
seat: project_manager
round: 1
date: 2026-12-02
verdict: PASS
---

# Issue #139 review, project_manager, round 1

- Branch: `fix/139-reason-double-period`. Head: `9dbbcc5`. Base: `origin/master` `5feabe7`.
- Diff: `lib/validation.ts` (+2 -1), `tests/validation.test.ts` (+13).
- Issue: on both tiers, the reason text for an unverified requirement ends in `sources..`.

## Change flow

```mermaid
flowchart LR
  T["catalog text: '... sources.'"] --> F["formatExpression 'unknown'<br/>strip final periods"]
  F --> L["expressionLabel"]
  L --> R1["getEligibility reasons<br/>'Could not verify ... sources.'"]
  L --> R2["auditPlanCourses issues<br/>'... could not be verified: ... sources. ...'"]
  L --> G["course-graph nodeRequirementCopy"]
  T -. unchanged .-> P["pathway page<br/>'. Needs ' + requirementText + '.'"]
  T -. unchanged .-> C["course page needsReview"]
```

## Per-criterion map

| # | Criterion | State | Evidence |
|---|-----------|-------|----------|
| 1 | Each requirement reason ends in one period | met (for reasons) | `lib/validation.ts:20` strips final periods. Real-data scan below: 0 `..` in reasons and plan issues on all 5 catalogs (before: 196 / 196). |
| 2 | A test pins one unverified-requirement reason | met | `tests/validation.test.ts:146-157` pins the exact prerequisite and corequisite reason strings. |
| 3 | `npm test` and `npm run typecheck` pass | met | Own run in worktree at `9dbbcc5`: `# tests 371`, `# pass 371`, `# fail 0`; typecheck exit 0. |

## Real-data scan (own, not the implementer's)

Script: a small `tsx` scan over `readProgramCatalog(key)` for the default key (`data/catalog.json`, Audit tier) and the four other roadmaps (Map tier).
For each course it checks for `..` in: `getEligibility(course, ∅).reasons`, `expressionLabel(prereq|coreq)`, `unmetRequirements` (course page `needsReview`), the pathway string `. Needs ${requirementText(prereq)}.`, and every `auditPlanCourses` issue message for a plan with all courses in one semester.
It ran on a base worktree (`5feabe7`) and on the head worktree.

| Catalog (tier) | reasons base → head | plan issues base → head | label | course page | pathway string (all courses) |
|---|---|---|---|---|---|
| mscs-sea (Audit, `data/catalog.json`) | 54 → 0 | 54 → 0 | 0 | 0 | 54 → 54 |
| mscs (Map) | 44 → 0 | 44 → 0 | 0 | 0 | 44 → 44 |
| mscs-align (Map) | 44 → 0 | 44 → 0 | 0 | 0 | 44 → 44 |
| cybersecurity-ms (Map) | 14 → 0 | 14 → 0 | 0 | 0 | 14 → 14 |
| data-science-ms-ptl (Map) | 40 → 0 | 40 → 0 | 0 | 0 | 40 → 40 |

- The implementer's 0/0 after-fix claim holds. Their before counts (108/88) use a different count method. My before counts are higher, but the after state is the same.
- The pathway string column counts all catalog courses. Only courses in `config/pathways.json` render on a pathway page. For those (19 on mscs-sea, the only catalog where `pathwaysFitCatalog` is true), the double-period count is 0. One pathway course has an unknown clause, but not at the end of the text.

## Design and goal alignment

- The fix is at the root: one shared formatter that all reason and issue strings use. No fork of the design. No side-quest.
- The change is the smallest that works. It does not change the stored catalog text.

## Scope honesty

- No TODO, mock, or deleted test. No gold-plating.
- Not run: `wrangler dev`, Playwright. The change is a pure string function, so I accept unit tests plus the real-data scan as evidence.
- The scan script is not committed. Its method and counts are in this file.

## Findings

| Severity | Finding | Evidence |
|---|---|---|
| low | The test name says "on both tiers", but the test calls only `getEligibility`, which has no tier input. The plan-issue path (`auditPlanCourses`, `lib/validation.ts:365,378`), which the Audit and Map views show, has no test. The scan shows it is correct today. | `tests/validation.test.ts:146` |
| low | Latent: the pathway page adds its own period after raw text (`app/[universityId]/[programId]/pathways/[id]/page.tsx:69`, `lib/course-pages.ts:140`). If a pathway course gets an unknown clause at the end of its prerequisites, the page shows `..`. Today: 0 such cases. The implementer named this risk. Track it as a follow-up, not a block. | scan above |

No high or medium findings.

## Verdict

PASS. All three acceptance criteria are met with own evidence. The two low findings are a test-name overclaim and a named latent risk outside the reason text.
