---
reviewers: tech_lead (round 1), project_manager (round 2), user_advocate (last seat, ran the merge); no seat wrote the PR
reviewed_head_sha: d5242ab4168d040f7351c4b93d958be6c0adbd7d
base_master: 3f613c05
verdict: PASS (TL PASS, 6 LOW; PM PASS, 5 LOW; UA PASS, 3 LOW; fix-now list empty)
date: 2026-12-23
---

# Review of PR #326 at `d5242ab`

PR #326 fixes #173 ("unverified next step": UA-1, UA-3, UA-4 of the #166 user_advocate review). It gives an unverified rule one next step ("Suggested: confirm it with your advisor."). It makes the path card match the "Needs review" status. It tells a placeholder course ("Not in this catalog", "Unknown" credits) from an outside course with a rule. It makes "Earliest take term" follow the route of the path card.

A full panel reviewed it. Each seat was read-only. No seat wrote a commit on the PR branch. Scratch logs are not committed.

```text
d5242ab --TL PASS (6 LOW)--> --PM PASS (5 LOW)--> --UA PASS (3 LOW, live walk)--> merge
```

All lows go to one follow-up issue. No high or medium finding exists, so no fix round ran.

## Note for other branches (PM326-5)

- `requirementBadge` now takes a course: 5 call sites in 4 files changed (`course-card.tsx`, `course-graph.tsx` x2, `pathways-workspace.tsx`, `planner-board.tsx`). The PR body says "4 callers".
- One #166 pinned text changed: `tests/planner-page.test.ts:338` (CY 5200 card adds the advisor step). A branch that asserts the old CY 5200 card text must update it after a merge from `master`.


---

## Seat: Tech lead review: PR #326 (fixes #173) at d5242ab

- Repo: `johnyuencm/CoursesPlanner`
- Branch: `claude/173-unverified-next-step`, head `d5242ab4168d040f7351c4b93d958be6c0adbd7d`
- Base: `origin/master` at `3f613c05` (merge base `695cc92a`)
- Seat: tech_lead, round 1 (independent first pass)
- Date: 2026-12-23

### Verdict

**PASS.** No high finding. No medium finding. Six low findings. None is fix-now.

### What I checked

| Check | Result |
|-------|--------|
| `npm run typecheck` in the worktree | exit 0 |
| `npx tsx --test` on the 4 changed test files, in the worktree | 81 tests, 81 pass, 0 fail |
| Worktree clean after the runs | `git status --porcelain` empty |
| `git merge-tree` of #326 and #327, each onto `origin/master` and each against the other | no conflict |
| Scratch merge `origin/master` + #326 + #327: `tsc --noEmit` | exit 0 |
| Scratch merge: 4 test files of #326 + 3 test files of #327 | 109 tests, 109 pass, 0 fail |
| Probes on "unverified and truly blocked" (scratch clone) | 3 of 3 pass (see below) |
| Own mutations (scratch clone) | 3 run: 1 killed, 2 survived (see TL326-1, TL326-2) |
| Records scan for local paths, secrets, machine paths | none found |
| `requirementBadge` callers on master and on open PRs | all 4 master callers changed; #327 adds no caller |

### Status model: one source of truth

```text
evaluateRequirement (lib/validation.ts:86)
  all : any locked part -> locked ; else uncertain     (line 134)
  any : every part locked -> locked ; else uncertain   (line 154)
        |
        +--> getEligibility().status ----> path card review    (components/target-path.tsx:103, :341)
        |                             \--> inspector take term  (components/course-graph.tsx:718-727)
        +--> validatePlan PlanIssue.severity (locked=error, uncertain=warning, lib/validation.ts:424, :440)
                                      \--> plan card + rail nextStep (components/planner-board.tsx:64)
```

- Every surface reads the same evaluator. No surface makes its own rule.
- The mapping "uncertain means review" is repeated in 3 places (`nextStep`, `PrerequisiteChainView`, `WhyBlockedCard`). See TL326-6.
- A prerequisite or corequisite issue with severity `warning` comes only from status `uncertain`. So `nextStep` cannot give the advisor step to an unmet rule.

### Unverified and truly blocked

Probe file in the scratch clone (deleted after the run). Results:

| Rule of T | `eligibility` | Card |
|-----------|---------------|------|
| `all(A, unknown)`, A not done | `locked` | "Why can't I take this?", count shown, no advisor step |
| `all(any(A, unknown), B)`, B not done | `locked` | no "needs review", no advisor step |
| `any(A, unknown)`, A not done | `uncertain` | "Why does this need review?", advisor step, add action kept |

A course with a missing real prerequisite stays "blocked". The PR test for the mixed plan (`tests/planner-page.test.ts`, "mixed" case, CY 5065) also pins this on the plan card and the rail.

