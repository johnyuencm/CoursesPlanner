---
reviewed_head_sha: 3e8742965d8541f66798529d6e82244d2dfde1ed
---
# Issue 156 review: user_advocate (last seat)

- Repo: `johnyuencm/CoursesPlanner`, issue #156 (retry focus in the roadmap selector, field names in schema errors).
- Head: `3e87429`. Base: `7029015` (`origin/master`). Code head: `a12ce6e`.
- Read first: `docs/reviews/2026-12-13-issue156-verification.md`, `docs/reviews/2026-12-13-issue156-tech_lead-project_manager.md`.
- This seat ran every live check itself. It did not trust the earlier records.

## Verdict

**PASS-WITH-NITS.** No high or medium finding.

The fix solves the job. A keyboard or screen-reader student who presses a Retry button now hears "Loading …".
Then focus lands on the error text (the retry failed) or on the next select (the retry worked).
"Back to the current program" puts focus on the University select. Nobody falls to `<body>`.

## Job to be done

A student opens "Other university roadmaps", picks a university, then a program, and reads its roadmap.
When a load fails, the student must know that, retry, and know that the retry ran.

```text
Retry (Enter) --> status line "Loading …" (focused, role=status)
                     |-- fails  --> error text (focused) --Tab--> Retry button
                     '-- lands  --> University select | Program select (focused)
Back (Enter)  --> University select (focused) --> status "Select a university …"
```

Each arrow in this picture was seen live (see below).

## How the seat ran it

The seat's `node_modules` symlink points to `/home/user/workspace/CoursesPlanner/node_modules`, which does not exist.
So `npm run build` in the seat failed (`vite: not found`). The seat stays unchanged.
The seat ran each check in a scratch copy: `git archive 3e87429`, with `node_modules` linked to `.worktrees/156-retry-focus/node_modules`.
That worktree has the same `package-lock.json` as `3e87429` (`git diff --quiet` passed).

| Command | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm test` | `# tests 428`, `# pass 428`, `# fail 0` |
| `npm run build` | exit 0, "Build complete." |
| `npx wrangler dev --config dist/server/wrangler.json --port 3157 --ip 127.0.0.1` | served; stopped by its own pids after each run |
| `NODE_PATH="$(npm root -g)" node docs/reviews/2026-12-13-issue156-live-focus.cjs http://127.0.0.1:3157 <shots>` | exit 0, **58 PASS, 0 FAIL** (1280 px and 390 px) |
| Own keyboard-only walk (Tab, type-ahead, Arrow, Shift+Tab, Enter), 1280 px and 390 px | see "Keyboard-only flow" |
| Own accessibility-tree probe of the focused node during a failed retry | see U2 |
| `stress-walk.mjs` (designing-ux-mechanics) on head, then on a build with the base component | table below |
| `rm -rf dist .vinext` (scratch copy) | done. The seat has no `dist/` or `.vinext/`. |

## Keyboard-only flow (live, no mouse)

| Step | 1280 px | 390 px |
|---|---|---|
| Tab from page load to the selector summary | 15 presses | 12 presses |
| Enter opens it, Tab | University select | University select |
| Type "North" | Northeastern chosen, status "5 ready programs. …" | same |
| Tab, ArrowDown | Program select, roadmap loads, "Showing the selected roadmap." | same |
| Shift+Tab | 2 presses to "Back to the current program" | 2 presses |
| Enter | focus on University select, status "Select a university to browse its ready programs." | same |

The 390 px screenshots show a visible focus ring on the status line, the error text and the selects. No horizontal scroll (0 px).

## Stress walk (designing-ux-mechanics)

Config: home = Explore page, screen = selector open, list = `/api/roadmaps` throttled 2500 ms, no sends.

| # | Check | Target | Result | Detail |
|---|---|---|---|---|
| N2 | Back (system) reaches home within 2 presses | Roadmap selector open | PASS | 0 press(es) |
| D1 | No empty state before the first answer | University list | PASS | skeleton, cache or loading shown |
| M1 | No layout shift when data lands (CLS ≤ 0.1) | University list | FAIL | CLS 0.245 |
| L1 | At most one layer over a screen | all walked steps | PASS | never more than one |

M1 is **not caused by this change**. A build with the base `components/roadmap-selector.tsx` gives the same CLS 0.245, twice. See U4.
A1, A2, N3 do not apply: this change has no send action.

### Manual checklist items

| Item | Result | Note |
|---|---|---|
| N1 back lands where you came from | NOT TESTED | no navigation in this change |
| N4-N6 deep link, scroll restore, reload | NOT TESTED | no navigation in this change |
| L2 back, Escape, close close the layer the same | NOT TESTED | the selector is a `details`, not a layer |
| L3 focus moves into a layer and returns | PASS (analog) | focus returns to a stable control after each disappearing button |
| L4 no confirm for undoable action | PASS | no confirm dialog |
| D2 cached data on return | NOT TESTED | out of scope |
| D3 no spinner flash, no jump | PASS for the selector; page CLS see U4 | |
| D4 error in place, says what to do, offers retry | PASS with nit | in place with Retry; raw "Failed to fetch" text, see U3 |
| D5 offline state | NOT TESTED | out of scope |
| A3-A6 | NOT TESTED | no send action |
| M2-M5 | NOT TESTED | no motion in this change |

