---
reviewed_head_sha: bfe942f9ca635cfe2d31d5f91b156fa2660fc79d
---

# Review: PR #343 at `bfe942f9` (fixes #73, T9 pathways per program with an empty state)

- Head: `bfe942f9ca635cfe2d31d5f91b156fa2660fc79d` (merge `55f2aaa7` brought `master` `369b21ba`, which holds PR #342 / #76)
- Base: `master` `369b21ba`
- Panel: tech_lead, project_manager, user_advocate, all at `bfe942f9`. No fix round (the code fix-now list is empty).
- Follow-up issue: #344 ("Before a second pathway file: drop stale pathway edits and career targets, and finish the per-program registry"), child of #60.

## Panel result

```mermaid
flowchart LR
  TL["tech_lead bfe942f<br/>PASS: TL343-1 medium (not fix-now), 3 low"] --> PM["project_manager bfe942f<br/>PASS: 2 merge preconditions"]
  PM --> PRE["preconditions<br/>#344 filed, PR body patched"]
  PRE --> UA["user_advocate bfe942f<br/>PASS, 2 low"]
  UA --> M["merge to master"]
```

| Seat | Head | Verdict | Open items |
|------|------|---------|------------|
| tech_lead | `bfe942f9` | PASS | TL343-1 medium and TL343-2, TL343-4 low: #344. TL343-3 low: accepted (raw logs). |
| project_manager | `bfe942f9` | PASS | PM343-1: #344 filed and linked on #60. PM343-2: PR body patched. PM343-3 low: the merge record has raw logs of the verify (scratch, not committed) and quotes the counts. |
| user_advocate (final gate) | `bfe942f9` | PASS | UA343-1 low: item 7 of #344. UA343-2 low: no follow-up. |

## 1. Tech lead review (`bfe942f9`)

- Head: `bfe942f9ca635cfe2d31d5f91b156fa2660fc79d`. Base: `origin/master` `369b21ba` (re-fetched; merge-base = `369b21ba`, so the head contains master).
- Worktree: `/home/user/workspace/CoursesPlanner/.worktrees/tp-73`. I wrote nothing there. `git status --porcelain` is empty at the end.
- Seat: tech_lead (architecture, correctness, tests, operations, security).

### Verdict

**PASS.** There is no high finding. The one medium finding (TL343-1) cannot occur at this head. It becomes real only when a second pathway file is added. It needs a tracked follow-up, not a fix in this PR.

### Checks I ran

| Check | Result |
|-------|--------|
| `npm run typecheck` (worktree) | exit 0 |
| `npx tsx --test` on the 6 changed/new test files | exit 0: 69 tests, 69 pass, 0 fail, 0 skipped |
| Grep for direct reads of `config/pathways.json` in app, components, lib | Only `lib/pathways.ts:5`. Tests read the file directly, which is fine (fixture). |
| Grep for `until #73`, `pathwaysFitCatalog`, `pathwayRobots` outside docs and artifacts | 0 hits. No dead export remains. |
| Merge check: sorted `-U0` patch of `1d76a76e..acef801d` vs `369b21ba..55f2aaa7` (app, components, lib, tests) | Same, except the one expected line in `course-card.tsx` (`catalog` from #76 + `catalogKey` from #73). `55f2aaa7..bfe942f9` changes only `verify-summary.txt`. |
| Own mutation A (scratch copy): remove `paths={pathways.length > 0}` from `CourseDetail` | **MISSED.** 108/108 tests pass (program-pathways, planner-page, quarter-calendar, roadmaps-selector, explore-loaded-status, catalog-view). See TL343-2. |
| Own mutation B (scratch copy): path page `generateStaticParams` ignores params and returns the MSCS Seattle paths | CAUGHT: 4 of 11 tests in `tests/program-pathways.test.ts` fail. |
| Records in `artifacts/issue-73/`: scratch paths, machine paths, emails, secrets | 0 hits. |
| `git diff --check origin/master...HEAD` | 14 lines in `verify-build.log`, 1 in `verify-typecheck.log`. Code-only (`-- . ':!artifacts'`): exit 0. |

Scratch logs are not committed.

### Acceptance criteria

```text
AC1 MSCS Seattle works as today under its key   -> PASS  (registry entry DEFAULT_CATALOG_KEY; tests pin ids, path pages, sitemap, Become control, course "Paths that use it")
AC2 no pathway file -> empty state               -> PASS  (PathwaysWorkspace -> NoPathways; server and client use the same catalogKey prop, so no hydration split)
AC3 edits stored per catalog key                 -> PASS  (catalogStorageKey = coursesplanner:v2:<key>:pathways; this was already true before #73; v1 key migrates only for the default key)
```

- Server and client: `catalogKey` comes from the URL and is fixed per provider (`components/app-provider.tsx:185`). The empty state renders on the server before the catalog loads. A test pins this.
- 404 and robots: `programPagePaths` lists only the program's own path pages (`lib/course-pages.ts:58`). So `worker.ts` (`lib/not-found.ts`) and the route (`dynamicParams = false`, `generateStaticParams` keyed by parent params) both give 404. The empty Paths page has `noindex, follow` and is not in the sitemap.
- Career target: restored only when it names a path of the program (`components/app-provider.tsx:345`). The only writers are the Paths picker and the Become select, and both show only the program's own paths.
- #76 behaviour after the merge: `{words.credits}` in `course-dialogs.tsx`, `catalog.termCalendar` in `overview.tsx`, `target-path.tsx` and `course-graph.tsx`, `calendarSwaps` in `app-provider.tsx` are all present. The patch check above shows the merge added no other change.

### Findings

#### TL343-1 (medium): stale pre-#73 edits revive when a program gets its first pathway file

- Where: `components/pathways-workspace.tsx:88-92` (load of saved edits), `lib/pathways.ts:9` ("Add a program's file here."), `components/pathways-workspace.tsx:58` (comment that admits the stale copies).
- Reason: before #73, each Map-tier program showed the MSCS Seattle paths. A user could save edits of them under that program's key. #73 hides them, but does not remove them or mark their source. `PersonaWorkspace` replaces the whole default list with the saved list. `validPathways` checks only shape and the course-code grammar, which all Northeastern keys share.
- Repro (future): add a pathway file for `northeastern/computer-science-mscs-976b977119` in `PATHWAYS`. A browser that saved edits there before #73 then shows edited copies of the MSCS Seattle paths on the Boston Paths page, not the Boston file. This breaks the #73 rule "never another program's advice". The same holds, in a smaller way, for a stale `career-target` whose id matches a new path id.
- The PR text says a second pathway file "needs one registry line". That line also brings back this stale data. Nothing in code or tests warns the person who adds it.
- Fix-now: **no**. No second pathway file exists at this head, so no user can reach it.
- Follow-up: a new issue under #60. Block the ticket that adds the second pathway file on it, and link it from the registry comment.

#### TL343-2 (low): the "Required by" guard in the course detail drawer has no test

- Where: `components/course-dialogs.tsx:36`.
- Repro: my mutation A removes `paths={pathways.length > 0}`. All related test files stay green (108/108). The live walk checks only `.course-card` rows on Courses (`artifacts/issue-73/live-walk.cjs:118-123`), not the drawer.
- Effect of a regression: the drawer shows "Required by 0 pathways". This is noise, not another program's advice. The PR body claims this behaviour, so the claim is unverified.
- Fix-now: no (low).
- Follow-up: none needed; optional test in a later Paths ticket.

#### TL343-3 (low): two committed raw logs fail `git diff --check`

- Where: `artifacts/issue-73/verify-build.log` (trailing spaces in the vinext route table), `artifacts/issue-73/verify-typecheck.log` (blank line at EOF).
- Reason this is fine: they are verbatim tool output. `master` already has raw logs with the same trailing spaces (for example `artifacts/issue-173/verify-build.log`, 13 such lines). `.github/workflows/ci.yml` does not run `diff --check`. The code-only check exits 0.
- Fix-now: no. Follow-up: none.

#### TL343-4 (low): the registry has no tie to `CATALOGS`, and it bundles every pathway file into the client

- Where: `lib/pathways.ts:10-12`.
- Reason: a `PATHWAYS` key that is not in `CATALOGS` (a typo, or a later unpublished program) is dead and no test sees it. The test "every course of the paths of a program has a course page" walks only `CATALOGS` keys. Also, the static JSON import puts every pathway file in the client bundle of every program. This is fine for one file. It conflicts with the #60 direction "snapshots come from static assets, not from the Worker bundle" when many programs get files.
- Fix-now: no (low; one file today).
- Follow-up: #60 (the same ticket as TL343-1 can carry it).

### Architecture note

The registry `programPathways(catalogKey)` is the right seam for this step. It mirrors `CATALOGS`, it has no Node imports, and every consumer (server pages, sitemap, worker 404 set, client views) now reads through it. `Object.hasOwn` blocks `__proto__`, `constructor` and similar keys, and a test pins this. The shared `NONE` array keeps `useMemo` deps stable. The open items for #60 are TL343-1 and TL343-4.

### Tests note

The new tests pin behaviour, not shape. They render real server pages and mount the real provider with a fake DOM, and fetch is the only stub. The 4 removed "until #73" tests asserted `noindex` on Map-tier path pages. Their replacement asserts a stronger fact: no path page exists (404) and Paths is not in the sitemap. This is not a loosened test. The tests that moved from `test/...` keys to `DEFAULT_CATALOG_KEY` (`catalog-retry-focus`, `explore-loaded-status`, `set-target-focus`) did so because only that key has paths now. Each still asserts its original behaviour, and `explore-loaded-status` adds positive and negative "Pathway relevance" checks.

## 2. Project manager review (`bfe942f9`)

- PR state: open, not merged (re-checked with `gh api repos/johnyuencm/CoursesPlanner/pulls/343`).
- Head: `bfe942f9ca635cfe2d31d5f91b156fa2660fc79d`. Base: `origin/master` `369b21ba` (the head contains it through merge `55f2aaa7`).
- Worktree: `/home/user/workspace/CoursesPlanner/.worktrees/tp-73`. I wrote nothing there. `git status --porcelain` is empty at the end.
- Seat: project_manager (scope, acceptance, honest done-state). Debate turn: one, after tech_lead.

### Verdict

**PASS.** All 3 acceptance criteria are met with evidence. There is no high finding and no code fix-now item, so there is no fix round.

There is one merge precondition that is not code: file the follow-up issue in PM343-1 before the merge. The deferred items have no home now.

### Checks I ran

| Check | Result |
|-------|--------|
| `npm test` at `bfe942f9`, Node v22.23.5 | exit 0: 597 tests, 597 pass, 0 fail, 0 skipped. Matches the PR body. Scratch logs are not committed. |
| `artifacts/issue-73/verify-test.log` | `# tests 565`, `# pass 565`, `# fail 0`. Matches. |
| `artifacts/issue-73/live-walk.log` | last line `97 PASS, 0 FAIL`. Matches. |
| `artifacts/issue-73/mutation.log` | M1 to M6 CAUGHT, `RESULT: every mutation caught; source restored`. Matches. |
| Open issues: search for "pathway file", "second pathway", "overlay", "career direction", "Persona", "stale", "localStorage" | No open issue holds any of the four "Seen, not changed" items. No issue under #60 adds a second pathway file. |
| #60 child tickets T1 to T24 | Only #73 is about pathways. No ticket adds a pathway file for another program. |
| Records style | `artifacts/issue-73/` has the same layout as `artifacts/issue-76/` and `artifacts/issue-173/` (summary, raw step logs, walk, mutation, screenshots). |

### Acceptance criteria

```text
AC1 MSCS Seattle works as today under its key  -> MET
    lib/pathways.ts:10-12 (DEFAULT_CATALOG_KEY -> config/pathways.json)
    tests/program-pathways.test.ts; live walk: 5 personas, Become control, /pathways/systems 200, "Required by" kept
AC2 no pathway file -> empty state              -> MET
    components/pathways-workspace.tsx:53-67 (PathwaysWorkspace -> NoPathways)
    tests/pathways-page.test.ts (+1), tests/program-pathways.test.ts; walk at 390x844 and 1440x900; mutation M1 caught
AC3 edits stored per catalog key                -> MET
    components/pathways-workspace.tsx:88, :123 (readCatalogValue / writeCatalogValue with catalogKey)
    test "pathway edits are stored per catalog key, and a program with no pathway file never shows them (#73)"
```

- "What to build" rule "never another program's advice": met at this head. The walk checks that pre-#73 edits and a pre-#73 career target do not show on Boston MSCS. The rule can break later. See TL343-1.
- "Fixes #73" closes the issue honestly. Nothing in the 3 criteria is partial or mocked.

### Design and goal alignment

- The change follows #60 "Pathways per program": files are optional and keyed by catalog key. It does not fork the design.
- The registry `programPathways(catalogKey)` is the smallest seam. Every consumer reads through it. No side-quest. No gold-plating.
- The removal of the interim "until #73" tests is honest. The new tests assert a stronger fact (404 and no sitemap entry).

### Stances on tech_lead findings

#### TL343-1 (medium): stale pre-#73 edits revive with a new pathway file. Stance: AGREE medium, AGREE not fix-now.

Decision: a blocking follow-up is enough. It is not inside #73 scope as a code fix. Reasons:

1. The 3 criteria and the "never another program's advice" rule hold at this head. The walk proves the stale data stays hidden.
2. The risk needs a code change to occur: a second entry in `PATHWAYS` (`lib/pathways.ts:10-12`). No ticket plans that change.
3. A fix now cannot be complete. The proposed id filter fails when a new file uses the same ids (a copy of the MSCS Seattle file would). A sweep on page load misses users who do not visit before the new file ships. Only a storage marker or a per-file storage version is complete. That fix is one line in the change that adds the file (for example, a new storage name for that key). A fix now is speculative format work.

Condition: tech_lead proposes to block "the second-pathway-file ticket". That ticket does not exist. So the new follow-up issue must be the gate itself. File it before the merge (PM343-1).

#### TL343-2 (low): no test for the "Required by" guard in the drawer. Stance: AGREE low.

There is no fix round, so it does not ride one. Put it as an item in the PM343-1 issue. The drawer change (`components/course-dialogs.tsx:36`) is claimed in the PR body but no test proves it. A regression shows "Required by 0 pathways", which is noise, not another program's advice.

#### TL343-3 (low): two raw logs fail `git diff --check`. Stance: AGREE, no action.

The logs are verbatim tool output. `master` has the same pattern. The PR body names it. CI does not run the check.

#### TL343-4 (low): registry not tied to `CATALOGS`; every file goes into the client bundle. Stance: AGREE low, follow-up.

Put both parts in the PM343-1 issue. The bundle part also fits #87 (T24 CPU and static-file budget). Name #87 in the new issue.

### Project manager findings

#### PM343-1 (medium): the deferred items have no home. Code fix-now: no. Merge precondition: yes (tracker step).

- Where: PR body "Seen, not changed" (4 items); `components/pathways-workspace.tsx:58`; `app/[universityId]/[programId]/pathways/page.tsx:17` (`shortcut:`); `lib/pathways.ts:9`.
- Reason: no open issue holds the stale storage, the Paths description shortcut, the "Persona overlay" help text or the "career direction" text. No ticket adds a second pathway file, so nothing blocks the risk in TL343-1. A deferral without a tracked home is hidden incompleteness.
- Action before merge: file one issue under #60 (proposed title and items below). Add a comment to PR #343 or #73 that links it.

#### PM343-2 (low): one PR body sentence is true only for now. Fix-now: no.

- Where: PR body, "Seen, not changed", item 4: "Edits and a career target saved under a no-path key before #73 stay in localStorage. They never show."
- Reason: "never" holds only while that key has no pathway file. With a file, they show (TL343-1).
- Action: when the follow-up issue exists, edit the PR body to say "They do not show while the program has no pathway file. See #<new>." This is a text edit, not a code fix round.

#### PM343-3 (low): the merge verify has a summary but no raw logs. Fix-now: no.

- Where: `artifacts/issue-73/verify-summary.txt`, section "Merge of master (#342)".
- Reason: the 597-test, Node 24, build and 96/96 walk results at the merge are text only. The #73 head has raw logs. I re-ran `npm test` at `bfe942f9` on Node 22: 597/597, exit 0. So the main claim is now confirmed. Node 24 and the 96/96 walk stay unconfirmed by me. Low, because CI does not run on this org and the #73-side logs and the #342 logs exist.

#### Out-of-scope notes of the implementer: homes

| Note | Advice of another program? | Home |
|------|---------------------------|------|
| "Persona overlay" help text on every map | No. General help. The toggle shows only with a career target. | New issue (PM343-1), copy item, low |
| "career direction" text in critical path messages | No. Same reason. | New issue (PM343-1), copy item, low |
| Paths description `shortcut:` (`pathways/page.tsx:17`) | No at this head. Yes when a second file arrives. | New issue (PM343-1), required before the second file |
| Stale no-path keys in localStorage | No at this head. Yes when a second file arrives (TL343-1). | New issue (PM343-1), required before the second file |

### Fix-now list (code)

Empty. No fix round.

### Merge preconditions (not code)

1. File the follow-up issue below under #60. Acceptance: the issue exists, is linked from #60 and from PR #343 (or #73), and lists all items.
2. Edit the PR body sentence in PM343-2 to name the condition and link the new issue.

### Follow-up issue (proposed; filed as #344)

Title: `Before a second pathway file: drop stale pathway edits and career targets, and finish the per-program registry`

Parent: #60. Blocks: any change that adds an entry to `PATHWAYS` in `lib/pathways.ts`.

Items:

1. TL343-1. Saved pathway edits and a saved career target written before #73 under a key with no pathway file must never show when that key gets a file. Suggested: a per-file storage version or a source marker in the saved value. Test: save MSCS Seattle edits under key K, add a file for K, open Paths for K: the file's paths show, not the saved copies.
2. Update the registry comment at `lib/pathways.ts:9` to point to item 1.
3. Build the Paths page description from the program's file (`app/[universityId]/[programId]/pathways/page.tsx:17` `shortcut:`).
4. TL343-4. A test that every `PATHWAYS` key is in `CATALOGS`. Load pathway files per program, not as one static import in the client bundle (see also #87).
5. TL343-2. A test for the "Required by" guard in the course detail drawer (`components/course-dialogs.tsx:36`).
6. Copy, low: the map help text and inspector tip name the "Persona overlay"; critical path messages say "career direction". Hide or reword them for a program with no pathways.

## 3. User advocate review and final gate (`bfe942f9`)

- PR state: open, not merged (re-checked with `gh api repos/johnyuencm/CoursesPlanner/pulls/343` at 13:11 UTC).
- Head: `bfe942f9ca635cfe2d31d5f91b156fa2660fc79d`. Base: `origin/master` `369b21ba` (re-fetched).
- Seat: user_advocate (last seat). I wrote nothing in the worktree `tp-73`.
- Live check: a scratch copy of the head (`git archive`), `npm ci` exit 0, `npm run build` exit 0, `vite preview` with workerd on 127.0.0.1:8873. I stopped the server by its process group. The port is free after.

### Verdict

**PASS.** I find no high and no medium finding. The job-to-be-done works live. Two low findings, not fix-now.

### The user and the job

A student plans a degree on a phone or a laptop. The student wants pathway advice only for their own program. When no advice exists, the student wants an honest empty state and a next step. The student wants their own pathway edits kept per program.

```text
Picker "/" --> Program overview --nav Paths--> Paths
                                        |
                 has pathway file? -----+----- no --> "No suggested paths for this program yet"
                        | yes                             [Open the course map] --> Explore
                        v
             5 personas, Become control, edits saved per catalog key
```

### Live results

| Run | Result |
|-----|--------|
| Repo walk `artifacts/issue-73/live-walk.cjs` | exit 0, `97 PASS, 0 FAIL` |
| Own probe 1 (`probe.cjs`) | 46 PASS, 7 FAIL. All 7 FAIL lines are probe errors, not product errors. I re-checked each in probe 2 (see below). |
| Own probe 2 (`probe2.cjs`) | exit 0, 6 PASS, 0 FAIL |
| Manual probes (D4, L3, N6) | as listed in the checklist below |
| Skill stress walk (`stress-walk.mjs`, phone size) | exit 0, 6 PASS, 0 FAIL (second run, see D1 note) |

Probe 1 FAIL lines, and why they are probe errors:

- "Change college or program reachable" at 390 px: the probe asked for visible links only. At 390 px the link is in the "Local plan menu". Probe 2 opens the menu and finds it: PASS.
- "no page errors" on other programs: the console error is the 404 document that the probe itself opened (`/pathways/systems`). Probe 2 lists every response with status 400 or more on Courses, Plan and Overview: none.
- "Plan uses semester words": the probe opened `/plan`, but the route is `/planner`. Probe 2 clicks the Plan nav link: PASS on both programs.

What I saw live:

| Check | Boston MSCS (no file) | MSCS Seattle (file) |
|-------|----------------------|---------------------|
| `/pathways` | 200, h1 "Paths", empty state title, body text, "Open the course map" | 200, 5 personas, Become control |
| `/pathways/systems` | 404 "Page not found. This page does not exist in the course map." Link "Pick a college and program" to `/` | 200 |
| Become control in the top bar | none | present |
| Course drawer "Required by" | none | present (TL343-2 behaviour holds at runtime) |
| Course drawer, Escape | closes, focus goes back to the course title button | closes |
| Plan words (#76) | "semesters" | "semesters" |
| Overview persona or Become text | none | present (expected) |
| Catalog request blocked | empty state still shows (it needs no catalog) | "The course catalog did not load" card with Try again |
| Align, Cybersecurity MS, Data Science MS | empty state 200, `/pathways/systems` 404 | n/a |

- Program switch through the real UI: Seattle Paths, Edit suggestions, rename to "My ML plan", Save on this device ("Suggestions saved on this device" shows). Then "Change college or program", the picker, Boston, nav Paths: the empty state shows, "My ML plan" does not. Then the picker, Seattle, nav Paths: "My ML plan" is still there. Restore all defaults offers Undo.
- Sizes: 390x844 and 1280x800. The repo walk also covers 1440x900.
- Dark mode: the app has no dark theme. With `prefers-color-scheme: dark` the colors stay the same as light. So contrast is the same in both: title 14.29:1, body 4.79:1, button 5.88:1. All are 4.5:1 or more.
- Keyboard on the empty state: Tab 1 is "Skip to content". Tab 13 reaches "Open the course map". The focus ring shows (repo walk). Enter opens Explore (repo walk).
- Quarter words (#76): no published catalog uses a quarter calendar. So I could only check the semester words live. The quarter words are covered by `tests/quarter-calendar.test.ts`, which the project_manager run includes (597/597).

### Stress walk table (stress-walk.mjs)

Config: home = Boston overview; screens = Boston Paths, Boston course drawer, Boston Paths then "Open the course map"; list = Seattle Paths with `/api/catalog` delayed 2500 ms.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Boston Paths (empty state) | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Boston course drawer | PASS | 2 press(es) |
| N2 | Back (system) reaches home within 2 presses | Boston Paths, then Open the course map | PASS | 2 press(es) |
| D1 | No empty state before the first answer | Seattle Paths personas | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Seattle Paths personas | PASS | CLS 0.000 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

D1 note: the first run gave D1 FAIL with the selector `.empty-state`. I checked the page during the slow load. The match was the loading box (`empty-state loading-state`, "Loading the course catalog"), not the "No suggested paths" state. The loading box reuses the `empty-state` class. The second run uses `.empty-state:not(.loading-state)`: PASS. The Seattle page never shows the "No suggested paths" state while the catalog loads.

Boston Paths is not in the D1 list on purpose. Its empty state is a fact of the build (no pathway file), not of the catalog answer. So it correctly shows at once.

### Checklist (manual items)

| # | Result | Note |
|---|--------|------|
| N1 | PASS | Back from Boston Paths after the picker switch lands on the Boston overview. |
| N2 | PASS | Stress walk. |
| N3 | NOT TESTED | No network send in the changed screens. Save writes to localStorage. |
| N4 | PASS | A direct `/pathways` URL opens the screen; back goes to the previous page. A direct path URL of a no-file program gives a 404 with a link to the picker. |
| N5 | NOT TESTED | Not changed by this PR. |
| N6 | PASS | Reload of Boston Paths shows the empty state again. |
| L1 | PASS | Stress walk. |
| L2 | PASS | Escape closes the course drawer. The repo walk and tests cover the close button. |
| L3 | PASS | Focus moves into the drawer, and goes back to the trigger after Escape. |
| L4 | PASS | Restore all defaults uses Undo, not a confirm dialog. |
| D1 | PASS | Stress walk (second run). |
| D2 | NOT TESTED | Not changed by this PR. |
| D3 | PASS | CLS 0.000 on Seattle Paths. The repo walk finds no loading box on Boston Paths. |
| D4 | PASS | Catalog blocked: Seattle shows the in-place error with Try again. Boston Paths needs no catalog and still shows the empty state. |
| D5 | NOT TESTED | Offline is not changed by this PR. |
| A1 | PASS | Persona press sets the Become control at once (repo walk). |
| A2 | NOT TESTED | No network send in the changed screens. |
| A3-A6 | NOT TESTED | No network send in the changed screens. |
| M1-M5 | NOT TESTED | No live data or new motion in this PR. M1 CLS is PASS above. |

### Interaction design (Shneiderman)

- Consistency: the empty state uses the house `EmptyState` component, the same h1 pattern and the same primary button as other pages.
- Shortcuts: frequent users keep the nav and the search. The empty state adds one direct link to the map.
- Informative feedback: the title says what is missing ("No suggested paths for this program yet"). The body says what to do without it.
- Closure: the no-path flow ends in one step (open the map). Save on Seattle shows "Suggestions saved on this device".
- Simple error handling: a wrong path URL gives a plain 404 with a way back to the picker.
- Easy reversal: Restore all defaults has Undo. Program switch does not lose edits.
- Internal locus of control: no prompt and no forced move. The user picks the next step.
- Short-term memory: the heading and the description repeat what a path is, so the user does not need the Seattle page to understand the word.
- Clarity and hierarchy: one heading, one sentence, one action. See UA343-1 for the heading level.
- Accessibility: contrast passes. The keyboard reaches the action. The state does not use color alone.

### Findings

#### UA343-1 (low): the empty state title is an h3 directly under the h1

- Where: `components/ui.tsx:215` (`EmptyState` renders `<h3>`), used by `components/pathways-workspace.tsx:59-67`.
- Evidence: probe 1, every size: `headings in main: H1:Paths | H3:No suggested paths for this program yet`.
- Effect: a screen reader user who moves by heading level 2 skips the empty state. The title still reads as a heading, so the user can find it.
- Reason it is low: the shared `EmptyState` component gives h3 on every page. This PR does not create the pattern.
- Fix-now: no. Follow-up: item 7 of #344.

#### UA343-2 (low): on Boston Paths, a catalog failure gives no message

- Where: `components/pathways-workspace.tsx:59-67` (`NoPathways` does not show `CatalogState`).
- Evidence: `manual.log`: catalog blocked, Boston Paths shows only the empty state. The two `role=alert` regions are empty.
- Effect: none for the Paths job, because the page needs no catalog. The user sees the failure on the map after "Open the course map", with Try again there.
- Fix-now: no. Follow-up: none needed. I record it so that no later change adds a duplicate error here.

### Agreement with earlier seats

- TL343-1 (medium, not fix-now): agree. The live switch shows the rule holds at this head.
- TL343-2: the guard works live (Boston drawer has no "Required by"; Seattle has it). The missing unit test stays a low follow-up.
- PM343-1, PM343-2: agree. These are merge preconditions. Both are done: #344 is filed and linked on #60, and the PR body says "They never show while the program has no pathway file" with a link to #344.

### Scratch evidence

Scratch logs are not committed.
