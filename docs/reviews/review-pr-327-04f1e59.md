---
reviewers: tech_lead, project_manager (debate turn), user_advocate (last seat, fresh final gate, ran the merge); no seat wrote the PR or a fix commit
reviewed_head_sha: 04f1e596432ef0a98d0ac4eec9d269ea3005d199 (round 1 at b5d663c4e945f83c0a8eb7580e39018e699369d4)
base_master: fe119e9d (merge); 5f12cc0f (fix round); 3f613c05 (round 1)
verdict: PASS (round 1 TL FAIL narrow, PM FAIL narrow records only; fix round records only; UA final PASS, 2 LOW)
date: 2026-12-24
---

# Review of PR #327 at `04f1e59`

PR #327 fixes #249. A loading box shows after 300 ms. Once it shows, it stays at least 500 ms (`useBoxHold` in `components/ui.tsx`). With JavaScript off, the loading text gives its place to true noscript text.

A 3-seat panel reviewed it. Each seat was read-only. Scratch logs are not committed.

```text
b5d663c --TL FAIL narrow (1 MEDIUM, 3 LOW)--> --PM FAIL narrow, records only (2 MEDIUM, 3 LOW)-->
  fix round (ec8fc48 merge of master 5f12cc0, 04f1e59 docs only, issue #331 filed)
  --> UA final gate PASS (2 LOW, live check) --> merge into master fe119e9
```

The panel kept the design (option a). On a fast cold Explore load at 1x, the map comes about 0.5 s later, behind a full box. Issue #331 tracks the root cause (vinext `ClientSSRFalse` fallback at mount, React `FALLBACK_THROTTLE_MS`). Its fix also removes this cost.

---

## Seat: tech lead (round 1, `b5d663c`)


- Seat: tech_lead (durable correctness, timing, tests). Round 1, independent.
- Base: `origin/master` `3f613c05`. Head: `b5d663c4e945f83c0a8eb7580e39018e699369d4`.
- Worktree: `/home/user/workspace/CoursesPlanner/.worktrees/tp-249`. I wrote no code and made no git writes. `git status --porcelain` is empty.

### Verdict

**FAIL (narrow).** The code is correct, and the tests pin it. One medium finding blocks a clean PASS: on the production runtime, the hold makes almost every fast cold Explore load slower by about 0.5 s. The base for that trade-off is computed, not measured.

### What I checked

