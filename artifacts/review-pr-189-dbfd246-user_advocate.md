---
reviewed_head_sha: dbfd246011ef69e13fff3d60480b5bb33eacb700
---

# PR #189 (issue #186): user advocate review

- Seat: user_advocate. This is the last seat of a 2-seat panel.
- Base: `a5759d9`. Head: `dbfd246`.
- The prior seat (tech_lead and project_manager) gave PASS at `4497841`. Its record is `artifacts/review-pr-189-4497841.md`.

## Verdict: PASS

No high finding. One medium finding and four low findings follow. They do not block the merge.

```text
programs.json lost
      |
      v
listRoadmapUniversities --> university "error" + short reason
      |                         |
      |                         +--> CLI --list-universities: exit 0, path on stderr
      |                         +--> GET /universities: 200, others kept
      |                         +--> selector: "Unavailable", panel opens, message + retry
      v
--list-programs / /universities/<id>/programs: still fail (exit 1 / 404)
```

## Findings

| # | Severity | Where | Finding |
|---|---|---|---|
| 1 | medium | `components/roadmap-selector.tsx:142` | Keyboard focus is lost after "Retry loading universities". During the reload, the status line shows "Loading universities…", so the button unmounts. Focus goes to `BODY` (measured on desktop and phone). A keyboard or screen-reader user must find the panel again. Line 141 and the other retry buttons have the same pattern, but this PR adds one more. |
| 2 | low | `components/roadmap-selector.tsx:142` | The retry cannot help while the file is still missing. After the retry, the text is the same and the page gives no sign that a retry occurred (only a short "Loading universities…" flash). The label says "universities", but the message is about the programs of one university. A visitor cannot fix a lost server file. A retry is useful only for an operator who restores the file. |
| 3 | low | `lib/roadmap-reader.ts` reason text, shown at `components/roadmap-selector.tsx:142` | The visitor sees a file name: "The program list (programs.json) is missing." The cause is clear to an operator. For a visitor, "programs.json" is internal jargon. The message tells the visitor no next step (for example, "try again later"). |
| 4 | low | `components/roadmap-selector.tsx:73-74` | The panel opens by itself after `/api/roadmaps` answers. This pushes the map down by about 188 px (desktop) and 357 px (phone). Measured CLS with a 2.5 s API delay: healthy 0.288 / 0.245, lost 0.343 / 0.455 (desktop / phone). The healthy CLS already fails the 0.1 limit (pre-existing). The lost state makes it worse. The state is rare, and the PR spec asks for the auto-open, so this is low. The visitor can close the panel, and it stays closed. |
| 5 | low (pre-existing, out of scope) | `vite.config.ts:24` | With a lost `programs.json`, `npm run dev:vinext` cannot show the new state. `buildSnapshotAssets` throws, so the dev snapshot module fails. Then every roadmap read falls back to the dev ASSETS binding. `/api/roadmaps` answers 503 "Roadmap data is temporarily unavailable.". The log says "Snapshot asset manifest.json answered 403". That log does not name `programs.json`. In the Worker, the build fails first, so production cannot reach this state. |

## What works well

- The operator text names the file: "Roadmap read failed: Program list is missing: data/catalogs/northeastern/programs.json" on stderr. stdout stays clean JSON.
- `--list-universities` exits 0 and keeps all 40 universities. `--list-programs --university=northeastern` still exits 1 with the file path. This agrees with README.md:134 and docs/deploy.md.
- The catalog service `GET /universities` answers 200 with 40 entries. `/universities/northeastern/programs` answers 404 with the short text. The server log names the file.
- The selector keeps the "Unavailable" option disabled. The message names the university and the cause. Text carries the meaning, not only color.
- Error text contrast: `rgb(155, 41, 51)` on `rgb(255, 255, 255)`, about 7.9:1 (passes WCAG AA and AAA for normal text).
- The message is in `role="status"` with `aria-live="polite"`. The ARIA snapshot exposes the text and a named button "Retry loading universities". Tab from the University select reaches the button.
- No horizontal scroll at 390 px (`scrollWidth` 390).
- README.md and docs/deploy.md describe the live behavior correctly. The docs claim "This is also true when no university can open." This is true. Live, Northeastern was the only selectable university, and the panel still showed.

## Shneiderman rules (selector and CLI)

