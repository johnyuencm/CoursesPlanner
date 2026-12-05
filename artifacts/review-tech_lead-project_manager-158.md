---
reviewed_head_sha: 0b4ba987bf83627f7850c4aea858ab38f3a4c9f1
---
# Review (tech_lead + project_manager, one seat): PR #158, Refs #110, static 404

Reviewer: independent seat. Not the author. Copy: `.worktrees/seat-158-tlpm` at 0b4ba98, base 5feabe7.

## Verdict: PASS

No high findings. The code is correct at runtime. Two medium findings stay open. The owner must fix or accept them. Neither one blocks the merge of this step. Keep #110 open until the live CPU numbers are in `docs/deploy.md`.

## Flow at this head

```
request -> worker.ts
  trailing slash + legacy path?  -> 308 to new path
  isUnknownProgramPath(path, pages)?  (pages = build-time Set, 125 paths)
     yes -> unknownPageResponse()  404, text/html, public max-age=300, 532 bytes, no vinext
     no  -> vinext.fetch (real pages, /nothing, /api, /_next, old top-level paths)
```

## Evidence (commands and exit codes)

| Step | Command | Result |
|---|---|---|
| Tests | `npm test` | exit 0, 371 pass, 0 fail, 0 skipped |
| Types | `npm run typecheck` | exit 0 |
| Build | `npm run build` | exit 0 |
| Runtime | `npm start` (wrangler dev on `dist/`, port 3000), then curl | see table below. Server stopped after (`pkill`, port 3000 gives 000). |
| Mutants | sed on `worker.ts` / `lib/not-found.ts`, then `tsx --test tests/course-pages.test.ts` | see table below. All files restored, `cmp` identical, `git diff` empty. |

Runtime check, `P=/northeastern/computer-science-mscs-sea-8b0d00dbda`:

| Request | Status | Bytes | Content-Type |
|---|---|---|---|
| `$P/courses/zz-9999` | 404 | 532 | text/html; charset=utf-8 (static) |
| `/zz/yy` | 404 | 532 | text/html (static) |
| `$P/courses/cs-5800` | 200 | 31137 | text/html |
| `$P` (overview) | 200 | 61271 | text/html |
| `/nothing` | 404 | 6694 | text/html (global-not-found, vinext) |
| `$P/courses/cs-5800/` | 308 | 0 | redirect, unchanged |
| `$P/courses/cs-5800?_rsc` + `RSC: 1` | 200 | 14892 | text/x-component (client navigation works) |
| `$P/courses/zz-9999?_rsc` + `RSC: 1` | 404 | 532 | text/html |
| `HEAD $P/courses/zz-9999` | 404 | - | - |

Header check: `Cache-Control: public, max-age=300` on the static 404.

Mutation check:

| Mutant | Result |
|---|---|
| M1: put back the old `/__unknown-page` rewrite | killed (1 fail) |
| M2: invert the guard, `!isUnknownProgramPath(...)` | **survived** (13/13 in file; full `npm test` 371 pass, exit 0) |
| M3: disable the guard, `false && isUnknownProgramPath(...)` | **survived** (13/13) |
| M4: status 404 -> 200 in `lib/not-found.ts` | killed |
| M5: remove `noindex` meta | killed |

## Correctness (tech lead)

- The match logic (`isUnknownProgramPath`, `isProgramPath`, `programPagePaths`) is not changed by this PR. Only the response for a match changes: a static string, not a vinext render. So the set of paths that get a 404 is the same as on master.
- False 404 risk: the page list comes from `programPageIndex()` at build time. The test at `tests/course-pages.test.ts:45-56` pins that the list equals `programPagePaths` for every key in `CATALOGS`. The test at `tests/course-pages.test.ts:58-76` pins real pages (overview, explore, planner, courses, pathways, course and path pages) as not unknown. Every route under `app/[universityId]/[programId]/` has a matching entry in `programPagePaths`. Runtime: real course and overview pages give 200.
- Unknown path to vinext: only paths outside `isProgramPath` (one segment such as `/nothing`, `/api/...`, `/_...`, old top-level segments, trailing slash). This is by design and documented in `docs/deploy.md`.
- Client navigation: vinext fetches `?_rsc=...` with `RSC: 1`. For an unknown path it now gets `text/html`. The vinext client (`app-browser-entry.js:1438-1466`) treats a non-RSC content type as a hard navigation, so the user lands on the static 404. No regression in what the user sees.
- Cache after a deploy that adds a course: Worker responses are not stored in the Cloudflare edge cache by default. Only a browser that asked for that exact URL before the deploy can show a stale 404, for at most 5 minutes. The page list is built at deploy time, so the new page is live for all other clients at once. Acceptable, and documented in `docs/deploy.md:346`.
- Hot path for real pages: same Set lookup as master. No new work. Course page CPU must not change.

