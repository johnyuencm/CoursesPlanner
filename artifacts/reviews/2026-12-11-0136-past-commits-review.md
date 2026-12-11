# CoursesPlanner commit review: merges of 2026-12-10 (`7089df07..f4810dd1`), 2026-12-11

- Base: `7089df07b08f1ebfcece3cd61cde33ee1e7e8ab0` (head of the previous review, [`2026-12-10-0136-past-commits-review.md`](2026-12-10-0136-past-commits-review.md)).
- Head: `f4810dd1a81b5f470d16d97a851c4943431a7f40` (`origin/master`).

Scope: 6 first-parent commits, 17 files, 1580 lines added and 382 removed. Code: 3 source or test files (`tests/css-clips.ts`, `tests/css-clips.test.ts`, `tests/snapshot-manifest.test.ts`), plus `package.json`, `package-lock.json` and one CI line. The rest is records. The range fits one pass: the lockfile has many lines, but each lockfile change is mechanical. I read each merge as its own part:

| Merge | PR | Kind |
|-------|----|------|
| `db317ac` | #195 review fixes of 2026-12-10 0136 (`7089df07..a4c92aaf`, 2 commits), this routine's own PR | tests |
| `6051fb5` | #198 `actions/setup-node` 7.1.0 to 7.2.0 (`25b59199`) | CI |
| `932785f` | #199 npm minor and patch group, 10 updates (`a23961d6`) | dependencies |
| `20c6316` | #200 `@xyflow/react` 12.12.0 to 13.0.3, MAJOR (`bc4cc682`) | dependencies |
| `fd79afd` | #197 review record of 2026-12-10 0136 (`86bcfa6d`), this routine's own PR | docs, HTML page |
| `f4810dd` | merge-run 21:00 records and journal index (direct commit) | docs |

Method:
- Clone: `git fetch --depth=1000 origin master` passed.
- OCR delegation: `ocr delegate preview --format json --from 7089df07 --to f4810dd1 -b "CoursesPlanner — see its AGENTS.md"` exit 0: 17 files, 4 reviewable, 13 excluded. `ocr delegate rule <5 code, config and test paths>` exit 0: 3 rule groups (workflows, `package.json`, `**/*.{ts,...}`), 97 lines.
- Line-level pass: `/code-review` at medium, one run per code PR, on an explicit diff. #195: `7089df07..a4c92aaf`. #200: `932785f7..20c6316d` (the merge, which holds the conflict resolution with #199). #199: `6051fb5a..932785f7`. #198 changes one pinned action SHA, so I read it myself.
- Passed over: `/open-code-review:review`: skipped on a cloud host. `ocr review`: not run (run addendum).
- `/simplify`: one pass in a throwaway worktree. `git worktree add --detach` at the head, then `git reset --soft 7089df07` (exit 0, not refused). This host has no Agent tool, so it ran as a single pass, not as the 4-agent fan-out. Its one change (`open.at(-1) ?? null`) is cosmetic. PR #202 rewrote that line anyway. Its altitude note is issue #196.
- Architecture pass: `finish-architecture.md`, unattended (the mattpocock skill is absent). Page: [`artifacts/architecture-2026-12-11-0136-past-commits.html`](../architecture-2026-12-11-0136-past-commits.html).
- Worktrees: `.worktrees/head-f4810dd` (checks, probes), `.worktrees/simplify-0136`, `.worktrees/fix-0136`, `.worktrees/review-0136`. All removed at the end.
- No command was refused by the permission check in this run.

Intent sources: the commit messages and PR bodies of #195, #197, #198, #199 and #200, and the merge records `artifacts/review-pr-195-a4c92aa.md` to `artifacts/review-pr-200-bc4cc68.md`. Also the previous review (N1 to N5, R1, R2), the `@xyflow/react` 13 release notes in the PR #200 body, and the repo `AGENTS.md`.

## Verdict

Fix, then ship. The highest severity is MEDIUM (F1). The dependency PRs did what they said, but the `@xyflow/react` 13 major changed the look of the program map. All 412 tests, the build, CI and the merge-run review passed. **PR #202** fixes F1, F2 and the clip finder gaps C1 to C7. **Issue #204** asks the owner about the new `next dev` agent block (F3). **Issue #203** asks for a browser check of UI library bumps.