| Rule | Note |
|---|---|
| Consistency | The "error" entry uses the existing "Unavailable" label from the status guide. The retry button uses the same style as the other retries. PASS. |
| Shortcuts | No frequent-user path changes. Not applicable. |
| Informative feedback | The cause and the university are named. A retry that gives the same result shows no change (finding 2). |
| Closure | The visitor gets a clear end state: the university is unavailable. PASS. |
| Simple error handling | The other universities stay usable. One lost file no longer hides the list. PASS. |
| Easy reversal | The visitor can close the panel, and it stays closed. PASS. |
| Internal locus of control | The panel opens without a request (finding 4). The spec asks for this. |
| Short-term memory load | The message repeats the university name, so the visitor does not need to look at the option list. PASS. |
| Accessibility | Contrast PASS. Text, not color only, PASS. Focus after retry FAIL (finding 1). |

## UX mechanics stress walk

Config: home and list = `/northeastern/computer-science-mscs-976b977119/explore`, API `/api/roadmaps`, throttle 2500 ms. The dev server served the healthy list. The stress walk cannot mock the API, so the lost state was checked with the custom Playwright script below.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| D1 | No empty state before the first answer | Roadmap selector | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | Roadmap selector | FAIL | CLS 0.245 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

M1 fails on the healthy path too, so it is pre-existing. Finding 4 gives the lost-state values. N2, N3, L1, D1 and A2 have no FAIL.

### Manual checklist items

| # | Result | Reason |
|---|---|---|
| N1, N2, N4, N5, N6 | NOT TESTED | The PR adds no screen or navigation. |
| N3 | NOT TESTED | The PR adds no form flow. |
| L2, L3, L4 | NOT TESTED | The PR adds no layer or dialog. The disclosure is inline. |
| D2 | NOT TESTED | The PR does not change caching. |
| D4 | PASS with notes | The error is in place, names the cause, and offers a retry. The retry does not help while the file is missing (finding 2). |
| D5 | NOT TESTED | The PR does not change offline behavior. |
| A1 | PASS | The retry starts the fetch at once and shows "Loading universities…". |
| A2 | NOT TESTED | The retry is a GET, and `beginRequest` aborts the earlier request. A double send has no side effect. |
| A3, A4, A5, A6 | NOT TESTED | The PR adds no write action. |
| M2, M3, M4, M5 | NOT TESTED | The PR adds no animation or counter. |

## Commands and output

Operator path, in a second copy (`git archive dbfd246`) with `data/catalogs/northeastern/programs.json` deleted:

```text
$ npx tsx catalog-service/cli.ts --list-universities
stderr: Roadmap read failed: Program list is missing: data/catalogs/northeastern/programs.json
stdout: 40 universities; northeastern.status = {"status":"error","discoveryStatus":"error",
        "reason":"The program list (programs.json) is missing.", ...}
EXIT=0

$ npx tsx catalog-service/cli.ts --list-programs --university=northeastern
Program list is missing: data/catalogs/northeastern/programs.json
EXIT=1

$ CATALOG_SERVICE_PORT=18787 npx tsx catalog-service/server.ts
$ curl http://127.0.0.1:18787/universities          -> HTTP 200, 40 entries, northeastern "error"
$ curl http://127.0.0.1:18787/universities/northeastern/programs
{"error":"The program list (programs.json) is missing."} HTTP=404
server log: Roadmap read failed: Program list is missing: data/catalogs/northeastern/programs.json
```

Visitor path:

```text
$ npx vite dev --port 3917 --strictPort    (npm run dev:vinext on another port), file deleted
$ curl http://127.0.0.1:3917/api/roadmaps
{"error":"Roadmap data is temporarily unavailable."} HTTP=503
log: Snapshot asset manifest.json answered 403          (finding 5)
```

Then the file was restored and the dev server was restarted. Playwright (`chromium.launch()`, `deviceScaleFactor: 1`) opened `/northeastern/computer-science-mscs-976b977119/explore`. The script answered `/api/roadmaps` with the real catalog-service body from the lost-file run.

```text
desktop open= true
desktop status text= Unable to load programs for Northeastern: The program list (programs.json) is missing. Retry loading universities
desktop NE option= Northeastern (Unavailable) disabled= true
desktop error color rgb(155, 41, 51) on rgb(255, 255, 255)
desktop retry reached by Tab from select= true
desktop after retry calls= 2 text= (same) focus= BODY
desktop after close open= false
phone   (390x844): same results, scrollWidth 390, selector height 357 px
CLS (2.5 s API delay): healthy 1280 0.288 / 390 0.245; lost 1280 0.343 / 390 0.455
```

The screenshots are in the review scratch copy (`shots/desktop-lost-full.png`, `shots/phone-selector.png`). They are not committed.

```text
$ npx tsx --test tests/roadmaps-selector.test.ts
# pass 19
# fail 0
```

All servers were stopped after the run (`pgrep` found no process on ports 3917 or 18787).
