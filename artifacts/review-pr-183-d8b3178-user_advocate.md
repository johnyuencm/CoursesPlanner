---
reviewed_head_sha: d8b31786ce1f7136720b50c06305b19c33a548cc
---

# User advocate review of PR #183 at `d8b3178`

- Seat: user_advocate (last seat, 2-seat panel). First seat: `artifacts/review-pr-183-dbaf4f0.md` (tech_lead + project_manager, PASS).
- Reviewer: an independent agent. It did not write the PR. It changed no product file.
- Base: `51e3174b`. Head: `d8b3178`.
- Verdict: **PASS**. The PR adds no new user problem. It makes the add notice more honest.
- The PR did not cause U1 and U2. They were in the code before it. Put them in a follow-up ticket. They do not block this merge.

## Findings

| ID | Severity | File:line | Issue | Fix |
|----|----------|-----------|-------|-----|
| U1 | medium (pre-existing) | `components/app-provider.tsx:165-172`, `components/course-graph.tsx:904` | A multi-course add notice does not name the blocked course. Live: "CY 5010 and CY 5065 added to Fall 2026. Prerequisite not met." The student cannot see which course is blocked. A branch line puts the prerequisite and its target in the same term, so this notice comes every time. The notice has no fix and no action, and it hides after 6 s. | Name the course in the headline (for example "CY 5065: prerequisite not met"). Follow-up ticket. |
| U2 | low (pre-existing) | `components/app-provider.tsx:456`, `components/app-shell.tsx:170-171` | The notice "Prerequisite not met" uses the success style: a check icon and class `toast`, not `toast-warning`. The icon says "done". The text says "blocked". | Give the add notice the warning tone when it names an issue. Follow-up ticket. |
| U3 | low | `components/app-provider.tsx:164` | The comment starts "The toast after `added` go into a term." The subject is missing, so the sentence does not read correctly. Base had the same first sentence. `d8b3178` changed only the second part. The new second part ("An unmet rule comes before an unverified one.") is clear and correct. | "The toast after the `added` courses go into a term." Optional. |

## Questions from the caller

| Question | Answer |
|----------|--------|
| R1: is the notice clear, honest and actionable? | Honest: yes. The PR improves it. Before, "CY 5200 and CY 5065" gave "Prerequisite could not be verified", but CY 5065 was blocked. Now it gives "Prerequisite not met". Clear: partly. The headline does not name the course (U1). Actionable: only when a fix exists. In the first term, no fix exists, so the notice gives no next step (U1). |
| R1: order is validation order, not added order. Does a user see a difference? | No. The notice shows only the headline. Two warnings give the same headline. In one term, validation order is plan order. Only the fix suggestion can change, and it applies to an unnamed course in both orders. |
| R3: does the #147 clip guard protect a real bug? | Yes. #147 was a real phone bug: a clip on a page box shifted the page on load and scroll. The guard is a test only. It changes no screen. Live phone run: `document.documentElement.scrollWidth` = 390 at a 390 px viewport, so no sideways page scroll. |
| d8b3178 comment readable? | The new sentence is readable. The old first sentence has a grammar fault (U3). |

## Evidence

### Live run

- Command: `npx next dev -p 3183` in the worktree. Playwright 1.x from `/opt/node-tools`, `chromium.launch()`, `deviceScaleFactor: 1`.
- Limit: this is `next dev`, not the production runtime (vinext on Workers). The notice text comes from shared code, so the runtime does not change it.
- Side effect: `next dev` rewrote `AGENTS.md`. I restored it with `git checkout AGENTS.md`. `git status` then showed only untracked review files.

Flow: Explore page of `northeastern/cybersecurity-ms-429a5fa183`, empty plan, find "CY 5065", click "Select exact relationship CY 5010 unlocks CY 5065", term "Fall 2026", click "Add 2 courses".

| Viewport | Button | Toast text | Toast class | Page scrollWidth |
|----------|--------|------------|-------------|------------------|
| 1280 x 900 | ` Add 2 courses` | `CY 5010 and CY 5065 added to Fall 2026. Prerequisite not met.` | `toast` | 1280 |
| 390 x 844 | ` Add 2 courses` | `CY 5010 and CY 5065 added to Fall 2026. Prerequisite not met.` | `toast` | 390 |

Screenshots (uncommitted, in the worktree):
`artifacts/review-pr-183-d8b3178-notice-desk.png`, `artifacts/review-pr-183-d8b3178-notice-phone.png`.
On the phone, the toast sits over the course text, above the tab bar. It shows a check icon in green. The text and the Dismiss button are readable.

A second line ("CS 5010 of CS 5500") added only 1 course. CS 5010 is an external course, so the app does not add it. Toast: "CS 5500 added to Fall 2026. Prerequisite not met." It hid after 6.5 s (`.toast` count 0).

### Notice text from the function (head, `npx tsx`)

```
["CY 5200","CY 5065"] => CY 5200 and CY 5065 added to Fall 2026. Prerequisite not met.
["CY 5065","CY 5200"] => CY 5065 and CY 5200 added to Fall 2026. Prerequisite not met.
["CY 5200"]           => CY 5200 added to Fall 2026. Prerequisite could not be verified.
["CY 5065"]           => CY 5065 added to Fall 2026. Prerequisite not met.
```

Both add orders now give the error headline. At base, the first order gave "Prerequisite could not be verified" (first-seat record, "Red at base").

## Interaction design (toast surface only)

| Rule | Note |
|------|------|
| Consistency | One toast for every add. Same text pattern as the single-course add. |
| Shortcuts | Not in scope. Ctrl+F finds a course. |
| Informative feedback | Gives the term and the result. Does not name the blocked course (U1). |
| Closure | The toast confirms the add. The "Add 0 courses" button state then shows the line is in the plan. |
| Simple error handling | No fix in the first term. No step to recover (U1). |
| Easy reversal | The add toast has no Undo. The student removes courses on the Plan page. Not changed by this PR. |
| Internal locus of control | The student picks the term and starts the add. |
| Short-term memory load | The student must remember which courses were added to find the blocked one (U1). |
| Accessibility | `role="status"`, `aria-live="polite"`, Dismiss button has a label. The icon contradicts the text (U2). The text states the issue, so information is not by color alone. |

## Not checked

- No run on vinext or `wrangler dev`.
- No `stress-walk.mjs` run. The PR changes no screen, layout or flow. It changes only notice text order and a test.
- No screen reader run.