Architecture Top: still the `postcss` reader for the #147 guard. Strength: Strong. Not built, because it needs a new devDependency. I commented on **issue #196** with this run's 7 new gaps.

```mermaid
flowchart LR
  B["7089df0 (base)"] --> P195["#195 finder + memo test"] --> P198["#198 setup-node"] --> P199["#199 npm minor/patch"] --> P200["#200 XYFlow 13"] --> P197["#197 record"] --> H["f4810dd (head)"]
  P200 -. F1, F2 .-> F["PR #202"]
  P195 -. C1-C7 .-> F
  P199 -. F3 .-> I204["Issue #204"]
  P200 -. no browser check .-> I203["Issue #203"]
  P195 -. 4th round of gaps .-> I196["Issue #196 (arch Top)"]
```

## Findings

Origin names the host command or pass that gave the candidate. Each kept finding has a probe, a test or a mutant (see Verification).

### F1 MEDIUM (CONFIRMED, /code-review #200 and own probe): the program map turns dark on a dark OS
- `components/graph-canvas.tsx:143`, from PR #200 (`@xyflow/react` 13).
- Failure: v13 removed the `colorMode` prop. Its CSS sets `.react-flow { color-scheme: light dark }` and builds each default color with `light-dark()`. The app has no dark theme (`:root { color-scheme: light }`), but `.react-flow` sets its own value. Headless Chrome on the local head build with `prefers-color-scheme: dark`: `.react-flow` background `rgb(20, 20, 20)`. Light: transparent. The white course cards and the `#d5d9e0` dots then sit on a black panel.
- **Fixed in PR #202** (`a79b136`): `forceColorMode="light"`. Live probe on the fix build: transparent in light and dark. `tests/graph-canvas-style.test.ts` checks the `light` class on the XYFlow root.

### F2 LOW (CONFIRMED, /code-review #200 and own probe): Tailwind preflight resets the XYFlow styles
- `app/layout.tsx:3`, from PR #200.
- Failure: v13 puts its stylesheet in `@layer xyflow`. `layout.tsx` imported it before `globals.css`, so the built CSS named `xyflow` first, and the first layer is the weakest. Preflight (`@layer base`, `* { border: 0 solid; margin: 0; padding: 0 }`) wins. Live probe at head: the visible handle border is `0px`, and the attribution padding is `0px`. In v12 the CSS had no layer and won.
- **Fixed in PR #202** (`a79b136`): `globals.css` is imported first. The built CSS names `properties, theme, base, components, utilities, xyflow`. Live probe on the fix build: handle border `1px solid rgb(255, 255, 255)`, attribution padding `2px 3px`.

### F3 LOW (CONFIRMED, /code-review #199 and own probe): `next dev` rewrites `AGENTS.md`
- `next.config.ts:4`, from PR #199 (`next` 16.5.1).
- Failure: Next 16.5 adds `experimental.agentUpgrade` (default `'security'`). A 60 s `npx next dev` at head printed "Removed agent rules from AGENTS.md because `agentRules` is disabled." and "Generated upgrade instructions in AGENTS.md." The new block tells agents to follow CLI upgrade reminders. Each `npm run dev` leaves the tree dirty. The removal of the rules block existed before #199. The upgrade block is new.
- **Issue #204** (`needs-triage`). Reason: both blocks are agent instructions, and which text the tool may write for agents is an owner policy choice. Recommended option: `experimental.agentUpgrade: false`, and delete the committed rules block.

### C1 to C7 LOW and nit (CONFIRMED, /code-review #195): the #147 clip finder still has gaps
- `tests/css-clips.ts`, from PR #195 (`eb412e4`). Probe at head for each case:

