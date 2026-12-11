---
reviewed_head_sha: 102b13848c3c73aeece11fc9b24a88914aa5b979
---

# Review: issue #165, grade floor clause (tech_lead + project_manager seat)

- Branch: `claude/165-min-grade-clause`
- Head: `102b13848c3c73aeece11fc9b24a88914aa5b979`
- Base: `origin/master` `f4810dd`
- Seat: read-only worktree `.worktrees/seat165`. Probes and mutants ran in a scratch copy.

## Verdict

**PASS.** No high findings. One medium finding: a test gap. Fix it before merge if the fix is cheap (one test case).

## Findings

| ID | Severity | Location | Finding |
|----|----------|----------|---------|
| M1 | medium | `scraper/parser.ts:81-87`, `tests/scraper.test.ts:138` | The claim "reads grade and concurrency in either order" has a test for one order only. |
| L1 | low | `scraper/parser.ts:108-113` | A grade floor after a real group `)` is dropped. The grade constraint and the uncertainty both go away. |
| L2 | low | `scraper/parser.ts:108-113`, `:145` | A leading orphan grade before an operator makes the whole text one unknown node that starts with "with a minimum grade". |
| L3 | low | `scraper/parser.ts:91-93` | ", which may be taken concurrently, with a minimum grade of C" leaves the unknown node ", with a minimum grade of C". The scan test regex `^\s*with` does not see it. |
| L4 | low | `scraper/parser.ts:82-86` | Two grade floors on one course: the last one wins with no signal. No test pins this. |
| L5 | low (pre-existing, out of scope) | `scraper/parser.ts:115-127` | The unknown-text scan splits at a word that ends in "or"/"and". Confirmed. |

### M1: grade-before-concurrency order is untested

Evidence: mutant M2 below changes `continue` to `break` after a grade match (`scraper/parser.ts:85`). Then "CS 5010 with a minimum grade of C (may be taken concurrently)" loses `concurrent: true`. This order worked on base. The mutant survives the full suite: `# pass 416`, `# fail 0`. No committed requirement text has grade-then-note order, so the drift test does not catch it either.

Impact: a later edit can break the base behavior and stay green.

### L1: group grade is dropped

Probe: `(CS 5010 or CS 5004) with a minimum grade of C` gives `any(CS 5010, CS 5004)` with no grade and no unknown node. Before the fix, the clause became an unknown node, so the course was marked uncertain. Now the validator (`lib/validation.ts:99-110`) has no grade to report.

Mitigation: the acceptance says to drop it. No committed text has this shape. All 7 matches of `) with a minimum grade` in `data/` are the `)` of "(may be taken concurrently)". Applying the grade to each course in the group is more faithful. Record this as a follow-up if a catalog shows the shape.

### L2: leading orphan before an operator

Probe: `with a minimum grade of C or CS 5010` gives `{type:"unknown", text:"with a minimum grade of C or CS 5010"}`. The parser falls back to one unknown node for the malformed token list. Not in committed data. The scan test would catch it if a crawl brings it in.

### L3: comma before the grade

Probe: `CS 5010, which may be taken concurrently, with a minimum grade of C` gives `all(CS 5010 concurrent, unknown ", with a minimum grade of C")`. The note regex does not take the trailing comma. Not in committed data.

### L4: double grade

Probe: `CS 5010 with a minimum grade of C (may be taken concurrently) with a minimum grade of B` gives `minimumGrade: "B"`. Mutant M4 (first grade wins) survives. Hypothetical text.

### L5: unknown scan splits inside a word (reported latent bug)

Probe results:

```
"Instructor approval"            => any(unknown "Instruct", unknown "approval")
"CS 5010 or Instructor approval" => any(any(CS 5010, unknown "Instruct"), unknown "approval")
"Graduate standing"              => unknown "Graduate standing"
```

Cause: the scan loop at `scraper/parser.ts:115-127` tests `/^(and|or)\b/` at every index, not only at a word start. This code is unchanged by the branch. No committed node is affected: the only matching words in committed requirement text are "for" in placeholder text ("Course details for ..."), and no node text ends in "f". Open a separate issue.

