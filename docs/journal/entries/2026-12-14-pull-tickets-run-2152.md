# Pull-tickets run 2026-12-14 21:52 UTC

Routine `pull-tickets (all repos)`, round S. Harness source `johnyuencm/harness` at `f1e49777` (private clone, `origin/HEAD`). Limit 2 tickets. Round R PRs (CoursesPlanner#234, harness#372, ycm-harness#39) were merged, so no carry-over was in progress. Default-branch CI had no failure on the 7 repos with Actions. No open PR had red checks.

| Rank | Repo | Ticket | Score | Result | PR |
|------|------|--------|-------|--------|----|
| 1 | CoursesPlanner | #224 roadmap selector UA lows (retry text, TypeError text, 19 px text button) | 110 | TL+PM PASS-WITH-NITS, UA PASS-WITH-NITS | CoursesPlanner#237 |
| 2 | CoursesPlanner | #226 loading state: server HTML, one clock, one 300 ms source, fake timers | 90 | TL+PM PASS-WITH-NITS, UA PASS-WITH-NITS | this PR |
| 3 | CoursesPlanner | #214 | 70 | not worked (limit 2) | - |
| 3 | CoursesPlanner | #233 | 70 | not worked (limit 2) | - |
| 5 | CoursesPlanner | #229 | 60 | not worked (limit 2) | - |

Claims: #224 (comment 7715240824) and #226 (comment 7715241566).

```mermaid
flowchart LR
  A[#224 at 08ae7f6] -->|TL+PM PASS-WITH-NITS| B[aa24f35]
  B -->|UA PASS-WITH-NITS| C[#237]
  D[#226 at 13da34c] -->|TL+PM PASS-WITH-NITS| E[76e298d]
  E -->|UA PASS-WITH-NITS| F[this PR]
```

## Merge note

- `git merge-tree` of #226 with #237 (`ce3e104`): no conflict.

## New issues

- CoursesPlanner#235: pre-existing. The "Set as target" footer overflows at 1280 px.
- CoursesPlanner#236: #224 follow-ups (UA U1, U2; TL+PM F1).
- CoursesPlanner#238: #226 follow-ups. U1 (medium): the h2 leaves the heading list while the box is visible. U2: no `<noscript>` text. U3: faint flash at 4x CPU on Explore. TL+PM F2: timer test. UA U4 (Explore CLS) goes to #162.
- workspace#13: 21 stacked PRs and 6 issues stay open after their content merged (OpenApps, johnyc-infra, SImpleFP, CoursesPlanner, BackTestEngine). The auto-mode classifier denied the bulk close, so the owner decides.

## Skipped candidates

- CoursesPlanner#214, #233, #229: lower score (limit 2).
- CoursesPlanner#172, #173: linked to an open PR.
- CoursesPlanner#110: Cloudflare credentials (owner).
- CoursesPlanner#223: needs a human with a screen reader.
- SImpleFP#136, #145, #147 and TravelBuddy-Pro#714, #641: owner decisions.
- Issues whose stacked PR is already in the default branch: see workspace#13.
- token-usage-widget, Hourbridge, blog-comments, WANDERERS: no API access from this session. preMORTEM: archived.
- GitHub Projects: skipped (no GraphQL in cloud sessions).

## Notes

- Lesson: #224's first CSS fix (`927b757`, 24 px min-height on every `.text-button`) broke other layouts. `71f9dd4` limits min-width to the "+N" chip. Scope a size rule to the element that fails.
- Owner decisions open: workspace#12 (routine trigger changes), workspace#13 (close stale PRs and issues).
- Not checked: real screen-reader speech, Firefox, WebKit, a real phone.
- Merges wait for the merge routine.
- Lesson: I committed these records before the #226 UA seat ended (`b389b76`). The guard failed, so `f7dcaa3` reverts it, and the UA record (`b8da3ef`) passes the guard from base `f7dcaa3`. Write records only after the last seat commit.
- #226 accepts: U1 (heading list) waits for #238 and a screen reader check, because removing `aria-hidden` can make browse mode read the text twice.
