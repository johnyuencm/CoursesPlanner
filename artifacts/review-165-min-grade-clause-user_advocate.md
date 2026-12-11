---
reviewed_head_sha: 25d5ee7d7ae22cdebc89ecb51fbfd187609eacb9
---

# Review: issue #165, grade floor clause (user_advocate seat)

- Branch: `claude/165-min-grade-clause`
- Code head: `25d5ee7d7ae22cdebc89ecb51fbfd187609eacb9`. Base: `origin/master` `f4810dd`.
- Lens: a student who plans courses in Data Science, MS (Portland), roadmap `data-science-ms-ptl-0da0db71be`.
- Method: `npm run build`, then `npm start` (wrangler dev, port 3000) in the implementer worktree. Playwright (Chromium) read the live pages. The server is stopped.

## Verdict

**PASS.** No high or medium findings. The text "unverified requirement: with a minimum grade of D-" and "Needs review — with a minimum grade of D-" is gone from every surface that I checked. The grade floor now shows on each course where a student needs it.

## What changed for the student

```
before (issue #165)                         after (live, head 25d5ee7)
-----------------------------------------   ---------------------------------------------
plan issue: "unverified requirement:        plan issue: "Prerequisite not met: ((GE 1111 OR
  with a minimum grade of D-" x5              GE 1502 OR ENGR 155M) (minimum grade D-) AND ..."
inspector: "Needs review — with a           inspector: each course row "grade ≥ D-"
  minimum grade of D-" x4                     (+ "may be concurrent" where it applies)
status: uncertain / Needs review            status: Blocked (honest: prerequisites missing)
"24 courses have ... uncertainties"         "22 courses have ... uncertainties"
```

## Live results

| Surface | Scenario | Result |
|---|---|---|
| Plan card, issue rail | EECE 2150 + ARTG 5151 in Fall 2026, no completions | Cards: "Prereq unmet". Rail: "Prerequisite not met: ((GE 1111 OR GE 1502 OR ENGR 155M) (minimum grade D-) AND (MATH 2341 OR MATH 315M) (minimum grade D-, concurrent enrollment allowed) AND ... EECE 2140 (minimum grade D-, concurrent enrollment allowed))." ARTG 5151: "Prerequisite not met: ARTG 5150 (minimum grade C, concurrent enrollment allowed)." No "unverified" text. |
| Plan card, issue rail | Same, MATH 2341 completed | Rail adds "Requires one of the alternatives in (GE 1111 OR ...) (minimum grade D-)", "Missing EECE 2140 (minimum grade D-, concurrent enrollment allowed)". The MATH group is no longer named as missing. Correct. |
| Plan card, issue rail | GE 1111, MATH 2341, PHYS 1155 completed; ARTG 5150 + ARTG 5151 + EECE 2140 + EECE 2150 in one term | "No blocking issues". Both courses "Planned". Concurrent enrollment is accepted. Before the fix, the leftover unknown nodes made these courses "Needs review". |
| Course page `/courses/eece-2150` | static | "Before you take it" quotes the full catalog text with every "minimum grade of D-". The structured list has 4 groups and no "Needs review" line. |
| Course page `/courses/artg-5151` | static | Catalog text quoted with "minimum grade of C". One structured item: ARTG 5150. |
| Graph inspector `/explore?focus=EECE%202150` | no completions | Status "Blocked". Prerequisite tree: 9 courses, each "grade ≥ D-", concurrency shown. No "Needs review". |
| Graph inspector, EECE 2150 | MATH 2341 completed | MATH 2341 "completed or waived". "3 prerequisites remaining". Earliest-term list drops MATH. |
| Graph inspector `/explore?focus=ARTG%205151` | both scenarios | "ARTG 5150 grade ≥ C may be concurrent still needed". Earliest Fall 2026 with ARTG 5150 in the same term. Correct. |
| Next-course rows (planner) | no completions | ARTG 5151: "Requires ARTG 5150". Only CS 5330 still reads "Needs review" (unrelated clause "graduate program admission"). |
| Courses list `/courses` | static | Only CS 5330 has a "Needs review" badge. |
| Planner "What the plan checks cannot verify" | any | "22 courses have unavailable details or conservatively parsed prerequisite/corequisite clauses; inspect course uncertainties." Also: "Course completion is the student's attestation that applicable minimum-grade requirements were met." |

