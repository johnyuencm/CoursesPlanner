---
reviewers: tech_lead + project_manager (one combined seat), user_advocate (last seat, ran the merge); no seat wrote the PR
reviewed_head_sha: 6f460ebad4056314b7368fce3a48d1e09263d5ec
base_master: 5ee43da5
verdict: PASS (TL+PM PASS, 5 LOW; UA PASS, 2 LOW and 1 MEDIUM outside scope; fix-now list empty)
date: 2026-12-24
---

# Review of PR #335 at `6f460eb`

PR #335 fixes #214. It changes the plan-check words on the planner board:

- The Audit validity card says degree requirements are "not met yet" (was "still open").
- The issue rail labels each issue with the plan check name, for example "ZZ 9999: course not in the catalog" (was the kind id "unknown").
- The Map heading is short: "Arrange semesters. Plan checks run as you go."
- The Audit page description names the plan checks and the degree audit in 160 characters.

A 2-seat panel reviewed it. Each seat was read-only. No seat wrote a commit on the PR branch. Scratch logs are not committed.

```text
6f460eb --TL+PM PASS (5 LOW)--> --UA PASS (live walk; 1 MEDIUM outside scope, 2 LOW)--> merge 8a13d83e
```

No high finding and no medium finding inside the #214 scope exist, so no fix round ran. All lows and the out-of-scope medium go to one comment on #330.

---

## Seat: tech lead + project manager

- Repo: johnyuencm/CoursesPlanner. Branch `claude/214-plan-check-wording`. Base `master` 5ee43da5.
- Worktree: `/home/user/workspace/CoursesPlanner/.worktrees/tp-214` (read only, `git status --porcelain` empty before and after).
- Date: 2026-12-24.

### Verdict

**PASS.** No high finding. No medium finding. Fix-now list: empty.

```text
#214 item            code                                   test                          state
N-a  Audit card      planner-board.tsx:351 "not met yet"    planner-page.test.ts:346      MET
N-b  rail labels     validation.ts:274 PLAN_ISSUE_LABELS    planner-page.test.ts:354      MET (see TP335-1)
                     planner-board.tsx:230
N-c  Map heading     planner-board.tsx:342                  planner-page.test.ts:121      MET
comment Audit desc   page.tsx:13-17, 160 chars              planner-page.test.ts:71-73    MET
```

### Checks I ran

