---
reviewed_head_sha: 7bd024761f479512431f4aaedd80f030cb24d758
---
# Issue 218 review: tech_lead + project_manager (2-seat, small ticket)

- Issue: johnyuencm/CoursesPlanner#218 (follow-up of #211, UA N1 and UA N2).
- Base: `bc4ce646d66b5c7f9a595781df4072da6dad7162` (origin/master).
- Reviewed head: `7bd024761f479512431f4aaedd80f030cb24d758` (branch `claude/218-explore-test-order`).
- Seat copy: `.worktrees/seat218a`, detached at the head. All commands ran there.
- This seat did not trust the implementer record. It ran each check again.

## Verdict

**PASS-WITH-NITS**

The two problems of the issue are fixed. Each test passes alone. The map summary does not speak at mount, and each later change speaks. The diff has one minor layout regression (F1). Fix F1 before merge. It is a one-line CSS change.

```mermaid
stateDiagram-v2
  direction LR
  state "Mount: plain text, empty region, nothing speaks" as M
  state "Changed: region holds the text, each change speaks" as C
  [*] --> M
  M --> C: first text change
  C --> C: later change
```

## Findings

| ID | Severity | Seat | Where | Finding |
|---|---|---|---|---|
| F1 | minor | tech_lead | `app/globals.css:454`, `components/course-graph.tsx:880` | The old selector `.graph-panel-heading > span[role="status"]` also matched the full-screen message `<span className="graph-fullscreen-status" role="status">`. That span is a direct child of `.graph-panel-heading` (line 778, same indent as the summary). The new selector `.graph-panel-heading > .graph-summary` drops it. So "Full screen was blocked…" and "Full screen is not available in this browser." lose `display: block; flex-basis: 100%; order: 1; font-size: var(--fs-2xs)`. The message now sits inline in the control row, at the `xs` size, and at the old order. The verification record and the browser proof do not check this message. Evidence is static (selector and DOM), not a rendered screenshot. |
| F2 | minor | project_manager | issue "Done when" | The literal command `node --test --test-name-pattern "<test 3 name>" tests/explore-loaded-status.test.ts` cannot load the file on base or head: `ERR_MODULE_NOT_FOUND` (`next/dist/shared/lib/app-router-context.shared-runtime`). The `npm test` loader form (`npx tsx --test …`) passes. The intent of the done-when is met. Record the corrected command on the issue when it closes. Not a blocker. |
| F3 | minor | project_manager | issue "Expected", item 2 | No check with a real screen reader (NVDA + Firefox, VoiceOver + Safari). This container has none. The fix removes the cause at the DOM level: no status region mounts with the summary text. The browser proof logs zero "added" or "changed" summary events at mount. So the human check is a confirmation, not a gate. Treat it as a ready-for-human follow-up, not a blocker. |
| F4 | nit | tech_lead | `components/course-graph.tsx:133-138` | `MapSummary` sets state during render (`if (!changed && text !== first) setChanged(true)`). This is the React "derived state" pattern and is correct. It keeps the "changed" latch for the life of `GraphWorkspace`. `GraphWorkspace` has `key={universityId:programId}` (line 1011), so a program switch remounts it and starts silent again. That is the wanted behavior. No action. |
| F5 | nit | tech_lead | `components/course-graph.tsx:137`, `app/globals.css:455` | The inner `span[role="status"]` gets `display: flex` from `.graph-panel-heading span`. The browser proof shows the same font size, line height and color before and after the move. No action. |

No blocker. No major. No skipped, disabled or loosened test. The diff makes three asserts stricter (`filter(...).length === 1` becomes `deepEqual(speaking(), [MESSAGE])`) and adds a later-change check.

## Tech lead checks

### Correctness and design

- `MapSummary` (`components/course-graph.tsx:133-138`): first text is plain. The empty `role="status"` span is in the page from mount. At the first text change, the plain text goes and the region gets the text. This is a change inside a region that was in the page, so all screen readers read it. Correct.
- The design is better than the two options in the issue. "Drop `role=status`" loses the only cue after a Find result, because focus stays in `#graph-find`. "Mount empty, fill after land" speaks with "Course map loaded.". The implementer mutants M1 and M2 show both.
- The summary text at mount: the proof shows no summary event at land on desktop and phone, so no text change happens right after mount without a user action.
- a11y: sighted users see the same text. The region name and role do not change. No focus change.

