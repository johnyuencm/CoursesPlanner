# CoursesPlanner commit review — npm patch group (`dd6286e1..462f6160`), 2027-01-01 0519

- Base: `dd6286e1244c90ba6950c16ff1860ce667b5942e` (head of the report `2026-12-31-1654-past-commits-review.md`)
- Head: `462f61607f6f8f36f29bafd79b1be202ae25053e` (`origin/master`)

Scope: 5 commits, 13 files, 5325 added and 650 removed lines, 1 pass.
The only code change is `package.json` (6 lines) and `package-lock.json`.
The other files are records and logs. The range is above 3,000 lines because of one test log.
I searched the logs. I did not read them line by line.

Method: detached worktree. Repository checks. `ocr delegate preview` and `ocr delegate rule` (I did the review).
`/code-review medium` on PR #398. `/open-code-review:review`: skipped on a cloud host.
`/simplify`: not run. The range has no source code.
Architecture pass: not run. The range changes no module.

Intent sources: PR #398, PR #397, `artifacts/review-pr-398-2089f3a0.md`, the merge-run record 2052, issue #361, `docs/security/audit-decisions.md`.

## Verdict

**Ship. No new finding. No fix PR.** One known LOW item stays open in #361.

## Commits

| Commit | Summary |
|--------|---------|
| `2089f3a` (#398) | Dependabot bumps 6 packages: `lucide-react`, `@cloudflare/vite-plugin`, `@vitejs/plugin-react`, `cf`, `vite`, `wrangler`. |
| `20b9bb1` (#397) | Review report 1654 and its architecture page. Records only. |
| `96a2adc`, `c91d83c` | Merges of #398 and #397. `git show --remerge-diff` is empty for both. |
| `462f616` | Merge-run 2052 records and logs, direct commit. Records only. |

## Dependents of the change

| Changed thing | Dependent | State |
|---------------|-----------|-------|
| `cf` 1.4.0 | `npm run deploy` (`cf deploy --prebuilt --mode production`) | Dry run exit 0. No real upload. |
| `vite`, `@cloudflare/vite-plugin`, `@vitejs/plugin-react` | build and Worker runtime | Build exit 0. Local preview answers (see Verification). |
| `wrangler` 4.177.0 | `docs/security/audit-decisions.md` | Not updated. See F1. |
| `cf` and `wrangler` need Node `>=22.19.0` | `engines` `^22.23.0 \|\| ^24.22.0 \|\| ^26.12.0` | compatible |
| `lucide-react` 1.96.0 | icon imports | typecheck and build exit 0 |
| `cloudflare` SDK tree removed (part of 41 removed lock entries) | tracked source files | `/code-review` found no import. |

## Findings

### F1 LOW (CONFIRMED, `/code-review` of #398) — the audit record is older than the lockfile
- `docs/security/audit-decisions.md:5` names `wrangler` 4.176.2. The lockfile has 4.177.0. `AGENTS.md` says a `wrangler` bump starts a recheck.
- `npm audit` at head: 20 findings (6 moderate, 14 high). The record has 14 (6 moderate, 8 high).
- The bump adds none: the base lockfile also gives 20 (6 moderate, 14 high).
- **Covered by #361.** The merge run asked there for an early recheck.
- New evidence for #361: I ran the bundle loop of the record on the build at head. Each control count is above 0. Each Worker bundle count is 0.
- This is not the recheck. I did not check the advisories of `vinext`, and I did not update the record.

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | none | The 6 versions in the diff are the versions in the PR #398 record. |
| 2 | Authority | read | none | No route, guard or server code changed. |
| 3 | Dependents | read | F1 | The table above. |
| 4 | Weakened proof | diff | none | No test, script or CI file changed. 653 tests run, 653 pass, as in the merge record. |
| 5 | One-way doors | diff | none | No migration, deletion of data or external call. |
| 6 | Order and repetition | read | none | No runtime code changed. |
| 7 | Boundaries | read | none | Secret search on added lines: 0 matches. |
| 8 | Assumptions about input | read | none | No input handling changed. Node range: see Dependents. |
| 9 | Weight added | diff | none | About 4900 lines of merge-run logs. They are the evidence of that run. |
| 10 | Worth copying | diff | none | |

Lockfile: each of the 26 changed entries resolves from `registry.npmjs.org` with an `integrity` hash, or is a bundled entry with no `resolved` field. None of them has an install script.

## Verification

Node 22.24.0, npm 10.9.9 (CI uses Node 24).

| Command | Exit | Note |
|---------|------|------|
| `npm ci` | 0 | |
| `npm run typecheck` | 0 | |
| `npm test` | 0 | 653 pass, 0 fail |
| `npm run build` | 0 | |
| `npm audit` | 1 | 20 findings |
| `npm audit --omit=dev` | 1 | 19 findings (6 moderate, 13 high) |
| `npm audit --package-lock-only` on the base lockfile | 1 | 20 findings |
| `npx cf deploy --prebuilt --dry-run --mode production` | 0 | no upload, no credentials |
| `git diff --check` outside `artifacts/` | 0 | |

- `vite preview` on a local port: `/` 200, `/courses` 200 after redirect, the `cs-5001` course page 200. I stopped the server.
- CI at head: "Typecheck, test, and build" = success.
- Independent reviewer: none as a separate agent. This session has no Agent tool. `/code-review` ran in a forked context and found F1.

## Not checked

- A real deploy. The dry run does not upload.
- A browser check of the icons after the `lucide-react` bump.
- Release notes of the 6 packages.
- The committed logs: searched, not read line by line.
- The repository has no lint or format script.