| Check | Result |
|---|---|
| `npm run typecheck` in the worktree | exit 0 |
| `npx tsx --test tests/planner-page.test.ts` in the worktree | 26 tests, 26 pass, 0 fail |
| Own mutation in scratch copy (`PLAN_ISSUE_LABELS.corequisite = "prerequisite"`) | CAUGHT: 2 tests fail (#126 Map test, #214 N-b test) |
| Description length (node) | old 171, new 160: the PR body is correct |
| `git grep "still open"` and the old Audit text outside records | no product hit |
| Raw `issue.kind` shown to the user (`grep -rn "issue.kind" app components lib`) | none. Other hits are logic (`planner-board.tsx:65`, `:140`, `validation.ts:67`). Line 230 uses the kind only in the React key. |
| Records for machine paths, scratch paths, secrets | none (`grep /tmp /root /home scratchpad token secret ghp_ sk-`; hits are test names only) |
| Record style | same shape as `artifacts/issue-173/` (3826 lines) and `artifacts/issue-290/` (3782 lines): logs, walk, mutation, summary. Not noise. |

### Tech lead answers

- **Completeness.** `PLAN_ISSUE_LABELS` is `Record<PlanIssue["kind"], string>`. `PlanIssue["kind"]` is a closed union (`lib/types.ts:223`). A missing key or a new kind fails `tsc`. No kind can fall through to `undefined`.
- **One source of truth.** The labels are a second map next to `PLAN_CHECKS`, not derived from it. See TP335-1.
- **Tests pin behavior.** The N-b test uses `deepEqual` on all 5 labels on both tiers. The N-c test pins the exact heading and counts the list 2 times on the board. The N-a and description literals are exact. The implementer mutation log (5/5) and my mutation agree.
- **Architecture.** Copy and one constant map. No new seam, no storage change, two-way door.

### Findings

| ID | Sev | File:line | Reason | Fix now |
|---|---|---|---|---|
| TP335-1 | low | `lib/validation.ts:266-280` | #214 asks for labels "from the same source as `PLAN_CHECKS`". The PR adds a second map with the same keys. The type keeps keys complete, but no test ties each label to its plural name. A rename of one `PLAN_CHECKS` name can leave the label behind (drift). A string derivation is worse (irregular plurals), so the map is acceptable. Partly met in letter, met in intent. | no |
| TP335-2 | low | `app/[universityId]/[programId]/planner/page.tsx:13` | The Audit description is exactly 160 characters for the one Audit program. A longer Audit program name cuts the end ("degree audit"). The test at `planner-page.test.ts` (#141, 160 chars) guards only the browser-only sentence, so the cut is allowed by design. | no |
| TP335-3 | low | `components/planner-board.tsx:342` | The Audit heading still says "test prerequisites" (a shorter list than the plan checks). It is the same class as the 2026-12-14 comment item. #214 and the PR body leave the Audit heading unchanged on purpose. It does not claim a full list. | no |
| TP335-4 | low | `lib/validation.ts:278` vs `components/course-card.tsx:24` | Rail label "course not in the catalog" and the #326 badge "Not in this catalog" differ by one word. The label follows `PLAN_CHECKS` and `GLOSSARY.md`, so it is correct for #214. Note only. | no |
| TP335-5 | low | `components/planner-board.tsx:342` (focus on `#plan-issue-rail`) | At 390 px, `focus()` centers the 1968 px rail, so the rail heading is above the screen. Older than #214 (the button predates it). Not filed. | no (out of scope) |

### Project manager answers

- **Copy.** Plain and consistent. The rail label ("CS 2100: prerequisite") sits above the #166/#332 headline ("Prerequisite not met" / "could not be verified"). The words do not conflict with the #326 card pills ("Needs review", "Prereq unmet", "Needs fix") or the #332 picker line. "Met" matches the "Requirement groups met" card and `GLOSSARY.md`.
- **"Fixes #214".** Honest. All 3 body items and the comment item are done. Each new text has a page test. Typecheck, test and build logs exist in `artifacts/issue-214/`.
- **PR body.** Accurate: diff block matches the code, 171 -> 160 is correct, 539 -> 541 matches the 2 new tests, the "Seen, not changed" item is stated.

### Where the 390 px rail-focus item goes

Add it as a new item on **#330** (comment). #330 is the open low bag for the planner issue rail; its item 1 (PM326-1) is the rail heading at `planner-board.tsx:225`, and this item hides that heading. Not #331: #331 is the Explore loading box on the production runtime, a different page and cause. No new issue is needed.

### Fix-now list

(empty)

---

## Seat: user advocate

- Repo: johnyuencm/CoursesPlanner. Branch `claude/214-plan-check-wording`. Base `master` 5ee43da5.
- User: a student who checks a plan on the Map and Audit planner pages, often on a phone.
- Job: read short, plain plan-check messages with the same words on the status card, the rail and the picker, and reach the rail fast.
- Date: 2026-12-24.

### Verdict

**PASS.** No high finding. No medium finding inside the #214 scope. Fix-now list: empty.

### Live check (I ran it)

```text
git archive 6f460eb -> scratch copy -> npm ci (exit 0) -> npm run build (exit 0)
  -> vite preview :8935 (production runtime) -> Playwright chromium, 390x844 and 1280x800
  -> Map program (MSCS Boston) and Audit program (MSCS Seattle), empty plan and plan with 5 issues
  -> server stopped, build output deleted with the scratch copy
```

| #214 item | 390 px | 1280 px |
|---|---|---|
| N-a Audit card, empty plan | "No plan check issues found. Some degree requirements are not met yet." | same |
| N-b rail labels, Map and Audit | "CS 5001: credit value", "CS 2100: prerequisite", "CS 2100: corequisite", "CS 2100: duplicate course", "ZZ 9999: course not in the catalog" | same |
| N-c Map heading | "Arrange semesters. Plan checks run as you go." in 1 line | 2 lines (see UA335-1) |
| Audit description | 160 characters, ends "It runs plan checks and a degree audit." | same |
| Keyboard | Tab x15 to "Review plan checks" / "Review audit", Enter: focus on `#plan-issue-rail`, 2px solid outline | Tab x18, Enter: focus on the rail, heading and first issue in view |
| Sideways scroll | none | none |
| Page errors | none | none |

Old texts are gone: no "still open", no kind id ("unknown", "credits") after a course code.

### Words, as a student reads them

```text
status card  "5 issues" / "Resolve the plan check issues."
     |
rail h2      "Plan checks that need attention."
rail label   "CS 2100: prerequisite"          <- PLAN_ISSUE_LABELS (new)
rail text    "Prerequisite not met: ..."      <- #166/#332 headline
picker       "... resolve the plan check warnings."
```

The words agree. "Plan check" is the same term on the card, the rail heading, the Map heading and the picker. Each label is plain English. A student no longer sees a code id.

### Stress walk (designing-ux-mechanics, `stress-walk.mjs`, 390 px)

Config: home = program overview, screens = planner via the "Plan" nav link and planner + "Review ..." button, list = planner rail with `/api/catalog` delayed 2.5 s.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | map planner | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | map Review plan checks | PASS | 1 press(es) |
| D1 | No empty state before the first answer | map planner rail | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | map planner rail | PASS | CLS 0.056 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |
| N2 | Back (system) reaches home within 2 presses | audit planner | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | audit Review audit | PASS | 1 press(es) |
| D1 | No empty state before the first answer | audit planner rail | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | audit planner rail | PASS | CLS 0.004 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

10 PASS, 0 FAIL (exit 0 for both configs). A1, A2 and N3 do not apply: the change adds no send action.

### Manual checklist items

| # | Result | Reason |
|---|---|---|
| N1 | PASS | Back from the planner lands on the overview (stress walk, 1 press). |
| N3 | NOT TESTED | No send flow in this change. |
| N4 | NOT TESTED | No deep link or notification in this change. |
| N5 | NOT TESTED | No list-to-detail flow in this change. |
| N6 | PASS | Reload keeps the plan and the same rail labels (the walk reloads each page). |
| L2-L4 | NOT TESTED | The change opens no layer. "Review ..." moves focus only. |
| D2 | NOT TESTED | Out of scope: catalog cache is older than #214. |
| D3 | PASS | No spinner flash seen; CLS 0.056 and 0.004. |
| D4, D5 | NOT TESTED | Error and offline states are not part of #214. |
| A1-A6 | NOT TESTED | No send action in this change. |
| M1-M5 | NOT TESTED | No live data or motion in this change (M1 layout shift: see table). |

### Shneiderman rules (copy and the rail button)

| Rule | Note |
|---|---|
| Consistency | PASS. One term, "plan check", in 4 places. Labels are the singular of `PLAN_CHECKS`. Badge wording differs by one word (TP335-4). |
| Shortcuts | PASS. "Review plan checks" / "Review audit" jumps to the rail with one press. |
| Informative feedback | PASS. Each rail label names the check that failed. |
| Closure | PASS. Empty plan: card and rail both say "No plan check issues found." |
| Simple error handling | PASS. Each issue keeps its message and a "Suggested:" next step. |
| Easy reversal | Not affected. Copy-only change. |
| Internal locus of control | PASS on desktop. On a phone the jump lands below the issues (UA335-2). |
| Short-term memory load | PASS. The Map heading drops the 5-item list; the card and the rail keep it where it is used. |
| Clarity, hierarchy | PASS. Label (bold, red or amber) above the headline text. |
| Accessibility | PASS. Focus outline 2px solid on the rail. Severity has an icon and words, not color only. Keyboard reaches both buttons. |

### Findings

| ID | Sev | Evidence | Reason | Fix now |
|---|---|---|---|---|
| UA335-1 | low | 1280 px walk: Map heading "Arrange semesters. Plan checks run / as you go." takes 2 lines; `components/planner-board.tsx:342` | On desktop the heading actions take most of the row, so the short heading still wraps. It reads well and is shorter than before (old text: more lines). #214 asks for 1 line at 390 px only, and that is met. | no |
| UA335-2 | medium (out of #214 scope) | 390 px walk, Map plan with 5 issues, after Tab + Enter on "Review plan checks": rail top -562, rail h2 top -514, first issue top -460, viewport 844. The screen shows "What the plan checks cannot verify" and "Recommended next courses", and no plan-check issue. Same on Audit (h2 top -520). | This is TP335-5 as a user sees it. The button promises the plan checks, but on a phone the student sees a course list and must scroll up about 600 px to find the issues. The student is not stuck (focus is on the rail, scroll recovers). The cause is `focus()` on the 1968 px rail (planner-board.tsx:342, rail at :224), which includes `NextCourses`. The PR does not touch the button, the rail layout or the focus call, so the behavior is older than #214. I raise TP335-5 from low to medium for the #330 comment. | no (out of scope; goes to #330) |
| UA335-3 | low | 390 px walk: after focus on the rail, the next Tab goes to "View CS 5001" inside the rail | Keyboard order inside the rail is correct (first issue action first). Note only: a keyboard user who lands mid-rail (UA335-2) still Tabs from the top of the rail, which helps. | no |

TL+PM lows TP335-1..4 hold as written. TP335-5 is superseded by UA335-2 (medium, out of scope).

### Fix-now list

(empty)


Scratch logs are not committed.
