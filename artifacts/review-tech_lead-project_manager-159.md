---
reviewed_head_sha: 910f79026e30b53c598a173f6090be5ce6c469e0
---

# Review: PR #159 (fixes #138), tech lead + project manager seat

- PR: johnyuencm/CoursesPlanner #159, branch `fix/138-map-tier-paths-text`.
- Head: `910f790`. Base: master `5feabe7`.
- Scope: the whole PR, with extra care on `910f790` (no earlier review covered it).
- Seat copy: `.worktrees/seat-159-tlpm`. No product file changed. All mutants restored (`git diff --quiet` = clean).

## Verdict

**PASS.** No high finding. No medium finding. Three low findings.

## Flow of the change

```
useApp().progress  (null until catalog loads; then validatePlan(plan, catalog))
      |
      v
audit = progress?.tier === "audit"      components/pathways-workspace.tsx:141
      |
      +--> banner text        :145
      +--> card heading       :171   ("Validation" | "Degree rules")   <- 910f790
      +--> card text          :172   (+ "Ask your advisor how to get it.") <- 910f790
      +--> closing line       :181
```

## Evidence

| Step | Command | Result |
| --- | --- | --- |
| Tests | `npm test` | exit 0; 372 tests, 372 pass, 0 fail |
| Types | `npm run typecheck` | exit 0 |
| Build | `npm run build` | exit 0, "Build complete." |
| Runtime | `npm start` | exit 1: port 3000 was already in use by a process that is not this build. I did not test that server. |
| Runtime | `npx wrangler dev --config dist/server/wrangler.json --port 3107` | "Ready on http://localhost:3107"; stopped after the check |
| Map tier page | headless Chrome `--dump-dom` on `/northeastern/computer-science-mscs-976b977119/pathways` | exit 0. Shows the new banner, "Degree rules", the new card text with "Ask your advisor how to get it.", and "Check degree rules in the official catalog." |
| Audit tier page | the same on `/northeastern/computer-science-mscs-sea-8b0d00dbda/pathways` | exit 0. Shows "credit audit", "Validation", "modeled catalog audit", "Degree validation stays grounded in official catalog rules." Unchanged from base. |
| Attributes | grep of `aria-label`, `title`, `content` with "audit" or "alidation" in both DOMs | no match |

Note: the Playwright MCP browser is not installed on this machine. I used `/usr/bin/google-chrome` in headless mode.

### Mutation check (`npx tsx --test tests/pathways-page.test.ts`)

| Mutant | Result |
| --- | --- |
| M1: whole file back to base `5feabe7` | 1 pass, 1 fail (killed) |
| M2: `audit = true` | 1 pass, 1 fail (killed) |
| M3: `audit = false` | 1 pass, 1 fail (killed) |
| M4: heading "Validation" on both tiers (reverts 910f790 heading) | 1 pass, 1 fail (killed) |
| M5: remove "Ask your advisor how to get it." (reverts 910f790 text) | 1 pass, 1 fail (killed) |

Each mutant was restored with `git checkout -- components/pathways-workspace.tsx`.

## Tech lead checks

1. **Architecture.** The tier flag uses the same source as the planner (`progress.tier`, `components/planner-board.tsx:213,315,330`, `components/course-dialogs.tsx:87`). No new abstraction. The test helper moves to `tests/page-text.ts` and the #126 planner test reuses it. Good.
2. **Correctness.** `progress` is `null` only when `catalog` is `null` (`components/app-provider.tsx:326`). The workspace returns early when `catalog` is `null` (`components/pathways-workspace.tsx:99`). So an Audit-tier program never shows the Map text for one frame. The tier comes from the requirement tree, not from the plan (`lib/requirements-v2.ts:518`), so plan edits cannot flip it.
3. **Tests.** The tests render the real page component with a loaded catalog. They pin the exact Audit text and the exact Map text. The Map test also bans "audit" except the two allowed phrases, bans "degree validation", and bans "Validation". No test is skipped or loosened. The planner test change is a pure move of the helper.
4. **Operations.** Copy change only. Rollback is a revert. No new default, no new storage key.
5. **Security.** No new input, no trust boundary.
6. **Code health.** The ternaries are inline JSX strings, as in the planner. Acceptable for three places.

## Project manager checks (acceptance of #138)

| Criterion | Status | Evidence |
| --- | --- | --- |
| Map-tier Paths page does not say "audit", except "no degree audit" or "official university audit" | Met for the Paths page body. See L1 for the shared footer. | runtime DOM; `tests/pathways-page.test.ts:41` |
| Audit tier (MSCS Seattle) keeps its text | Met | runtime DOM; `tests/pathways-page.test.ts:30-36` |
| A test renders Paths text for one Map key and one Audit key, with #126 helpers | Met | `tests/pathways-page.test.ts`, `tests/page-text.ts` |
| PR body says `Closes #138` | Met | first line of the body |
| PR body is true | Met. Commits `79a96cd` and `f3c9691` exist on the branch. Test counts match (372). | `git log 5feabe7..910f790` |

## Findings

- **L1 (low): the shared footer still says "not an official degree audit" on the Map-tier Paths page.** `components/app-shell.tsx:110`. A strict reading of the first criterion counts it, because the phrase is not one of the two allowed phrases. The text is true on both tiers and is on every page. The PR body discloses it and asks the owner to decide. I agree it is out of scope for this ticket. The owner must make this choice.
- **L2 (low): the Paths test does not render the app shell.** `tests/pathways-page.test.ts:15-28` renders the page component only. So the "never says audit" test does not see the footer of L1. If the footer gets a new audit claim, this test stays green. The runtime check above covers it today.
- **L3 (low): the run records in `docs/reviews/2026-11-27-issue138-*-r1.md` reviewed the code before `910f790`.** This review covers `910f790`. Nothing else is needed.

Not checked: 390 px layout of the new heading; the per-path page `app/[universityId]/[programId]/pathways/[id]/page.tsx` (outside #138).