### Earliest take term (UA-4)

- The inspector calls `prerequisitePathToTarget` (`components/course-graph.tsx:720`). The path card calls `targetPathSnapshot`, which calls the same function (`lib/target-path.ts:620`). It is a shared function, not a copy.
- The course list is the same: `resolveGraphCourses(catalog, null)` returns `catalog.courses` (`lib/roadmaps.ts:76`), which the path card also uses.
- The plan is the same in normal mode. In roadmap mode the inspector uses `emptyPlan()`, which matches `graphStudentFacts` (empty history). The path card does not show in roadmap mode (`course-graph.tsx:967`).
- Edge cases:
  - Course already in history: eligibility is not `locked`, so `route` is `null` and no filter runs.
  - Course not in the map: route `nodes` is `[]`, `missing` is `[]`, label "After prerequisites". Correct.
  - Cycle or missing data: the route can be partial, so the filter can drop codes. The worst case is "After prerequisites". It never names a wrong course.
  - OR groups: pinned by the new test (`tests/roadmaps-selector.test.ts`, EECE 2150, with and without planned GE 1502).

### Placeholder vs real 0-credit course

- The only test is `isPlaceholderCourse` (`lib/course-pages.ts:18`, description text). No surface uses `credits === 0`.
- Data check: all 125 placeholders in the 5 roadmaps and `data/catalog.json` (98 in the roadmaps) have `requirementType: "external"` and `credits: 0`. Real 0-credit courses exist (CS 6954, CS 5003, ...). The test pins CS 6954.
- Surfaces left: see TL326-3 and TL326-4.

### `requirementBadge` signature change

- New signature: `requirementBadge(course | undefined)` (`components/course-card.tsx:22`).
- Master callers: `course-card.tsx:67`, `course-graph.tsx:337`, `course-graph.tsx:715`, `pathways-workspace.tsx:154`, `planner-board.tsx:99`. The PR changes all of them.
- Open PRs: only #326 and #327. #327 keeps the 5 old callers unchanged and adds none, so a merge of both has no break. The scratch merge typecheck is exit 0.
- Behavior for `undefined`: old callers passed `"external"`. The new default branch returns "External" for `undefined`. Same result.

### Findings

#### TL326-1 (low) Test gap: the kind guard of `nextStep` is not pinned

- Where: `components/planner-board.tsx:64-66`.
- Repro: mutation MA, `issue.severity === "warning" && (issue.kind === "prerequisite" || issue.kind === "corequisite")` to `issue.severity === "warning"`. The 4 changed test files stay green (81/81).
- Effect if broken: a planned code that is not in the catalog (kind `unknown`, severity `warning`, `lib/validation.ts:416`) gets "Suggested: confirm it with your advisor." The code today is correct.
- Fix-now: no.

#### TL326-2 (low) Test gap: the roadmap-mode plan of the inspector route is not pinned

- Where: `components/course-graph.tsx:720` (`overrideActive ? emptyPlan() : plan`).
- Repro: mutation MD, always pass `plan`. Tests stay green (81/81).
- Effect if broken: in roadmap preview, the route can use the student's plan while the eligibility uses an empty history. The take term can then name a different OR alternative. The code today is correct.
- Fix-now: no.

#### TL326-3 (low) Explorer "Credits" filter still lists placeholders under "0 credits"

- Where: `components/courses-explorer.tsx:138` (options), `lib/catalog-view.ts:87-89` (match).
- Reason: the filter reads `course.credits`. The option "0 credits" matches every placeholder. Each card in that result now reads "Unknown credits" (`components/course-card.tsx:85` through `creditLabel`). One screen says "0 credits" and "Unknown credits" for the same course.
- The PR keeps this on purpose. I agree it is outside UA-3 (UA-3 names the inspector card). Track it as a follow-up.
- Fix-now: no.

#### TL326-4 (low) Two credit helpers now differ for a placeholder

- Where: `components/ui.tsx:173-175` (`creditLabel`, gives "Unknown") vs `lib/course-pages.ts:176-179` (`creditsLabel`, gives "0 credits").
- Reason: today no placeholder reaches `creditsLabel`. `publicCourses` drops placeholders. No pathway in `config/pathways.json` names a placeholder (checked on all 5 roadmaps). The core list in `program-summary.tsx:42` holds program courses only. So this is a latent split, not a visible bug. A later pathway edit that names a placeholder brings back "0 credits" on a static page.
- Fix-now: no.

#### TL326-5 (low) Term credit total counts a placeholder as 0 under an "Unknown" card

- Where: `components/planner-board.tsx:203`.
- Reason: the plan card now says "Unknown" (`planner-board.tsx:142`), but the term total adds `course.credits` (0). The total is too low, with no sign. This is older than #326 and outside #173.
- Fix-now: no.

