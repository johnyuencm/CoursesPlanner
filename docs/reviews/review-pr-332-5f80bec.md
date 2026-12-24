---
reviewers: tech_lead + project_manager (one combined seat), user_advocate (last seat, ran the merge); no seat wrote the PR
reviewed_head_sha: 5f80bec95603cf292a7ffd6e6c553dd26d745300
base_master: 5f12cc0f
verdict: PASS (TL+PM PASS, 4 LOW; UA PASS, 3 LOW; fix-now list empty)
date: 2026-12-24
---

# Review of PR #332 at `5f80bec`

PR #332 fixes #172. The course picker ("Add a course" dialog) now uses the same prerequisite words as the add notice, the plan card and the issue rail: "Prerequisite not met." for an unmet rule and "Prerequisite could not be verified." for an unverified rule. The code change is one line and one import in `components/course-dialogs.tsx`. A test pins the picker text.

A 2-seat panel reviewed it. Each seat was read-only. No seat wrote a commit on the PR branch. Scratch logs are not committed.

```text
5f80bec --TL+PM PASS (4 LOW)--> --UA PASS (3 LOW, live walk)--> merge 349de7c3
```

No high or medium finding exists, so no fix round ran. The two left-out lows of #172 and all lows go to one comment on #330.

---

## Seat: tech lead + project manager


- Repo: johnyuencm/CoursesPlanner. Branch `claude/172-picker-prerequisite-words`. Base `master` at `5f12cc0f`.
- Pinned head: `5f80bec95603cf292a7ffd6e6c553dd26d745300` (checked in the worktree with `git rev-parse HEAD`).
- Worktree: `/home/user/workspace/CoursesPlanner/.worktrees/tp-172`. This seat made no change there.

### Verdict: PASS

The change is correct and small. The test pins the behavior. No high or medium finding. The fix-now list is empty.

```
status (Eligibility)   severity   picker line (after)                    rail / card / add notice
--------------------   --------   ------------------------------------   -------------------------
locked                 error      "Prerequisite not met. ..."            "Prerequisite not met..."      same
uncertain              warning    "Prerequisite could not be verified."  "Prerequisite could not be verified..."  same
eligible               -          no line                                no issue
```

### Evidence

| Step | Command / source | Result |
|---|---|---|
| Diff | `git diff origin/master...HEAD` | 5 files. Code: 1 line plus 1 import in `components/course-dialogs.tsx:10,88`. Test: `tests/planner-page.test.ts:413-433`. Rest: `artifacts/issue-172/`. |
| Typecheck | `npm run typecheck` (worktree) | exit 0 |
| Changed test file | `npx tsx --test tests/planner-page.test.ts` (worktree) | exit 0, 23 tests, 23 pass, 0 fail |
| Own mutant M3 | scratch copy: `kind: "prerequisite"` to `kind: "corequisite"` in the picker line | new test fails (0 pass, 1 fail): killed |
| Probe | scratch copy: render the picker for every course of the Cyber and MSCS-SEA catalogs | see TP332-1 |
| Old words | `grep -rn "not yet met\|advisor review" app components lib` | only `components/course-dialogs.tsx:42` (course drawer, not the picker). See TP332-2. |
| Live walk | `artifacts/issue-172/walk-head.log` | 16 PASS, 0 FAIL (record read, not re-run) |
| Worktree | `git status --porcelain` | empty at start and end |

Not re-run, by the brief: the full suite, the build, the live walk.

### Tech lead answers

1. **Mapping for each status.** `Eligibility.status` is `"eligible" | "locked" | "uncertain"` (`lib/types.ts:217`). The line shows only when the status is not `eligible`. `locked` maps to `error`, other (only `uncertain`) to `warning`. This is the same mapping as `validatePlan` (`lib/validation.ts:424`). The implementer's M2 is truly equivalent.
   - Completed course: the picker disables a present course (`present` set), so the line does not apply. The met case (CY 5065 after CY 5010) gives no line. The test pins this.
   - Placeholder course: the status is `uncertain`, so the line says "Prerequisite could not be verified." That is correct, but the next reason repeats it. See TP332-1.
2. **Agreement after PR #326.** The plan card line (`components/planner-board.tsx:145`) and the rail messages (`lib/validation.ts:430`) use `requirementIssueHeadline`. The picker now uses it too. "Needs review" stays the status pill word (`planner-board.tsx:140`); the headline word is "could not be verified" on every surface. They agree.
3. **Other surfaces with old words.** Only the course drawer callout (`components/course-dialogs.tsx:42`): "Prerequisites still to complete" and "Eligibility needs advisor review". Out of #172 scope. See TP332-2.
4. **Does the test pin behavior?** Yes. It renders the real `CoursePicker` with a real catalog and `validatePlan`. It asserts the full line for both states and the met case. M1 (implementer) and M3 (this seat) are killed. The met case returns `""` also if the markup changes, but the two other cases then fail, so no false green.

### Findings

