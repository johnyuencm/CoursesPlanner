---
reviewed_head_sha: 850148acb9cd387eac0b2a92815202af65d1deae
base_sha: fa449d5
issue: 160
seat: tech_lead
phase: 1
round: 1
verdict: PASS
---

# Issue #160 review: tech_lead, phase 1, round 1

Scope: `git diff fa449d5 850148acb9cd387eac0b2a92815202af65d1deae`.
Files: `lib/validation.ts`, `tests/validation.test.ts` (+89/-18).

## Verdict

**PASS.** No high findings. No medium findings. Four low findings.

## What changed

```mermaid
flowchart LR
  C[course.prerequisites] --> S[simplifyRequirement<br/>flatten + dedupe]
  S --> E[evaluateRequirement]
  E -->|OR unmet| R1["header reason only"]
  E -->|AND unmet| R2["header + unmet parts,<br/>only if a part is met,<br/>never an unknown part"]
  R1 --> M["issue = 'headline: label.' + reasons[1..]"]
  R2 --> M
```

## Evidence

### 1. Eligibility and issue set are identical (base vs head)

I ran a script that imports `lib/validation.ts` from a base worktree (`fa449d5`) and a head worktree (`850148a`).
It loads all 5 published catalogs from `data/published.json`.
For each course, it builds these scenarios over the codes in its prerequisite and corequisite rules:

- no prior courses;
- all codes prior;
- each code prior alone, and each code concurrent alone;
- all codes except one prior, with and without that one concurrent;
- 60 random prior/concurrent splits.

For each scenario it compares:

- `getEligibility`: `status` and sorted `missing`;
- `auditPlanCourses`: the sorted set of `(kind, severity, courseCode, semesterId, sorted relatedCourses)` and the issue count.

Result: `{ total: 11438, diffs: 0, emptyGroups: 0 }`.
Only the message text changes. Eligibility, severity and related courses do not change.

Message lengths at "nothing completed" (head vs base, characters):

| Course | Head | Base |
|---|---|---|
| EECE 2150 | 662 | 5022 |
| DADS 7305 | 402 | 4075 |
| EECE 5644 | 375 | 2934 |
| DS 5500 | 304 | 1946 |
| DADS 7275 | 270 | 1962 |

No head message contains `Could not verify unverified`.
These numbers agree with the implementer claims.

### 2. Why `simplifyRequirement` keeps the logic

- `requirementItemKey` (`lib/requirement-logic.ts:16-28`) includes code, minimum grade and the concurrent flag. Dedupe never merges two different leaves.
- AND of AND and OR of OR are associative. Dedupe of an exact copy is idempotent.
- A one-item group collapses to its item. That gives the same status.
- The only semantic change is an **empty** group (see L1).

### 3. Mixed AND/OR flattening

`simplifyRequirement` flattens only a child with the same operator.
`AND(OR(A,B),C)` stays mixed. The audit text then is:
`Prerequisite not met: ((A OR B) AND C). Requires one of the alternatives in (A OR B).` (when C is met).
This is correct. The OR part is named a second time, but it points to the open part.

### 4. Test quality (mutation check)

| Mutation in `lib/validation.ts` | Result |
|---|---|
| Remove `met &&` in the AND filter (:100) | 1 fail (killed) |
| Remove the `type !== "unknown"` filter (:100) | 1 fail (killed) |
| Put the alternative reasons back in OR (:120) | 2 fail (killed) |
| Remove `.slice(1)` for prerequisite (:375) | 4 fail (killed) |
| Remove `.slice(1)` for corequisite (:389) | 1 fail (killed) |
| No flatten for prerequisite in audit (:367) | 1 fail (killed) |
| No flatten in `getEligibility` prerequisite (:132) | 1 fail (killed) |
| No flatten for corequisite in audit (:382) | 0 fail (**survived**) |
| No flatten for corequisite label in `getEligibility` (:138) | 0 fail (**survived**) |

All mutations were restored. `git status` was clean after the check.

## Findings

### L1 (low): an empty group becomes eligible after flattening

- `lib/requirement-logic.ts:51` returns `{ type: "none" }` for a group with no items.
- `lib/validation.ts:109-110` locks an empty OR ("No prerequisite alternatives were listed.").
- After `lib/validation.ts:132` and `:367`, an empty OR is `none`, so it is eligible. This is fail-open, where the old code was fail-closed.
- The comment at `lib/validation.ts:131` says "a catalog group is never empty".
  `scraper/parser.ts:134` always makes groups with two items, and the data scan found 0 empty groups.
- Risk is latent only. The `:109` branch is now dead code for `getEligibility` and `auditPlanCourses`. No test pins it.

### L2 (low): corequisite flattening has no test

Mutations at `lib/validation.ts:138` and `:382` survive.
The effect is text only (status is the same, see Evidence 1).

### L3 (low): an unmet OR no longer shows progress inside an AND alternative

- `lib/validation.ts:120` drops the reasons of each alternative.
- Information is lost only when an OR alternative is an AND with partial progress.
  A scan of the flattened rules in the 5 catalogs finds **one** course with this shape: EECE 2150.
- `relatedCourses` still lists the missing codes as "View X" buttons (`components/planner-board.tsx:211`).
  The student still sees what is missing. The student does not see which alternative is closest.
- I accept this trade. The old text for EECE 2150 was 5022 characters, which is worse for the student.

### L4 (low): the scraper leftover deserves its own issue

The flattened rules contain two `unknown` leaves that are grade text, not a requirement:

- `EECE 2150: with a minimum grade of D-`
- `ARTG 5151: with a minimum grade of C`

The parser attaches the grade to the wrong token. The UI then shows
`unverified requirement: with a minimum grade of D-`. The plan issue becomes "could not be verified" for a rule that is fully course-based.
This is a parser bug in `scraper/parser.ts`, outside #160 scope.
No open issue covers it (search of issue titles). Recommend a new issue.

### Note (not a finding)

`components/course-graph.tsx:134` "catalog rule:" label still uses the nested form. The issue does not name the graph. Track it with the issue for L4 or a follow-up if the PM seat wants it.

## Checklist

- Architecture: reuses the existing `simplifyRequirement`. No new abstraction. Fits.
- Correctness: identical status/issue set on 11438 scenarios.
- Tests: three new tests pin OR, nested OR and AND text. Two corequisite mutations survive (L2).
- Operations: pure function change. Rollback is a revert. No performance concern (flatten per call on small trees).
- Security: no trust boundary is touched.
- Code health: text logic is simpler. The `.slice(1)` contract ("the first reason is the header") is implicit; the comment at `:374` states it.