## Findings

1. **MEDIUM. The test does not pin the guard; an inverted or disabled guard passes the full suite.** `tests/course-pages.test.ts:196`. The regex `isUnknownProgramPath\([^)]*\)\) return unknownPageResponse\(\)` still matches `if (!isUnknownProgramPath(...)) return unknownPageResponse()` and `if (false && isUnknownProgramPath(...)) ...`. Mutant M2 makes every real program page a 404 and sends every unknown path to vinext. `npm test` still gives 371 pass, exit 0. The current code is correct (runtime check above), so this is not a false green of the shipped code. But #110 acceptance item 4 ("A test pins the cheap 404 path") is only partly met: the test pins the response shape and the presence of the call, not the decision. The author's own review raised the same gap as finding 1 and it is not fixed or accepted by the owner.
2. **MEDIUM. Review and check records are for older heads, and the PR body repeats stale numbers.**
   - `artifacts/review-tech_lead-project_manager-110.md` has `reviewed_head_sha: cd7eb0b`. The favicon change (`458dbe1`) came after it. `artifacts/review-user_advocate-110.md` has `458dbe1`. No record covers 0b4ba98 (the later commits add only artifacts, so the code at 458dbe1 equals the code at 0b4ba98).
   - `artifacts/local-check-110.txt` and the PR body say the static 404 is 481 bytes. At this head it is 532 bytes (the two favicon links add 51 bytes). The record is from `cd7eb0b`, not from the shipped code.
   - The PR body says "Reviews ... (PASS)". The tech lead/PM PASS was "conditional" on findings 1 and 2 being fixed or accepted. Finding 2 was fixed in 458dbe1. Finding 1 was not.
3. **LOW. Text drift with `app/global-not-found.tsx` is unguarded.** `lib/not-found.ts:2` says "Keep the words equal". Today the title, h1, two paragraphs, link, robots and icons match (checked by hand). No test compares them. A copy edit in one file only will not fail any check.
4. **LOW. Every HTTP method gets the static 404 on an unknown program path.** POST gets 404 HTML, not 405. Same as master. No regression.
5. **INFO. `/nothing` and other one-segment misses still render `global-not-found` (6694 bytes, vinext).** Out of scope for #110 (unknown course). Documented.

## Acceptance vs #110 (project manager)

| #110 criterion | State at 0b4ba98 |
|---|---|
| Live unknown-course 404 p50 <= 6 ms, 40 warm requests | NOT DONE. Needs a deploy. |
| Course pages p50 <= 4 ms warm | NOT DONE live. No code change on that path, so no regression is expected. |
| Numbers in `docs/deploy.md` | NOT DONE. `docs/deploy.md:344-348` holds only the procedure and pass rule. |
| A test pins the cheap 404 path | PARTLY. See finding 1. |

"Refs #110", not "Closes", is honest and correct. Two of four criteria need live numbers, and #110 was closed early once (PR #118). The issue comment of 2026-11-22 says the same.

What is left for the deploy step:

1. Merge, then deploy (owner, Cloudflare credentials).
2. Run the `wrangler tail` steps in `docs/deploy.md`, 40 warm rounds, for the unknown-course URL and a real course page.
3. Pass rule: unknown-course 404 p50 <= 6 ms; course page p50 <= 4 ms; count of requests over 10 ms.
4. Record the Worker version and the table in `docs/deploy.md`.
5. Close #110 only after step 4, and only if finding 1 is fixed or accepted by the owner.

## PR body truth

- True: "Refs #110"; the description of the change; test, typecheck and build exit codes; the "Not done" section and its pass rule; the known limits.
- Not true at this head: "404, 481 bytes" (it is 532). "new test pins the static 404 path" overstates it (finding 1). The PASS reviews are of older heads (finding 2).
