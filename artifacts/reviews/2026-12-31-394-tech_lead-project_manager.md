# Review of #394 (merge of PR #389 with master): tech_lead and project_manager

- reviewed_head_sha: bb379a1a96e47763cbd5d206e9dddb6307f7d5d4
- Scope: `git show --remerge-diff HEAD` (`components/course-dialogs.tsx`, `components/ui.tsx`, `artifacts/issue-386/walk.cjs`). The panel already passed head 75ec3b9.

## Verdict

PASS-WITH-NITS (tech_lead: PASS-WITH-NITS; project_manager: PASS-WITH-NITS). No high finding.

## Evidence

- `npm run typecheck`: exit 0.
- `npm test`: exit 0, 653 pass, 0 fail, 0 skipped.
- `npm run build`: exit 0.
- `artifacts/issue-386/walk.cjs` on vite preview (workerd), Chromium: exit 0, no FAIL line.
- Mutation check in a temporary worktree: `components/ui.tsx` from 75ec3b9 with all other files at the head. The walk exits 2: after the first search text, the CS 5001 row does not show. Thus the `useQuietStatus` change is necessary.
- Live check of the graph zoom readout: plain at load, in the status region after a click. No page error.

## Tech lead

### Conflict resolution

Correct. The head keeps the `.picker-status` region (#330) and the callout-first block with the scroll after a click (#386). The `getEligibility` line of master is gone, so the dialog shows one prerequisite line, not two. The scroll target is now the status box, and the scroll limit at the top of the result list stays.

### `useQuietStatus` (`components/ui.tsx:194-213`, not in the conflict)

The behavior is equal to the old behavior. The only render that the old state caused had no other effect:

- Before a user action, `first` follows the text in each render, so `words` is equal to `first`.
- With `failed`, `setFirst` and `setChanged` occur in the same render pass, as before.
- The capture listeners set the ref before the React handlers run. Thus the render that the event causes reads `true`.

The listeners now stay until unmount. The cost is very small. The other users (graph `QuietStatus`, roadmap selector) keep their behavior.

- L1 (low): `npm test` does not pin this fix. Only the manual walk finds a return of the fault.

## Project manager

| Criterion | Result |
|---|---|
| #394: merge master into the branch, resolve the conflict | Met. Merge commit with parents 75ec3b9 and 7946211. |
| #394: the warning must not be hidden on a phone | Partial. See M1 and L2. |
| #394: live check at 390 px | Met. Walk at 390x844 and 390x667, repeated by this seat. |
| #386: at least 3 results at 390x844 | Met. 3 of 5 rows with "CS 500". |

### The claim "CS 5004 does not fit at 390x667"

True. The dialog body is 390 px high. The result list (121 px with "CS 5004"), the note below it and the selection block (259 px) are more than 390 px before the warning (52 px). The scroll stops at the top of the result list, so the warning shows 0 px.

- M1 (medium, not blocking, also on master by code reading): at 390x667 and 375x667, CS 5004 shows no visible part of the prerequisite error, and the "Add to semester" button stays on. A screen reader hears the line, a scroll reaches it, and the plan checks show it after the add. A change needs a design decision between #386 (list height) and this warning. Recommend a follow-up ticket.
- L2 (low): the walk uses only the exact code as the search text. With a broad search ("CS 500", list 196 px), the CS 5004 warning shows 30 of 52 px at 390x844, the main phone size. At 320x568 it shows 0 of 70 px. Thus the commit message "so the prerequisite warning shows on a phone" is too wide.
- L3 (low): the PR #389 body still gives the old heads and 651 tests. It does not name the merge head or the 390x667 limit.

### Live measurements (warning pixels shown / height, after a click)

| Size | "CS 5004" | "CS 500" then CS 5004 | "CY 50" then CY 5065 |
|---|---|---|---|
| 390x844 | 52/52 | 30/52 | 52/52 |
| 390x667 | 0/52 | 0/52 | 45/52 |
| 320x568 | 0/70 | 0/70 | 0/70 |
| 1280x800 | 35/35 | 34/35 | 17/17 |

## Not checked

- Firefox, WebKit, a real screen reader, a real touch device.