#### TL326-6 (low) Code health: the review mapping is in 3 places

- Where: `components/planner-board.tsx:64` (`nextStep`), `components/target-path.tsx:103`, `components/target-path.tsx:341`.
- Reason: each place maps `uncertain` or `warning` to "review" by hand. `REVIEW_NEXT_STEP` is shared (`lib/validation.ts:317`), but the decision is not. A future status (for example "needs approval") must change 3 places. The inspector route is also computed on each render without `useMemo` (`course-graph.tsx:720`). The catalog is small (at most 142 courses), so the cost is low.
- Fix-now: no.

### Notes for project_manager (not tech findings)

- UA-1 also says the cause ("graduate program admission") is the last item of a long parenthesis. The rail message keeps the long label (pinned text, `tests/planner-page.test.ts:332`). The plan card is now short and has a next step. Judge if UA-1 is fully done.
- The GE 1111 card ends with "Every course on this path is already in your plan or history, or cannot be added." (pinned in `tests/roadmaps-selector.test.ts`). This text is older than #326. Judge if it confuses a student next to "needs review".

### Tests quality

- The 8 new tests assert behavior at public seams (rendered markup of the plan board, picker, graph node, inspector, drawer, chain view, and the `previewChainInsert` why list). They are not only text snapshots: each test has a contrast case (placeholder vs real 0-credit, unverified vs unmet, review-only vs mixed vs fix).
- The implementer mutation log kills 7 of 7. My ME mutation (`lib/plan.ts:297`, `uncertain` to `!== "eligible"`) is killed too.
- No test is skipped, disabled or loosened. The one changed pinned text (`tests/planner-page.test.ts:331`) adds the new step. It does not remove an assertion.

### Records

- `artifacts/issue-173/` holds 8 files, about 3,800 lines. Most lines are `verify-test.log` (3,189) and `verify-build.log` (319).
- No local path, secret or machine path is in them. The live-walk script reads `BASE_URL` and `SHOTS_DIR` from the environment.
- The records follow the repo rule (commit verification records under `artifacts/`). The size is noise, but it breaks no rule. Not a finding.
- `verify-summary.txt` records head `530bd3b7`. The PR head `d5242ab4` adds only records on top, so the code is the same.

### Merge order: PR #326 vs PR #327

```text
origin/master (3f613c05)
   |-- + #326 ---------> clean, typecheck 0
   |-- + #327 ---------> clean
   |-- + #326 + #327 --> clean, typecheck 0, 109/109 tests (7 files of both PRs)
```

- No text conflict in any order. Shared files (`components/ui.tsx`, `components/planner-board.tsx`, `components/course-graph.tsx`, `tests/planner-page.test.ts`) auto-merge.
- No semantic break: #327 adds no `requirementBadge` or `creditLabel` caller.
- Advice: the order is free. Merge the PR whose panel passes first. After the first merge, merge `master` into the second branch and run the local chain on it (`npm run typecheck`, `npm test`, `npm run build`), because GitHub Actions does not run on this org.

---

## Seat: Project manager review: PR #326 (fixes #173) at d5242ab

- Repo: `johnyuencm/CoursesPlanner`
- Branch: `claude/173-unverified-next-step`, head `d5242ab4168d040f7351c4b93d958be6c0adbd7d`, base `master` (`3f613c05`)
- Seat: project_manager, debate round 2 (one turn, after tech_lead PASS)
- Date: 2026-12-23
- Worktree state at the end: `git status --porcelain` empty. No write to the worktree.

### Verdict

**PASS.** No high finding. No medium finding. Five low findings. The fix-now list is empty.

"Fixes #173" closes the issue honestly. All three checkboxes (UA-1, UA-3, UA-4) are met in substance, with tests, mutations and a live walk. The parts left out are named in the PR body. They are not yet in a tracked issue (PM326-4).

### Inputs read

- Issue #173 body and its 1 comment (claim by the pull-tickets routine). No comment adds acceptance points.
- `artifacts/review-user_advocate-166.md`, UA-1 (line 46), UA-3 (line 66), UA-4 (line 78), and follow-ups (line 157-159).
- Issues #166, #172, #214 (context and scope edges).
- PR body (`gh api repos/johnyuencm/CoursesPlanner/pulls/326`).
- Diff `origin/master...HEAD`: 21 files, 13 code and test files, 8 record files.
- `AGENTS.md` (record rule 5, production-runtime verify rule).
- `artifacts/issue-173/` (8 files).
- Tech lead review `review-pr-326-d5242ab-tech_lead.md`.
- Open PRs: #325/#329, #327, #326.

### Per-criterion map

