---
reviewed_head_sha: a84523c685526c494422ccde1e1fd9fdc8a0be9c
---

# Review: PR #171 (Closes #166), tech_lead + project_manager seat

- PR: johnyuencm/CoursesPlanner#171, branch `fix/166-planner-text-agree`.
- Head: `a84523c685526c494422ccde1e1fd9fdc8a0be9c`. Base: `fix/160-plan-issue-text` at `8fdabff` (PR #167, open).
- Review copy: `.worktrees/seat-166-tlpm`. No product file stays changed. No commit. No push.

## Verdict

**PASS.** No high finding. Two medium findings and three low findings. None blocks the merge.

```
                 isPlaceholderCourse(description)  <- one check
                         |
   +---------------------+---------------------+-------------------+
   v                     v                     v                   v
 graph node label   inspector tree       inspector count     publicCourses
 (unit test: red    (no unit test:       (no unit test:      (existing tests)
  on mutation)       mutant survives)     mutant survives)

            requirementIssueHeadline(kind, severity)  <- one source
   +-------------------+-------------------+------------------+
   v                   v                   v                  v
 rail message      plan card line     add notice        overview (uses message)
 (tested)          (tested)           (tested)
   picker dialog (course-dialogs.tsx:87) -> own words, not changed  [M2]
```

## Evidence

| Step | Command | Result |
|---|---|---|
| Head | `git rev-parse HEAD` | `a84523c…`, 5 commits on `8fdabff` |
| Stack | `gh api repos/johnyuencm/CoursesPlanner/pulls/171 --jq .base.sha` | `8fdabff…` = head of #167; `git merge-base HEAD 8fdabff` = `8fdabff` |
| Tests | `npm test` | exit 0, 384/384 pass |
| Types | `npx tsc --noEmit` | exit 0 |
| Build | not run by this seat | orchestrator reports exit 0 |
| Catalog count | node script over `data/catalogs/northeastern/roadmaps/*.json` | 177 external, 98 placeholder, **79 with catalog text** (54 with a rule, 25 with no prerequisite) |
| Placeholder signals | node script: description check vs `lib/catalog.ts:150` title+credits check | 0 mismatch over 177 external courses |
| Non-external placeholders | node script | 0 |

### Mutation checks (each restored with `git checkout -- <file>`; `git status` clean after)

| # | Mutant | Result |
|---|---|---|
| M1 | `course-graph.tsx:132` treats every external as no rule | RED, 1 fail (#166 graph test) |
| M2 | `validation.ts` shared grade disabled (`shared = ""`) | RED, 3 fail |
| M3 | shared grade on `some` course, not `every` | RED, 1 fail (mixed case) |
| M4 | plan card uses old "Prerequisites not met." | RED, 1 fail |
| M5 | View list never shortens | RED, 1 fail |
| M6 | inspector tree branch back to `requirementType === "external"` (`course-graph.tsx:954`) | **GREEN, 384/384** |
| M7 | inspector count back to `[]` for external (`course-graph.tsx:706`) | **GREEN, 384/384** |

## Findings

### M1 (medium): the graph inspector tree and count have no test

- Where: `components/course-graph.tsx:706` and `:954`.
- Evidence: mutants M6 and M7 stay green.
- Effect: a later change can bring back "Not in this catalog" in the inspector, or a count of 0, for EECE 2150. No test catches it. The node label stays correct, so the graph would disagree with itself.
- Acceptance #4 says "Tests pin each text". The PR body discloses this gap ("live check, no unit test"). The disclosure is true. The gap is still a gap.

### M2 (medium): the course picker still uses its own words

- Where: `components/course-dialogs.tsx:87`.
- Text: "Prerequisites not yet met." and "Prerequisite eligibility needs advisor review."
- The picker shows just before the add notice. The notice then says "Prerequisite not met." or "Prerequisite could not be verified." Same state, two wordings in one flow.
- #166 acceptance names only the card and the rail, so this is not a scope miss. It is the same class of defect. Track it as a follow-up issue, or route the picker through `requirementIssueHeadline`.

### L1 (low): the placeholder check is a substring of scraper text

- Where: `lib/course-pages.ts:19`; the text comes from `scraper/parser.ts:494`.
- Today the check agrees with the loader's signal (`lib/catalog.ts:150`, title + 0 credits) on all 177 external courses. No shared constant ties the scraper text to the check. A scraper text change would silently turn all 98 placeholders into "real" courses (graph would show "Needs review" text, course pages would grow 98 thin pages).
- Not new: `publicCourses` used the same substring before this PR. The PR only gives it a name.

### L2 (low): graph band rule still reads `requirementType`

- Where: `lib/graph.ts:482`. An external course with catalog text and no prerequisite goes to the "Unlinked in this catalog" band, not "No prerequisite". The node label now says "None".
- In practice an external course is in the graph only when a program course names it, so it is linked. Low effect.

### L3 (low): shortened grade label in nested rules

- `formatExpression` gives `((A OR B OR C) (minimum grade D-) AND X)` for EECE 2150. The grade note binds to the inner group by position only. Meaning is the same (every course in the group has that grade). Mixed grades and mixed concurrency stay per course (tested). Groups with a non-course item never shorten (`courses.length === expression.items.length`). Empty groups return earlier. No information loss found.

## Checklist answers

1. **L2 root cause.** Correct. One check, `isPlaceholderCourse`, drives node label, inspector tree, inspector count and `publicCourses`. Count of 79 confirmed exactly. No external course with catalog text now shows an empty rule by mistake: the 25 with no rule have `prerequisites.type === "none"` in the data, and the drawer shows the same. Gap: M1, L1.
2. **L3 one source.** Yes for rail, card, add notice. Overview reads `issue.message`, so it follows. Card pill shows "Needs review" for `severity === "warning"`, and `.status-pill.review` exists (`app/globals.css:201`). Other surface with different words: picker dialog (M2). No export path renders issue text.
3. **L4.** `every` is enforced (M3 red). Mixed notes stay per course. Concurrency shares the same logic. `<details>`/`<summary>` is native: keyboard and screen reader support come from the browser. View items are real `<button type="button">`. Hidden buttons are not in tab order until open. Summary uses `--red-dark`, which exists. The threshold (>4 shows 3) is applied the same in card and rail.
4. **Tests.** 5 of 7 slices go red. 2 survive (M1).
5. **Scope and body.** All four #166 acceptance items are met, with the M1 test gap. PR body claims match the diff and the data (79, CY 5200, DADS 7305 "10 more courses", EECE 2150). Stacking is correct: base is #167's head; #167 is open and must merge first. "Each slice went red first" was not re-checked by this seat.

## Not checked

- `npm run build` and the live wrangler run: not re-run by this seat. The orchestrator reports both.