| Check | Result |
|-------|--------|
| `npm run typecheck` (worktree) | exit 0 |
| `npx tsx --test` on the 4 changed test files | 48 tests, 48 pass |
| CI check run on `b5d663c` | "Typecheck, test, and build success" |
| My mutant T1: `held = left > 0` (no "box did not show yet" guard) | 2 of 24 fail (#212 fast-load tests, planner and Explore). Killed. |
| My mutant T2: `until` ignores the Try again time | 2 of 24 fail (both planner Try again tests). Killed. |
| `git merge-tree --write-tree b5d663c d5242ab` (#327 with #326) | exit 0, no conflict. Tree `1f09f12`. |
| Scratch merge `1f09f12`: `tsc --noEmit` | exit 0 |
| Scratch merge: 7 overlapping test files | 109 tests, 109 pass |

Mutants ran in (scratch logs are not committed) (a `git archive` copy), not in the worktree.

### Design

```
useSlowLoad(waiting)  ->  { slow, shown, fade, onScreen, again }
        |                          ^
        |                          | LoadingState layout effect sets onScreen = box animation,
        v                          | clears it when the box unmounts
useBoxHold({ onScreen, again })
  until = max(start + 300, again) + 500
  held  = 0 < until - now <= 500
  effect (no deps): if held, setTimeout(wake, ceil(until - now))
        |
        +--> PlannerBoard: loading view while !catalog || held
        +--> CourseGraph:  GraphWorkspace sees catalog = null while held; onLanded waits
        +--> CatalogState: busy = catalogBusy || held; Try again sets again = now
```

- One shared hook (`components/ui.tsx:94-112`). Two callers. No copy per surface. Good.
- The hold reads the CSS animation start, not the React clock. This is right for slow hydration: the server HTML box can be on screen before React runs.
- Server render and first client render: `onScreen.current` is null, so `held` is false on both. No hydration mismatch.
- Timer cleanup: the effect cleanup clears the timer on each commit and on unmount. A route change unmounts the view, so no `setState` after unmount.
- `wake` is a reducer that always counts up, so its render never bails out.
- Effect with no deps: legal under the React rules. The comment at `ui.tsx:102-103` is right: a render that React drops keeps its new deps but runs no effect, so deps `[held, until]` can leave the box held with no timer. The test "after a load that fails once the box showed, Try again ..." pins this (implementer M3).
- Try again twice: the button is only on the failure card, so a second press can come only after the hold of the first press ends. `again` takes the last press. Correct.
- A second load during the hold: no production path (the Refresh menu is hidden). The `shortcut:` at `catalog-state.tsx:43` names it.
- Delay of real content: a load that ends 300-800 ms after the box start now shows its content at start + 800 ms. This is the house rule ("show after 300 ms, keep at least 500 ms"), recorded on #249 as the chosen design. It is not a regression for the slow path.
- noscript: `globals.css:604` hides `.loading-state > :not(noscript)`, `.script-only` and `.roadmap-selector` under `@media (scripting: none)`. The tests read the real `globals.css` (`tests/page-text.ts:23-27`). If the rule form changes, the regex finds nothing and the "no loading text" asserts fail. So the test fails safe, not false green.
- The noscript texts are true: with JS off, the plan in browser storage cannot show, and Download and Restore need JS.
- Accessibility: "Course map loaded." waits for the end of the hold (`planner-board.tsx:272`, `course-graph.tsx:1031`). The test asserts that only the loading status speaks during the hold. F3 is a behavior from #238, and this PR does not change it. A hand-off to the #223 screen reader check is fair.

### Findings

#### TL327-1 (medium). The hold adds about 0.5 s to a fast cold Explore load on the production runtime. The base is not measured.

- Where: `components/ui.tsx:96-101` (the hold), `components/course-graph.tsx:1030-1033` (the caller). Cause outside the diff: vinext `ClientSSRFalse` mounts a new Suspense fallback, and React `FALLBACK_THROTTLE_MS = 300` delays the reveal of the map.
- Evidence: `docs/reviews/2026-12-23-issue249-live-walk-vinext.log:129,153,157,163,167,175,179`. In 7 of 8 Explore fast-load samples on `vite preview`, the catalog and map code were ready 150-250 ms before the fade-in. The map came 520-525 ms after the fade-in, behind a box at opacity 1. Only 1 of 8 showed no box (`:142`).
- The #212 gate of the #238 proof ("explore fast load: no loading box showed", most opacity 0.01 or less) now FAILs at both widths (`docs/reviews/2026-12-23-issue249-proof238-vinext.log:32,60`, "most opacity 1"). On 2026-12-15 the same gate passed 4 of 4 on base and head (`docs/reviews/2026-12-15-issue238-verification.md:158`).
- The record says that the base shows a flash of about 0.2 opacity on this path (`docs/reviews/2026-12-23-issue249-verification.md:225-227`). It says itself: "computed from the times above. It was not measured on the base." So the trade-off rests on an unchecked number.
- The live walk reclassifies this case as "explore load slower than the delay" (`live-walk-vinext.log:56`) and passes it. So the 110 of 110 walk cannot show this regression. Only the #238 proof shows it, and the record explains its FAIL lines away.
- Is it in scope? Yes. It is a direct effect of the #249 hold on Explore, and the PR asks for a ruling on it.
- Better or worse for a user than master? At 4x CPU: better (a held box, not a 0.42-0.53 opacity flash). At 1x on production, on a fast cold load (for example a repeat visit with a warm HTTP cache): worse, on the samples we have. The content is ready before the box shows, and the user waits about 0.5 s more behind a full box, instead of a short faint flicker on base (if the computed number is right).
- Fix now: yes, for the evidence. Run the #238 proof fast-load flow (or the walk) on `vite preview` with the `origin/master` product files, and record the base opacity and content time next to the head numbers. Then the owner or user_advocate records an explicit decision on the trade-off. I do not propose a code change here.

#### TL327-2 (low). The backup panel does not wait for the hold.

- Where: `components/planner-board.tsx:281` renders `<PlanBackup />` outside the hold; `components/plan-backup.tsx:46-70` reads `catalog` and `catalogBusy` from `useApp()` directly.
- Effect: for up to 500 ms, the box and the heading say that the catalog loads, but the backup panel already shows the loaded state (Restore on, no "Wait for the catalog" line) or the outage reason after a failure. The reason line also leaves during the hold, so the panel below the box changes height once more.
- Fix now: no. The window is short, and Restore with a loaded catalog is valid.

#### TL327-3 (low). Unit tests do not cover two real browser paths.

- `tests/fake-dom.ts:208-217`: the fake animation has a start time at mount. A browser gives `startTime = null` until the next frame. So no unit test covers `held = false` for a pending start (`ui.tsx:96`). The `shortcut:` comment names this.
- No Explore unit test covers the hold after Try again. Planner tests cover the shared code path (`CatalogState` and `SlowLoadContext`), and the live walk covers Explore (`live-walk-vinext.log:50-52`).
- React's fallback throttle is not visible under `act` (record line 223). TL327-1 depends on it.
- Fix now: no.

#### TL327-4 (low). Browsers without `@media (scripting)` show both texts with JS off.

- Where: `app/globals.css:604`, `components/ui.tsx:124-126` (`ScriptText`).
- A browser older than Chrome 120, Firefox 113 or Safari 17 ignores the rule. With JS off it then shows the loading text and the noscript text side by side, and the spinner. The #162 rule already has this limit, so this is the existing pattern.
- Fix now: no.

### Merge order with PR #326

```
origin/master 3f613c0 ── #327 b5d663c (on current master)
        \
 695cc92 ── #326 d5242ab (base is behind master)

merge-tree b5d663c + d5242ab  ->  clean (tree 1f09f12)
tsc on 1f09f12                ->  exit 0
7 overlapping test files      ->  109 / 109 pass
```

- No text conflict in `components/ui.tsx`, `planner-board.tsx` or `course-graph.tsx`.
- No semantic conflict for `requirementBadge`: #327 adds no new call, and the merged tree typechecks.
- Advice: merge **#326 first** (if its own panel passes), because #327 has an open medium (TL327-1).
- Then #327 must: merge `origin/master` into its branch with a merge commit, run `npm run typecheck` and the full `npm test`, and keep the six product files of this review unchanged apart from the merge. A `grep -n "requirementBadge(" components/` must show only the new signature.
- If #327 is ready first, the order can flip. Then #326 must merge `origin/master` (it is behind `3f613c0` anyway) and run the same checks.

### ack

Inspected: the product diff (6 files), the test diff (6 files), the verification record, the vinext and next dev walk logs, the #238 proof log, the #238 verification record, issue #249 and its comments, PR #327 body, CI check run, and the `requirementBadge` change in #326.

---

## Seat: project manager (round 1, `b5d663c`)


- Seat: project_manager (scope, acceptance, honest done-state). Debate turn after tech_lead.
- Head: `b5d663c4e945f83c0a8eb7580e39018e699369d4`. Merge base: `695cc92`. `origin/master` is `3f613c0` (2 docs-only commits ahead of the merge base).
- Worktree: `/home/user/workspace/CoursesPlanner/.worktrees/tp-249`. I changed no file there. `git status --porcelain` is empty.
- One process note: a `git fetch` of PR #326 made a local ref `refs/remotes/pr326` by mistake. I deleted it at once (`git update-ref -d`). No other git write.

### Verdict

**FAIL (narrow, records only).** The code meets #249. The done-state record is not honest yet on one point: the trade-off and the 6 FAIL lines of the #238 proof rest on a base that nobody measured. I measured it. The base fails the same 6 checks. So #327 does not break the #212 gate. But the record and the PR body must say this with numbers, name the cost, and point to a follow-up issue. No code change is necessary.

### New evidence: master on `vite preview` (production runtime)

I built `origin/master` (`3f613c0`, the same product files as `695cc92`) and the head in scratch copies (`git archive`), then ran `docs/reviews/2026-12-15-issue238-live-proof.cjs ... 5` on `vite preview`, one server at a time.

Scratch logs are not committed.

| Check (#238 proof, `vite preview`) | master, 2 runs | head, 1 run (mine) + implementer run |
|---|---|---|
| Exit, checks | 1, 50 of 56 (both runs) | 1, 50 of 56 (both runs) |
| explore fast load: no box (#212) | FAIL 4 of 4. Most opacity 0.151, 0.075, 0.076, 0.076 | FAIL 4 of 4. Most opacity 1 |
| explore late map code: 2 checks | FAIL at both widths (3 boxes, [0,1,1]) | FAIL at both widths (same) |
| planner fast load: no box | PASS 4 of 4 | PASS 4 of 4 |
| Explore at 4x CPU, most opacity | 0.61-1. Content 732-855 ms after the first box | 1 in 10 of 10. Content 1043-1141 ms after the first box |
| Planner at 4x CPU, most opacity | 0 in 19 of 20, 0.08 once. Content 477-539 ms after the first box | 390 px: 1 in 5 of 5, content 909-1001 ms. 1280 px: [0,0,1,0,0], content 383-903 ms |

What this shows:

```
fast cold Explore load at 1x (React fallback throttle)
  master:  box fades in -> map at ~17-33 ms -> faint flash, opacity 0.08-0.15
  head:    box fades in -> hold            -> map at ~520 ms, box at opacity 1
  cost of #327 on this path: about +0.5 s to the map, a visible full box
  #212 gate "no box": FAIL on master AND on head -> not a #327 regression
```

- The 6 FAIL lines of the proof are all pre-existing on master. They are not caused by the hold.
- The #212 gate passed 4 of 4 on 2026-12-15 on `wrangler dev`. It fails on master now. So a change after 2026-12-15 broke it (the record suspects the build change of #269). No issue tracks this.
- At 4x CPU, master Explore is now a near-full flash (0.61-1), worse than the 0.42-0.53 of the issue data. The head holds a clean box. The 4x gain of #327 is real and larger than the PR says.
- At 4x CPU, master planner shows frame opacity 0 while its content comes 180-240 ms after the fade-in starts. Only a straddle (a long task, the fade on the compositor) gives this. So "planner median 0 on base" (record :262) is likely a measurement limit, not "no flash". The head holds the planner box in most runs, and its content comes about 0.4 s later.

### Stance on the tech_lead findings

| TL finding | Stance | Reason |
|---|---|---|
| TL327-1 (medium, fix-now evidence) | **Agree on the gap. Disagree on the cause of the gate failure.** | The base was not measured: true (record :225-227). But "the #212 gate now fails" is not caused by #327: master fails it too, 4 of 4 (`proof-base-1.log:27,55`, `proof-base-2.log:27,55`). The panel decides the trade-off (below), not the owner. |
| TL327-2 (low) | Agree, low, not fix-now. | The panel already shows a valid state (Restore with a loaded catalog is valid). The window is at most 500 ms. |
| TL327-3 (low) | Agree, low, not fix-now. | The live walk covers the 3 browser paths. The `shortcut:` comment names the null start time. |
| TL327-4 (low) | Agree, low, not fix-now. | Same pattern as #162. The browsers that lack `@media (scripting)` are old. |
| TL merge-order diagram | Small correction, low. | The TL diagram puts #327 "on current master". Its merge base is `695cc92`, not `3f613c0`. The 2 missing commits are docs only, and the TL plan already makes #327 merge `origin/master`. No effect on the plan. |

### Decision on TL327-1: option (a), keep the design

The panel keeps the house rule ("show after 300 ms, keep at least 500 ms"). The fix round records the trade-off with measured numbers and files a follow-up for the root cause.

Reasons:

1. No accepted gate breaks. The #212 gate already fails on master on the production runtime.
2. Option (b) cannot pass the #212 gate inside #249. The box shows because of React's fallback throttle after the vinext `ClientSSRFalse` mount, not because of the hold. Master shows the box too (0.08-0.15).
3. A "grace" rule (skip the hold when the content comes within N ms of the fade-in) needs a tuned constant from one machine. It brings back a faint flash up to that opacity, and it needs a special case for Try again (the box is at full opacity at once). It is not a small fix, and it still fails the gate.
4. The real fix for the fast path is the root cause: no new Suspense fallback at mount, or a reveal that React does not throttle. That fix removes both the faint flash and the hold cost. It is outside #249 and must have its own issue.

The cost is real and must be named: on a fast cold Explore load at 1x on production, the map comes about 0.5 s later, behind a full box.

### Per-criterion map (#249)

| # | Acceptance point | Status | Evidence |
|---|---|---|---|
| 1 | 4x CPU proof shows Explore median opacity near 0, **or** the chosen design is recorded | Met by the second branch, after the fix round records the trade-off decision | Design: claim comment 2026-12-23T20:09:10Z, record :43-59. Head 4x Explore held 627-737 ms at opacity 1, 40 of 40 (`live-walk-vinext.log`). Trade-off decision missing until PM327-1 lands. |
| 2 | With JS off, the backup text is true | Met | `components/plan-backup.tsx:152`, `components/planner-board.tsx:274`, `app/globals.css:604`. Test 35. Proof JS-off lines (`proof238-vinext.log:6-10`). |
| C1 | #238 TL low: unit test for the fade-in sync | Met | `tests/fake-dom.ts:201-217`, the #238 guard test (record :39). |
| F1 | JS off: no loading text | Met | `app/globals.css:604`, `components/ui.tsx:124-126`. Tests 18, 35. Walk W6. |
| F2 | Fast Try again shows a short full box | Met | `components/catalog-state.tsx:44`, `components/ui.tsx:96`. Tests 24, 25. Walk W3: box left 511-548 ms after the press. |
| F3 | Loading h2 in the tree before the box shows | Owner step (human) | Handed to #223 (open): comment 8010960219, 2026-12-23T22:16:52Z, with a procedure. Fair. |
| F4 | noscript link at 390 px | Met | `app/globals.css:365`. Walk W6: inline, underlined, 16 px line boxes. |
| C2 | Same on base: Explore with JS off has no h1 and no JS line | Met | Test 18. Walk W6 Explore lines. |

"Fixes #249" closes the issue honestly after the fix round: F3 has a human owner on #223, and the throttle cost goes to a new issue.

### PR body against the records

| Claim | Status |
|---|---|
| `npm test` 529 of 529 | True (`verify-head.log`, at `9ec15e3` and `fdbdc5f`; later commits change comments and docs only). |
| Mutants M1, M2, M3 killed | True (`verify-head.log`). |
| Walks 110 of 110 on `next dev` and `vite preview` | True as counts. Not complete as coverage: see PM327-3. |
| "#238 proof 50 of 56. The record explains the 6 FAIL lines" | Not accurate. The record (:238-242) gives causes on the head only. All 6 fail on master too. |
| "The base then shows a faint flash (about 0.2 opacity, computed, not measured)" | Honest about the gap, but the number is wrong. Measured: 0.075-0.15. |
| CI | `Typecheck, test, and build success` on `b5d663c`. |

### Findings

#### PM327-1 (medium, fix-now). The trade-off and the 6 proof FAIL lines rest on an unmeasured base.

- Where: `docs/reviews/2026-12-23-issue249-verification.md:225-231`, `:238-248`, `:262`; PR body "Merge Danger" and "Test plan".
- Reason: a done claim that depends on a computed number and a cause that the base disproves. The record says the fast-load FAIL is "the hold kept the box". Master fails the same check. The record also does not name the user cost in measured terms.
- Fix: commit a master proof log, correct the explanation, add the measured table and the panel decision. Merges TL327-1.

#### PM327-2 (medium, fix-now). The production #212 regression has no issue.

- Where: record :231 ("outside #249"), :244-245 ("I did not find which change"); PR body "Open".
- Reason: #249 closes on merge. The Explore fast-load box on production (master and head) and the late-map-code proof break then have no owner. A deferral that is not named in a tracker is hidden incompleteness.
- Fix: file one follow-up issue. Name the root cause (vinext `ClientSSRFalse` new fallback at mount, React `FALLBACK_THROTTLE_MS = 300`), the measured numbers, the box-0 change after 2026-12-15, and that the fix also removes the 0.5 s hold cost. Link it from the PR "Open" section and the record "Open" section.

#### PM327-3 (low, fold into the PM327-1 edit). The live walk picks its fast-load check after the result.

- Where: `docs/reviews/2026-12-23-issue249-live-walk.cjs:256,266,280-281`; `live-walk-vinext.log:56`.
- Reason: the comment says a production build ends within the delay. On `vite preview` Explore did not, in 7 of 8 samples, so the walk ran the "slower" check and passed. "110 of 110" cannot show the fast-load box. One line in the PR test plan fixes the claim. No script change is necessary.

#### PM327-4 (low, not fix-now). The base 4x planner "opacity 0" is likely a straddle.

- Where: record :262; `proof-base-1.log:63,69`.
- Reason: content 180-240 ms after the fade-in start with frame opacity 0 is a straddle signature. Put the master planner numbers in the PM327-1 table as measured, with this caveat.

#### PM327-5 (low, outside #249, not fix-now). #79 release hygiene.

- The release comment on #79 (2026-12-23T20:06:58Z) is clear: reason, evidence, 3 decision options, empty branch named.
- But #79 keeps the label `ready-for-agent`, though it needs an owner decision.
- The routine texts state times 10 minutes after the post time ("20:16 UTC" posted 20:06:58; the #249 claim "20:19 UTC" posted 20:09:10).
- Give this to the pull-tickets routine owner, not to the #327 fix round.

### Fix-now list (one fix round, records only)

1. Run the #238 proof on `vite preview` with the `origin/master` product files, both widths, at least 2 runs. Commit the log as `docs/reviews/2026-12-23-issue249-proof238-vinext-base.log`. (Scratch logs above can serve as a check.)
2. In the record, replace "about 0.2, computed" with the measured 0.075-0.15. Add a base/head table: fast-load Explore (most opacity, map time), 4x Explore and planner (most opacity, content time).
3. In the record, mark all 6 proof FAIL lines as present on master too.
4. Record the panel decision: option (a), keep the house rule, with the 4 reasons above and the cost (+about 0.5 s on a fast cold Explore load at 1x).
5. File the follow-up issue (PM327-2). Link it in the PR "Open" section and the record "Open" section.
6. Update the PR body: "Merge Danger" with the measured numbers and the cost; "Test plan" with one line that W4 Explore took the "slower" branch in 7 of 8 samples because of the throttle.
7. Then follow the TL merge order: merge `origin/master` with a merge commit, run `npm run typecheck` and `npm test`.

### Evidence the final gate must check

- The committed base log exists and shows `explore fast load` FAIL on master at both widths, with opacities near 0.08-0.15.
- The record has the base/head table, the 6 FAIL lines marked pre-existing, and the decision line.
- The follow-up issue exists and is open. The PR body and the record link it.
- The PR body states the measured cost. No "computed, not measured" number remains.
- The 6 product files (`app/globals.css`, `components/catalog-state.tsx`, `course-graph.tsx`, `plan-backup.tsx`, `planner-board.tsx`, `ui.tsx`) are unchanged after the fix round, apart from a merge of `origin/master`.
- After the merge: `npm run typecheck` exit 0, `npm test` all pass. If the merge changes any of the 6 product files, run the #238 proof once on `vite preview` and show Explore at 4x held at opacity 1 with 0 drops (the slow-load gain kept).
- `git status --porcelain` is empty, and the head is pushed.

### ack

Inspected: the PR body, the diff of the 6 product files and the test helpers, the verification record, the verify log, the vinext walk log and the walk script W4, the #238 proof log on the head, the 2026-12-15 #238 record, issue #249 with all 7 comments, #212, the #223 hand-off comment, #79 comments and labels, `AGENTS.md`, and the CI check run. I ran the #238 proof 2 times on master and 1 time on the head, on `vite preview`, in scratch copies. All servers I started are stopped.

---

## Fix round 1 (`b5d663c..04f1e59`)

Records only. No product code changed apart from the merge of `origin/master`.

| Commit | Change |
|--------|--------|
| `ec8fc48` | Merge of `origin/master` `5f12cc0` (has #326). No conflict. Git merged the #326 lines into `components/ui.tsx`, `planner-board.tsx` and `course-graph.tsx`. |
| `04f1e59` | Docs only: `docs/reviews/2026-12-23-issue249-proof238-vinext-base.log` (2 master runs), the measured base/head table, the 6 FAIL lines marked as on master too, the panel decision with its cost, PM327-3 and PM327-4 notes, #331 in "Open". |

- Issue #331 (open, `ready-for-agent`) holds the #212 regression on the production runtime and TL327-2, TL327-3, TL327-4.
- The PR body "Merge Danger" and "Test plan" were updated.
- After the merge: `npm ci` 0, `npm run typecheck` 0, `npm test` 537 of 537.

---

## Seat: user advocate (fresh final gate, `04f1e59`)


- Seat: user_advocate, plus the strict check of fix round 1. I ran last, after tech_lead and project_manager.
- Head: `04f1e596432ef0a98d0ac4eec9d269ea3005d199`. Base: `origin/master` `5f12cc0f` (re-checked at 00:42 UTC, not moved).
- I changed no product file and wrote no code. Scratch build: a `git archive` of `04f1e59`, not the worktree.

### Verdict

**PASS.** The fix round is exact. The merged head gives the same proof result as the record. The live check shows no high or medium finding inside #249. Two low findings, not fix-now.

### Strict fix check

| Check | Result |
|---|---|
| `git diff b5d663c 04f1e59 -- . ':!docs'` against `git diff b5d663c ec8fc48 -- . ':!docs'` | `cmp` exit 0: identical |
| `ec8fc48` tree against `git merge-tree --write-tree b5d663c 5f12cc0` | Both `a7ad4dd`: the merge is the plain auto-merge |
| `04f1e59` changes | 3 files, all under `docs/reviews/` |
| Base log committed | `docs/reviews/2026-12-23-issue249-proof238-vinext-base.log`. Run 2: `explore fast load` FAIL at 390 px (0.151) and 1280 px (0.0757). Run 1: 1280 px FAIL (0.0758), 390 px PASS (0). The log says this. |
| Measured base/head table | Present: record section "Master and this branch on the production runtime", and the PR body "Merge Danger" |
| `grep -n "computed" docs/reviews/2026-12-23-issue249-verification.md` | 1 hit, line 296: "The measured 0.075-0.15 replaces the computed 0.2". No computed number is left as a claim. |
| 6 FAIL lines marked as older than #327 | Yes, with a master column |
| Decision line and cost | "Panel decision": option (a), cost "about 0.5 s later, behind a full box" (520-525 ms against 59-66 ms) |
| #331 | Open, `ready-for-agent`. Linked from the record (4 places) and the PR body "Merge Danger" and "Open" |
| PR body | "Merge Danger" has the measured table and the cost. "Test plan" has the W4 note (7 of 8). The "explains the 6 FAIL lines" claim and the 0.2 number are gone. |
| `grep -rn "/tmp/\|/home/" docs/reviews/2026-12-23-issue249-*` and the PR body | No hit |

### The #238 proof on the merged head (PM gate)

Scratch copy of `04f1e59`: `npm ci` exit 0, `npm run build` exit 0 (no `SecurityFatalError`), `npx vite preview --port 4327`. Then `node docs/reviews/2026-12-15-issue238-live-proof.cjs http://127.0.0.1:4327 5`.

| Measure | This run | Record head column |
|---|---|---|
| Exit, checks | 1, 50 of 56 | 1, 50 of 56 |
| FAIL lines | The same 6 (late map code x2, fast load #212, at both widths) | The same 6 |
| Explore 4x: most frame opacity | 1 in 10 of 10 | 1 in 10 of 10 |
| Explore 4x: drops | 0 in 10 of 10 | 0 |
| Explore 4x: content after the first box | 1016-1089 ms | 1056-1117 ms |
| Planner 4x: most frame opacity | 390 px `[1,1,1,1,0]`, 1280 px `[0,0,1,1,1]` | `[1,1,1,0,0]`, `[1,1,1,1,1]` (straddles vary) |

Result: match. The slow-load gain stays after the merge.

### Live check (user_advocate)

Same scratch build, Playwright Chromium, 390x844 and 1280x800. Explore and planner at 1x (2 runs), 4x CPU (CDP `Emulation.setCPUThrottlingRate`), a slow catalog (450 ms), JS off, and Try again. A new browser context per run, so the browser cache is cold.

```
Explore, 1x, cold browser cache (4 of 4 runs)
  0 ms     navigate
  ~395 ms  box fades in; status says "Reading the official catalog ..."
  ~880 ms  map shows (box at opacity 1 for ~505 ms, 0 drops)
  ~900 ms  status says "Course map loaded."
```

| Page | Width | Mode | Box | Content | Status (live region) | Focus |
|---|---|---|---|---|---|---|
| Planner | 390, 1280 | 1x (x2) | never visible | 131-150 ms | silent (correct, #212) | - |
| Planner | 390 | 4x | opacity 1, 513 ms | 1004 ms | **silent** (UA327-2) | Tab reaches "Skip to content" and stays |
| Planner | 1280 | 4x | never visible | 487 ms | silent | - |
| Planner | 390, 1280 | slow catalog | opacity 1, 494 ms | 878-901 ms | "Reading ..." then "Course map loaded." | stays on the skip link |
| Explore | 390, 1280 | 1x (x2) | opacity 1, 502-508 ms | 874-888 ms | "Reading ..." then "Course map loaded." | stays on the skip link |
| Explore | 390, 1280 | 4x | opacity 1, 647-656 ms | 1130-1219 ms | "Reading ..." then "Course map loaded." | stays on the skip link |
| Explore | 390, 1280 | slow catalog | opacity 1, 526-527 ms | 894-915 ms | "Reading ..." then "Course map loaded." | stays on the skip link |

Planner 4x repeat (6 more runs): 4 runs show the box at opacity 1 for 457-519 ms with a silent live region. 2 runs show no box.

Try again (first catalog request answers 503):

- The card says "The course catalog did not load. Check your connection, or try later." and has Try again.
- A double click sends 1 catalog request.
- Keyboard Enter: focus moves to the page `h1` and stays there after the content shows.
- After a 1.5 s pause: the box is at opacity 1 at 4-11 ms and leaves at 485-501 ms. Content at 510-549 ms (8 of 8 runs).
- At once after a fast failure (planner): the box is at opacity 0 for about 15 ms, then the board. No flash.

JS off (`javaScriptEnabled: false`), both pages, both widths:

- No loading words ("Loading the course map", "Reading the official catalog", "Wait for the catalog", "while the catalog loads").
- Planner: "Turn on JavaScript to see it or download a backup." "The course map needs JavaScript. Turn on JavaScript, or use the course index." "Turn on JavaScript to download or restore a backup."
- Explore: the same course map line. The course index link is visible and underlined.

`aria-busy`: the loading box has none. It uses `role="status"` (existing pattern). Only `details.roadmap-selector` sets `aria-busy`, and it is `false` after the load. Nothing stays busy.

### Automated stress walk (designing-ux-mechanics)

Config: home = course index (`h1` "Courses"), screens Planner and Explore through the bottom nav, lists = `/api/catalog` delayed 2500 ms, empty = `.empty-state:not(.loading-state)`.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Planner | PASS | 1 press(es) |
| N2 | Back (system) reaches home within 2 presses | Explore | PASS | 1 press(es) |
| D1 | No empty state before the first answer | Planner catalog | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Planner catalog | PASS | CLS 0.004 |
| D1 | No empty state before the first answer | Explore catalog | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Explore catalog | PASS | CLS 0.000 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

7 PASS, 0 FAIL. Exit 0. A first run used `main#main-content` as home; that selector is on every page, so N2 read 0 presses. I fixed the config and ran again (table above).

### Manual checklist

| # | Result | Note |
|---|---|---|
| N1 | PASS | Back from Planner and Explore lands on the course index (stress walk) |
| N3 | NOT TESTED | No send flow in this change |
| N4-N6 | NOT TESTED | Routing is not changed by this PR |
| L2-L4 | NOT TESTED | No layer in this change |
| D2 | NOT TESTED | No cache-first path in this change |
| D3 | PASS | No flash: every visible box held 457-656 ms at opacity 1, 0 drops. CLS 0.004 and 0.000 |
| D4 | PASS | Failure card in place, says what to do, has Try again |
| D5 | NOT TESTED | Offline is not in #249 |
| A1 | PASS | Try again: box at full opacity 4-11 ms after the press |
| A2 | PASS | Double click on Try again: 1 request |
| A3-A6 | NOT TESTED | No send with input in this change |
| M2-M4 | NOT TESTED | No live data or transitions in this change |
| M5 | PASS (by code) | `globals.css:1011` sets the animation duration to 0.01 ms under reduced motion. Not run live. |

### Job-to-be-done and the trade-off

- Slow phone (4x) and slow catalog: better than master. The box stays readable (500-650 ms at opacity 1) and does not flicker. Master shows 0.61-1 for 421-527 ms, or 75-147 ms on the planner.
- JS off: only true text. Better than master.
- Fast laptop, cold Explore load: worse in time. A full box shows for about 0.5 s on every run I made (4 of 4), and the map comes at about 0.88 s. Master shows a 60 ms flash at 0.075-0.15 opacity, and the map comes about 0.5 s sooner.
- My judgment: option (a) is acceptable. The user sees a calm, readable box, not a confusing flash. The cost is time, not confusion or a lost task. The change is two-way (a revert restores it). #331 names the root cause and says that its fix removes the 0.5 s.

### Findings

#### UA327-1 (low, not fix-now). Most cold Explore loads on a fast device now wait about 0.5 s behind a full box.

- Evidence: live table above, Explore 1x, 4 of 4 runs: box 502-508 ms, map at 874-888 ms. Master (PM and base log): map 59-66 ms after the fade-in start.
- It is the accepted trade-off of the panel decision. #331 tracks the root cause and states "master shows the box on most fast Explore loads".
- No new issue.

#### UA327-2 (low, not fix-now). On a slow phone, the planner box can show 0.5 s with a silent live region.

- Evidence: planner 4x, 5 of 8 runs: the box is at opacity 1 for 457-519 ms. The status region says nothing, and "Course map loaded." does not come.
- Cause: the hold reads the CSS animation clock, but the status text waits for the React clock (`slow`). On a slow phone the page hydrates after the server box started its fade-in, so the catalog can land before `slow` is true. `components/ui.tsx:71-84` (`useSlowLoad`), `:96-101` (`useBoxHold`), `:166` (status), `components/planner-board.tsx:280` (`loadedStatus`).
- Effect for a user: a sighted user sees "Loading the course map" for 0.5 s. A screen reader user hears nothing. The heading and the detail are in the accessibility tree, so heading navigation still finds them. No task is blocked, and the page then shows the board.
- Before #327, the same path showed the box for 75-147 ms with frames at opacity 0, so the gap was nearly invisible. The hold makes it visible.
- Not tracked by #331. Recorded as one comment on #331.

### Interaction design (Shneiderman)

| Rule | Note |
|---|---|
| Consistency | One box, one heading, one status pattern on Explore and planner. The same hold after a load and after Try again. |
| Shortcuts | "Skip to content" is first in Tab order during the hold. No new shortcut is needed. |
| Informative feedback | Box at full opacity 4-11 ms after Try again. The loaded status comes after the hold. Gap: UA327-2. |
| Closure | "Course map loaded." marks the end on every path where the wait was announced. |
| Simple error handling | The failure card says what failed and what to do, with one Try again button. |
| Easy reversal | Not applicable: the loading state has no action to undo. The PR is a two-way door. |
| Internal locus of control | The hold never traps focus. Tab works during the box. Focus stays where the user put it. |
| Short-term memory | The box text says what loads and from where. No hidden state. |

- Clarity and hierarchy: spinner, heading, one detail line. The JS-off line replaces the false text, with an inline underlined link.
- Accessibility: keyboard reaches the skip link and the course index link. The link is underlined, so it does not use color alone. Contrast of the box text was not measured; the design is not changed by this PR.

### Not checked

- A real screen reader (F3). It stays a human step on #223.
- Master on my own harness. I used the PM and base-log numbers for master.
- A real network and the deployed edge. All runs used `vite preview` on this machine.

### Artifacts

Scratch logs and screenshots are not committed.

### ack

Inspected: the TL and PM reviews of `b5d663c`, the fix-round diff, the merge tree, the record and the base log, the PR body, issue #331, `components/ui.tsx`, `components/catalog-state.tsx`, `app/globals.css`. All servers I started are stopped (port 4327: curl exit 7).

---

## Merge

- Merge commit `7111218c`. Record: `artifacts/reviews/2026-12-24-0052-merge-open-prs.md`. Base `origin/master` `fe119e9d` (has #332, which merged during this gate; no conflict).
- Verify on the merge commit: `npm ci` 0, `npm run typecheck` 0, `npm test` 0 (538 tests, 538 pass), `npm run build` 0 (output deleted after).
