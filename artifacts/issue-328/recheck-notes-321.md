## Notes for this recheck (from the #328 review)

These 5 items are low. They have no ticket of their own. Do them when this recheck runs, then delete this section.

1. **Close request in the pull request body (L2).** Recheck step 7 says: "ask in the pull request body to close the owner issue after the merge". Write this request in words. Do not put a close keyword before the issue number. A close keyword makes GitHub close the owner issue at the merge with no comment. The merge routine must still write the close comment that links the merged change.
2. **Commits that fail `npm run typecheck` (L4).** Commits `f443c09`, `83ead42`, `59a001c` and `73dc3ab` of #328 fail with TS7022 in test 8. Commit `fdc3545` fixes it. A squash merge removes these commits. If #328 merged with a merge commit, run `git bisect skip` on them.
3. **STOP line with no fix (UA328-6).** The `STOP` line names `docs/deploy.md`, but no section and no fix. If `npm run build` exits 0 and `STOP` shows, look for the Worker bundle in `.cloudflare/output`. If the build wrote it to a new folder, set `B` in the Evidence block to that folder. Also update the **Scope** line of `docs/security/audit-decisions.md` and the build bullet of `docs/deploy.md` "How it works".
4. **A second run can take #321 while the answers pull request is open.** Pull-tickets does not skip an issue that has an open pull request. When the recheck opens the answers pull request, assign #321 to the recheck agent and comment the pull request link on #321. Then a second run sees the claim and skips #321.
5. **No test checks the retry words of the `STOP` line.** Test 8 checks only "Check that npm run build exited 0.". Add a check that the `STOP` line and step 6 both allow one retry for a local cause.