## Warning count 24 -> 22

The count shows in one place only: the planner list "What the plan checks cannot verify". A student does not see a "before" number, so the change is not visible as a change. The new number is honest: 20 placeholder courses + CS 5330 + EECE 5644 = 22. EECE 2150 and ARTG 5151 had no real uncertainty, only the parser leftover. No student misread is likely.

## Findings

| ID | Severity | Where | Finding |
|----|----------|-------|---------|
| L1 | low (pre-existing) | `components/planner-board.tsx:239`, next-course row; graph inspector "Why can't I take this?" | The short "Requires ARTG 5150" and "You still need ... MATH 2341 ..." text does not say "concurrent allowed" or the grade floor. The plan rail and the inspector tree do say it, so the student can find it in one click. Not caused by this branch. |
| L2 | low (pre-existing) | Graph inspector, EECE 2150, "Earliest take term" | "After GE 1111, GE 1502, ENGR 155M, MATH 2341, MATH 315M, PHYS 1155, PHYS 1165, PHYS 1175, EECE 2140" lists every OR alternative. A student can read this as "all nine first". The "Why can't I take this?" line below picks one per group (4 courses), so the two lines disagree. Not caused by this branch. |
| L3 | low (pre-existing, data) | `data/catalogs/northeastern/roadmaps/data-science-ms-ptl-0da0db71be.json`, ARTG 5151 | The catalog text repeats "ARTG 5150 ... or ARTG 5150 ...". The course page quote shows the repeat. The structured views collapse it to one item, so no planner text is wrong. |
| L4 | low (pre-existing) | `lib/validation.ts:24-29`, plan rail | The EECE 2150 rail message is one long line with 9 codes and repeated "(minimum grade D-, ...)" notes. It is correct but hard to scan. The #166 group-note rule already shortens two groups; the PHYS group has mixed notes, so each item keeps its note. |
| L5 | low (copy) | Graph inspector, ARTG 5151 | "1 credits". Pre-existing plural bug. |

No finding is caused by this branch. The tech_lead+project_manager L1 (a grade floor after a real group `)` is dropped) has no live instance in this roadmap, so no student sees it now.

## Interaction design (Shneiderman, short)

- Consistency: the grade floor uses one form per surface ("minimum grade D-" in text, "grade ≥ D-" in the tree). Same as other courses. PASS.
- Shortcuts: no change.
- Informative feedback: status moved from "Needs review" to "Prereq unmet"/"Blocked", which names the real cause. Improved.
- Closure: a full plan now reaches "No blocking issues" for EECE 2150 and ARTG 5151. Improved.
- Simple error handling: the rail names the missing course and its floor. PASS.
- Easy reversal, locus of control: no change (no new actions).
- Short-term memory: the grade floor is next to the course, not in a separate node. Improved.
- Accessibility: text only; no new color-only signal. Status pills keep their text labels.

## UX mechanics stress walk

The branch changes the parser and data only, not screen code. I ran `stress-walk.mjs` on the changed screen path for completeness.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | EECE 2150 map inspector | PASS | 0 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

Manual checklist items (L2-L4, D2, D4, D5, A3-A6, M2-M5, N4-N6): NOT TESTED. Reason: no screen code, layer, send or navigation change in this branch. Note: the N2 "0 presses" result is weak, because the home ready selector `main h1` also matches the explore page.

## Not checked

- I did not build base `f4810dd` live. The "before" column comes from issue #165 and the data diff.
- I did not check other roadmaps. The reparse log in the tech_lead+project_manager record says only this snapshot changed.
- Mobile width: not checked.

## Orchestrator follow-up

- L2 (flat "Earliest take term" list): already open as #173 (UA-4).
- L1, L4, L5: raised as issue #207 (older than #165; start after PRs #167 and #171 merge).
- L3: not a defect. The quote shows the source catalog text verbatim.
