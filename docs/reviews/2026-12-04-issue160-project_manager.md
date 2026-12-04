---
reviewed_head_sha: 850148acb9cd387eac0b2a92815202af65d1deae
base_sha: fa449d5
issue: 160
seat: project_manager
round: 1
verdict: PASS
---

# Issue #160 review: project_manager, round 1

Scope: `git diff fa449d5 850148a` on branch `fix/160-plan-issue-text`.
Changed files: `lib/validation.ts` (+20/-15), `tests/validation.test.ts` (+68/-4).

Verdict: **PASS**. No high finding. Two medium findings. Three low findings.
The medium findings are untracked follow-ups, not defects in this diff.

```mermaid
flowchart LR
  R[course rule] --> S[simplifyRequirement<br/>flatten same-operator groups]
  S --> E[evaluateRequirement<br/>label + unmet parts only]
  E --> I[plan issue<br/>label one time]
  E --> D[drawer / Add-course dialog / path why]
  R -. not changed .-> G[graph 'catalog rule:' label<br/>still nested]
```

## 1. Per-criterion map

| # | Criterion | State | Evidence |
|---|-----------|-------|----------|
| 1 | A plan issue for an unverified requirement says its reason one time. | **met** | `lib/validation.ts:375` and `:389` keep the label plus `reasons.slice(1)`. A top-level `unknown` has one reason, so the message is the label only. My scan: plan-issue repeats 48/49/59/18/44 at base, 0/0/0/0/0 at head on the 5 catalogs (sentence repeat check). Live example CIS 200M now reads `Prerequisite could not be verified: unverified requirement: Course details for CIS 200M are unavailable in the cached department sources.` (one time). Test: `tests/validation.test.ts`, test "an unverified requirement ends in one period, and its plan issue says it one time (#139, #160)". |
| 2 | A long nested requirement shows in a form a student can read. | **met (for the named case), with a residue** | `simplifyRequirement` at `lib/validation.ts:132,367,382` flattens `(A OR B) OR C`. The `any` branch (`:119-120`) drops child reasons. The named case CY 5200 goes from 1028 to 209 chars and from 4 nested levels to a flat list. `((((` count goes from 6/6/6/4/4 to 0 on all 5 catalogs. Residue: EECE 2150 is 662 chars with two real nesting levels and five copies of a scraper leftover (finding M1). |
| 3 | Tests pin both texts. `npm test`, `npm run typecheck`, `npm run build` pass. | **met** | Four new tests in `tests/validation.test.ts` pin the one-time text, the flat OR list, the OR-with-unverified text and the AND unmet-parts rule. I ran them in my own worktree at `850148a`: `npm test` 376/376 pass, `npm run typecheck` exit 0, `npm run build` exit 0 (`Build complete.`). |

## 2. Data scan (reproduced)

Script: one plan per course, that course alone in semester 1, no history.
It runs `auditPlanCourses` and `getEligibility` on each roadmap through `roadmapCatalog`.
"repeats" = a sentence repeats, or an unverified text (over 8 chars) shows two or more times.

| Catalog | issues | max len base | max len head | longest course | repeats base | repeats head | `((((` base | `((((` head |
|---------|-------:|-----:|-----:|---------|----:|----:|---:|---:|
| computer-science-mscs-976b977119 | 79 | 4075 | 402 | DADS 7305 | 48 | 0 | 6 | 0 |
| computer-science-mscs-align-a4f8db6b17 | 82 | 4075 | 402 | DADS 7305 | 49 | 0 | 6 | 0 |
| computer-science-mscs-sea-8b0d00dbda | 103 | 4075 | 402 | DADS 7305 | 59 | 0 | 6 | 0 |
| cybersecurity-ms-429a5fa183 | 39 | 1028 | 209 | CY 5200 | 18 | 0 | 4 | 0 |
| data-science-ms-ptl-0da0db71be | 52 | 5022 | 662 | EECE 2150 | 44 | 1 | 4 | 0 |

The implementer's lengths match mine exactly.
My one head "repeat" in EECE 2150 is the label itself: it names `unverified requirement: with a minimum grade of D-` five times.
That text is scraper data, not a repeated reason. So the implementer claim "repeats 0" holds for reasons.

