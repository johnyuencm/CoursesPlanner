---
reviewed_head_sha: 78f0f312d7ede9bc6c8b3ea631015aa6f101c217
---

# Review of #268: user advocate

- Issue: [#268](https://github.com/johnyuencm/CoursesPlanner/issues/268). `npm ci` fails on dependabot PR #263 with ERESOLVE.
- Branch: `claude/268-lockfile-vinext` = PR #263 head `2376a81` + commit `78f0f31` (one lockfile line).
- Baseline: master `1462b09`, in a temporary worktree with its own `npm ci`. I removed it after the run.
- Users: students who plan courses on https://coursesplanner.johnyc.com, and the operator who deploys it.
- Earlier seat: [tech lead and project manager](2026-12-17-issue268-tech_lead-project_manager.md), PASS-WITH-NITS.

## Verdict

**PASS-WITH-NITS.** For a student, the PR build and the master build behave the same. All checks give identical results, and the Explore screenshots are pixel-identical. The deploy path works with wrangler 4.173.1. The nits are operator text only. No finding is high or medium.

```text
student view   PR build ──┐
                          ├── same probe JSON, same pixels ── no user change
               master ────┘
operator view  npm ci: ERESOLVE ──(78f0f31)──> exit 0
               npm start / wrangler dev ── OK (new "use cf" banner)
               wrangler deploy --dry-run ── OK, gzip 988.80 KiB (+1.90 KiB)
               docs/deploy.md:13 ── still says vinext 1.4.8   <- nit
```

## Findings

| # | Severity | Finding | Evidence |
|---|----------|---------|----------|
| 1 | low | `docs/deploy.md:13` says "vinext 1.4.8". After this merge the pin is 1.4.9. The operator table says "Both pins are in package.json", so the text and the file disagree. The 2026-12-13 weekly tidy checks this exact match, so the next tidy will flag it. The earlier seat did not report it. | `grep -n "1.4.8" docs/deploy.md` gives line 13; `package.json` has `"vinext": "1.4.9"` |
| 2 | low | No PR for #268 is open yet. The operator cannot read the PR story ("supersedes #263, close #263 after merge, audit unchanged, audit-decisions update stays with #242"). This repeats tech lead and project manager finding 1. The #242 part is done: the evidence comment is on #242 (2026-12-17T22:00:42Z). | `gh api repos/johnyuencm/CoursesPlanner/pulls?state=open` lists #264, #263, #193, #176, #171, #167, #157 only |
| 3 | low | wrangler 4.173.1 prints a new "USE `cf`, THE CLOUDFLARE CLI" banner on every `wrangler` command, so also on `npm start`. 4.171.1 does not print it. It is noise only. It does not change behavior, and the banner itself says no install happens without approval. No doc change is necessary. `WRANGLER_HIDE_BANNER=true` hides it. | `grep -c 'USE `cf`'` on the wrangler log: PR 1, master 0 |

Information only, not a finding on #268: open PR #264 (`@cloudflare/vite-plugin` 2.0.3) also edits `package-lock.json`. It will need a rebase after #268 merges.

## Student view: live checks

I built each tree with `npm run build`. I ran each built Worker with `setsid npx wrangler dev --config dist/server/wrangler.json --ip 127.0.0.1` (PR on port 8831, master on port 8832). I used Playwright with Chromium at 1366x900. The two probe scripts take the base URL as an argument, so both builds get the same steps.

Program: `/northeastern/computer-science-mscs-976b977119`.

| Check | PR build | master | Same? |
|-------|----------|--------|-------|
| Overview `/` status, lucide icons, empty icons | 200, 15, 0 | 200, 15, 0 | yes |
| Courses status, icons, empty icons | 200, 71, 0 | 200, 71, 0 | yes |
| Planner status, icons, empty icons | 200, 54, 0 | 200, 54, 0 | yes |
| Pathways status, icons, empty icons | 200, 22, 0 | 200, 22, 0 | yes |
| Explore status, icons, empty icons | 200, 35, 0 | 200, 35, 0 | yes |
| Explore map, default scope: nodes, edges | 7, 7 ("7 courses. 7 relationships. Selected CS 5010, 6 in focus.") | same | yes |
| Explore map, "Entire program" scope: nodes, edges | 60, 63 | 60, 63 | yes |
| Zoom in button | `scale(1)` to `scale(1.25)`, label 100% to 125% | same | yes |
| Zoom out button | back to `scale(1)` | same | yes |
| Fit button | `scale(0.660156)` | same | yes |
| Pan with scrollbars, arrow keys, wheel (map at max zoom) | scroll 348,2777 to 388,2817 (keys) to 638,3067 (wheel) | same | yes |
| Drag and wheel on the React Flow pane | no viewport change (by design: `panOnDrag={false}`, `zoomOnScroll={false}` in `components/graph-canvas.tsx:153-154`) | same | yes |
| Ctrl+F | focus moves to `#graph-find` | same | yes |
| Find "5800", Enter | 1 result, status "1 of 1", summary "Selected CS 5800" | same | yes |
| Find with no match | "No matching courses. Try another code or title." | same | yes |
| Click a map card | summary "Selected IE 7275, 2 in focus." | same | yes |
| OS dark scheme | `.react-flow` class `react-flow light` (`forceColorMode="light"` still works in 13.1.0) | same | yes |
| Unknown course `/courses/zz-9999-not-a-course` | 404, "Page not found ... Pick a college and program", 1 link | same | yes |
| Console errors | 1: "Failed to load resource: ... 404" from the 404 document itself. No page errors. | same | yes |
| Explore screenshot | `cmp pr.png base.png`: identical bytes | | yes |

Result: `diff pr.json base.json` and `diff pr2.json base2.json` give no output. The bumps of `@xyflow/react` 13.1.0 and `lucide-react` 1.91.0 do not change what a student sees or does.

## Operator view

| Item | Result |
|------|--------|
| Problem solved? | Yes. Before `78f0f31`, `npm ci` failed with ERESOLVE (earlier seat). The seat build of the PR head passes. |
| `npm run build` | exit 0 on both trees. The same 3 `INEFFECTIVE_DYNAMIC_IMPORT` warnings on both, so no new build noise. |
| `npm start` (`wrangler dev --config dist/server/wrangler.json`) | Starts and serves 200 with wrangler 4.173.1. Only change: the `cf` banner (finding 3). |
| `npm run deploy` (`vinext-cloudflare deploy`) | Not run: it uploads to production. `npx vinext-cloudflare deploy --help` works. `npx wrangler deploy --config dist/server/wrangler.json --dry-run` exits 0: 837 asset files, bindings `env.ASSETS` only. |
| Upload size (Workers Free limit is 3 MiB gzip) | PR 12640.30 KiB / gzip 988.80 KiB. Master 12634.35 KiB / gzip 986.90 KiB. Change +1.90 KiB gzip. |
| `docs/deploy.md` steps | Unchanged and still correct (`npx wrangler login`, `npm run deploy`). Only the version text at line 13 is stale (finding 1). |
| Cost | No change. Same Worker, same bindings, Workers Free plan. |
| PR story | Not yet reviewable (finding 2). |

## Interaction design (Shneiderman and others)

The diff changes no screen code. It changes only `package.json` and `package-lock.json`. So I checked for regressions on the existing surfaces, not for new design.

- Consistency: same icons and labels on all five pages (icon counts equal).
- Shortcuts: Ctrl+F still focuses map find. Enter and Escape still work.
- Informative feedback: find status ("1 of 1") and the map summary update as before.
- Closure: selecting a find result or a card updates the "Selected ..." summary.
- Simple error handling: find with no match tells the user what to do. The unknown-course 404 links back to the picker.
- Easy reversal: Zoom out and Fit undo zoom. Escape clears find.
- Internal locus of control: map pan is by scrollbars and keys, as before. Drag on the pane does not move the map, by design.
- Short-term memory: the find placeholder shows the shortcut "(Ctrl+F)".
- Accessibility: the map frame keeps keyboard scroll (arrow keys moved it). The light theme stays forced in an OS dark scheme, so contrast is unchanged.

`designing-ux-mechanics` stress-walk: NOT RUN. Reason: no screen code changed, so there is no changed screen to configure. The A/B probe above replaces it: identical probe results and a pixel-identical screenshot against master. Checklist items N2, N3, L1, D1, A2: NOT TESTED for the same reason. No behavior differs from master, which earlier reviews cover.

## Commands

| Command | Where | Result |
|---------|-------|--------|
| `npm run build` | seat (PR) | exit 0, "Build complete." |
| `npm ci --no-audit --no-fund` then `npm run build` | temporary master worktree | exit 0, exit 0 |
| `setsid npx wrangler dev ... --port 8831` / `--port 8832` | seat / master | 200 on `/` |
| `node probe.cjs <base> <png>` and `node probe2.cjs <base>` (session scratchpad, not committed) | both | identical JSON |
| `cmp pr.png base.png` | scratchpad | identical |
| `npx wrangler deploy --config dist/server/wrangler.json --dry-run` | both | exit 0, gzip 988.80 / 986.90 KiB |
| `gh api repos/johnyuencm/CoursesPlanner/pulls?state=open` | GitHub | no #268 PR |
| `gh api repos/johnyuencm/CoursesPlanner/issues/242/comments` | GitHub | #263 recheck evidence present |

Cleanup: I stopped both Workers by process group (`kill -TERM -- -<pgid>`) and confirmed that no `workerd` process stayed. I removed the master worktree with `git worktree remove`. I deleted `dist .vinext .wrangler .next` in the seat. I did not run `npm ci` or `npm install` in the seat.

Not checked: the live production site (this PR is not deployed), a real `npm run deploy`, mobile viewports, and the upstream changelogs.
