---
reviewed_head_sha: 39c80416111f6b0fe3aff649b9c14a53f9557318
---

# User advocate review: PR #171 (Closes #166)

- Seat: user_advocate (last seat). Not the author.
- Head: `39c8041` on `fix/166-planner-text-agree`. Stacked on #167.
- Copy: `.worktrees/seat-166-ua`. No product file changed. `git diff --stat` is empty after the run.
- User: a Northeastern MS student who plans terms on a phone (390x844) and a laptop (1280x900).

## Verdict: PASS

The PR does what #166 asks. The add notice, plan card, pill and issue rail now tell one story. The short View list works by mouse, keyboard and screen reader. The graph now shows the real rule of an outside course.

No finding is high. No finding is a regression from this PR. Three medium findings need follow-up tickets. Two of them come from code or data that this PR did not change.

```
CY 5200 add ──► notice "Prerequisite could not be verified."
            ──► card   "Prerequisite could not be verified." + pill "Needs review" (amber)
            ──► rail   "Prerequisite could not be verified: (... OR unverified requirement: graduate program admission)."
            ──► tile   "Plan validity: 1 issue"
            (picker preview before add: "Prerequisite eligibility needs advisor review." = #172)
```

## M1 close-out (phase-1 finding)

Both mutants go red with the new test from `39c8041`. The copy was restored after each run.

| Mutant | Change | `npm test` |
|---|---|---|
| Tree branch | `course-graph.tsx:954` back to `selected?.requirementType === "external" ?` | RED, 384 pass, 1 fail of 385 |
| Count | `course-graph.tsx:706` back to `requirementType === "external" ? [] : ...` | RED, 1 fail: `not ok 296 - the graph inspector shows the rule tree and the prerequisite count of an external course that the catalog has (#166)` |

M1 is closed.

## How I ran it

- `npm run build` (exit 0). `npx wrangler dev --config dist/server/wrangler.json --port 3366`.
- Playwright Chromium, real UI only: open "Add course", choose Fall 2026, search, select, press "Add to semester".
- Viewports 390x844 and 1280x900. 0 page errors, 0 console errors.
- Server stopped after the run. `pgrep` for the port is empty. `.next` deleted.

## Findings

### UA-1 (medium): CY 5200 says "could not be verified" but gives no next step

- Where: plan card and issue rail, `components/planner-board.tsx:137` and the rail at `:220`.
- Live text, card: "Prerequisite could not be verified." then "View CS 2550 / View CY 2550 / View IA 5010 / View CY 5010".
- Live text, rail: "Prerequisite could not be verified: (CS 2550 (minimum grade D-) OR CY 2550 (minimum grade D-) OR IA 5010 (minimum grade C-) OR CY 5010 (minimum grade C-) OR unverified requirement: graduate program admission)."
- The words agree on all four surfaces. This was the #166 goal, and it is met.
- Problem: the student does not learn why the check is uncertain or what to do. The cause ("graduate program admission") is the last item inside a long parenthesis. No surface says "confirm with your advisor" or "plan CY 5010 first". The four View buttons point to courses. Three of them (CS 2550, CY 2550, IA 5010) are undergraduate or bridge courses. They do not fix an unverified admission rule.
- The rail heading stays "Why is this blocked?" for an amber "Needs review" item that does not block.
- The picker preview uses other words: "Prerequisite eligibility needs advisor review." That gap is already in #172. The picker is the only place that names the advisor.
- Impact: the student can finish the task. But the student is left with a status and no action.

### UA-2 (medium): the graph now shows parser text "Needs review — with a minimum grade of D-" for EECE 2150

- Where: graph inspector, Prerequisites tree, data-science-ms-ptl, `?focus=EECE 2150`.
- Live text (4 times): "MATH 2341 / may be concurrent / still needed / Needs review — with a minimum grade of D-".
- The same text is on the course page `/courses/eece-2150`: "One of: (MATH 2341 and Needs review — with a minimum grade of D-), ...".
- Cause: the catalog text "(may be taken concurrently) with a minimum grade of D-" parses into an extra unknown node. This is a data or parser defect, not a defect of this PR.
- This PR makes it visible on one more surface. Before, the graph said "Not in this catalog", which was false. The new text is true but noisy. Net result is better.
- Impact: a student can read this as a second, unknown requirement. Count "Prerequisites 9" agrees with the 9 course codes.

### UA-3 (medium, not from this PR): the GE 1111 inspector tells two stories

- Where: graph inspector, `?focus=GE 1111`.
- The Prerequisites section is clear: "Prerequisites 0" and "Not in this catalog. Named as a prerequisite by EECE 2150."
- The rest of the inspector disagrees with it:
  - Status "Needs review", but the path card says "GE 1111 is blocked".
  - "0 prerequisites remaining · earliest Fall 2026" next to "Why can't I take this? Could not verify unverified requirement: Course details for GE 1111 are unavailable in the cached department sources."
  - "Every course on this path is already in your plan or history, or cannot be added."
  - "0 credits". The credits are unknown, not zero.
- EECE 2150 and GE 1111 both show the same "External" badge. The difference shows only in the body: a real title, description, "5 credits" and a rule tree, against "External course (GE 1111)" and "0 credits".
- Answer to the brief question 3: a careful reader can see the difference. A fast reader on a phone sees two "External" cards and a "blocked" banner on both.

