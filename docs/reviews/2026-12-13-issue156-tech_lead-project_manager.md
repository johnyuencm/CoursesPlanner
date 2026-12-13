---
reviewed_head_sha: c53c3fcfdd6a6597e3df5ca863d72551d902ff01
---
# Issue 156 review: tech_lead + project_manager (one seat)

- Repo: `johnyuencm/CoursesPlanner`, issue #156 and its 2026-12-07 comment (M1, L2).
- Review copy: `.worktrees/seat156`, detached at `c53c3fc`. Code head is `e421897`.
- Base: `7029015` (`origin/master`). Diff: 9 files, +764/-69.
- This is an independent review. The seat ran each check itself and did not trust the verification record.

## Verdict

**PASS-WITH-NITS.** No blockers.

The focus fix is correct in every path that the current data can reach.
The validator rejects the same set of inputs as before, and each error names the field.
Two nits need action before the issue closes: a test gap on the registry check (N1), and the L2 copy (N2).

## Commands and results

| Command | Result |
|---|---|
| `npm run typecheck` | pass (`tsc --noEmit`, no output) |
| `npm test` | `# tests 427`, `# pass 427`, `# fail 0`, `# skipped 0` |
| `npm run build` | exit 0, "Build complete." Two warnings (proxy, Vite config), same count as base `7029015`. No `useLayoutEffect` server warning (React 19.3.1). |
| `rm -rf dist .vinext` | done. `git status` shows only the `node_modules` symlink. |
| `git diff 7029015..c53c3fc -- package.json package-lock.json` | empty: no new dependencies |

### Mutants (each reverted with `git checkout -- .`)

| # | Mutant | Result |
|---|---|---|
| 1 | `components/roadmap-selector.tsx:86`: remove `\|\| document.activeElement !== statusLine.current` | killed: tests 3 and 4 fail ("focus stays on the University select") |
| 2 | `lib/roadmap-reader.ts:134`: drop `adapter` and `sourceUrl` from the registry object | **survived**: 427/427 pass (see N1) |
| 3 | `components/roadmap-selector.tsx:83`: `const back = onReset;` | killed: test 5 fails |

## Focus logic: path check

```text
Retry click --> status line focused (tabindex -1) --> run() sets busy=true
                                                        |
                         busy=false (layout effect, line 85-88)
                                                        |
           focus still on status line? --no--> do nothing (person moved focus)
                         | yes
                         v
           errorText ?? programSelect ?? universitySelect
```

| Path | Result | Proof |
|---|---|---|
| Retry fails again | focus goes to the error text (span, tabindex -1). Next Tab reaches the Retry button inside it. No trap. | tests 1-4 |
| Retry succeeds | focus goes to the Program select (programs, roadmap) or the University select (universities). The select is enabled at layout-effect time. | tests 1-4 |
| Person moves focus during the load | guard skips. | mutant 1 killed |
| A plain load fails (no retry) | focus stays on the select. | tests 3 and 4 |
| Back during a load | focus goes to the University select first. The reset ends `busy`, and the guard skips. | test 5 |
| Selector renders `null` after a good retry | focus drops to `<body>`. See N3. | code read, line 100 |
| Unmount | refs go to null. The effect reads only refs and `document.activeElement`. No error. | code read |
| SSR | `document` is read only inside the effect. React 19 does not warn for `useLayoutEffect` on the server. Build is clean. | build log |
| Effect order | React attaches child refs before the parent's layout effects run, so `errorText` and the selects are set. | tests pass with the real React client renderer |
| a11y | the status line keeps `role="status"` and `aria-live="polite"`. `tabIndex={-1}` keeps it out of the Tab order. The global `:focus-visible` rule (`app/globals.css:81`) shows a ring. | tests, CSS read |

## Validator check

- Each old condition is still present, as one `throw` per field (`lib/catalog.ts:479-531`). The set of rejected inputs is the same.
- The old reader post-check (universityId, university, adapter, sourceUrl) moved into the validator as the `registry` argument (`lib/catalog.ts:489-492`). All callers of `readPrograms` still pass it: the API, `lib/snapshot-manifest.ts:70` and the crawler `readState` (`catalog-service/roadmaps.ts:38`).
- The crawler calls at `catalog-service/roadmaps.ts:140` and `:226` pass no registry. This is the same as before: the crawler builds the list from the registry itself.
- Order change: a registry mismatch now shows before a program error. This changes only which message shows first.
- No code compares the old texts. Only tests and docs used them. `grep` found no other consumer.