| ID | Input | Result at head | Severity |
|----|-------|----------------|----------|
| C1 | `.app-shell { @variant max-md { overflow-x: clip; } }` | `[]`: the at-rule was skipped with no notice. Before #195 the test failed loudly | LOW |
| C2 | `main { .is-loading& { overflow: clip; } }` | `[".is-loadingmain"]` | LOW |
| C3 | `.x::before { content: "/*"; } html { overflow-x: clip; } /* note */` | `[]`: the `html` rule was removed | nit |
| C4 | `.app-shell { [title="A&B"] { overflow: clip; } }` | `["[title=\"A.app-shellB\"]"]` | nit |
| C5 | `[data-x="a{b"], main { overflow: clip; }` | `["[data-x=\"ab\"]", "main"]` | nit |
| C6 | `@scope (.board) { :scope { overflow: clip; } }` | `[":scope"]` | nit |
| C7 | class `[&[data-mobile]]:overflow-x-clip` | `false` | nit |

- **Fixed in PR #202** (`6b05f56`). The finder now has a one-pass scanner for comments and strings, a nesting resolver, `@variant`, `@apply`, `@utility` and `@scope`, and top-level splits for class variants. It throws on an unknown at-rule that holds a clip. The table has 11 new CSS rows, 2 class values and 2 assertions. No existing row changed.

### Arch Top (architecture pass): read the guard CSS with a real parser
- `tests/css-clips.ts`. Four reviews in a row found new gaps in its text-reading part.
- **Issue #196**, comment added. Reason: `postcss` needs a direct devDependency (owner decision, see the issue). Note for the decision: a parser does not read the Tailwind at-rules, so their mapping stays.

### Already tracked, with the issue

| Claim | Source | Issue |
|-------|--------|-------|
| One reader for `data/published.json` | earlier review | #182: done by #189. An earlier run recommended closing it. No change. |
| `npm audit` shows 10 moderate advisories | merge run 2026-12-10 | #201 (no change) |
| `@types/node` 26 types a newer Node than `engines` | earlier review | #174 (#199 bumps it in the same major; no change) |

### Deferred, with the reason

| ID | Source | Claim | Reason |
|----|--------|-------|--------|
| D1 | /code-review #195 | `[&>main]:overflow-clip` on a parent counts as a clip on the parent itself | This is conservative: the guard fails loudly, and it never misses the clip. Change it only when a real layout needs that class. |
| D2 | /code-review #199 | `@cloudflare/vite-plugin` uses its own wrangler 4.171.0 (workerd 20261201). The top-level wrangler 4.171.1 uses workerd 20261203 | This existed before #199 (4.168.0 against 4.169.1). A pin or an `overrides` entry is lockfile work with its own risk. Dependabot groups move both. |
| D3 | /code-review #199 | `next` 16.5.1 adds a second `sharp` and `@next/safe-image-optimization` binaries | Install size only. The Worker does not run them. |

### Rejected, with the evidence

| Claim | Evidence |
|-------|----------|
| The production list test of #195 filters on `discoveryStatus`, so a body with a partial program failure (`status.status === "error"`) is kept, and "Retry" shows a stale error | A partial failure comes from `summarize()` over the committed `programs.json` (`lib/roadmap-reader.ts:98`). That is data, not a failed read, so a retry reads the same answer. The route keeps no body only for a failed read (`discoveryStatus === "error"`, `app/api/roadmaps/route.ts:74`), as #186 decided. |
| v13 `paneDragThreshold`, `elevateEdgesOnSelect`, `fitView` padding or the removed hooks change the map | The map sets a controlled `viewport`, `panOnDrag={false}`, no `fitView`, no `onEdgesChange`, and uses none of the removed hooks. The live probe found `onPaneClick` targets and the cards in place. |

## Tracked items

| Item | State at head | Change |
|------|---------------|--------|
| #193, #176, #171, #167, #157 | open on GitHub, but each head is an ancestor of `origin/master` | None. The owner can close them. |
| #196 | open, `needs-triage` | Comment: 7 new gaps, Top again |
| #203 | new, `needs-triage` | Browser check of UI library bumps (architecture candidate 2) |
| #204 | new, `needs-triage` | F3 |

## Questions answered

