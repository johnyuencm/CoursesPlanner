---
reviewed_head_sha: dbaf4f0bb1e11129c310b7f6f46bae26ae2768f2
---

# Review of PR #183 at `dbaf4f0`

- Seat: tech_lead + project_manager (combined seat, 2-seat panel, small ticket).
- Reviewer: an independent agent that did not write the PR. Read-only on product files.
- Base: `51e3174b`. Diff: 5 files, +23 -13. Commits `e53737f`, `7370c17`, `dbaf4f0`.
- Verdict: **PASS**. No HIGH finding. No MEDIUM finding. One LOW finding (doc text).

## Findings

| ID | Severity | File:line | Issue | Fix |
|----|----------|-----------|-------|-----|
| L1 | low | `components/app-provider.tsx:164` | The doc comment says the toast "names the first prerequisite or corequisite issue of an added course". After R1 it names an unmet rule before an unverified one. "first" is now not exact. | Change the comment to say "an unmet rule before an unverified one". Optional. Does not block the merge. |

## Claims checked

| Claim | Result | Evidence |
|-------|--------|----------|
| R1: the add notice of several courses names an unmet rule before an unverified one | True | `courseRequirementIssue` (`lib/validation.ts:75`) filters all added codes, then takes the first `error`, else the first match. The new test fails at base and passes at head. |
| R1: `courseRequirementIssue` takes one code or a list | True | `lib/validation.ts:75-76`. The plan card (`components/planner-board.tsx:102`) still passes one string and a `semesterId`. Typecheck passes. |
| R1: new test red at base with the quoted text | True | See "Red at base" below. Actual text matches the PR body. |
| R1: order between two warnings of different courses changes | True, acceptable | See "R1 order" below. |
| R3: the #147 clip guard finds `overflow: visible clip`, `overflow-inline`, `overflow-block`, ignores `text-overflow` | True | 5 mutants fail the guard. `text-overflow: clip` passes. The old regex missed 3 mutants and gave a false positive on `text-overflow: clip`. |
| R2: `readServedPrograms` comment names its real callers | True | Callers: `readProgramDirectory` (`lib/roadmap-reader.ts:178`) and `readReadyRoadmap` (`:206`). `readReadyRoadmap` callers: `app/api/roadmaps/route.ts:78`, `lib/snapshot-manifest.ts:64`, `catalog-service/cli.ts:57`, `catalog-service/server.ts:99`. `readPrograms` callers: `catalog-service/roadmaps.ts:53` (crawler) and `lib/snapshot-manifest.ts:69` (build). All match the comment. |
| S1: no `file` alias in `isPublished`; dead `PUBLISHED_FILE` re-export removed | True | `lib/roadmap-reader.ts:143-148` uses `PUBLISHED_FILE` direct. No file imports `PUBLISHED_FILE` from `snapshot-manifest`. `lib/snapshot-manifest.ts:8` imports it from `./roadmap-reader`. |

## R1 order: judgment

- Before: the notice took the first added course (added order) that had any issue.
- After: among issues of the same severity, the notice takes the first issue in validation order.
- `validatePlan` walks `plan.semesters`, then `semester.courses` (`lib/validation.ts:381-384`). In one term, this is plan order.
- An add puts the courses in one term. So validation order and added order differ only when the term order differs from the added order.
- The notice text shows only the headline ("Prerequisite could not be verified") and maybe one fix. It does not name the course. Both warnings give the same headline.
- Result: the change is acceptable to a user. An error now always shows over a warning, and that is the correct priority.

## Evidence

Run in `/home/user/workspace/CoursesPlanner/.worktrees/pr183` at `dbaf4f0`.

| Command | Exit | Key output |
|---------|------|------------|
| `npm ci` | 0 | installed |
| `npm run typecheck` | 0 | `tsc --noEmit`, no error |
| `npm test` | 0 | `# tests 404`, `# pass 404`, `# fail 0`, `# skipped 0` |
| `npm run build` | 0 | `Build complete.` |
| `git status --short` (after all runs) | 0 | empty (tree clean) |

### Red at base (R1)

```bash
git show 51e3174b:lib/validation.ts > lib/validation.ts
git show 51e3174b:components/app-provider.tsx > components/app-provider.tsx
npx tsx --test --test-name-pattern="add notice of several courses" tests/planner-page.test.ts
git checkout HEAD -- lib/validation.ts components/app-provider.tsx
```

Output at base: `not ok 1`, `# fail 1`.
`actual: 'CY 5200 and CY 5065 added to Fall 2026. Prerequisite could not be verified.'`
At head, the full suite passes (404/404).

### Mutants (R3)

Each mutant appends `.app-shell { <decl>; }` to `app/globals.css`. The guard test runs. Then `git checkout HEAD -- app/globals.css` restores the file.

| Declaration | Guard at head | Old regex matches? |
|-------------|---------------|--------------------|
| `overflow: visible clip` | fail (caught) | no (missed) |
| `overflow-inline: clip` | fail (caught) | no (missed) |
| `overflow-block: clip` | fail (caught) | no (missed) |
| `overflow-y: clip` | fail (caught) | yes |
| `overflow:clip` | fail (caught) | yes |
| `text-overflow: clip` (not a mutant) | pass (ignored) | yes (false positive) |

## Not checked

- No browser run. No live CLS measurement for #147.
- The guard reads only `app/globals.css`. It does not see inline styles or a clip that a script adds. The test comment already names this limit as a `shortcut:`.
- GitHub Actions is blocked. All CI steps ran locally.