## Verification

```
base data + new parser --(reparse script)--> byte-identical to head data
head data --(reparse script again)---------> no change (idempotent)
raw pages --(issue78 offline proof)--------> equalsCommitted=true x4, fetchCalls=0
```

| Check | Result |
|-------|--------|
| `npm test` (seat) | 416 pass, 0 fail, 0 skipped |
| `npm run typecheck` (seat) | pass |
| `npm run build` (seat) | pass |
| Reparse script on a scratch copy with base `f4810dd` roadmap and report | output equals committed head files (`git status` clean). Log: `reparsed=[ARTG 5151, EECE 2150] unknownNodes=49->42 gradeNodes=7->0 uncertainCourses=24->22 reportUnknownClauses=9->2`. Other 4 snapshots: `reparsed=[]`. |
| Reparse script second run | `rewritten=false` for all 5 |
| `docs/reviews/2026-11-08-issue78-offline-proof.mts` | catalog, courses, requirements, roadmap: `equalsCommitted=true`; `fetchCalls=0` |
| EECE 2150 with MATH 2341 completed (issue comment 1) | `evaluateRequirement` gives `locked`. Missing list has no MATH course. No reason has "with a minimum grade". |
| Open PRs #157, #167, #171 | All three heads are already ancestors of base `f4810dd`. No conflict is possible. No shared files. |

### Mutants (scratch copy, `tests/scraper.test.ts`, full suite for survivors)

| Mutant | Change | Result |
|--------|--------|--------|
| M1 | remove orphan drop block | killed (test at line 160) |
| M2 | `continue` to `break` after grade | **survived** full suite (see M1 finding) |
| M3 | remove `tokens.length === 0` guard | killed (line 160) |
| M4 | first grade wins (`??=`) | survived (see L4) |
| M5 | drop orphan only at start | killed (line 160) |

### Data regeneration honesty

The generated files are script output, not hand edits. The reparse script asserts that prerequisite and corequisite code sets do not change, that uncertainties for unchanged courses equal the generator rule, and that the committed report equals `roadmapReport` output. The drift test (`tests/scraper.test.ts:178`) also pins every committed catalog to `parseRequirement` of its saved text, with the default layout only (marked `shortcut:` at line 180). That is correct while only Northeastern is published.

EECE 2150 tree shape changed from `all` to `any` at one level. This is correct: the old unknown nodes broke the operator grouping. The new tree matches the catalog text `(GE ...); (MATH ...); (PHYS ...); EECE 2140`.

## project_manager lens

| Acceptance item | Evidence | Status |
|-----------------|----------|--------|
| Attach a trailing grade to the course before it, or drop it when no course is before it | Parser lines 81-93 and 108-113. Tests at lines 138 and 160. Probes above. | met (see L1 for the cost of the drop) |
| No catalog has a node whose text starts with "with a minimum grade" | Test at line 171 scans `data/catalog.json`, every published roadmap, `data/courses.json`, `data/requirements.json`. Script log `gradeNodes=7->0`. | met |
| A test pins one parsed rule; test, typecheck and build pass | EECE 2150 rule at line 138. 416/416, typecheck pass, build pass. | met |

- Done-state claims: all verified (root cause, helper, orphan drop, `none` result, 4 tests, regeneration, only ARTG 5151 and EECE 2150 changed, 416/416).
- Scope: tight. 5 files. No unrelated changes.
- Issue comment follow-up (EECE 2150 with MATH 2341 done): checked, see Verification.

## Fix round (orchestrator)

- M1: fixed. `tests/scraper.test.ts` now pins "CS 5010 with a minimum grade of C (may be taken concurrently)" (grade, then note). The `continue` to `break` mutant now fails 1 test.
- L3 (scan part): fixed. The scan regex is now `^[\s,;:.]*with\s+a\s+minimum\s+grade`, so a leading comma does not hide a grade node.
- L1, L2, L3 (parser part), L4, L5: raised as issue #206. No committed catalog text has these shapes.
- Checks after the fix: `npm test` 416/416, `npm run typecheck` pass.