## Findings

| ID | Severity | Where | Finding | Fix |
|---|---|---|---|---|
| U1 | low | `components/roadmap-selector.tsx:155`, `:157` | The lost-list button says "Retry loading programs". After Enter, the focused status line reads "Loading universities…" (live flow 2). The person hears a different noun from the one they pressed. Small mismatch in feedback (Shneiderman: informative feedback, consistency). | Accept, or show "Loading programs…" in the loading text when the retry came from the list-error branch. |
| U2 | low | `components/roadmap-selector.tsx:156`, `:157`, `:160`, `:163` | The focused error text is a `span tabIndex={-1}` with no role. Chrome exposes it as `generic` with name "Unable to load universities: Failed to fetch Retry loading universities". ARIA does not allow a name on `generic`, so some screen readers can read it poorly on focus. The same text also comes through the polite live region, so some readers read it twice. The live proof checks DOM focus, not real screen-reader speech. | Test with NVDA or VoiceOver once. If the read is weak, give the error span a role that takes a name (for example `role="group"`), or keep focus on the status line on failure. |
| U3 | low, pre-existing | `components/roadmap-selector.tsx:217`, `:238` | A network drop shows the raw browser text "Failed to fetch" ("Unable to load universities: Failed to fetch"). A student does not know what to do from it. Not made by #156. | Follow-up issue: map a network error to plain text, such as "Check your connection, then retry." |
| U4 | low, pre-existing | Explore page | Stress walk M1: CLS 0.245 when the university list lands, same on base. Not made by #156. | Follow-up issue for page layout shift. |
| U5 | low (disclosed) | `components/roadmap-selector.tsx:83` | Back moves focus before the reset. A screen reader can first read the University select with the old value, then the status line. The verification record discloses this. | Accept. |

Not in scope, seen in passing: ArrowDown on a closed Program select in Chrome fires `change` per key press, so each arrow loads a roadmap. This exists at base.

## Two buttons with the same label

"Retry loading programs" now names two buttons: the lost-list one (`:157`, calls `onRetryUniversities`) and the program-load one (`:160`, calls `onRetryPrograms`).
Judgment: **acceptable.** The branches are exclusive. `:157` shows only when no university is chosen, `:160` only when one is chosen. The page never shows both.
Each label matches the message next to it, and in both cases the student wants the programs back. The only cost is U1.

## Shneiderman rules

| Rule | Note |
|---|---|
| Consistency | All four retry buttons and Back use one pattern: focus moves to a stable control first. Labels match their messages. U1 is the one gap. |
| Shortcuts for frequent users | Type-ahead in selects works; Tab order is short (2 presses Back to select). No new shortcut needed. |
| Informative feedback | Big gain: the retry now speaks "Loading …" and then the result. Before, focus fell to `<body>` with no sign. |
| Closure | Each retry ends on the result: error text or the next select. |
| Simple error handling | Error is in place with a Retry next to it, one Tab away. Raw text, U3. Validator errors now name the field and `programs.json` (`catalog-service/roadmaps.ts:33-39`). |
| Easy reversal | Back returns to the current program with focus on the University select. |
| Internal locus of control | The layout effect does not move focus if the person moved it during the load (`components/roadmap-selector.tsx:86`). Good. |
| Reduced short-term memory load | The person does not need to find their place again after a retry. |
| Clarity, hierarchy | Error text in red with the action under it; unchanged design system. |
| Accessibility | Focus ring visible at 1280 and 390 px. Status line stays out of Tab order (`tabIndex={-1}`). Error is not shown by colour alone (text "Unable to load …"). Screen-reader speech not tested, see U2. |

## Acceptance check

| Item (issue body) | Status | Evidence |
|---|---|---|
| After "Retry loading universities", focus moves to the selector, or to the error text when the retry fails again. | Done | live script flows 1 and 2, 1280 and 390 px; ax probe |
| A schema error names the field that failed, plus the file path. | Done | `tests/snapshot-manifest.test.ts`, `tests/roadmaps.test.ts` (428 pass); crawler adds `programs.json:` |
| Tests cover both. typecheck, test, build pass. | Done | commands table |

## What this seat did not check

- Real screen-reader speech (NVDA, JAWS, VoiceOver). Only the Chrome accessibility tree and DOM focus.
- Firefox and Safari focus behaviour.
- Mobile touch and a real phone; 390 px was a Chromium viewport.
- The seat itself: its `node_modules` link is broken, so all runs used a scratch copy of `3e87429`.
- The validator message text beyond what the tests and the TL+PM record cover.
