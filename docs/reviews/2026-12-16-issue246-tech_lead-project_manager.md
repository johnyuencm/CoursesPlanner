---
reviewed_head_sha: f61e5797565103c9cf8ec78986f97b8d7a24621b
---

# Issue #246 review: tech_lead and project_manager seat

- Base: `7589da54de7cacfde90fa33db2a84d51f6815c7c` (origin/master).
- Head: `f61e5797565103c9cf8ec78986f97b8d7a24621b`.
- Verdict: **PASS-WITH-NITS**. No high or medium findings.

## What changed

```
app/globals.css:830-834   new @media (max-width: 1379px) { .course-grid: 2 columns }
app/globals.css:846       .course-grid line removed from the 1180 px block
tests/course-grid.test.ts new CSS cascade test, 15 widths
docs/reviews/2026-12-16-issue246-live-proof.cjs   new live proof
docs/reviews/2026-12-16-issue246-verification.md  implementer record
```

Column count by width, after the change:

```
<=620 px  -> 1 column  (620 px block, globals.css:905)
621-1379  -> 2 columns (new 1379 px block)
>=1380    -> 3 columns (top-level rule, globals.css:267)
```

## Evidence that I ran

| Check | Result |
|---|---|
| `npm run typecheck && npm test && npm run build` | exit 0. 459 tests, 459 pass, 0 fail, 0 skip. Build complete. |
| Live proof on `wrangler dev` port 8797 | exit 0. 194 PASS, 0 FAIL, 0 SKIP. |
| 1181 px, touch | 18 footers, all 2 rows. |
| 1280 px, touch | 6 with 1 row, 12 with 2 rows. |
| 1358 px, mouse | 18 with 1 row. |
| Sweep 1181-1440 px, 3 setups, mouse and touch | At most 2 rows at all 260 widths. |
| Own probe: root font 20 px, touch | 1181 and 1280 px: max 2 rows. 1380 and 1440 px: 18 of 18 footers have 3 rows. 1600 px: max 2 rows. |

I stopped the server by its process IDs after the run.

## Done-when status

| Done-when item (issue #246) | Status | Evidence |
|---|---|---|
| No footer above 2 rows at 1181, 1280, 1358 px, mouse | Met | Live proof, Part 1 and Part 2. |
| Same, touch | Met | Live proof, touch contexts give `pointer: coarse`. |
| A proof checks the row count at these widths | Met | `docs/reviews/2026-12-16-issue246-live-proof.cjs:32` lists 1181, 1280 and 1358 px. |

## Architecture and scope

- The change is one media block and one deleted line. It is the smallest change that meets the done-when items.
- Only `components/courses-explorer.tsx:147` uses `.course-grid`. No other page is affected.
- The 1180 px block keeps all its other rules. Only the `.course-grid` line moved. At 621-1180 px the result is the same as on base (2 columns).
- The 620 px block (`globals.css:905`) comes later in the file. It still wins at 620 px or less.
- The breakpoint is sound. A media query width includes a classic scrollbar. So 1380 px, not 1366 px, keeps a 17 px scrollbar case at 2 rows. The sweep with a 17 px scrollbar and DejaVu Sans proves this.

### Breakpoint versus `repeat(auto-fill, minmax(Xrem, 1fr))`

- A rem minimum width also follows the browser default font size. That is its real advantage.
- But it changes the column count at all widths, also at 621-1180 px and above 1440 px. The column count then also depends on the rail and sidebar widths, which use px.
- It also needs a new X value and a new proof for each width band. That is a larger change with a wider risk.
- The px breakpoint is clearly the smaller correct fix for the done-when items. I do not ask for a rewrite.

## Findings

### Low 1: larger default font sizes still give 3-row footers at 1380-1599 px

- Location: `app/globals.css:832` (px breakpoint) and `app/globals.css:294` (rem footer).
- With a 20 px root font, all 18 footers have 3 rows at 1380 and 1440 px. At 1600 px they have 2 rows.
- This is not a regression. On base, 3 columns start at 1181 px, so base is worse at these sizes.
- The verification record discloses this limit (`docs/reviews/2026-12-16-issue246-verification.md:223`). But the record says "near 1181 px and 1380 px" and "not measured". My probe shows that 1181 and 1280 px are fine at 20 px. The failure band is about 1380-1599 px.
- Action: record the measured band in a follow-up issue if larger default fonts are in scope. It does not block this issue.

### Low 2: the cascade test reads only `grid-template-columns`

- Location: `tests/course-grid.test.ts:21`.
- A future `.course-grid` rule that sets columns with the `grid` or `grid-template` shorthand is ignored. The test can then report the old column count.
- Other new forms fail loudly: an at-rule other than `@media (max-width: Npx)` throws (`tests/course-grid.test.ts:25`). An unknown track syntax gives `NaN` and fails the assertion.
- Harmless edits do not break the test: new comments, new selectors in a comma list, other declarations in the same rule, and new unrelated media blocks.
- The live proof checks the real column count in Chromium. So the risk is small.

### Low 3: the proof setup line names port 8795 and needs NODE_PATH

- Location: `docs/reviews/2026-12-16-issue246-live-proof.cjs:16-20`.
- `NODE_PATH="$(npm root -g)"` did not find Playwright in this image. `NODE_PATH=/opt/node22/lib/node_modules` worked.
- This is a run note, not a product defect.

## Disclosed items that I accept

- The page is 6-12% longer at 1181-1379 px. This is the expected cost of 2 columns.
- Only Chromium on Linux was measured.
- The 7.1 px toolbar overflow at 1181 px with DejaVu Sans and a 17 px scrollbar is on base and head. It is out of scope.

## Security and operations

- CSS and test files only. No trust boundary, data or secret is touched.
- Rollback: revert one commit range. No data migration.