## Findings

### Blockers (B)

None.

### Nits (N)

| ID | Severity | Where | Finding | Fix |
|---|---|---|---|---|
| N1 | medium | `lib/roadmap-reader.ts:133-135`, `tests/snapshot-manifest.test.ts:120` | Only `universityId` of the registry check has a test. Mutant 2 drops `adapter` and `sourceUrl` and all 427 tests pass. The gap existed at base, but this change rewrote the check into a generic `Object.entries` loop, so the gap is now more likely to hide a regression. A wrong `sourceUrl` is a trust-boundary field. | Add three cases next to `tests/snapshot-manifest.test.ts:120`: change `university`, `adapter` and `sourceUrl` (to another URL on an allowed origin). Expect `<field> does not match the university registry`. |
| N2 | low | `components/roadmap-selector.tsx:156` | L2 is half done. Focus now tells the person that the retry ran (honest, and it is the main L2 symptom). The label "Retry loading universities" still sits under a message about one university's programs. The verification record marks it "Partly", which is honest. But the working rules say to finish fixable items, and this is a one-line copy change. | Change the label in the list-error branch (for example "Retry loading program lists"), and update the two test strings. Or open a follow-up issue and link it before #156 closes. |
| N3 | low | `components/roadmap-selector.tsx:100` | If a retry lands with no selectable university and no list error, the view returns `null` and focus drops to `<body>`. The current published data (5 ready Northeastern programs) cannot cause this. The verification record discloses it. | Accept for now. Add a `shortcut:` comment at line 100 that names the limit, or move focus to the page heading in that case. |
| N4 | low | `catalog-service/roadmaps.ts:229`, `:140` | Crawler errors lose the "Discovered programs" context. A discovery failure now stores a reason such as `programs[3].officialUrl must be an HTTPS URL on an allowed origin` in `.roadmap-crawl-status.json`. The `persist()` throw at line 140 reaches the CLI with no file path. An operator can still find the field, but not the file. | Wrap in the crawler: `` `programs.json: ${message}` `` at both calls. No change to the validator. |

No dead code found. `roadmapOrigins` gets a `label` argument with the old default, so `validateProgramRoadmap` keeps its old texts. `tests/fake-dom.ts` `dispatch(type)` is used by `click()` and the new tests.

## Acceptance table

| Item | Source | Status | Evidence |
|---|---|---|---|
| After "Retry loading universities", focus moves to the selector, or to the error text when the retry fails again. | issue body | Done | tests 1, 2; mutant 1 killed; live proof script flows 1, 2 |
| A schema error names the field that failed, plus the file path. | issue body | Done | `tests/roadmaps.test.ts` (21 field cases), `tests/snapshot-manifest.test.ts:112-134` (path + field, CLI and build). The issue example `programs[3].title` is not a schema field. The tests use `programs[3].status`. Acceptable. |
| Tests cover both. typecheck, test, build pass. | issue body | Done | commands table above |
| M1: line 141 and line 142 retry buttons drop focus to BODY. | 2026-12-07 comment | Done | tests 1 (line 141 path) and 2 (line 142, lost list, #186) |
| Same pattern on "Retry loading programs" and "Retry loading roadmap". | scope found by implementer | Done | tests 3, 4 |
| "Back to the current program" drops focus. | scope found by implementer | Done | test 5; mutant 3 killed |
| L2: no sign that the retry ran. | 2026-12-07 comment | Done | focus moves to "Loading universities…", then to the error text; test 2 |
| L2: label says "universities" but the message is about one university's programs. | 2026-12-07 comment | Not done | see N2 |

## PM judgment on L2

The "Partly" status is honest. The record says what is done and what is not.
The user harm of L2 (no sign that the retry ran) is fixed by the focus move and the live-region read.
The remaining copy mismatch is low severity and is not in the acceptance list of the issue body.
It is not a blocker. Do not close #156 with L2 open and no link: fix the label (N2) or file a follow-up issue first.
