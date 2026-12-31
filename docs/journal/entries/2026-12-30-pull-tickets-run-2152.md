# Pull-tickets run 2026-12-30 21:52 UTC

Routine `pull-tickets (all repos)`, limit 2. Each ticket got one TL+PM seat, then user_advocate.

| Rank | Repo | Ticket | Score | Result | PR |
|---|---|---|---|---|---|
| 1 | CoursesPlanner | #166 | 110 | Already fixed on master (the PR #171 head is an ancestor). Closed with evidence. Not counted. | none |
| 2 | private repo | one ticket | 110 | Done. Its PR is in its own repo. | its own repo |
| 3 | CoursesPlanner | #330 unverified and placeholder follow-ups | 110 | Done at `561dea9`, 2 fix rounds | this PR |

Claim: #330 comment 8235870138. The score has base 50, `ready-for-agent` scope and a fix word (+40), plus small/UI (+20).

```mermaid
flowchart LR
  F["Frontier at 110"] --> A["#166: already done, closed"]
  F --> B["#330: claim"]
  B --> I["Implementer: 0c61097"]
  I --> T["TL+PM: PASS-WITH-NITS"]
  T --> X1["Fix round 1: eb12445"]
  X1 --> U["user_advocate: PASS-WITH-NITS"]
  U --> X2["Fix round 2: 561dea9"]
  X2 --> R["re-check: PASS-WITH-NITS"]
  R --> P["this PR"]
```

## CoursesPlanner#330

- 33 items: 20 fixed, 5 with a test only, 1 already fixed on master, 6 closed with a reason, 1 moved to the owner issue #384.
- Run record: [work-lite-2026-12-30-330-unverified-placeholder](../../knowledge/wiki/work-lite-2026-12-30-330-unverified-placeholder.md).
- Verify at `561dea9`: typecheck 0, `npm test` 651/651, build 0, mutants 9/9, live check 60/60 three times.
- New issues: #384 (owner decision, item 13), #385 (844x390 top bar), #386 (picker list at 2 px, pre-existing), #387 (focus after the path add, total credits), #388 (plan card layout).

## Merge note

- Do not merge before you read the reviews. The merge routine owns merges.
- Nothing was merged in this run.

## Skipped candidates

- TravelBuddy-Pro#860 (score 110): over the limit of 2.
- CoursesPlanner#110 (score 90): needs Cloudflare credentials, a human step.
- Tickets of private repos are not in this public file.

## Not checked

- Firefox and WebKit: the image has only Chromium.
- A real screen reader and the dark theme.
