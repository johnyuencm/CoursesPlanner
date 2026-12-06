# 2026-12-06 past-commit review 17:00 UTC

This run reviewed `master` from `d64d461b` to `af68530a`: the 12 PRs of the 2026-12-05 merge run.

Verdict: ship. The highest severity is MEDIUM.

- PR #175 fixes 7 findings: a queued university's roadmap said "missing" (F1), a blocked course showed only "Needs review" (F2), a quadratic regex, stale 404 docs, a weak CSS guard, a loose type and one repeated constant.
- PR #176 is the architecture Top: one served program-list read (stacked on #175).
- Issues: #177 (Map-tier Save notice text), #178 (failed refresh drops the tab cache). Comments on #162 (Explore h1 not prerendered), #170, and #151, #160, #166 (fixed but still open).

Record: `artifacts/reviews/2026-12-06-1700-past-commits-review.md`. Architecture page: `artifacts/architecture-2026-12-06-1700-past-commits.html`.