### Tests

- `loadMapCodeFirst` (`tests/explore-loaded-status.test.ts:73-81`) mounts a separate view with its own provider, answers the catalog, lands the map code, asserts the map shows and unmounts. Tests 2 and 3 call it first. This removes the order dependence.
- Test 1 adds a later change (Show > Entire program). It checks that exactly one more region speaks, that this region was in the page and silent before, and that "Course map loaded." does not repeat.

### Operations, security, code health

- No new dependency, no config, no data path. Rollback is a plain revert.
- No security surface.
- `MapSummary` is small and has a comment that says why. Code health is the same or better.

## Project manager checks

| Acceptance item (issue) | Evidence | Status |
|---|---|---|
| Tests 2 and 3 call `landMapCode()` or the same setup, and wait for the map code | `loadMapCodeFirst` calls `landMap()`, which calls `landMapCode()` and waits for `mapShows()` | Met |
| Each test passes alone | E1 below: 1 pass each | Met |
| Summary region checked with a real screen reader | Not run (F3). DOM-level fix and browser MutationObserver proof in the implementer record | Ready for human |
| If it speaks on mount: mount empty and fill later, or drop `role="status"` | Fixed with a third, stronger variant (plain at mount + empty region) | Met |
| Done when: the single-test command passes | `npx tsx --test` form passes. Literal `node --test` form cannot load the file on base or head (F2) | Met in intent |
| Done when: `npm run typecheck` passes | E3 | Met |
| Done when: `npm test` passes | E4: 437 pass, 0 fail | Met |
| Scope | Tests, `MapSummary`, one CSS selector, review records. `explore-workspace.tsx` not changed | In scope, except the side effect F1 |

Honest done-state: the code part is done after F1. The real screen-reader check stays open for a human with NVDA or VoiceOver. It does not block merge.

## Evidence commands (this seat)

| ID | Command | Exit | Result |
|---|---|---|---|
| E1 | `npx tsx --test --test-name-pattern "when the Explore map lands after a load" tests/explore-loaded-status.test.ts` | 0 | 1 test, 1 pass |
| E1 | same, `"when the catalog lands after the map code"` | 0 | 1 test, 1 pass |
| E1 | same, `"when the catalog load fails"` | 0 | 1 test, 1 pass |
| E2 | `npx tsx --test tests/explore-loaded-status.test.ts` | 0 | 3 tests, 3 pass |
| E3 | `npm run typecheck` | 0 | no error |
| E4 | `npm test` | 0 | 437 tests, 437 pass, 0 fail, 0 skipped, 0 todo |
| E5 | `node --test --test-name-pattern "when the catalog load fails" tests/explore-loaded-status.test.ts` | 1 | `ERR_MODULE_NOT_FOUND` (F2) |
| E6 | head tests with base `components/course-graph.tsx` and `app/globals.css` | 1 | each test alone: 0 pass; whole file: 3 fail. The tests catch the old summary. |
| E7 | mutant B: `MapSummary` never moves the text to the region (latch removed) | 1 | test 1 alone fails; tests 2 and 3 pass; whole file 2 pass, 1 fail. The later-change check catches it. |
| E8 | mutant C: `loadMapCodeFirst` returns at once | mixed | test 1 alone pass; tests 2 and 3 alone: 0 pass; whole file 3 pass. The helper is what removes the order dependence. |
| E9 | `rg` for `role="status"` children of `.graph-panel-heading` | - | two direct-child status spans before the change: the summary and `.graph-fullscreen-status` (F1) |

All mutants were restored with `git checkout HEAD -- <file>`. `git status` in the seat copy showed only the `node_modules` link after the runs. This seat did not run `npm run build`.

## Not checked by this seat

- No rendered screenshot of the full-screen message (F1 is static evidence).
- No real screen reader (F3).
- The browser proof script was read through its output in the implementer record; this seat did not run it again.
