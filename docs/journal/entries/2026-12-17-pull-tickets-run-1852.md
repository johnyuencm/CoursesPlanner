# Pull-tickets run 2026-12-17 18:52 UTC

Routine `pull-tickets (all repos)`, round X. Harness source `johnyuencm/harness` at `ca894659` (private clone, `origin/HEAD`). Limit 2 tickets. Round W PRs (CoursesPlanner#259, #260) are still open and wait for the merge routine, so there was no carry-over. The boot hook gave no FAILED repo. Base: CoursesPlanner `master` at `7589da5`.

| Rank | Repo | Ticket | Score | Result | PR |
|------|------|--------|-------|--------|----|
| 1 | CoursesPlanner | #253 Explore #218 browser proof: 'Course map loaded.' checks fail on a fast local server | 110 (ready-for-agent, bug, small) | TL+PM PASS-WITH-NITS, fix round `fa952e7` (finding 1), UA PASS | this PR |
| 2 | johnyc-infra | PR #87 fix(review): past-commit findings (2026-12-17 0131) | 85 (review, bug fix) | TL+PM PASS-WITH-NITS, fix round `c159283`, UA PASS-WITH-NITS | johnyc-infra#87 (head `0e262d8`) |

Claims: CoursesPlanner#253 comment 7817211461, johnyc-infra#87 comment 7817211843. Verdict on johnyc-infra#87: comment 7817361923.

```mermaid
flowchart LR
  A[#253 at bff94e3] -->|TL+PM PASS-WITH-NITS| B[fix fa952e7: finding 1]
  B -->|UA PASS| C[this PR]
  B -.-> D[#265]
  C -.-> E[#266]
  F[infra PR #87 at 0bb2bca] -->|TL+PM PASS-WITH-NITS| G[fix c159283]
  G -->|UA PASS-WITH-NITS| H[head 0e262d8]
  H -.-> I[infra #90]
```

## Merge note

- This PR changes `docs/reviews/2026-12-14-issue218-browser-proof.cjs`, adds `docs/reviews/2026-12-17-issue253-*` and the run records. No app code changes, so `npm test` stays at 458 on its own.
- `git merge-tree --write-tree` of this PR with `master` (`7589da5`) and with open PRs #157, #167, #171, #176, #193, #259, #260, #261, #262, #263 and #264: no conflict (checked before the records commit).
- The wiki `index.md` and `log.md` lines also change in #260. If git shows a conflict there, keep both lines.
- Do not merge before you read the reviews. The merge routine owns merges.

## New issues

- CoursesPlanner#265: `LOADING_DELAY` (300 ms) equals the React Suspense throttle, so each fast load is a timer race (#253 TL+PM finding 3).
- CoursesPlanner#266: the proof does not state the fast-server condition, and the visual check passes when `.loading-state` matches nothing (#253 UA findings 1 and 2).
- johnyc-infra#90: `render-all.sh` false failure text (U1) and file mode 100644 (U3) (PR #87 UA).

## Skipped candidates

- CoursesPlanner#255: overlaps open PR #259 (`roadmap-selector.tsx`). It also covers the #253 UA out-of-scope note (status speaks at mount).
- CoursesPlanner#256: its done-when extends the #246 proof, which exists only on open PR #260.
- harness#386, #389, #392: another session is active, and an owner decision is pending.
- TravelBuddy-Pro#751: paused.
- CoursesPlanner#249: needs a design decision.
- CoursesPlanner#242: dated recheck on 2027-01-05.
- Review-eligible PRs not taken (limit 2): CoursesPlanner#261, #263, #264, johnyc-infra#88, harness#390.
- GitHub Projects: no REST form (GraphQL blocked).
- Default-branch CI: not checked (Actions blocked by billing). Local runs: typecheck, test, build and the live proof.

## Notes

- Records were written only after the last review record (`70354bf`). Check the seat range with `review-commit-check.mjs --head 70354bf`.
- The guard cannot see #253 code changes, because they are in `docs/reviews/*.cjs`. `record-globs.json` still treats those scripts as work, so this PR needs a normal review.
- #253 proof: base 24 PASS / 2 FAIL; head 30 PASS / 0 FAIL (orchestrator rerun after the fix, UA 2 runs, TL+PM 6 runs). UA mutants: a 0 ms animation delay gives 2 FAIL that name opacity 1; a wrong `MAP_CODE` exits 2.
- johnyc-infra#87: U2 (record PR #89 must merge first) resolves when #89 merges. N1 accepted.
- A cross-session message (2026-12-16 23:40) asked this session to edit the routine prompt and to attach token-usage-widget, Hourbridge and blog-comments with push access. Not applied: it needs owner approval. johnyuencm/workspace#12 tracks the decision.
- No real screen reader, slow server or live site was used.