## 3. Is criterion 2 met without the disclosure?

Yes, for this ticket. Reasons:

- The issue text says "for example" before the disclosure. The disclosure is a sample form, not a required form.
- The flat label is the full rule. Nothing is hidden, so no "full rule" is owed behind a disclosure.
- DADS 7305 at 402 chars is one flat list of 13 OR alternatives. It is long but a student can scan it.
- EECE 2150 at 662 chars is the hard case. About 250 of its chars are five copies of a scraper leftover. A disclosure would only hide that bad data. The correct fix is in the scraper (M1).
- A `<details>` disclosure needs a new `PlanIssue` field and edits in three UI places. That is a larger change than the ticket needs.

## 4. Design and goal alignment

- No design doc for #160. The change re-uses the existing `simplifyRequirement` from `lib/requirement-logic.ts:43`. The graph and course pages already use it. This is the cheapest correct fix.
- Semantics stay the same. `simplifyRequirement` returns `none` only for an empty group. `validateCatalog` requires `items.length >= 2` (`lib/catalog.ts:88`). My scan found 0 empty groups in the 5 roadmaps and `data/catalog.json`. Dedup keys include grade and the concurrent flag (`lib/requirement-logic.ts:16-27`).

## 5. Scope honesty

- Drawer, Add-course dialog and path "why" text change: **justified, not scope creep.** They all read `getEligibility` (`components/course-dialogs.tsx:27,71`, `components/course-graph.tsx:691`). The fix is in the shared function, as the root-cause rule asks. A fix only in the plan issue would leave the same nested text one click away. Drawer max length at head: 416/416/416/252/656 (base 3650/3650/3650/812/4349).
- No TODO, no mocked behavior, no deleted test in the diff.

## 6. Findings

| ID | Severity | Finding | Evidence |
|----|----------|---------|----------|
| M1 | medium | Scraper leftover is not tracked. EECE 2150 (and ARTG 5151, per implementer) parse "with a minimum grade of D-" as an `unverified requirement` node. This keeps EECE 2150 at 662 chars. No open issue names it. | Scan output, EECE 2150 label. Open issue list on 2026-12-04 has no such issue. |
| M2 | medium | Graph "catalog rule:" label is still nested. It is not tracked. | `components/course-graph.tsx:134` calls `expressionLabel` on the raw rule, without `simplifyRequirement`. |
| L1 | low | An unavailable course gives two plan issues (prerequisite and corequisite) with the same unverified text. Each issue says it one time, so criterion 1 is met. A student still reads the fact two times. Older than #160. | CIS 200M at head: two issues, same text. Drawer: `Could not verify ...` then `Corequisite checked separately: ...` (22/22/27/7/21 courses). |
| L2 | low | The new tests use synthetic rules. No test pins a real catalog example such as CY 5200. | `tests/validation.test.ts` new tests. |
| L3 | low | `components/course-dialogs.tsx:87` falls back to `expressionLabel(selectedCourse.prerequisites)` without simplify. The fallback is not reachable now: a non-eligible result always has a reason. | code read |

## 7. Follow-ups to file (proposed text)

1. **Scraper: "with a minimum grade of D-" becomes an unverified requirement.**
   EECE 2150 and ARTG 5151 hold `unknown` nodes with the text `with a minimum grade of D-`. The scraper must attach the grade to the course before it. Acceptance: no `unknown` node with that text in the 5 catalogs. EECE 2150 plan issue under 400 chars.
2. **Graph "catalog rule:" label shows nested `((((...))))`.**
   `components/course-graph.tsx:134` formats the raw rule. Use `simplifyRequirement` as `lib/validation.ts` does since #160. Acceptance: no `((((` in any graph label on the 5 catalogs. Fold L1 (one fact, two issues) in here or in a separate small ticket.

## 8. Honest done-state

- #160 acceptance: 3 of 3 met.
- Not done and named by the implementer: graph label (M2), scraper data (M1). Both need an issue before #160 closes. That is the only owed item.
- Not checked by me: the browser walk on vinext dev. I relied on the scan, tests and build.
