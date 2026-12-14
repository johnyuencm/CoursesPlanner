---
reviewed_head_sha: 595f4b8e145ac53f876f07efa0b8136608cecc99
---
# Issue 220 review: tech_lead + project_manager (one seat)

- Repo: `johnyuencm/CoursesPlanner`, issue #220 (U1 to U3 from `docs/reviews/2026-12-13-issue156-user_advocate.md`).
- Review copy: `.worktrees/seat220`, detached at `595f4b8`. Code head is `a187a95`.
- Base: `bc4ce64` (`origin/master`). Diff: 4 files, +566/-29. Product code: `components/roadmap-selector.tsx` only (+19/-11).
- This is an independent review. The seat ran each check itself. It did not trust the verification record.

## Verdict

**PASS-WITH-NITS.** No blockers.

The three changes are correct in every path that the current data can reach.
The tests kill each real mutant that this seat tried.
Two nits need a decision before #220 closes: the non-JSON answer text (N1) and the PR wording for the screen reader item (N2).

```mermaid
flowchart TD
  P["Retry pressed"] --> F["statusLine.focus()"] --> L["busy: Loading listNoun…"]
  L -- "load fails: errorText set" --> E["Layout effect returns early. Focus stays on role=status div. Live region reads the error once."]
  L -- "load lands: no errorText" --> S["Focus moves to Program or University select"]
```

## Commands and results

| Command | Result |
|---|---|
| `npm run typecheck` | pass (`tsc --noEmit`, no output) |
| `npm test` | `# tests 439`, `# pass 439`, `# fail 0`, `# skipped 0`, `# todo 0` |
| `npm run build` | exit 0, "Build complete." |
| `rm -rf dist .vinext` | done. `git status` shows only the `node_modules` symlink (there before the review). |
| `grep -n "skip\|only" tests/roadmap-retry-focus.test.ts` | no skipped or `only` tests. No test was deleted. |

### Mutants

Each mutant changed `components/roadmap-selector.tsx`. The seat ran `tests/roadmap-retry-focus.test.ts` and `tests/roadmaps-selector.test.ts` (26 tests). A saved copy restored the file after each run. `git status` is clean after the last run.

| # | Mutant | Result |
|---|---|---|
| M1 | Put `tabIndex={-1}` back on the four error spans | killed (4 fail) |
| M2 | Old effect: focus `errorText ?? programSelect ?? universitySelect`, no `errorText` early return | survived: equivalent. A span with no `tabindex` cannot take focus, so focus stays on the status line. M1 covers the `tabindex` half. |
| M3 | Remove `errorText.current` from the early return | killed (4 fail) |
| M4 | Flip `listNoun` ("universities" when the list is on screen) | killed (5 fail) |
| M5 | `loadErrorText` maps every `Error` to the plain message | killed (1 fail, test 5: the server reason is lost) |
| M6 | `loadErrorText` has no `TypeError` branch | killed (5 fail) |
| M7 | Error text of the list load fixed to "universities" | killed (1 fail, test 6) |
| M8 | Button label of the list load fixed to "Retry loading universities" | killed (1 fail, test 6) |
| M9 | `retry` does not move focus to the status line first | killed (4 fail) |

## Tech lead findings

### Focus and live region (U2)

- `components/roadmap-selector.tsx:93-96`. React attaches refs before layout effects run. So `errorText.current` is set when the failed load commits, and the early return keeps focus on the status line. Correct.
- The early return also fires when a retry lands but a list error stays (lost `programs.json`, test 2). Focus stays on the status line, next to the Retry button. That is the right place.
- The person-moved-focus guard (`document.activeElement !== statusLine.current`) is unchanged. A failed first load does not steal focus (tests 3 and 4 check this).
- The status node has `role="status"` and no author name. ARIA does not compute a `status` name from content, so the "generic with a name" problem is gone. The live proof checks the Chrome accessibility tree for this.
- Focus is on the live region itself. The text changes from "Loading …" to the error. Focus does not move, so no focus announcement adds a second read. Only a real screen reader can prove the speech (see N2).
- The loading text can still be read twice (focus on press plus live region). This is from #156 and is out of scope. The verification record names it.

### SSR

- `listNoun` reads only props (`universities.length`). Render has no `document` access. `useLayoutEffect` was there before. The SSR markup test `tests/roadmaps-selector.test.ts:231` still passes. No new SSR risk.

### `loadErrorText` and `TypeError` (U3)

