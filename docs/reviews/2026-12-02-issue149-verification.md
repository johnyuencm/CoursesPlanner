---
reviewed_head_sha: f8f915f094d5a665d7779e722fe6834eb1c5242b
---
# Issue 149 verification (orchestrator run)

The orchestrator ran these checks in a fresh worktree at `f8f915f` (branch `fix/149-catalog-failure-focus`, base `5feabe7`). The implementer did not write this record.

## Commands and results

| Command | Exit | Result |
|---|---|---|
| `npm test` | 0 | 377 pass, 0 fail (base 370) |
| `npm run typecheck` | 0 | no error |
| `npm run build` | 0 | "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json --port 3149 --ip 127.0.0.1` | - | production build served on port 3149, stopped after the run |
| `node docs/reviews/2026-12-02-issue149-browser-proof.cjs http://127.0.0.1:3149 <shots dir>` | 0 | 34 PASS, 0 FAIL |
| `node docs/reviews/2026-12-02-issue149-load-shifts.cjs <url> <delay ms>` | 0 | see the table below |

## Browser proof output (Chromium, Playwright, 1280 px and 390 px)

```text
PASS /courses at 1280 px: no raw error in the page
PASS /courses at 1280 px: after Try again, focus is on the heading while the catalog loads (H1[tabindex=-1] "Courses")
PASS /courses at 1280 px: after the retry fails, focus stays on the heading (H1[tabindex=-1] "Courses")
PASS /courses at 1280 px: Tab from the heading reaches Try again (BUTTON[tabindex=null] "Try again")
PASS /courses at 1280 px: after the retry loads the catalog, focus stays on the heading (H1[tabindex=-1] "Courses")
PASS /explore at 1280 px: no raw error in the page
PASS /explore at 1280 px: after Try again, focus is on the heading while the catalog loads (H1[tabindex=-1] "Explore the course map")
PASS /explore at 1280 px: after the retry fails, focus stays on the heading (H1[tabindex=-1] "Explore the course map")
PASS /explore at 1280 px: Tab from the heading reaches Try again (BUTTON[tabindex=null] "Try again")
PASS /explore at 1280 px: after the retry loads the catalog, focus stays on the heading (H1[tabindex=-1] "Explore the course map")
PASS /planner at 1280 px: no raw error in the page
PASS /planner at 1280 px: after Try again, focus is on the heading while the catalog loads (H1[tabindex=-1] "Build your plan")
PASS /planner at 1280 px: after the retry fails, focus stays on the heading (H1[tabindex=-1] "Build your plan")
PASS /planner at 1280 px: Tab from the heading reaches Try again (BUTTON[tabindex=null] "Try again")
PASS /planner at 1280 px: after the retry loads the catalog, focus stays on the heading (H1[tabindex=-1] "Build your plan")
PASS /courses at 390 px: no raw error in the page
PASS /courses at 390 px: after Try again, focus is on the heading while the catalog loads (H1[tabindex=-1] "Courses")
PASS /courses at 390 px: after the retry fails, focus stays on the heading (H1[tabindex=-1] "Courses")
PASS /courses at 390 px: Tab from the heading reaches Try again (BUTTON[tabindex=null] "Try again")
PASS /courses at 390 px: after the retry loads the catalog, focus stays on the heading (H1[tabindex=-1] "Courses")
PASS /explore at 390 px: no raw error in the page
PASS /explore at 390 px: after Try again, focus is on the heading while the catalog loads (H1[tabindex=-1] "Explore the course map")
PASS /explore at 390 px: after the retry fails, focus stays on the heading (H1[tabindex=-1] "Explore the course map")
PASS /explore at 390 px: Tab from the heading reaches Try again (BUTTON[tabindex=null] "Try again")
PASS /explore at 390 px: after the retry loads the catalog, focus stays on the heading (H1[tabindex=-1] "Explore the course map")
PASS /planner at 390 px: no raw error in the page
PASS /planner at 390 px: after Try again, focus is on the heading while the catalog loads (H1[tabindex=-1] "Build your plan")
PASS /planner at 390 px: after the retry fails, focus stays on the heading (H1[tabindex=-1] "Build your plan")
PASS /planner at 390 px: Tab from the heading reaches Try again (BUTTON[tabindex=null] "Try again")
PASS /planner at 390 px: after the retry loads the catalog, focus stays on the heading (H1[tabindex=-1] "Build your plan")
PASS refresh failure: the banner shows plain words (The catalog did not refresh. The last loaded catalog is still in use.)
PASS refresh failure: the banner is an alert
PASS refresh failure: the last catalog stays
PASS refresh failure: the raw error goes to the console (Failed to load resource: the server responded with a status of 503 (Service Unavailable) | The catalog did not load. SyntaxError: Unexpected token '<', "<html>S)
```

## Layout shift (program `computer-science-mscs-sea-8b0d00dbda`)

| Page | Catalog delay | Result at `f8f915f` | Base `5feabe7` (implementer run, not repeated here) |
|---|---|---|---|
| Explore | 0 ms | 0.2362 | - |
| Explore | 800 ms | 0.2362 | 0.321 |
| Courses | 0 ms | no shift recorded before the toolbar landed | - |
| Courses | 800 ms | 0.4861 | 0.675 |

## Acceptance map

- Focus after Try again on Courses and Explore: the browser proof rows for `/courses` and `/explore`, plus `tests/catalog-retry-focus.test.ts` (fail, retry fail, retry load).
- Plain banner and raw error in the console: the four "refresh failure" rows, plus `tests/app-provider.test.ts`.
- Restore reason: `tests/planner-page.test.ts` (all 8 load states). The browser proof does not cover it.

## Notes

- The test file `tests/planner-retry-focus.test.ts` is now `tests/catalog-retry-focus.test.ts`. Older #145 review records keep the old name on purpose.
- The screenshots are not committed. The scripts make them again.
- Not run: a screen reader, a real phone, and the base build for the layout-shift numbers.
- `npm run build` fails with `ENOTEMPTY rmdir dist/server` while wrangler dev serves `dist/`. Stop it first.