| # | Acceptance point (issue #173) | State | Evidence |
|---|-------------------------------|-------|----------|
| UA-1a | Give one next step for an unverified item | Met | `REVIEW_NEXT_STEP` at `lib/validation.ts:71`; `nextStep()` at `components/planner-board.tsx:64`; plan card `:145`; rail `:230`. Test `tests/planner-page.test.ts` "names a next step ... under a heading for review". Live walk: "GE 1111 plan card names the next step", "issue rail item names the next step" (both widths). Mutation M3 killed. |
| UA-1b | A rail heading that fits an unverified item | Partly met | "What needs review?" only when every issue is a warning (`components/planner-board.tsx:225`). In a mixed plan the CY 5200 item sits under "Why is this blocked?" (pinned at `tests/planner-page.test.ts:396`). The PR body names this limit. See PM326-1. Mutation M4 killed. |
| UA-1c | (Problem text) the cause "graduate program admission" is the last item of a long parenthesis | Not changed (named) | Rail message unchanged, pinned at `tests/planner-page.test.ts:339`. The plan card names no cause. PR body "Not in this PR" names it. The checkbox asks only for a next step and a heading, so this does not block. See PM326-2. |
| UA-3a | GE 1111 path card matches the "Needs review" status | Met | `components/target-path.tsx:103`, `:113`, `:119`, `:134`, `:341-347`: kicker "needs review", title "Why does this need review?", next step, no count, no earliest term. `lib/plan.ts:236-243` keeps the rule in the why list. Live walk: 5 PASS lines per width. Mutations M2, M7 killed. |
| UA-3b | No "0 credits" for GE 1111 | Met | `creditLabel` at `components/ui.tsx:174`; plan card `components/planner-board.tsx:142`. CS 6954 (real 0 credits) pinned. Live walk: inspector, drawer, map node, picker, plan card say "Unknown". Mutation M1 killed after commit 530bd3b7. |
| UA-3c | Tell a placeholder (GE 1111) from an outside course with a rule (EECE 2150) | Met | `requirementBadge` at `components/course-card.tsx:22-25`; drawer at `components/course-dialogs.tsx:35`. Live walk: GE 1111 "Not in this catalog", EECE 2150 "External". Mutation M5 killed. |
| UA-4 | "Earliest take term" does not list OR alternatives as one flat list | Met | `components/course-graph.tsx:719-726` filters `missing` to the route of `prerequisitePathToTarget`. Live walk: "After ENGR 155M, MATH 2341, PHYS 1155, EECE 2140". Mutation M6 killed. |
| Repo | Verify on the production runtime (`AGENTS.md` line 11-13) | Met | Live walk ran on `npm run build` then `npm start` (`verify-summary.txt`). |
| Repo | Commit verification records under `artifacts/` (`AGENTS.md` rule 5) | Met | `artifacts/issue-173/`, same layout as `artifacts/issue-290/`. No local path, no secret (grep run). |

```text
UA-1  next step ............ MET
      heading .............. PARTLY (review-only plan yes, mixed plan no)  -> PM326-1
      cause in parenthesis . NOT CHANGED, named in PR body                 -> PM326-2
UA-3  card = status ........ MET
      credits .............. MET
      badge ................ MET
UA-4  OR list .............. MET
```

### Copy check across surfaces

| Text | Plan card | Issue rail | Path card (inspector) | Other |
|------|-----------|------------|-----------------------|-------|
| "Needs review" / "needs review" | status pill | heading "What needs review?" (review-only plan) | kicker "GE 1111 needs review", title "Why does this need review?" | map node "Needs review" |
| "Suggested: confirm it with your advisor." | yes | yes | yes | dialog for an unknown code says "Confirm it with your advisor or refresh the catalog." (same words) |
| "Not in this catalog" | badge | n/a | badge | map node, drawer, inspector prerequisite section |
| "Unknown" credits | "Unknown" | n/a | "Unknown credits" | picker "Unknown cr", drawer "Unknown credits" |

- The words are the same on all surfaces. The plan card says "Unknown" without "credits". That form is older (a missing course already showed "Unknown"). Not a finding.
- The picker keeps "Prerequisite eligibility needs advisor review." That gap belongs to #172. Correctly left out.

### PR body against the verify record