| # | Question | Effort | Answer | What was looked at |
|---|----------|--------|--------|--------------------|
| 1 | Intent | diff | Met, with extras | #195 claims N1 to N5, R1 and R2, each with a row. The bump PRs claim version changes only, but #200 also changed the map look (F1, F2), and #199 also changed `next dev` file writes (F3) |
| 2 | Authority | read | F3 | No route guard changed. `next dev` now writes agent instructions into `AGENTS.md` |
| 3 | Dependents | read | F1, F2 | The XYFlow users: `components/graph-canvas.tsx`, `components/course-graph.tsx`, `app/layout.tsx`, the 5 `react-flow__*` rules in `app/globals.css`. The 54 lucide icons all still exist. `next.config.ts` options are valid in 16.5 |
| 4 | Weakened proof | diff | None | 412 tests at head, the same as the base. No test removed. #195 changed one assertion and said so |
| 5 | One-way doors | diff | None | No migration, data delete or deploy. Each bump reverts with a lockfile revert |
| 6 | Order and repetition | read | F2, F3 | Layer order follows the first import. Each `next dev` start rewrites `AGENTS.md` again |
| 7 | Boundaries | read | None | The CI action stays pinned to a full SHA. All lockfile URLs stay on `registry.npmjs.org` (merge record) |
| 8 | Assumptions about input | read | C1 to C7 | Tailwind at-rules, `&` positions, strings with `/*`, `&` and braces, `@scope`, nested brackets in variants |
| 9 | Weight added | diff | Arch Top | The finder grows again. See issue #196 |
| 10 | Worth copying | diff | See below | |

## Worth copying

1. `tests/graph-canvas-style.test.ts` (PR #202): the test asserts the library fact that makes the fix needed (`color-scheme: light dark`, `@layer xyflow`). When a later version drops that fact, the test fails and asks for a new look.
2. `tests/css-clips.ts` (PR #202): an at-rule the finder cannot read throws. A guard that skips with no notice is weaker than a guard that fails.

## Verification

- `ocr delegate preview ...`: exit 0 (17 files, 4 reviewable). `ocr delegate rule ...`: exit 0.
- Head `f4810dd`, Node v22.23.4: `npm ci` exit 0. `npm run typecheck` exit 0. `npm test` exit 0 (412 pass, 0 fail). `npm run build` exit 0. The repo has no lint or format script.
- Continuous integration at `f4810dd`: check run "Typecheck, test, and build" completed, success.
- Fix branch `claude/review-fixes-2026-12-11-0136` at `6b05f56`: `npm ci` exit 0. Typecheck exit 0. `npm test` exit 0 (414 pass, 0 fail). Build exit 0. `git diff --check` exit 0. CI on `6b05f56`: success.
- TDD: before each fix, the new tests failed. `tests/graph-canvas-style.test.ts` failed 2 of 2, and `tests/css-clips.test.ts` failed 2 of 2.
- Mutants: 16 sed mutants of the fixes, and each one fails the tests. Two first-round survivors were dead code (a bracket-depth guard and a list of at-rules with no box), so I removed that code.
- Live probe: I ran `wrangler dev` (local only) on the head build (port 3011) and the fix build (port 3012). Headless Chrome opened `/northeastern/computer-science-mscs-976b977119/explore` over the DevTools protocol, with `prefers-color-scheme` emulated. The results are in F1 and F2.
- `next dev` probe: 60 s at head (port 3013, telemetry off). Afterwards, `git checkout -- AGENTS.md` in the throwaway worktree.
- Overlap: `git merge-tree --write-tree` of the fix branch with the heads of #193, #176, #171, #167 and #157 exits 0 for each.
- Independent reviewer: not available, because this host has no Agent tool. In its place, the three line-level passes ran in forked contexts. Each kept finding has a probe or a mutant, and each rejected claim has its evidence line above. This substitution is weaker than a fresh-context reviewer.

## Not checked

- A full browser walk of the map after the fix (zoom, line focus, find). The probe checked colors, the handle border and the attribution only.
- Other XYFlow v13 changes in `@xyflow/system` 1.0.1, line by line.
- The `vinext` 1.4.8 and `@vinext/cloudflare` 1.5.1 runtime on a real Worker. Only the local `wrangler dev` ran.
- Live Worker behaviour after a deploy.