| ID | Severity | Where | Reason | Fix-now |
|---|---|---|---|---|
| TP332-1 | low | `components/course-dialogs.tsx:88` | For a placeholder course, the line now reads "Prerequisite could not be verified. Could not verify unverified requirement: Course details for CIS 200M are unavailable ...". The words echo. The rail drops the first reason for this (`reasons.slice(1)`, `lib/validation.ts:430`, #160); the picker joins all reasons. Probe: 7 courses in Cyber, 27 in MSCS-SEA (placeholders only show after a search). Before, the line was "...needs advisor review. Could not verify ...", less echo. Same class as #330 item 3 (GE 1111 repeats its reason) and #160. | no (low) |
| TP332-2 | low | `components/course-dialogs.tsx:42` | The course drawer callout keeps its own words: "Prerequisites still to complete" and "Eligibility needs advisor review". The picker, card, rail and notice now say "Prerequisite not met" / "could not be verified". Not in #172 (the issue names only the picker). | no (out of scope) |
| TP332-3 | low | `components/course-dialogs.tsx:88`, `lib/validation.ts:424,439` | The status-to-severity rule (`locked` -> `error`, else `warning`) is now copied in 3 places. #330 item 8 already tracks the "uncertain means review" copies. Extend that item. | no (code health) |
| TP332-4 | low | PR body, "Not in this PR" | The body says both lows "stay out", but it does not say where they go. After "Fixes #172" closes the issue, the two lows have no tracker. Record them before merge (see below). The rest of the body matches the diff and the logs. | no (tracker step at merge) |

### Fix-now list

(empty)

### Project manager: acceptance of #172

| #172 "Done when" | Code / evidence | State |
|---|---|---|
| The picker uses `requirementIssueHeadline` (or the same words) for both states | `components/course-dialogs.tsx:88`; walk log 16 PASS | met |
| A test pins the picker text | `tests/planner-page.test.ts:413-433`; red at `a16d1d13` on master code (verify log); M1 and M3 killed | met |
| Source finding M2 of `artifacts/review-tech_lead-project_manager-166.md` (same state, two wordings in one flow) | picker and add notice now share the headline | met |
| Lows "if cheap" (placeholder constant; `lib/graph.ts:482` band rule) | not done; reasons in the PR body and the verify log | out (optional by the issue's own words) |

"Fixes #172" is honest. Both acceptance points are met. The two lows are marked "if cheap" in the issue, so they are not acceptance points. The reasons to leave them out are sound: the placeholder check works today, and the band change moves real external courses (a layout choice for the owner).

### Where the two left-out lows go

Put both in **#330** as a comment (not #214, not a new issue).

- #330 is "Unverified and placeholder follow-ups after #173". It already holds placeholder items (4, 5, 6). Both lows are about placeholder handling: one source for the placeholder text (`scraper/parser.ts` `externalPlaceholder`, now near line 523, and `lib/course-pages.ts:18-19` `isPlaceholderCourse`), and the band rule that reads `requirementType` (`lib/graph.ts:482`).
- #214 is plan check wording (Audit card, rail kind ids, Map heading). Neither low fits it.
- Add TP332-1 (to item 3 / #160 overlap), TP332-2 and TP332-3 (to item 8) to the same #330 comment.

---

## Seat: user advocate


- Repo: johnyuencm/CoursesPlanner. Branch `claude/172-picker-prerequisite-words`. Pinned head `5f80bec95603cf292a7ffd6e6c553dd26d745300`.
- User: a student who adds a course from the "Add a course" dialog (the picker).
- Job: read in the picker the same message that the plan card and the rail show after the add. Know if the rule is unmet or only unverified.
- This seat changed no product file. The live check ran in a scratch copy of the head (`git archive`), not in the PR worktree.

### Verdict: PASS

The picker now uses the same headline as the add notice, the plan card and the rail, for both states and at both widths. The met case shows no line. No high or medium finding. The fix-now list is empty.

```
                     picker line (head)                       add notice               plan card                    rail
CY 5065 (not met)    "Prerequisite not met. Missing CY 5010   "... Prerequisite        "Prerequisite not met."      "Prerequisite not met:
                      (minimum grade C-). ..."                  not met."                pill "Prereq unmet"          CY 5010 (minimum grade C-)."
CY 5200 (unverified) "Prerequisite could not be verified.     "... Prerequisite        "Prerequisite could not be   "Prerequisite could not be
                      Requires one of the alternatives ..."     could not be verified."  verified. Suggested: ..."    verified: (...)."
CY 5065, CY 5010     no line                                  "CY 5065 added to        no line, pill "Planned"      no issue
completed                                                       Fall 2026."
```

### Live check

| Step | Command | Result |
|---|---|---|
| Install | `npm ci` (scratch copy) | exit 0 |
| Build | `npm run build` (scratch copy; output deleted after) | exit 0 |
| Serve | `npx vite preview --port 3332` (port 3000 left free for other gates) | HTTP 200 on `/northeastern/cybersecurity-ms-429a5fa183/planner`; server stopped after |
| Walk | Playwright, 390x844 and 1280x900, pointer and keyboard, CY 5065, CY 5200, CIS 200M, then CY 5065 with CY 5010 completed (set in local storage, page reloaded) | All four surfaces agree in all 4 runs (table above). 0 page errors. 0 px horizontal scroll. |
| Keyboard | Enter on "Add course", type in search, focus the result, Enter, then "Add to semester" | Works. After the add, focus returns to the "Add course" button. |
| Screen reader names | result button name: "CY 5065 Cloud Security Practices 4 cr"; warning icon `aria-hidden="true"` | Line text reads in full. The words carry the state; no information by color alone. The line is not in a live region (UA332-3). |
| Placeholder | CIS 200M | Echo confirmed (UA332-1, extends TP332-1). |

### Stress walk (`designing-ux-mechanics/stress-walk.mjs`, 390x844)

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Picker CY 5065 (not met) | PASS | 1 press(es) |
| N2 | Back (on-screen) reaches home within 2 presses | Picker CY 5065 (not met) | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Picker CY 5200 (not verified) | PASS | 1 press(es) |
| N2 | Back (on-screen) reaches home within 2 presses | Picker CY 5200 (not verified) | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Picker CIS 200M (placeholder) | PASS | 1 press(es) |
| N2 | Back (on-screen) reaches home within 2 presses | Picker CIS 200M (placeholder) | PASS | 1 press(es) |
| D1 | No empty state before the first answer | Planner catalog | FAIL (script) / PASS (manual) | The script matched `.empty-state`. Manual check: that element is the loading state "Loading the course map. Reading the official catalog ..." (it uses the empty-state class). After load: no `.empty-state`. Not a false empty. |
| M1 | No layout shift when data lands (CLS <= 0.1) | Planner catalog | PASS | CLS 0.000 |
| A1 | Press shows a response within 100 ms | Add to semester (CY 5065) | PASS | 14 ms |
| A2 | A double tap sends once | Add to semester (CY 5065) | FAIL (script) / PASS (manual) | The add is local (no network request), so the script counts 0 requests. Manual double click: 1 CY 5065 card, 1 CY 5065 entry in the stored plan. |
| N3 | Back after sending does not reopen the form | Add to semester (CY 5065) | PASS | form left history |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

Script: 10 PASS, 2 FAIL. Both FAILs are false for this local-first app; the manual checks pass.

### Manual checklist items

| # | Result | Note |
|---|---|---|
| N1 | PASS | Back and close from the picker return to the planner. |
| N4 | NOT TESTED | The picker has no deep link of its own; not changed by this PR. |
| N5 | NOT TESTED | No list scroll in this change. |
| N6 | NOT TESTED | Reload closes the dialog by design; not changed. |
| L2 | PASS | System back and the "Close dialog" button close it (stress walk). Escape uses the same `onCancel` handler (`components/ui.tsx:49`). |
| L3 | PASS | Focus returns to "Add course" after the add (walk log). |
| L4 | PASS | No confirm dialog in this flow. |
| D2, D4, D5 | NOT TESTED | Catalog load and offline paths are not changed by this PR. |
| A3, A4, A5 | NOT TESTED | Local add; no server send or refusal. |
| A6 | PASS | The add is cheap and reversible (remove from the plan). |
| M2-M5 | NOT TESTED | No motion or live data in this change. |

### Shneiderman rules

| Rule | Note |
|---|---|
| Consistency | Met. One headline on 4 surfaces. Small gap: the picker tail calls an unmet rule a "warning" (UA332-2). |
| Shortcuts | Unchanged. Search plus Enter works by keyboard. |
| Informative feedback | Met. The line updates on selection; the add notice repeats the headline. |
| Closure | Met. The add notice names the course, the term and the issue. |
| Simple error handling | Met. The line names the missing course and says the add is still allowed. |
| Easy reversal | Unchanged. A planned course can be removed. |
| Internal locus of control | Met. The student can still add a blocked course. |
| Short-term memory load | Met. The student does not need to translate two wordings any more. |
| Clarity, hierarchy | Met at 390 and 1280; no overflow. |
| Accessibility | Icon hidden from screen readers; text carries the state. Line is not announced on selection (UA332-3, old). |

### Findings

| ID | Severity | Where | Evidence | Fix-now |
|---|---|---|---|---|
| UA332-1 | low | `components/course-dialogs.tsx:88` | CIS 200M line, live: "Prerequisite could not be verified. Could not verify unverified requirement: Course details for CIS 200M are unavailable ... Corequisite checked separately: unverified requirement: Course details for CIS 200M are unavailable ...". The words echo, and a corequisite reason sits under a prerequisite headline. Extends TP332-1 (#330 item 3, #160). | no (low, old reasons text) |
| UA332-2 | low | `components/course-dialogs.tsx:88` | For an unmet rule the picker ends "resolve the plan check warnings", while the rail says "Why is this blocked?" and the pill says "Prereq unmet". Both states also use the same amber triangle in the picker; the rail uses two icons. The words still tell the states apart. Old text, outside the #172 headline scope. | no (low) |
| UA332-3 | low | `components/course-dialogs.tsx:88` | The picker line is not in a live region. A screen-reader user who selects a result hears no prerequisite message and must move on to find it. Old behavior. | no (low, outside scope) |

### Fix-now list

(empty)

Scratch logs are not committed.