| Claim | Record | Result |
|-------|--------|--------|
| `npm test` 529 / 529 | `verify-test.log` tail: tests 529, pass 529, fail 0 | Accurate |
| `npm run build` exit 0 | `verify-build.log` "Build complete.", summary exit 0 | Accurate |
| Mutation 7 of 7 killed | `mutation.log` M1-M7 KILLED; M1 first survived, disclosed | Accurate |
| Live walk 60 pass, 0 fail, 390 and 1280 | `live-walk.log`: 60 PASS, 0 FAIL, `RESULT PASS` | Accurate |
| Record head `530bd3b7` vs PR head `d5242ab4` | `git diff --stat 530bd3b7 d5242ab4`: 8 record files only | Accurate; code is the same |
| 8 new tests, 1 changed pinned text | 8 `+test(` lines; 1 changed literal at `tests/planner-page.test.ts:338` | Accurate |
| Node 22 locally, CI uses Node 24 | Summary says node v22.23.5 | Disclosed |
| "requirementBadge(course) ... (all 4 callers changed)" | 5 call sites in 4 files | Small miscount, see PM326-5 |

### Design and goal alignment

- No `design.md` or plan exists for #173. The design is the issue text plus the UA review. The PR follows it and makes no silent fork.
- The PR stays on goal. It moves the "Needs review" story from the status pill to every card. No side quest. No gold-plating: the picker, explorer filter and term total stay out, and the body says so.
- Cheaper route: none better. The PR reuses `isPlaceholderCourse` and `prerequisitePathToTarget`. It adds one constant and one small helper.

### Scope honesty

