# Pull-tickets run 2026-12-13 21:52 UTC

Routine `pull-tickets (all repos)`, round Q. The run fired at 21:52 UTC and stopped at once on the account usage limit (429, "resets 11:20pm (UTC)"). It restarted at 23:42 UTC in the same session. Harness source `johnyuencm/harness` at `5d590141` (private clone, `origin/HEAD`). Limit 2 tickets. Round O and P PRs (#213, #215, #219, #221) were merged, so no carry-over was in progress. Default-branch CI was green on all 5 repos with Actions. Both new tickets scored 110 (`ready-for-agent` +50, bug +40, small +20).

| Repo | Ticket | Result | PR |
|------|--------|--------|----|
| CoursesPlanner | #220 roadmap selector: retry noun, error read once, plain error text | TL+PM PASS-WITH-NITS, one fix round (N1), UA PASS-WITH-NITS | CoursesPlanner#225 |
| CoursesPlanner | #212 loading state only after 300 ms; a fast load is silent | TL+PM PASS-WITH-NITS, one fix round (N3-N5), UA PASS-WITH-NITS | this PR |

```mermaid
flowchart LR
  A[#220 at 595f4b8] -->|TL+PM PASS-WITH-NITS| B[fix 75f352f..8577935]
  B -->|UA PASS-WITH-NITS| C[#225]
  D[#212 at bfd6487] -->|TL+PM PASS-WITH-NITS| E[fix 7cd8781..8cd40ec]
  E -->|UA PASS-WITH-NITS| F[this PR]
```

## Merge note

- `git merge-tree` of #212 (`bfd6487`) with #225 (`fb3af33`): no conflict.
- This PR and #225 change different components (`ui.tsx`, `planner-board.tsx`, `explore-workspace.tsx` against `roadmap-selector.tsx`).

## New issues

- CoursesPlanner#223 (`ready-for-human`): NVDA or VoiceOver check that the roadmap selector error is read once (moved from #220).
- CoursesPlanner#224: #220 UA lows ("Retry later" next to a Retry button, TypeError text, 19 px text button).
- CoursesPlanner#226: #212 follow-ups. The server HTML shows an empty box until hydration + 300 ms (measured live: about 1.6 s with JS at +2 s), no minimum show time for the loading text, two clock starts (CSS and JS), one source for 300 ms, fake timers in tests. Comment 7684659540 adds the UA numbers.
- Explore CLS 0.245 measured again on base and head. #162 tracks it.

## Skipped candidates

- CoursesPlanner#218: same score as #212; #212 has the lower number.
- CoursesPlanner#214, #162, #173, #172: lower score, or not small.
- CoursesPlanner#110: Cloudflare credentials (owner).
- OpenApps#176: fixed in the default branch by #178.
- SImpleFP#147 and TravelBuddy-Pro#714: owner decisions.
- TravelBuddy-Pro#410: a human runs a script on production.
- fanyou#26: blocked. harness#228: parent issue.
- Large items: SImpleFP#79, OpenApps#157, RwaArb#19, the CoursesPlanner and OpenApps T-series.
- Issues whose stacked PR is already in the default branch: CoursesPlanner#151, #160, #166; SImpleFP#130, #137.
- Review-eligible PRs: weekly-tidy PRs of 2026-12-13 and the arch-fix PRs. The merge routine reviews them.
- GitHub Projects: skipped (no GraphQL in cloud sessions).

## Notes

- Lesson: link a light seat's `node_modules` to the item worktree, not the main checkout. Every seat this round built with no error.
- Lesson: the 21:52 fire did no work because the usage window was full. The merge-routine session proposed a usage check, push access for 3 public repos, and `git fetch --depth=1000` for this routine. These change the stored routine, so they wait for the owner.
- #220 accepts: every fetch `TypeError` reads as a network failure; `listNoun` comes from the list state.
- #212 accepts: on a 4x CPU first Explore visit no loading text shows (map under 1 s); a fast Try again still says two messages.
- Not checked: real screen-reader speech, Firefox, WebKit, a real phone.
- Merges wait for the merge routine.
