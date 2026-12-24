---
reviewed_head_sha: 94473a9e693f46999cebbfd1ad236ec3f7142c4c
base: origin/master
issue: 331
pr: 339
seat: user_advocate
verdict: PASS
---

# user_advocate review of #331 (PR #339)

Verdict: **PASS**. No new finding.

`ack_zero_findings_reason`: live runs at 390 px and 1280 px showed a quiet fast load, a box with its status text on slow loads, and a way out of each forced failure.

## How I ran it

`npm run build`, then `vite preview` on port 4417, with Playwright Chromium. Program: `northeastern/computer-science-mscs-align-a4f8db6b17`. Delays and failures were forced by request routes, and CPU 4x by CDP. I did not build the base, so I make no live before/after claim.

## Live results (both widths, except where said)

| Case | Result |
|---|---|
| Fast Explore, 8 loads per width | Box opacity stayed 0 in 16 of 16 loads. |
| Fast Planner, 8 loads per width | Opacity 0 in 16 of 16 loads. |
| CPU 4x, Explore, 8 loads per width | The load passed the delay: full box in 16 of 16. |
| CPU 4x, Planner, 8 loads per width | Each load showed either no box or a full box. |
| Catalog delayed 350-400 ms and 1500 ms | Box reaches opacity 1, status says its detail text, then "Course map loaded.". The box held after a just-late catalog. |
| Map code delayed 1500 ms | Same sequence. Nothing is blank. |
| Catalog request fails | Card "The course catalog did not load", "Check your connection, or try later.", Try again. |
| Try again, catalog then works | Box at once, then content. Focus is on the page heading. |
| Try again, catalog still fails (390 px, keyboard Enter) | The card returns. Focus is on the heading. |
| Map code request fails | "This page couldn't load" with Reload and Back. Reload restored the map. Back returned to the planner. |
| Planner loading box and held box | Download stays usable after the plan is read. Restore is off, with "Wait for the catalog to finish loading before restoring.". |
| Catalog fails just after the box showed | The panel keeps the loading text until the card shows, then changes to the outage panel. The two never disagreed. |
| Outage panel | Plan summary and checkbox show. The checkbox enables Restore. |
| Second visit to Explore in one tab | No loading box was added to the page. |

## Stress walk

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Explore | PASS | 2 press(es) |
| N2 | Back (system) reaches home within 2 presses | Planner | PASS | 2 press(es) |
| D1 | No empty state before the first answer | Explore | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Explore | PASS | CLS 0.000 |
| D1 | No empty state before the first answer | Planner | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Planner | PASS | CLS 0.056 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

7 PASS, 0 FAIL. The app has no send action, so the walk has no A1, A2 or N3 rows.

## Manual checklist

| Item | Result |
|---|---|
| N1 | PASS for the map-failure path (Back from Explore to the planner). Other entry points NOT TESTED: navigation is not changed. |
| N3 | NOT TESTED: no submit flow. |
| N4, N6 | PASS for direct loads of `/explore` and `/planner`. |
| N5 | NOT TESTED: scroll and focus after Back are not changed. |
| L2, L3, L4 | NOT TESTED: the change adds no layer. |
| D2 | PASS: a second Explore visit adds no box. |
| D3 | PASS: see the fast and CPU 4x rows. |
| D4 | PASS: catalog and map-code failures each offer a retry or reload. |
| D5 | NOT TESTED: I aborted requests. I did not set the browser offline, and I did not use the Slow 4G preset. |
| A1, A3 | Try again: PASS (box at once; the card returns on a second failure). |
| A2, A4, A5, A6 | NOT TESTED: no send action. |
| M1, M2, M3, M4, M5 | M1 PASS (walk). M2 to M5 NOT TESTED: no motion or live data change. |

## Interaction design

- Consistency: Explore and the planner use the same box, card and status text. The backup panel now agrees with the box.
- Shortcuts for frequent users: a later Explore visit shows the map with no box.
- Informative feedback: a box that shows also gives its status text. No screen reader ran, so this is the DOM text only.
- Closure: a slow load ends with "Course map loaded.".
- Simple error handling: plain words and one recovery button. The map-code page is the framework's default.
- Easy reversal: Back leaves the map-code error page.
- Internal locus of control: no blocking prompt and no surprise action.
- Short-term memory: the Restore reason is visible text next to the button.
- Clarity, hierarchy, accessibility: the screenshots at 390 px show a clear card and primary button. Try again works with the keyboard. Contrast was not measured; the change adds no colour.

## Problem solved

Yes. The complaint was a loading box on a fast Explore load. No fast load showed it, and slow and failed loads still report their state.

Known lows TL-1, TL-2, PM-2 and TL327-4 are not repeated here.
