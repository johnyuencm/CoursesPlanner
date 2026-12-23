# work-lite 2026-12-23: #325 audit record: low review items of PR #323

- **Goal:** fix johnyuencm/CoursesPlanner#325. It holds the three low items of the user_advocate review of PR #323 (`docs/reviews/review-pr-323-c0fe79d.md`, UA323-1 to UA323-3).
- **Shipped:** branch `claude/325-audit-record-lows`. No change to `package.json` or the lockfile.
  - `tests/audit-decisions.test.ts` (UA323-1), 7 tests:
    - Test 4 checks each package that a "No" row of Decisions names, not only the first package. A chain package can skip the bundle loop only when the first sentence of an Evidence bullet "The loop has no line for ..." names it.
    - New test 7: a row whose decision says "Accepted" must say "No" for the Worker bundle.
  - `docs/security/audit-decisions.md`:
    - The `cheerio-select` bullet in Evidence starts "The loop has no line for", like the `vinext` bullet (UA323-1).
    - New "Owner steps" section (UA323-2). The owner answers in a comment on #324. The next recheck (#321) updates the rows and the **Owner decision** line. A reject starts a `ready-for-agent` fix issue. A reject of the rule "local operator tools only" rejects the `css-what`, `domutils` and `parse5` rows. The section gives the pass result of the vinext advisory page. Recheck step 6 and the Open owner items line link to it.
    - Recheck step 1 (UA323-3): use Node 24, as CI does. Another Node version in `engines` gives the same findings. The two "fixAvailable: true" lines now name npm 10.9.9.
  - `artifacts/issue-325/comment-324.md`: the comment text for #324. It links to `master`, so post it after the merge.
  - `artifacts/issue-325/mutants.mjs`: 4 wrong records, each on a temp copy of HEAD.

```mermaid
flowchart LR
  O["Owner: comment on issue 324"] --> R["Next recheck, issue 321, step 6"]
  R -->|confirm| C["Row: Confirmed by the owner on YYYY-MM-DD"]
  R -->|reject| X["Row: Rejected by the owner on YYYY-MM-DD"] --> F["Fix issue, ready-for-agent"]
  V["vinext page lists a Base version as affected"] -->|"GHSA ID and Start now in the issue 321 body"| N["A pull-tickets run can take issue 321"]
```

- **Verify:** `npm run typecheck` 0. `npm test` 0 on Node 22.23.5 and Node 24.22.3 (522/522 on both, 1 new). Log: `artifacts/issue-325/verify-head.log`.
- **Red first:**
  - Before: the 6 tests pass on each of the 4 wrong records. Runner exit 1 (`artifacts/issue-325/mutants-before.log`).
  - Slice 1 (`80483b1`): the extended test 4 fails on the record of `master`, because no bullet "The loop has no line for" names `cheerio-select` (`artifacts/issue-325/red-slice1.log`). The bullet change makes it pass (`artifacts/issue-325/green-slice1.log`).
  - Slice 2 (`76c11d9`): test 7 passes on the record and fails on the "Yes" mutant.
- **Mutants at the head** (`artifacts/issue-325/mutants-head.log`):
  - The #325 runner exits 0 on Node 22 and Node 24. `htmlparser2` out of the loop fails test 4. "Yes" in the `domutils` and `parse5` rows fails test 7. `satori` or `css-select` out of the loop fails test 4.
  - The #242 runner of PR #323 exits 0: "none" passes, and its 9 mutants are still red.
- **Node check** (`artifacts/issue-325/audit-node22-node24.log`): npm 10.9.9 and npm 11.19.1 give the same 14 findings (6 moderate, 8 high) with the same advisories. Only `fixAvailable` differs.
- **Limit:** Node 26 (also in `engines`) did not run. The rows still say "Owner to confirm" until the owner answers #324. This run did not post the #324 comment.

## Fix round 1

- **Input:** `docs/reviews/2026-12-23-325-tech_lead-project_manager.md` (L1 to L4) and `docs/reviews/2026-12-23-325-user_advocate.md` (UA325-1 to UA325-5). Both say PASS-WITH-NITS at `579bf82`.
- **Fixed**, one commit for each item:
  - UA325-1 (`4f2a817`): a comment on #321 does not start the recheck. To start it early, change "Start on 2027-01-23" in the #321 body to "Start now". A GHSA ID also goes in the #321 body.
    - The pull-tickets routine reads the issue bodies and takes at most 2 tickets per run. So the text says that its next run "can" take #321, not "at once" and not "takes".
  - UA325-2 (`02da8ee`): Recheck step 6 keeps "Confirmed by the owner" in a row while its advisories stay the same.
  - UA325-3 (`2031ab5`): Recheck step 6 removes `ready-for-human` and closes #324 when each owner item has an answer.
  - UA325-4 (`60dc3e7`): the test 4 message gives the form of the Evidence bullet.
  - UA325-5 (`521a0e8`): the #324 comment starts with the owner task. The review IDs are at the end.
  - L1 (`4cef11c`): test 7 matches "accepted" in any letter case. New mutant: a lower-case "accepted" with "Yes".
  - L2 (`c4a8ea3`): only a bullet in "### Evidence" frees a chain package. `section()` takes a heading level. New mutant: a free line in a "Why" section of Decisions.
  - L3 (`f7733aa`): Recheck step 1 names the 6 packages with `fixAvailable: true` on npm 10.9.9. "Why `css-what` stays" says that "only `cheerio` 0.22.0" is npm 11.19.1. A lockfile-only `npm audit fix --dry-run` changes no package on both versions (`artifacts/issue-325/audit-fix-dry-run.log`).
  - L4 (`42a7845`): a "yes" to an optional override starts a `ready-for-agent` fix issue. A "no" changes nothing.
  - The flow chart above now shows the #321 body edit.
- **Red first:** each new mutant passed all 7 tests before its test change: L1 at `3f1740d`, L2 at `4cef11c` (`artifacts/issue-325/mutants-fix1.log`).
- **Verify** (`artifacts/issue-325/verify-fix1.log`): `npm run typecheck` 0. `npm test` 522/522 on Node 22.23.5 and Node 24.22.3. The #325 runner exits 0: "none" passes, and 6 of 6 mutants fail. The #242 runner exits 0: "none" passes, and 9 of 9 mutants fail.
- **Correction:** round 1 said that the #242 runner has 10 mutants. It has 10 results: "none" and 9 mutants.
- **Not fixed:** no item. The #324 comment is still not posted. Post `artifacts/issue-325/comment-324.md` after the merge, because it links to `master`.
