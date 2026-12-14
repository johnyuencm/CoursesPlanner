---
reviewed_head_sha: 08ae7f6edafb3919608d77b525d967de8e0cea0e
---
# Issue 224 review: tech lead and project manager (one seat)

Base: `af504f7` (master). Head: `08ae7f6`. Code head: `71f9dd4`. Commits `66974bb` and `08ae7f6` change only `docs/reviews/`.
This is an independent review. The reviewer did not write the change.

## Verdict

**PASS-WITH-NITS.** All acceptance items of #224 are met. No high or medium finding. Four low findings, none blocks the merge.

## Acceptance map

| Item | Result | Evidence |
|---|---|---|
| U1: text ends "Wait a minute, then retry." | Met | `components/roadmap-selector.tsx:36`. Test and `UNREADABLE` in `docs/reviews/2026-12-13-issue220-live-proof.cjs:22` use the new text. No "Retry later" is left in code or tests. |
| U2: network text only for a `TypeError` from `fetch` itself | Met | `unreachable` at `components/roadmap-selector.tsx:30-32`. `.catch(unreachable)` is on all three `fetch` calls (lines 229, 250, 274). This file has no other `fetch` call. |
| U2 extra: roadmap null guard | Correct, in scope | `components/roadmap-selector.tsx:278`. Without it a 200 with body null gave "Showing the selected roadmap." and a null roadmap to the parent. |
| U3: text button at least 24 px high | Met | `app/globals.css:183`. The touch rule at `app/globals.css:954` still gives 44 px. |
| Regression fix `71f9dd4` | Correct | `min-width: 24px` is now only on `.relationship-chips .text-button` (`app/globals.css:281`). An explicit `min-width` replaces the flex default `min-width: auto`, so the record's cause is right. |
| Each item has a test or a live check | Met | U1 and U2: unit tests. U3: live sweep in the implementer record. |
| `npm run typecheck`, `npm test`, `npm run build` | Not run by this seat | The orchestrator runs the full suite. The implementer record shows exit 0 for all three at `71f9dd4`. |

## Correctness of `unreachable`

```text
fetch(...) --reject TypeError--> unreachable --> Error("Could not reach the server...") --> error.message
fetch(...) --reject AbortError (DOMException)--> unreachable passes it --> isAbortError --> no text
fetch(...) --resolve--> response.json() --SyntaxError--> unreadable text
                                         --200 null: TypeError on a field read, or the roadmap guard--> unreadable text
                                         --not ok + { error }--> server reason
```

- `unreachable` returns `never` and rethrows each non-`TypeError` unchanged. So an abort stays an abort.
- The converted error is a plain `Error`, not a `TypeError`. So `loadErrorText` does not turn it into the unreadable text.
- The roadmap guard runs before `isCurrent`. The `catch` block checks `isCurrent` first, so a stale null answer sets no error.

## Tests

Targeted run in this seat: `npx tsx --test tests/roadmap-retry-focus.test.ts`. Result: 11 pass, 0 fail, 0 skipped.
No test is skipped, deleted or loosened. The changed assertion only replaces the old text with the new text.

Mutants, in the throwaway worktree `.worktrees/mut-224-a` (removed after the run):

| Mutant | Result |
|---|---|
| M1: delete the roadmap null guard (line 278) | killed, 1 fail |
| M2: `loadErrorText` drops the `TypeError` branch | killed, 2 fail |
| M3: `unreachable` rethrows every error unchanged | killed, 5 fail |
| M4: delete `.catch(unreachable)` on the roadmap `fetch` only | killed, 1 fail |
| M5: put back "Retry later." in the component | killed, 3 fail |

U3 has no unit test. The record explains why: a test that reads the CSS text passes by construction. The live sweep measures real boxes. This reviewer agrees.

## Findings

### F1 (low): a callback bug reads as a server problem

- Where: `components/roadmap-selector.tsx:280` (`onRoadmapChange(data)` is inside `try`), and `components/roadmap-selector.tsx:36`.
- What: `loadErrorText` now maps every `TypeError` to "The server sent an answer that could not be read." A `TypeError` thrown by the parent's `onRoadmapChange` gets this text, and nothing logs it.
- Not a regression: before #224 the same bug got the network text.
- Fix: optional follow-up. Call `onRoadmapChange` after the `try` block, or log an unexpected error before the text is set.

### F2 (low): the "+N is the only narrow text button" claim has a limited base

- Where: `app/globals.css:281`, record section "Why these choices".
- What: the sweep measures visible text buttons on five pages. Text buttons that show only after an action, such as the graph inspector buttons in `components/course-graph.tsx:948-963`, may not be in the sweep. All of them have long text, so the risk is small.
- Fix: none needed now. If a short text button is added later, give it its own `min-width`.

### F3 (low): inline text buttons in prose get a taller line box

- Where: `app/globals.css:183`; inline uses at `components/overview.tsx:61` and `components/overview.tsx:79`, and the Retry button inside the status text in `components/roadmap-selector.tsx:175-182`.
- What: `min-height: 24px` on an `inline-flex` button can make its line about 4 px taller at desktop width. The live run shows no page error and no horizontal scroll. This is visual only.
- Fix: none needed. Note it for a future visual check.

### F4 (low): the record's front matter names the code head, not the branch head

- Where: `docs/reviews/2026-12-14-issue224-verification.md:2` says `71f9dd4`. The branch head is `08ae7f6`.
- What: the record says this in its text (the commits after `71f9dd4` are docs only). So the claim is honest. A tool that compares `reviewed_head_sha` with the head can flag it.
- Fix: none needed, or set it to the branch head in the next record.

## Honesty of the implementer record

- The claims match the diff and the reviewer's own runs: the three `.catch(unreachable)` calls, the guard, the CSS lines and the cause of the `927b757` regression.
- The record says it is not an independent review.
- The "red test proof" agrees with mutants M1, M2, M3 and M5: each fix line has a test that fails without it.
