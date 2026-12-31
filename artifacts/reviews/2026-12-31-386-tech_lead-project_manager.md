# Review of CoursesPlanner#386: tech lead and project manager

- reviewed_head_sha: 57efad5c1c42cd44a0656dd65134d323c550df32
- base: origin/master (dff6587)
- verdict: FAIL

## Verify

| Command | Result |
| --- | --- |
| `npm run typecheck` | exit 0 |
| `npm test` | exit 0, 637 of 637 pass |
| `npm run build` | exit 0 (head and base) |
| `tests/picker-layout.test.ts` at 42921fe | fails, as expected before the fix |
| `artifacts/issue-386/walk.cjs` on `vite preview`, port 4520 | exit 0, all PASS |
| Own probe, base (port 4521) and head (port 4520) | see H1 |

## Findings

### H1 (high): the fix hides the corequisite warning after a selection

The student selects CS 5001. The dialog does not scroll to the selection lines.
The footer button "Add to semester" stays enabled.
The student can add the course and not see the warning or the checkbox "Also add CS 5003".

Visible pixels of each element after the selection (visible / total):

| Viewport | Selection block, base | Selection block, head | Corequisite callout, base | Corequisite callout, head |
| --- | --- | --- | --- | --- |
| 1280x800 | 143/143 | 79/143 | 48/48 | 0/48 |
| 390x844 | 259/259 | 6/259 | 112/112 | 0/112 |
| 390x667 | 115/259 | 0/259 | 0/112 | 0/112 |
| 1440x900 | 143/143 | 143/143 | 48/48 | 48/48 |

- 1280x800 is a regression. On the base, the warning and the checkbox show. On the head, they do not.
- 390x844 is a regression for the selection lines. On the base, they show. The result list did not.
- Cause: `app/globals.css:403` gives the list its full height (260 px). The selection block moves below the fold.
- `components/course-dialogs.tsx:89` renders the block after the list. Nothing moves it into view.
- The issue permits "the dialog scrolls as one". It does not permit a hidden warning at a size that worked before.
- `artifacts/issue-386/walk.cjs:41` calls `scrollIntoViewIfNeeded()` before each "reachable" check. Thus the walk cannot find this fault.

### L1 (low): the test reads CSS text only

`tests/picker-layout.test.ts:10` matches one declaration with a regular expression.
It does not measure layout. A different correct fix makes it fail. A later rule that cancels the declaration does not.
The walk is the live proof, and `npm test` does not run it.

## Acceptance criteria

| Criterion | State | Evidence |
| --- | --- | --- |
| The result list keeps a usable height | met | 260 px on the head, 2 px on the base, at 390x844 |
| Live check at 390x844, CS 5001 selected, shows at least 3 results | met | walk: 4 rows show |
| Nothing else becomes unreachable (plan) | met | all controls are reachable by scroll |
| Nothing else gets worse | missing | H1 |

## Other checks

- `.picker-body` has one user: `components/course-dialogs.tsx:84`. No other dialog changes.
- The empty result state shows correctly in the taller list.
- At 844x390, the head is not worse than the base. The list is scrollable on the head and 2 px on the base.
- The diff to `AGENTS.md` is empty.

## Not checked

- Real touch scroll on a device. Firefox and Safari.
- The plan check result after an add without the corequisite.