- `components/roadmap-selector.tsx:29-30`. Judgment: **accept**.
- Chrome ("Failed to fetch"), Firefox ("NetworkError when attempting to fetch resource.") and Safari ("Load failed") all reject with a `TypeError`. A message match would miss two of three. The `instanceof` check is the robust rule. `app/api/catalog/route.ts:50-51` uses the same rule.
- Other `TypeError` sources in the three `try` blocks: a JSON body of `null` (`data.universities` throws) and a throw from the `onRoadmapChange` prop. Neither is a realistic answer from `/api/roadmaps`. The cost is a wrong but plain sentence, not data loss. The verification record names this risk. No action.
- `AbortError` is still filtered first (`isAbortError`), so a cancel shows no message.

### `listNoun` from list state (U1)

- `components/roadmap-selector.tsx:76-78`. Judgment: **accept for now**.
- Only `onRetryUniversities` reloads the list. Before the list lands, only "Retry loading universities" can call it. After it lands, only "Retry loading programs" (list error branch) can call it. So list state and pressed button give the same noun in every reachable path.
- The page-load first fetch also has an empty list, so it says "Loading universities…". Correct.
- The `shortcut:` comment names the limit and the upgrade trigger, as the repo rule asks. Test 6 and M7/M8 lock the behavior.
- Small wording point: the list-error branch hard-codes "Retry loading programs" (`:165`) and the error branch uses `listNoun` (`:164`). Both say "programs" in that state. Not a finding.

### Non-JSON 5xx body (implementer note)

See N1.

## Findings

| ID | Severity | Location | Finding | Fix |
|---|---|---|---|---|
| N1 | nit (medium) | `components/roadmap-selector.tsx:219, 240, 264` (`await response.json()`), `:29-30` | A non-JSON answer (a Cloudflare HTML 502, or a Worker CPU-limit page) makes `response.json()` throw a `SyntaxError`. The selector then shows raw engine text, for example `Unexpected token '<', "<!DOCTYPE "... is not valid JSON`. The AC names only a network failure, so this is not a blocker. But it is the same class of problem as U3 (raw engine text to a student), in the same helper, on a Workers host where HTML error pages are real. The catalog fixed the same case in #145. | Preferred: in this PR, map `SyntaxError` in `loadErrorText` to a plain sentence (for example "The server sent an answer that could not be read. Retry later.") and add one test. Else: file a follow-up issue before merge and link it in the PR. Do not leave it only in the verification record. |
| N2 | nit (process) | issue #220 AC 2, second sentence; PR body | The NVDA/VoiceOver check cannot run in a cloud session. The structure is proven (accessibility tree, focus target, live region), not the speech. | Do not tick that checkbox. Do not write "Closes #220" while that item is open. Either (a) write "Refs #220" and leave the issue open for the human check, or (b) move the check to a new needs-human issue with the 5-step procedure from the verification record, link it, and then close #220. State in the PR body: "Screen reader speech not tested: needs a human." |

No blockers. No skipped, disabled or loosened tests. The changed #156 expectations change on purpose (new behavior) and are listed in the verification record.

## Acceptance table (project manager)

| AC (issue #220) | Code | Evidence | Status |
|---|---|---|---|
| The status text after a retry uses the same noun as the button the user pressed. | `roadmap-selector.tsx:78, 163-164` | Tests 2, 6; M4, M7, M8 killed; live flows 2, 3 | Done |
| The focused error element has a role that permits a name, or focus stays on the status line. | `roadmap-selector.tsx:93-96, 164-171` (spans lost `tabIndex`) | Tests 1-4; M1, M3, M9 killed; live accessibility-tree check flows 1-5 | Done (option 2: focus stays on the status line) |
| Test once with NVDA or VoiceOver: the error text is read once. | - | None. No screen reader in this session. | Not done: needs a human (N2) |
| A network failure shows a plain message, not "Failed to fetch". | `roadmap-selector.tsx:29-30, 225, 246, 270` | Tests 1, 3, 4, 5; M5, M6 killed; live flows 1, 3, 4, 5 | Done. Sibling case non-JSON body open (N1). |
| Tests cover each change. `npm test`, typecheck and build pass. | `tests/roadmap-retry-focus.test.ts` (+2 tests, 4 changed) | This seat: 439/439, typecheck clean, build exit 0 | Done |

Honest done-state: 4 of 5 AC items done. The screen reader item needs a human. The PR must say so (N2).

## What this seat did not check

- Screen reader speech (NVDA, VoiceOver, TalkBack). No screen reader here.
- The live proof script (`docs/reviews/2026-12-13-issue220-live-proof.cjs`). This seat read its results in the verification record. It did not run `wrangler dev` or Playwright again.
- Real browsers other than the fake DOM in tests. The `TypeError` texts of Firefox and Safari come from general knowledge, not a run.
- Screenshots and visual layout at 390 px.
- Commit messages and the PR body (no PR exists at review time).
