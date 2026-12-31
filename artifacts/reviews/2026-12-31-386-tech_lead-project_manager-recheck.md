# Re-check of CoursesPlanner#386: tech lead and project manager

- reviewed_head_sha: 7e0b65480503ee5f64ae6262f79cf75d2325fc3b
- previous head: 57efad5c1c42cd44a0656dd65134d323c550df32
- verdict: PASS

## Verify

| Command | Result |
| --- | --- |
| `npm run typecheck` | exit 0 |
| `npm test` | exit 0, 637 of 637 pass |
| `npm run build` | exit 0 |
| `artifacts/issue-386/walk.cjs` on `vite preview`, port 4530 | exit 0, 43 PASS, 2 INFO |
| Own probe: click, keyboard, preselected, 12 viewports | no page errors |

## H1: fixed

The callout is now first in the selection block. The list is at most 196 px high. The dialog body scrolls after a selection.

Visible pixels of the callout after the selection (visible / total):

| Viewport | Click | Keyboard | Preselected |
| --- | --- | --- | --- |
| 1440x900, 1366x768, 1280x800, 1280x720, 1280x650 | 48/48 | 48/48 | 48/48 |
| 390x844, 390x667, 375x667 | 112/112 | 112/112 | 112/112 |
| 360x640 | 90/112 | 90/112 | 112/112 |
| 320x568 | 26/112 | 26/112 | 81/112 |
| 844x390 | 0/70 | 0/70 | 0/70 |
| 640x400 | 0/91 | 0/91 | 5/91 |

- The checkbox "Also add CS 5003" shows in full at 360x640 and at larger portrait and desktop sizes.
- Selection block, click path: 257/259 at 390x844, 142/143 or 143/143 on desktop, 139/259 at 390x667.
- The selected row stays visible on all sizes. The focused row stays visible after keyboard selection and after the next Tab.
- The preselected path started on the courses page with "Add to Plan".
- The scroll never moves the top of the result list out of view (`components/course-dialogs.tsx:77-85`).

## Remaining findings (low)

- L2: at 844x390 and 640x400, the dialog body is shorter than the list. The callout stays below the fold, and "Add to semester" is enabled. At 844x390 the base showed 0 px too. I did not measure 640x400 on the base.
- L3: at 320x568, the callout shows in part and the checkbox does not show. The base showed 0 px.
- L4: the scroll runs only when the selected course changes (`components/course-dialogs.tsx:85`). A change of term can make the callout appear without a scroll. A second selection of the same course does not scroll. I found this by code read.
- L1 (changed): the test now reads the last `grid-auto-rows` of all `.picker-body` rules. It still measures no layout. No test in `npm test` covers the scroll effect. Only `walk.cjs` covers it.

## Acceptance criteria

| Criterion | State | Evidence |
| --- | --- | --- |
| The result list keeps a usable height | met | 196 px |
| 390x844 with CS 5001 selected shows at least 3 results | met | 3 full rows |
| Nothing else gets worse | met | the callout shows on desktop and portrait phone sizes |

## Other checks

- The empty result state shows its text in the shorter list at 390x844.
- At 320x568 with no search, 77 px of the list shows at open. The base showed 11 px.

## Not checked

- Real touch scroll on a device. Firefox and Safari. A screen reader.
- The `companionTerm` text variant of the callout.
