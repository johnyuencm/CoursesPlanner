---
reviewed_head_sha: f7010cb2423b754f9abda0615e149a7ac74259bb
---

# PR #187 (issue #155): user advocate review

- Seat: user_advocate (last seat, 2-seat panel).
- Base: `be32359`. Head: `f7010cb`.
- Prior seat: tech_lead + project_manager, PASS (`artifacts/review-pr-187-f7010cb.md`).

## Verdict

**PASS.** No high or medium finding. Three low findings. None blocks the merge.

## Users and job

- Operator: runs `npm run catalog:refresh`, `tsx catalog-service/cli.ts --list-*` and the catalog service.
- App visitor: reads `/api/roadmaps`. This PR does not change the visitor surface.
- Job: after `programs.json` is lost, the operator sees the true cause and knows how to recover.

```
lost programs.json
      |
      v
published.json lists the university?
   | yes                                   | no
   v                                       v
"Program list is missing:            status file says discovery ready?
 data/catalogs/<id>/programs.json"      | yes                          | no
 CLI exit 1, service 404               v                              v
                               "Completed discovery is        queued (correct:
                                missing its program            discovery did not run)
                                directory", exit 1
```

## Live runs

All runs were in a scratch copy of the review copy (`scratchpad/r4/ua187`). The tracked files of the review copy did not change. No `next dev`.

### 1. Published university, lost list (the #155 case)

```
$ rm data/catalogs/northeastern/programs.json
$ npx tsx catalog-service/cli.ts --list-programs --university=northeastern
Program list is missing: data/catalogs/northeastern/programs.json
exit=1   (stdout 0 bytes; the text is on stderr)
$ npx tsx catalog-service/cli.ts --list-universities
Program list is missing: data/catalogs/northeastern/programs.json
exit=1
$ npx tsx catalog-service/cli.ts --roadmap=computer-science-mscs-976b977119 --university=northeastern
Program list is missing: data/catalogs/northeastern/programs.json
exit=1
```

Before this PR, `--list-*` used `readPrograms` and showed this case as an empty, queued list with exit 0 (diff of `catalog-service/roadmaps.ts:63-72`). That was a silent failure. Now the operator gets the cause, the file path and a non-zero exit.

### 2. Catalog service, same state

```
$ CATALOG_SERVICE_PORT=18987 npx tsx catalog-service/server.ts
GET /universities                      -> 404 {"error":"The program list (programs.json) is missing."}
GET /universities/northeastern/programs -> 404 {"error":"The program list (programs.json) is missing."}
GET /universities/northeastern/status   -> 404 {"error":"The program list (programs.json) is missing."}
server log (x3): Roadmap read failed: Program list is missing: data/catalogs/northeastern/programs.json
```

The body is short and public. The log names the file. This matches `docs/deploy.md:62`.

### 3. Recovery for case 1

`programs.json` is a tracked file. `git checkout -- data/catalogs/northeastern/programs.json` restored it. `--list-programs` then gave the full list, exit 0.

### 4. Unpublished crawl, lost list (the "stays queued" decision)

Setup: `data/published.json` set to `[]`. A `.roadmap-crawl-status.json` with `discoveryStatus: "ready"`. `programs.json` deleted.

```
$ npx tsx catalog-service/cli.ts --list-programs --university=northeastern
Completed discovery is missing its program directory
exit=1
$ npx tsx catalog-service/cli.ts --list-universities
Completed discovery is missing its program directory
exit=1
```

Then the documented recovery (`docs/deploy.md:67`):

```
$ rm data/catalogs/northeastern/.roadmap-crawl-status.json
$ npx tsx catalog-service/cli.ts --list-programs --university=northeastern
{ ... "programs": [], "status": { "status": "queued", "discoveryStatus": "queued" ... } }   exit=0
$ npm run catalog:refresh -- --crawl-roadmaps --limit=5 --university=northeastern
{ ... "programId": "three-year-program-advanced-degree-entrance-march-a9c5fd86fe", "status": "ready" } ...   exit=0
```

The recovery steps work as written.

## Findings

| # | Severity | Where | Finding |
|---|----------|-------|---------|
| L1 | low | `catalog-service/roadmaps.ts:56` | The unpublished-case text "Completed discovery is missing its program directory" names no university and no file. With `--list-universities`, the operator cannot see which university failed. The text gives no next step. The text is older than this PR (commit `5feabe7`), but the #155 decision (`docs/deploy.md:66`) now uses it as the operator's cause message. Today only `northeastern` is crawlable, so the effect is small. |
| L2 | low | `docs/deploy.md:62` | The "Published" bullet gives the cause but no recovery step. The unpublished bullet has one (`docs/deploy.md:67`). An operator must infer "restore the tracked file from git, or crawl again". |
| L3 | low | `catalog-service/server.ts:100-105` | `GET /universities` answers 404 for the whole list when one published list is lost. The body does not name the university; only the log does. Known, filed as #186 (prior seat C3). |

## Judgement on the asks

- **Text quality (published case):** plain, names the cause and the exact file, exit 1, stderr only. Good.
- **Text quality (unpublished case):** names the cause, but not the place (L1).
- **`docs/deploy.md` "Published snapshots":** usable. The decision, the reason, the recovery command and the revisit condition are all present. One recovery step is missing (L2).
- **"Unpublished stays queued" decision:** acceptable for the operator. The operator views read the crawl status and fail loudly (run 4). Only the app shows "queued", and the app cannot know better without crawl state (#127). An unpublished program has no visitors, so the visitor sees no false data.

## Interaction design (CLI and service text; no app UI changed)

The PR changes no GUI or app screen. The `designing-ux-mechanics` stress walk does not apply.

| Rule | Note |
|------|------|
| Consistency | One message for one cause across `--roadmap`, `--list-*`, build and log. Good. |
| Shortcuts | Not changed. `--university` filter still exists. |
| Informative feedback | Published case: file path shown. Unpublished case: no place shown (L1). |
| Closure | Non-zero exit and empty stdout. Scripts stop correctly. |
| Simple error handling | Recovery is one `git checkout` or one crawl. Docs give the crawl step only (L2). |
| Easy reversal | The command only reads. Nothing to reverse. |
| Locus of control | The operator decides how to recover. No prompt blocks. |
| Short-term memory | The path in the message removes the need to look it up. |
| Accessibility | Plain text on stderr. No color. TTY-safe. |

## Not checked

- `next dev` and the visitor `/api/roadmaps` path (out of scope by instruction).
- The Worker deploy path.
