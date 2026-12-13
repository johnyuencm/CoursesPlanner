# CoursesPlanner commit review: merges of 2026-12-12 (`5ecc2b02..70290153`), 2026-12-13

- Base: `5ecc2b026263b1129a4ee12fabc64adcf089743d` (head of the previous review, [`2026-12-12-0131-past-commits-review.md`](2026-12-12-0131-past-commits-review.md)).
- Head: `70290153870556f1ad8d5eee60dc4c1df9b79633` (`origin/master`).

Draft. This commit holds the RCA only. The full report follows in the next commit on this branch.

## RCA for N3 (hard-problem-solving): the orphan grade-floor rule loops

The owner rule says: a fix that causes a new failure class stops the patch loop. Write the RCA and commit it before more code. This section is that RCA.

- Problem: each review of the orphan grade-floor rule in `scraper/parser.ts` finds that the last fix loses course codes in a new shape. A lost code removes a graph edge and an unlock.
- Metric: rows of the evidence table below where a course code leaves `prerequisiteCodes`. After #208 (`5ecc2b0`): 1 of 4. Head after #209: 3 of 4. Target: 0 of 4.
- Loop history: #208 adds "drop a floor with no course before it". Review 2026-12-12 finds N1 (drop next to an operator loses all codes). #209 narrows the drop. This review finds N3 (a kept floor runs on and swallows the next code).

Evidence (`npx tsx` probe at head, base `f4810dd` and `5ecc2b0`):

| Input | `5ecc2b0` (#208) | Head (#209) |
|-------|------------------|-------------|
| `with a minimum grade of C CS 5010` | `CS 5010` | `unknown "with a minimum grade of C CS 5010"` |
| `CS 5800 and (with a minimum grade of C CS 5010)` | `all(CS 5800, CS 5010)` | `all(CS 5800, unknown "...CS 5010")` |
| `CS 5010 and with a minimum grade of C CS 5020` | `all(CS 5010, CS 5020)` | `all(CS 5010, unknown "...CS 5020")` |
| `CS 5010; with a minimum grade of C` | `unknown` (whole text, N1) | `all(CS 5010, unknown)` |

3 Whys:
- Why 1: a code disappears because it ends up inside an unknown node's text.
- Why 2: a floor that the rule does not drop falls through to the generic unknown scan. That scan runs to the next `(`, `)`, `;`, `and` or `or`, so it eats the course code after the floor.
- Why 3: the rule has only two exits for a floor with no course: drop it, or hand it to a scan that does not know where the floor ends. Each patch moves the line between the two exits. Neither exit keeps the floor and the next token apart.

Solution plan: a floor with no course before it that is not dropped becomes one unknown token of exactly its own length (`minimumGradeAt` already returns the length). It never enters the generic scan. The drop cases of #208 (after `)` and whole text) stay as they are, so the owner choices in issue 206 (L1, N2) do not change.

How the plan solves it: Why 2 goes away, because the scan never starts at a floor. The next token is read on its own, so a course code after a floor stays a course. This works for every operator and paren context, not only the shapes this review tried.

Check of the plan before code: the plan applied in a throwaway worktree keeps all 4 codes in the table above, and `npm test` gives 419 pass, 0 fail.

Guardrails: the #165 drift test (committed data equals a fresh parse) and the #165 scan test stay green. The 4 #209 assertions stay.

Not in this plan (owner choices, issue 206): drop after a group (L1), "none" for a lone floor (N2), two floors (L4), and whether a kept floor node may appear in committed data.
