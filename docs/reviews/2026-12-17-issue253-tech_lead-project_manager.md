---
reviewed_head_sha: bff94e3406fd0267b7e238ca9a83ce0fde57a937
---
# Issue 253 review: tech lead and project manager seat

- Ticket: https://github.com/johnyuencm/CoursesPlanner/issues/253
- Base: `7589da54de7cacfde90fa33db2a84d51f6815c7c`. Head: `bff94e3406fd0267b7e238ca9a83ce0fde57a937`.
- Diff: three files in `docs/reviews/`. No app code changes.

## Verdict

**PASS-WITH-NITS.** No high or medium finding. The proof now passes on a fast local server. The fast-load case catches a broken #212 delay (M4). All findings are low.

```text
cold load (flow)            fast load (fastLoad)
page.route holds map code   no route
600 ms                      map code ~60-75 ms, map commit ~300 ms (React throttle)
  -> loading text speaks      -> opacity < 0.1, no loading text
  -> "Course map loaded."     -> no "Course map loaded."
held.count == 0 -> exit 2
```

## Findings

| # | Severity | Where | Finding |
|---|---|---|---|
| 1 | low | `docs/reviews/2026-12-14-issue218-browser-proof.cjs:170` | One check joins the visual test and the speech test. Its detail shows only the opacity. In my hold-220 probe, the check failed with "highest opacity of the loading box 0.000186364". The real cause was the spoken loading text, which the detail does not show. A reader can think the opacity check is wrong. |
| 2 | low | `docs/reviews/2026-12-14-issue218-browser-proof.cjs:28` | `UNSEEN = 0.1` lets one frame at opacity 0.0756 pass. My hold-220 probe at 1280 px saw this and passed. This is one 17 ms frame at 7.6 %. I accept it as not visible. It is not a loophole for a real flash: M4 gives opacity 1, and a slow load gives opacity 1. |
| 3 | low | `docs/reviews/2026-12-14-issue218-browser-proof.cjs:157-172` | The fast case depends on server speed. With the map code held 220 ms (map code ends near 280 ms), the 390 px fast case failed. With 150 ms it passed. So the margin is about 150 ms on this machine. A slow machine gives a false FAIL, not a false PASS. The record discloses this risk. |
| 4 | low | `docs/reviews/2026-12-14-issue218-browser-proof.cjs:73` | The held flow routes every `.js` file of the site through `route.fetch`, and reads each body. The #212 proof routes only `**/_next/static/chunks/*.js`. This adds one proxy step for each script in the held flow only. The fast case has no route, so its timing does not change. I saw no flake from it. |
| 5 | low | issue #253 "Done when"; `docs/reviews/2026-12-17-issue253-verification.md:138` | The ticket says "26 PASS, 0 FAIL". Head gives 30 PASS, 0 FAIL, because the fast case adds 4 checks. The 26 old checks all pass. At `19be897` the proof gave 26 PASS, 0 FAIL. I count the line as met. |
| 6 | low | `docs/reviews/2026-12-17-issue253-verification.md:2` | The record pins `reviewed_head_sha: 25aba25`, not `bff94e3`. `bff94e3` is the commit that adds the record. A record cannot hold its own SHA. Not a defect. |

## Tech lead questions

- **Hold rule (body text).** Correct. My build named the map code `CROM7067.js`. The record build named it `BTR-l656.js`. The text match held both. Only one file in `dist/client` has "Map legend" (`grep -rl`). The guard does not catch a second match (disclosed risk).
- **Routing every script.** Cost is one proxy step per script in the held flow. It does not touch the fast case (`fastLoad` opens a new context with no route). See finding 4.
- **`UNSEEN = 0.1`.** Justified by 240 timing loads (max 0.000377) and by my probe. See finding 2.
- **Exit-2 guard.** Correct. `held.count` is read after the map summary shows, so the map code request is already done (line 92). M3 gives exit 2 with the `ERROR` line. If `flow` throws before line 92, a FAIL line still gives exit 1.
- **Fast case is meaningful.** Yes. M4 (`LOADING_DELAY = 0`) fails both fast checks at both widths, with opacity 1.
- **Flakiness.** 6 head runs (3 in sequence, 3 in parallel) gave 30 PASS, 0 FAIL each. All 12 fast loads had opacity 0 and no speech.

## Project manager questions

| Done-when line | Result |
|---|---|
| The #218 proof gives 26 PASS, 0 FAIL on a fast local server | Met. 30 PASS, 0 FAIL (26 old checks plus 4 new). See finding 5. |
| A fast-load case shows no loading text and no "Course map loaded." | Met. Two checks per width, lines 170-171. |

Record claims that I checked:

| Claim | Result |
|---|---|
| Base gives 24 PASS, 2 FAIL | True. Exit 1, the same two FAIL lines. |
| Head gives 30 PASS, 0 FAIL | True in 6 runs. |
| M3 gives exit 2 with the `ERROR` line | True. 28 PASS, 2 FAIL, exit 2. |
| M4 gives 26 PASS, 4 FAIL, opacity 1 | True. |
| `npm test` gives 458 pass | True. |
| "From the code, the status stays silent in both orders" (line 244) | Not proved. In 12 fast loads I saw no speech. I did not force the timer to fire first. |

## Checks run

| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` | 0 | no error |
| `npm test` | 0 | 458 tests, 458 pass, 0 fail |
| `npm run build` | 0 | "Build complete." Map code `CROM7067.js` |
| `npx wrangler dev --config dist/server/wrangler.json --port 8802 --ip 127.0.0.1 --inspector-port 9302` | - | served on 8802, stopped by its process group |
| head proof, 3 runs in sequence | 0, 0, 0 | 30 PASS, 0 FAIL each |
| head proof, 3 runs in parallel | 0, 0, 0 | 30 PASS, 0 FAIL each |
| base proof (`git show 7589da54:...`) | 1 | 24 PASS, 2 FAIL |
| M3: `MAP_CODE = "Map legendX"` | 2 | 28 PASS, 2 FAIL and the `ERROR` line |
| M6: hold 600 ms in the fast case | 1 | 26 PASS, 4 FAIL, opacity 1 |
| probe: hold 150 ms in the fast case | 0 | 30 PASS, opacity 0 |
| probe: hold 220 ms in the fast case | 1 | 28 PASS, 2 FAIL at 390 px (speech). 1280 px passed at opacity 0.0756 |
| M4: `LOADING_DELAY = 0` in `components/ui.tsx`, rebuilt | 1 | 26 PASS, 4 FAIL, opacity 1. Source reverted with `git checkout`. |
| `rm -rf dist .vinext .wrangler .next` | 0 | worktree clean except the `node_modules` link |

## Not checked

- M1, M2 and M5 from the record. I did not run them again.
- The timing script `docs/reviews/2026-12-17-issue253-fast-load-timing.cjs`. I read it. I did not run it.
- Which timer fires first in a fast load (record risk 2).
- Firefox, WebKit, 120 Hz, a slow server, the live site, a real screen reader.
