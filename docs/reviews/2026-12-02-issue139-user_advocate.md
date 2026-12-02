---
reviewed_head_sha: 9fb0db2c7da649253adf5fed0aa7e05525c93069
base: 5feabe7
ticket: 139
seat: user_advocate
round: 1
date: 2026-12-02
verdict: PASS
---

# Issue 139 review: user_advocate, round 1

Verdict: **PASS**. No high finding. No medium finding. Three low findings. All three are older than #139 or cannot occur in current data.

## What the student reads now

```
catalog text "X."  -> withoutFinalPeriod -> "X"
   planner reason  : "Could not verify unverified requirement: X."           (one period)
   plan issue      : "Prerequisite could not be verified: unverified requirement: X. Could not verify unverified requirement: X."
   graph rule      : "<code> catalog rule: unverified requirement: X"         (label, no period)
   pathway page    : "Needs <text>."                                          (one period)
```

## Live walk

I ran `vite dev --port 3101` (vinext, the `dev:vinext` script on another port) in worktree `.worktrees/ua139` at `9fb0db2`. I drove it with Playwright Chromium. I stopped the server after the walk.

| Surface | Tier, program | Course | Text captured | Double period |
|---|---|---|---|---|
| Planner, add course | Audit, `computer-science-mscs-sea-8b0d00dbda` | CIS 200M | `Prerequisite could not be verified: unverified requirement: Course details for CIS 200M are unavailable in the cached department sources. Could not verify unverified requirement: Course details for CIS 200M are unavailable in the cached department sources.` | no |
| Planner, add course | Audit, mscs-sea | CS 5330 | `Prerequisite could not be verified: (MATH 2331 (minimum grade D-) OR unverified requirement: graduate program admission). Requires one of the alternatives in (...). Missing MATH 2331 (minimum grade D-). Could not verify unverified requirement: graduate program admission.` | no |
| Planner, add course | Map, `cybersecurity-ms-429a5fa183` | CS 2550 | Same form as CIS 200M, ends `...department sources.` | no |
| Planner, add course | Map, cybersecurity-ms | CY 5200 | Long nested OR text (about 700 characters), ends `Could not verify unverified requirement: graduate program admission.` | no |
| Course page | Audit, mscs-sea | `courses/cs-5330` | `MATH 2331 with a minimum grade of D- or graduate program admission` / `One of: MATH 2331, Needs review — graduate program admission` | no |
| Course page | Map, cybersecurity-ms | `courses/cy-5200` | `... or CY 5010 with a minimum grade of C- or graduate program admission` | no |
| Pathway pages | Audit, mscs-sea, all 5 pathways | CS 5330 on two | `4 credits, Breadth course: ... Needs MATH 2331 or graduate program admission.` | 0 on all 5 |
| Graph relationship label | not walked live | n/a | See finding 3. Checked from code at `components/course-graph.tsx:127-134,947`. | n/a |

The course page hides courses with the "unavailable in the cached" placeholder (`lib/course-pages.ts:20`). So CIS 200M and CS 2550 have no course page. A student sees their text only in the planner.

## Data scan (all 5 catalogs, head)

`npx tsx` scan over every course of each catalog key in `CATALOGS`. It checks `getEligibility` reasons, `expressionLabel` of each unknown, and the pathway string `Needs ${requirementText(e)}.`.

| Catalog | reasons with `..` | unknown label ending `.` | pathway string with `..` | `unspecified text` shown |
|---|---|---|---|---|
| mscs-sea (Audit) | 0 | 0 | 0 | 0 |
| mscs (Map) | 0 | 0 | 0 | 0 |
| mscs-align (Map) | 0 | 0 | 0 | 0 |
| cybersecurity-ms (Map) | 0 | 0 | 0 | 0 |
| data-science-ms-ptl (Map) | 0 | 0 | 0 | 0 |

The fallback `unspecified text` (`lib/validation.ts:24`) does not show for any course in current data.

## Problem solved

Yes. The issue asks for one period at the end of each requirement reason. The live planner text on both tiers ends in one period. The pathway page also ends in one period. The course page has no final period problem.

## Findings

1. **low** (older than #139, out of scope). The plan issue says the same thing two times. Example from the live walk: `Prerequisite could not be verified: unverified requirement: X. Could not verify unverified requirement: X.` Also "could not verify unverified" is redundant wording. Source: `lib/validation.ts:58` (reason) and `lib/validation.ts:369,382` (issue = label + reasons). A student must read the catalog sentence two times to get one fact. Recommend a separate ticket.
2. **low** (older than #139, out of scope). On the Map tier, CY 5200 gives an issue of about 700 characters with four nested levels of `((((... OR ...)`. Each nesting level adds one more `Requires one of the alternatives in (...)` sentence. It is hard to scan. Periods are correct. Source: `lib/validation.ts:30-37` (no simplify before format) and the `any` branch reasons.
3. **low** (cannot occur in current data). `nodeRequirementCopy` (`components/course-graph.tsx:134`) now returns `unverified requirement: X` with no final period for a course whose whole rule is unknown. At line 947 it shows after `catalog rule:` as a label. A course with only an unknown rule has no prerequisite edge, so a student cannot select a relationship into it. Compound labels end in `)`. The other branches of that function return full sentences with a period. So the text style can mix if data changes. No action needed now.

Older note from the tech_lead seat (`X. ` with a trailing space) is fixed at head: `/[.\s]+$/` removes it.

## Interaction design (Shneiderman, copy-only change)

| Rule | Note |
|---|---|
| Consistency | One formatter for reasons on both tiers. Pathway and planner now use the same "one period" rule. Finding 3 is a small style mix in one unreachable path. |
| Shortcuts | Not changed by this fix. |
| Informative feedback | The reason now reads as one clean sentence. Repetition (finding 1) lowers its value. |
| Closure | Each reason ends cleanly. The issue card count ("1 issue") is not changed. |
| Simple error handling | Not changed. The text tells the student what is not verified. It does not say what to do next (older gap). |
| Easy reversal | Not changed. Remove button on each plan course still works (walk added and showed the course). |
| Internal locus of control | Not changed. |
| Short-term memory load | Finding 2 (very long nested text) is a load. Older than #139. |
| Clarity / hierarchy / accessibility | Text only. No color, contrast or keyboard change. |

## UX mechanics (designing-ux-mechanics)

`stress-walk.mjs` against the live dev server, config: home = Audit planner, screen = "Add course" dialog.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Add course dialog | PASS | 0 press(es) |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

2 PASS, 0 FAIL.

Manual items (L2-L4, D2, D4, D5, A3-A6, M2-M5, N4-N6): **NOT TESTED**. Reason: the diff changes only string formatting in `lib/validation.ts` and `lib/course-pages.ts`. It does not change navigation, layers, loading, sending, undo or failure states. N3, D1 and A2 are not affected for the same reason.

## Not done

- Graph relationship label: not walked live. Checked from code only (finding 3).
- Production build (`npm run build` and `npm start`): not run. The dev walk used vinext (`vite dev`), the production renderer stack.
