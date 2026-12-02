---
reviewed_head_sha: 9dbbcc5e7bb37da9dfb960fb279599e2263b5da9
base: 5feabe7
ticket: 139
seat: tech_lead
round: 1
verdict: PASS
---

# Issue 139 review: tech_lead, round 1

Verdict: **PASS**. No high finding. No medium finding.

## Scope inspected

- Diff `origin/master...9dbbcc5`: `lib/validation.ts` (+2/-1), `tests/validation.test.ts` (+13).
- All callers of `expressionLabel` / `formatExpression`: `lib/validation.ts:54,77,95,112,131,365,378`,
  `components/course-dialogs.tsx:87`, `components/course-graph.tsx:134`.
- The second formatter `requirementText` in `lib/course-pages.ts:136-145` and its call sites.
- All 45 distinct `type: "unknown"` texts under `data/`.

```
catalog text "X."  ->  formatExpression (strip /\.+$/)  ->  "unverified requirement: X"
                                                          ->  caller adds "."  ->  "...: X."
```

## Root cause

The fix is in the shared formatter `formatExpression` (`lib/validation.ts:20`).
All seven reason templates in `lib/validation.ts` use that one function. So one change fixes each
reason on the Audit tier and the Map tier. The root cause is fixed once in shared code.

## Edge cases

| Input text | Result | OK |
|---|---|---|
| `"X."` | `unverified requirement: X` + caller `.` | yes |
| `"X.."` | stripped to `X` | yes |
| `"etc."` | `etc` + caller `.` gives `etc.` | yes |
| `"..."` | empty, so falls back to `unspecified text` | yes |
| `"X..."` (ellipsis) | `X` + `.`; ellipsis is lost | low |
| `"X. "` (trailing space) | not stripped, gives `X. .` | low |
| `""` | `unspecified text` (as before) | yes |

Data scan: 42 of 45 texts end in `.`. No text ends in an ellipsis, an abbreviation, whitespace or
other punctuation. So the two low rows do not occur in current data.

`text` is typed `string` (`lib/types.ts:5`) and no data value is a non-string. The move from
`text || fallback` to `text.replace(...)` does not add a runtime throw risk for current data.

## Test

- Mutation check: I restored `lib/validation.ts` from `origin/master`. The new test failed
  (`not ok 4`). I restored the fix. The test passed. The test catches a revert.
- `npx tsx --test tests/*.test.ts`: 371 pass, 0 fail. `tsc --noEmit`: exit 0.

## Findings

1. **low** `lib/course-pages.ts:139` and `app/[universityId]/[programId]/pathways/[id]/page.tsx:69`.
   `requirementText` returns the raw `expr.text`. The pathway page wraps it as `. Needs ${text}.`.
   A text that ends in `.` would give `..`. Probe: 0 pathway courses in all six catalogs have an
   unknown prerequisite, so no page shows it now. It is a latent copy of the same bug in a second
   formatter. The issue is about "requirement reasons" (eligibility and plan issues). The pathway
   line is page copy, not a reason. I judge it out of scope for #139. A follow-up ticket is fair.
2. **low** `lib/validation.ts:20`. The strip is only for final periods. Trailing whitespace or an
   ellipsis is not handled (see table). No current data hits this.
3. **low** `tests/validation.test.ts:146`. The test name says "both tiers". It covers
   `getEligibility` prerequisite and corequisite reasons. It does not cover the plan-issue
   messages at `lib/validation.ts:365,378`. Those use the same `expressionLabel`, so the risk is small.
4. **low** `components/course-graph.tsx:134`. This caller shows the label alone. It now has no
   final period. This is a small, acceptable copy change.

## Operations and security

No new trust boundary, no I/O, no config. Rollback is a one-line revert. The anchored regex is
linear on catalog-size strings.