- No TODO, no mock, no skipped or deleted test. The one changed pinned text adds the step. It removes no assertion.
- Deferrals named in the PR body: rail parenthesis, the "Every course on this path ..." line, the "unknown code" warning, picker words (#172).
- Deferrals named only in the TL review: explorer 0-credit filter, term total, two credit helpers, two test gaps.
- None of these deferrals has a tracked issue yet. See PM326-4.

### Records in scope

- `artifacts/issue-173/` holds 8 files, 3,826 lines. `verify-test.log` is 3,189 of them.
- `AGENTS.md` rule 5 asks to commit verification records. The repo already does this (`artifacts/issue-290/`). In scope. Size is noise only. Not a finding.

### Merge-danger callout for other branches

- `requirementBadge` signature: called out in "Merge Danger". Good.
- Changed pinned text (CY 5200 card, `tests/planner-page.test.ts:338`, a #166 test): named in "Evidence" only, not under "Merge Danger". Open branches checked: #327 (TL scratch merge 109/109 pass) and #329 (records, docs and `tests/audit-decisions.test.ts` only, no overlap). No branch breaks today. See PM326-5.

### Stance on each tech_lead finding

| TL finding | Stance | Reason |
|------------|--------|--------|
| TL326-1 (low) `nextStep` kind guard has no test | Agree, low | Code is correct today. A mutant survives, so a future edit can give the advisor step to a "not in catalog" warning. Add a one-line contrast case in the follow-up. Not fix-now (low). |
| TL326-2 (low) roadmap-mode route has no test | Agree, low | Roadmap preview hides the path card, so the risk is a wrong OR alternative in one label. Follow-up. |
| TL326-3 (low) explorer "0 credits" filter lists placeholders as "Unknown credits" | Agree, low. Add a note | Outside UA-3 (UA-3 names the inspector). But #326 creates this mismatch: before, filter and card both said 0. It is a new same-screen contradiction, so it must go into the follow-up, not only stay in a review file. |
| TL326-4 (low) `creditLabel` vs `creditsLabel` | Agree, low | Latent. No placeholder reaches `creditsLabel` today. Follow-up. |
| TL326-5 (low) term total counts a placeholder as 0 | Agree, low | Older than #326. #326 makes it more visible (card says "Unknown", total adds 0). Follow-up; the total can say "+ unknown". |
| TL326-6 (low) review mapping in 3 places, no `useMemo` | Agree, low | Code health only. No user effect. Note in the follow-up; no separate work needed. |
| TL note: rail long parenthesis (UA-1) | Partly met, accepted | The checkbox asks for a next step and a heading. Both exist. The cause stays buried in the rail. Named in the PR body. See PM326-2. |
| TL note: GE 1111 line "Every course on this path ... cannot be added." | Low, accepted | The line is the reason the Apply button is off (`lib/plan.ts:367`). It sits under "Suggested: confirm it with your advisor." and is not false. UA-3 in the #166 review listed it, but the #173 checkbox does not. See PM326-3. |

### Own findings

#### PM326-1 (low) Mixed plan: the rail heading still says "Why is this blocked?" over an unverified item

- Where: `components/planner-board.tsx:225`; pinned at `tests/planner-page.test.ts:396`.
- Reason: UA-1 asks for "a heading that fits an unverified item". The heading changes only when every issue is a warning. A plan with one unmet course and CY 5200 shows CY 5200 under "blocked". The item itself has the Info icon and the advisor step. The PR body names the limit ("only when every issue is a warning").
- Fix: a neutral heading for the mixed case (for example "What needs attention?"). It is a one-line change, but it is low. Follow-up.
- Fix-now: no.

#### PM326-2 (low) UA-1: the student still does not see why the rule is unverified

- Where: rail message pinned at `tests/planner-page.test.ts:339`; plan card at `components/planner-board.tsx:145`.
- Reason: the #166 UA-1 text says the student "does not learn why the check is uncertain or what to do". "What to do" is fixed. "Why" ("graduate program admission") is still the last item of a long parenthesis in the rail, and the plan card gives no cause. Named in the PR body.
- Fix-now: no. Follow-up.

#### PM326-3 (low) GE 1111 path card: repeated and redundant reason text

- Where: live walk INFO line, `artifacts/issue-173/live-walk.log` (GE 1111 path card text); source `lib/validation.ts:177` and `lib/plan.ts:367`.
- Reason: the card reads "Could not verify unverified requirement: Course details for GE 1111 are unavailable ..." and then "Corequisite checked separately: unverified requirement: Course details for GE 1111 ...". The same cause shows two times, and "Could not verify unverified" repeats itself. Then "Every course on this path is already in your plan or history, or cannot be added." follows. The text is older than #326 and the card now matches its status, so UA-3 is met. A fast phone reader still gets three lines of noise.
- Fix-now: no. Follow-up.

#### PM326-4 (low) Deferrals live only in the PR body and in review files

- Where: PR body "Not in this PR"; TL326-1 to TL326-6.
- Reason: "Fixes #173" closes the issue on merge. The deferred items then have no open tracker. A closed PR body is hard to find. The #166 review shows the cost: its follow-ups only became #173 because someone filed them.
- Fix: file one follow-up issue after the merge (name below). Do not hold the merge for it.
- Fix-now: no.

#### PM326-5 (low) PR body small accuracy gaps

- Where: PR body "Root changes" and "Merge Danger".
- Reason: "all 4 callers changed" is 5 call sites in 4 files (`course-card.tsx:71`, `course-graph.tsx:338`, `course-graph.tsx:716`, `pathways-workspace.tsx:154`, `planner-board.tsx:105`). The changed #166 pinned text (`tests/planner-page.test.ts:338`) is not under "Merge Danger". No open branch breaks today (#327, #329 checked).
- Fix: optional PR body edit. No code.
- Fix-now: no.

### Fix-now list (single fix round)

Empty. No high or medium finding exists inside #173 scope.

### Follow-up issue (name only; do not file)

**"Unverified and placeholder follow-ups after #173: mixed rail heading, cause text, GE 1111 card text, 0-credit filter, term total"**

Contents:

1. PM326-1: neutral rail heading for a mixed plan.
2. PM326-2: show the cause of an unverified rule in short form on the card or rail.
3. PM326-3: GE 1111 path card: drop the repeated corequisite reason and "Could not verify unverified".
4. TL326-3: explorer "Credits" filter: put placeholders under "Unknown", not "0 credits".
5. TL326-5: term credit total: mark when a placeholder adds unknown credits.
6. TL326-4: one credit helper for `creditLabel` and `creditsLabel`.
7. TL326-1, TL326-2: two contrast tests (kind guard of `nextStep`; roadmap-mode route).
8. TL326-6 (optional): one shared "is review" helper.

### Merge order

Agree with tech_lead. #326 and #327 merge clean in either order. Merge the first to pass. Then merge `master` into the second and run `npm run typecheck`, `npm test`, `npm run build` locally (GitHub Actions is off on this org). #329 has no overlap with #326.

---

## Seat: User advocate review: PR #326 (fixes #173) at d5242ab

- Repo: `johnyuencm/CoursesPlanner`
- Branch: `claude/173-unverified-next-step`, head `d5242ab4168d040f7351c4b93d958be6c0adbd7d`
- Seat: user_advocate, last seat, after tech_lead PASS and project_manager PASS
- Date: 2026-12-23

### Verdict

**PASS.** No high finding. No medium finding. Three new low findings (UA326-1 to UA326-3). The fix-now list is empty.

The student can now act on an unverified rule. The words are the same on every surface. "Blocked" shows only when a real prerequisite is missing.

### User and job

- User: a student who plans courses and meets an unverified rule (CY 5200, "graduate program admission") or a placeholder course (GE 1111).
- Job: know the next step, see no false "blocked", see the same message on every surface, and see no wrong credit number.

```text
unverified rule only ---> "Needs review" pill + "Suggested: confirm it with your advisor."
                          rail heading "What needs review?"
                          path card "needs review", no count, no earliest term
unverified + unmet ----> unmet course: "Prereq unmet", no advisor step
                          unverified course: "Needs review" + advisor step
                          rail heading "Why is this blocked?"   (PM326-1)
placeholder (GE 1111) -> badge "Not in this catalog", credits "Unknown"
real 0 credits ---------> CS 6954 keeps "0 credits"
OR rule (EECE 2150) ----> "Earliest take term" = route of the path card
```

### Live check (production runtime)

- Scratch copy of `d5242ab` (git archive, not the PR worktree). `npm ci` exit 0. `npm run build` exit 0. `npm start` (vite preview, workerd, port 3000).
- Playwright Chromium, 390x844 and 1280x900, a new browser context per flow.
- PR walk rerun (`artifacts/issue-173/live-walk.cjs`): 60 PASS, 0 FAIL, `RESULT PASS`.
- Own walk: 28 PASS, 0 FAIL, `RESULT PASS`. 0 page errors, 0 console errors.
- Server stopped. `dist` and `.next` deleted. Logs and screenshots are scratch logs and are not committed.

| Flow | 390 | 1280 | Live text |
|------|-----|------|-----------|
| Only CY 5200 on the plan: rail heading | PASS | PASS | "What needs review?" |
| Only CY 5200: plan card step | PASS | PASS | "Prerequisite could not be verified. Suggested: confirm it with your advisor." |
| Only CY 5200: rail item step | PASS | PASS | rail item ends with "Suggested: confirm it with your advisor." |
| CY 5200 map inspector path card | PASS | PASS | label "Why CY 5200 needs review", title "Why does this need review?", no count, no earliest term |
| CY 5200 inspector "Earliest take term" | PASS | PASS | "Needs review" (no term) |
| CY 5200 drawer path card (keyboard Enter) | PASS | PASS | label "Why CY 5200 needs review" |
| Mixed plan (CY 5200 + CY 5065): rail heading | PASS | PASS | "Why is this blocked?" |
| Mixed plan: CY 5065 card | PASS | PASS | pill "Prereq unmet", line "Prerequisite not met.", no advisor step |
| Mixed plan: CY 5200 card | PASS | PASS | pill stays "Needs review", step shown |
| GE 1111 plan card | PASS | PASS | badge "Not in this catalog", credits "Unknown" |
| CS 6954 plan card (real 0 credits) | PASS | PASS | "0 credits" |
| EECE 2150 "Earliest take term", empty plan | PASS | PASS | "After ENGR 155M, MATH 2341, PHYS 1155, EECE 2140" (path card: same 4 courses) |
| EECE 2150 with GE 1111 planned (first run, plan kept) | INFO | INFO | take term "After GE 1111, MATH 2341, PHYS 1155, EECE 2140"; path card route GE 1111 "Planned" + same 3 courses. Both surfaces agree. |

### Accessibility

- Path card accessible name changes with the state: "Why CY 5200 needs review" or "Why EECE 2150 is blocked". A screen reader hears the right state.
- Plan card: the status is text ("Needs review", "Prereq unmet"), not color only. The warning line sits in `role="status"`. The ARIA tree of the CY 5200 card reads "Needs review ... status: Prerequisite could not be verified. Suggested: confirm it with your advisor."
- GE 1111 card ARIA tree reads "Needs review Not in this catalog Unknown".
- Contrast of the "Needs review" pill: `rgb(138, 86, 10)` on `rgb(251, 241, 221)`, 5.48:1. It passes WCAG AA for small text.
- Keyboard: "Full course details" has a 2px solid focus outline. Enter opens the drawer. Escape closes it and focus goes back to the button (PR walk PASS). Ctrl+F opens the map find box (PR walk PASS). Tab from the picker search goes to the result (PR walk PASS).

### Stress walk (designing-ux-mechanics)

Config: DS map (`?focus=EECE 2150`) as home; screens: course drawer, planner, picker over planner; lists: planner catalog and CY 5200 map catalog (`/api/catalog` delayed 2.5 s).

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Course drawer (EECE 2150) | PASS | 0 press(es) |
| N2 | Back (system) reaches home within 2 presses | Planner (DS) | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Picker over planner | PASS | 2 press(es) |
| D1 | No empty state before the first answer | Planner catalog (DS) | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Planner catalog (DS) | PASS | CLS 0.058 |
| D1 | No empty state before the first answer | Map catalog (CY 5200) | FAIL | ".empty-state" visible while loading |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Map catalog (CY 5200) | PASS | CLS 0.000 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

Notes on the table:

- D1 FAIL on the map is a false positive of my config. The app uses the class `.empty-state` also for its loading message. A probe read the text while the catalog was delayed: "Loading the course map. Reading the official catalog and the plan saved in this browser." No false "empty" text shows. Manual result: PASS.
- N2 "0 presses" for the drawer: the inspector heading (home marker) stays visible under the drawer. A manual probe: system back closes the drawer, and the URL stays on the map. Manual result: PASS.
- A1, A2, N3: NOT TESTED by the script. The app is local-first. "Add to semester" sends no network request, so the request count cannot apply.

### Manual checklist items

| # | Result | Reason |
|---|---|---|
| N1 | PASS | Back from drawer, picker and planner lands on the previous screen (probe and stress walk). |
| N4 | PASS | `?focus=GE 1111`, `?focus=CY 5200` and `?focus=EECE 2150` open the inspector on that course. |
| N5 | NOT TESTED | No scroll-restore change in this PR. |
| N6 | PASS | `?focus=` reload opens the same course. |
| L2 | PASS | Escape and system back close the drawer the same way. Backdrop tap not tested. |
| L3 | PASS | Focus returns to "Full course details" after Escape (PR walk). |
| L4 | PASS | No new confirm dialog. |
| D2 | NOT TESTED | Not changed by this PR. |
| D3 | PASS | CLS 0.058 and 0.000. |
| D4 | NOT TESTED | Not changed by this PR; no API error path changed. |
| D5 | NOT TESTED | Not changed by this PR. |
| A3, A4, A5 | NOT TESTED | No network send in the changed flows. |
| A6 | PASS | No costly action added. "Add prerequisite chain to plan" is reversible (Remove on the card). |
| M2 to M5 | NOT TESTED | No motion or live data change in this PR. |

### Shneiderman rules

| Rule | Note |
|------|------|
| Consistency | PASS. "Needs review", "Suggested: confirm it with your advisor.", "Not in this catalog", "Unknown" are the same on plan card, rail, inspector, drawer, map node and picker. Small gap: the plan card line uses a warning triangle for a review item (UA326-1). |
| Shortcuts | PASS. Ctrl+F map find and keyboard picker work. No new shortcut needed. |
| Informative feedback | PASS. Each unverified item names one action. A real block keeps its count and earliest term. |
| Closure | PASS for review-only plans ("What needs review?"). Mixed plans keep "Why is this blocked?" (PM326-1). |
| Simple error handling | PASS. The student is told what to do, not only the status. The cause stays long in the rail (PM326-2). |
| Easy reversal | PASS. Each plan card keeps Remove, Move, Mark completed and Mark waived. |
| Internal locus of control | PASS. The advisor step is a suggestion. The student can still add the course. |
| Short-term memory load | Mostly PASS. The review path card shows the long OR text two times (UA326-3, same class as PM326-3). |
| Clarity and hierarchy | PASS. Pill, badge and credits sit in one row. The step is in the same line as the headline. |
| Accessibility | PASS. See above. No information by color alone. |

### Findings

#### UA326-1 (low) Plan card shows a warning triangle on a "Needs review" line

- Where: `components/planner-board.tsx:145` (`<TriangleAlert size={14} />` for every issue). The rail uses `Info` for a warning (`components/planner-board.tsx`, audit issue icon).
- Live: CY 5200 card shows the amber triangle next to "Prerequisite could not be verified. Suggested: confirm it with your advisor." The rail shows an "i" icon for the same item.
- Effect: a small visual false alarm. The text and the pill are correct, so no user is misled by the icon alone. The line is older than #326.
- Fix-now: no. Follow-up.

#### UA326-2 (low) "Add prerequisite chain to plan" on a review card adds only the target

- Where: `components/target-path.tsx:168`; review path card of CY 5200 (map inspector and drawer).
- Live: the button is on and adds CY 5200 only. The status text reads "CY 5200 added along the path to CY 5200. Review the plan checks for prerequisites and corequisites."
- Effect: the label promises prerequisites, and the result names the course two times. The action is correct and reversible. The text is older than #326; the TL probe shows the action is kept on purpose.
- Fix-now: no. Follow-up.

#### UA326-3 (low) Review path card of CY 5200 shows the long cause two times

- Where: inspector and drawer path card for CY 5200.
- Live: "Requires one of the alternatives in (CS 2550 ... OR unverified requirement: graduate program admission)." and then the node detail "Prerequisite could not be verified: (CS 2550 ... graduate program admission)."
- Effect: same class as PM326-3 (GE 1111) and PM326-2 (cause at the end of a long parenthesis). A phone reader scrolls past the same 200 characters two times.
- Fix-now: no. Add to the PM326-2/PM326-3 follow-up item.

### Live evidence for older lows (no new ID)

- TL326-5 confirmed live: a Fall 2026 term with GE 1111 ("Unknown") and CS 6954 ("0 credits") reads "0 planned credits". The total gives no sign that one value is unknown. Low, older than #326, already in the follow-up.
- PM326-1 confirmed live at both widths.

### Stance on TL and PM findings

Agree with all TL326-1..6 and PM326-1..5 as low. None blocks the student from the job. The follow-up issue must hold them and UA326-1..3.

### Fix-now list

Empty.
