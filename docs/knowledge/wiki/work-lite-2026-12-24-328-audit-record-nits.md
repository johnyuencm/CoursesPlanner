# work-lite 2026-12-24: #328 audit record: close after the merge, the #321 start sentence, section() and the bundle guard

- **Goal:** fix johnyuencm/CoursesPlanner#328. Its body holds N1 to N3 of the #325 re-check (`docs/reviews/2026-12-23-325-recheck-fix1.md`). Its 2 comments add TP333-2 to TP333-4, UA333-1 and UA333-3 of the PR #333 review (`docs/reviews/review-pr-333-c078272.md`).
- **Shipped:** branch `claude/328-audit-record-nits` from `2fcb2e0`. No change to `package.json` or the lockfile.
  - `docs/security/audit-decisions.md`:
    - N1 and TP333-4 (`e8ab78b`, `73dc3ab`): Recheck step 7 closes the owner issue only after the pull request that applies the answers merges to `master`. The pull request body asks for the close. Owner steps say the same, and name #324 as the owner issue.
    - N2 (`7dae312`): the 2 Owner steps lines that start the recheck early replace the whole sentence that starts with "Start on 2027-01-23" with "Start now.". So the #321 body does not read "Start now, or earlier at the next bump ...".
    - TP333-3 (`925e882`): a stop in step 6 skips steps 7 and 8. Step 8 also says "Skip this step when step 6 stopped the recheck".
    - UA333-1 (`f443c09`): the bundle guard ends the command after `STOP`, so the loop prints no counts. The `STOP` line says to check that `npm run build` exited 0, and names `docs/deploy.md`. Step 4 says that the loop then prints no counts.
  - `tests/audit-decisions.test.ts`: 15 tests, 4 of them new. Test 8 changed. The new tests are at the end, so the old test numbers stay.
    - N3 (`8cd9819`): `section()` skips the lines of a fenced code block. New test 12 uses a fixture with `## ` and `### ` lines in a code block.
    - New test 13 (TP333-3), test 14 (N1) and test 15 (N2).
    - Test 8 (UA333-1) runs the guard and the loop in bash for a missing, an empty and a full folder. After `STOP` it wants no count line. The `STOP` line must name `npm run build`. `fdc3545` fixes a type error (TS7022) in it.
  - `artifacts/issue-325/mutants.mjs`: 6 new mutants and 1 right record (a `## ` line in the Evidence bash block). A right record wants test exit 0. The 2 old guard mutants now edit the new guard. The runner removes its temp folder when it exits (UA333-3, `83ead42`).
  - `docs/reviews/2026-12-23-issue242-mutants.mjs` (`59a001c`): it stopped with exit 2 on `master`. Its step 4 text was old since `22f43f4`, and "Update this file" is step 8 since PR #333. It now also removes its temp folder.
  - `artifacts/issue-328/comment-324.md`: a correction for the #324 comment of 2026-12-24 01:07 UTC. It gives the new close rule and the new #321 edit. It links to `master`, so post it after the merge.

```mermaid
flowchart LR
  B["npm run build"] --> G{"Worker bundle folder has files?"}
  G -->|no| S["STOP line: check that npm run build exited 0. No counts."] --> F["Step 4 fails. Step 6 stops. Steps 7 and 8 skip."]
  G -->|yes| L["One count line for each package"]
  A["Each owner item has an answer"] --> P["Pull request applies the answers"] --> M["Merge to master"] --> C["Close the owner issue with a link"]
```

- **Verify** (`artifacts/issue-328/verify-head.log`, HEAD `fdc3545`): `npm run typecheck` 0. `npm test` 612/612 on Node 22.23.5 (608 at the base and 4 new). `tests/audit-decisions.test.ts` 15/15.
- **Red first** (logs in `artifacts/issue-328/`):
  - N3 (`slice-n3.log`): test 12 fails with the old `section()`. At the base, a record with a `## ` line in the Evidence bash block fails tests 4 and 11. The #325 runner with that right record exits 1 at the base.
  - TP333-3 (`slice-tp333-3.log`): test 13 fails on the record of `8cd9819`: "the accept step must say "A stop skips steps 7 and 8."".
  - N1 (`slice-n1.log`): test 14 fails on the record of `925e882`.
  - N2 (`slice-n2.log`): test 15 fails on the record of `e8ab78b`.
  - UA333-1 (`slice-ua333-1.log`): the new test 8 fails on the record of `7dae312`, with 13 count lines after `STOP`. A bash run of the new block in the worktree gives `STOP` and exit 1 with no build. On a stand-in bundle folder it gives 13 count lines with the recorded control counts.
  - UA333-3 (`slice-ua333-3.log`): before the change, 1 `issue325-mutants-*` folder stays after a run. After it, 0 stay after a normal run and after a run that stops with exit 2.
  - #242 runner (`runner-242.log`): exit 2 before the repair, exit 0 after it.
- **Mutants at the head** (`artifacts/issue-328/mutants-head.log`): the #325 runner exits 0 with 22 of 22 PASS. "none" and the right record pass, and the 20 mutants fail. The #242 runner exits 0 with 10 of 10 PASS. No temp folder stays.
- **Skipped:** TP333-2. PR #333 already pins its 3 clauses, and mutants M3, M4 and M5 catch their removal (second comment on #328).
- **Review:** pending. The orchestrator runs the panel: `tech_lead` × `project_manager`, then `user_advocate`.
- **Architecture:** no change. This run changes only the record, its test file, the 2 mutant runners and run notes. No app code changes.
- **Leftovers** (not verified, or not done by this run):
  - Only Node 22.23.5 ran. CI uses Node 24.
  - No real `npm run build` ran for this change. The bash check used a stand-in bundle folder.
  - The #324 comment of 2026-12-24 01:07 UTC still says "the recheck closes this issue", and gives the old #321 edit. This run did not post the correction.
  - The record does not say what happens to #321 after a stop. #328 does not ask for it.
  - Commits `f443c09` to `73dc3ab` fail `npm run typecheck`. `fdc3545` fixes it.
