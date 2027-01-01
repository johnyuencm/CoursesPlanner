# Review of PR #406 at `b790a7f` (merge run 2027-01-01 2052)

- PR: #406 "Restore backup panel: link to the other program, plain words for format errors (#352)"
- Head: `b790a7f749b1c3d6bc38b4a45097e142f7add83d`. Base: `master` at `d4ba29f7d9d19161bdcdd02b655ed8be201f9029` (merge base).
- Reviewer: merge-run group agent. It wrote no commit on this PR.
- Intent: issue #352 (three acceptance criteria) and the PR body.

## Verdict

**PASS.** No high finding.

## Acceptance criteria of #352

| Criterion | Where | Result |
|-----------|-------|--------|
| A known program gets a link to its planner | `components/plan-backup.tsx` (Link to `programRoutes(key).plan`); test "restore refuses a backup of another program and links ..." | Met |
| An unknown key does not tell the student to open it | `OtherProgramBackupError` with `catalogKey: null`; test "... a program that this app does not have ..." | Met |
| No field path, each sentence ends with a period | `UNREADABLE_BACKUP`; test "no message of a failed restore shows a field path ..." | Met |

## Findings

| ID | Severity | Finding |
|----|----------|---------|
| R406-1 | none (checked) | Open redirect: the link is made only when `canonicalCatalogKey` finds the key in the fixed `CATALOGS` list. The href is then a local route. |
| R406-2 | LOW | `canonicalCatalogKey` also accepts a catalog id. A backup key that is the id of the current program would get a link to the current planner. `CATALOG_KEY` requires a slash, so this case does not occur with current ids. No action. |
| R406-3 | LOW | The link text shows the raw catalog key, not the program name. The PR records this choice (no catalog load). No action. |

The raw errors still go to `console.error` with `cause`, so developers keep the detail. The Download failure path is covered by a test only (the PR says so).

## Checks (run on the integration tip after all three merges)

| Command | Exit |
|---------|------|
| `npm ci` | 0 |
| `npm run typecheck` | 0 |
| `npm test` | 0 (660 pass, 0 fail) |
| `npm run build` | 0 |

Not run: a browser walk, a screen reader run.