### UA-4 (low, not from this PR): "Earliest take term" lists OR alternatives as one flat list

- Live text for EECE 2150: "After GE 1111, GE 1502, ENGR 155M, MATH 2341, MATH 315M, PHYS 1155, PHYS 1165, PHYS 1175, EECE 2140".
- The rule needs one of each OR group. The list reads as "all nine". The path card on the same panel says "4 prerequisites remaining", which is correct.

### UA-5 (low): shared-grade text is shorter, not worse

- CY 5120 drawer: "Requires one of the alternatives in (CY 5001 OR CY 5010) (minimum grade C-)." The grade follows the group in parentheses. It reads as "for each of these". The tree under it shows "grade ≥ C-" on each course, and "Catalog wording" shows the full text. No loss.
- DADS 7305 rail and picker: "(CS 5100 OR ... OR IE 7615) (minimum grade C)". This is much easier to read than 13 repeats.
- Course pages (`/courses/cy-5120`, `/courses/dads-7305`) keep the catalog wording. They do not use the short form.
- Pathway pages: 10 pages walked (cybersecurity and MSCS). No text with the short form. No change.
- The phrase "Requires one of the alternatives in" is older and clumsy. Not in scope.

## Question 2: DADS 7305 short list

| Check | Result |
|---|---|
| Card and rail show 3 View buttons, then "10 more courses" | PASS, 390 and 1280 |
| Grade shows one time in the rail message | PASS: "... IE 7615) (minimum grade C)." |
| Keyboard order (rail) | PASS: View CS 5100, View CS 6120, View CS 6140, summary "10 more courses", next section |
| Enter on summary opens it | PASS: `open=true`; next Tab goes to "View CS 6180" |
| Screen reader | PASS: native `<details>`; accessible tree shows `group: 10 more courses` and a disclosure marker |
| Horizontal scroll at 390 px | PASS: 0 px |
| Summary contrast | PASS: rgb(165,13,37) on white, 7.82:1 |
| CY 5200 (4 courses) shows in full, no disclosure | PASS |

## UX mechanics stress walk (`stress-walk.mjs`, live build, 390 px)

Config: home = MSCS planner; screens = Add course dialog, course drawer, View on map. No list API and no send API (the plan is local).

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Add course dialog | PASS | 0 press(es) |
| N2 | Back (system) reaches home within 2 presses | Course drawer from next-courses | PASS | 0 press(es) |
| N2 | Back (system) reaches home within 2 presses | View on map | PASS | 1 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

4 PASS, 0 FAIL.

### Manual checklist

| # | Result | Note |
|---|---|---|
| N1 | PASS | Back from map returns to the planner. |
| N2 | PASS | Script, above. |
| N3 | NOT TESTED | No submit flow in this change. |
| N4 | PASS | `?focus=EECE 2150` opens the map with the course selected. |
| N5, N6 | NOT TESTED | Not changed by this PR. |
| L1 | PASS | Script, above. The add dialog closes after "Add to semester". |
| L2, L3 | NOT TESTED | Dialog and drawer are not changed by this PR. Escape closes the drawer. |
| L4 | PASS | No confirm dialog added. |
| D1 | NOT TESTED | No list API. Catalog data is static. |
| D2-D5 | NOT TESTED | Not changed by this PR. |
| A1 | PASS | Add notice and card are in the DOM 150 ms after "Add to semester". |
| A2 | NOT TESTED | Local plan write, no request. |
| A3-A6 | NOT TESTED | No send action in this change. |
| M1-M5 | NOT TESTED | No live data or motion in this change. |

## Interaction design (Shneiderman)

| Rule | Note |
|---|---|
| Consistency | Improved. Notice, card, rail and pill now use the same words. Picker words differ (#172). Graph and course page show the same EECE 2150 rule. |
| Shortcuts | No change. The disclosure works with Enter and Space. |
| Informative feedback | Good. The add notice names course, term and result. |
| Closure | Good. Dialog closes. Notice confirms the add. |
| Simple error handling | Weak for the review state (UA-1): no next step. |
| Easy reversal | No change. The Move menu and remove still work. |
| Internal locus of control | Good. The student can add an unmet course; the app warns, it does not block. |
| Short-term memory load | Better. 13 buttons become 3 plus one disclosure. The grade shows one time. |
| Clarity and hierarchy | Better on the card. The rail message stays long for CY 5200. |
| Accessibility | Pill "Needs review" amber text 5.48:1. Status has a text label, not only color. Native disclosure. No horizontal scroll at 390 px. |

## Problem solved?

Yes. The four #166 points show live: one story for CY 5200, a short View list for DADS 7305, the real rule for EECE 2150 on the graph, and "Not in this catalog" only for real placeholders (GE 1111).

## Follow-up tickets (recommended, not blockers)

1. UA-1: give an unverified prerequisite a next step on the card and rail, and a rail heading that fits a non-blocking item. Can join #172.
2. UA-2: parse "(may be taken concurrently) with a minimum grade of X" without an extra unknown node.
3. UA-3 and UA-4: make the inspector status, path card and earliest-term text agree for placeholders and OR groups.
