# Activity log

- 2026-09-12 | decision | [[work-lite-2026-09-12-plan-backup]] | Added and verified local plan backup/restore on `codex/plan-backup`.
- 2026-11-19 | root-cause | [[work-lite-2026-11-19-127-build-tracked-only]] | Build read the ignored crawl status file; now only tracked files (PR #137).
- 2026-11-20 | decision | [[work-lite-2026-11-20-126-map-tier-text]] | Map-tier planner copy is tier-gated; corequisite note says "checked" (PR #142).
- 2026-11-19 | root-cause | [[work-lite-2026-11-19-140-catalog-loading]] | Planner showed the failure text during a normal load; now catalogBusy drives a loading state (PR #146).
- 2026-11-20 | root-cause | [[work-lite-2026-11-20-144-planner-cls]] | The board landed above the page text; a 100vh placeholder holds its space (PR #148).
- 2026-11-20 | decision | [[work-lite-2026-11-20-145-failure-state]] | Failure card: one plain sentence, role=alert, focus to h1 after Try again.
- 2026-11-21 | root-cause | [[work-lite-2026-11-21-136-roadmap-read-errors]] | Roadmap reads matched message prefixes; now one RoadmapReadError kind maps to status and text.
- 2026-11-21 | root-cause | [[work-lite-2026-11-21-151-lost-programs-json]] | A lost programs.json read as "queued"; data/published.json now tells lost from not discovered.
- 2026-12-02 | root-cause | [[work-lite-2026-12-02-139-reason-one-period]] | An unknown rule kept its catalog period inside a template; one helper strips it (#139).
- 2026-12-04 | root-cause | [[work-lite-2026-12-04-160-plan-issue-text]] | A plan issue joined the label and a reason that repeats it; issues now use one flat label (#160).
- 2026-11-21 | root-cause | [[work-lite-2026-11-21-147-load-scroll-focus]] | Focus left with the removed backup panel; a body overflow-x clip made scroll anchoring score as CLS.
- 2026-12-02 | root-cause | [[work-lite-2026-12-02-149-catalog-failure-focus]] | Courses and Explore had no h1 while the catalog was missing; the heading now stays, and the banner uses plain words (#149).
- 2026-11-27 | decision | [[work-lite-2026-11-27-138-map-tier-paths-text]] | Paths text is tier-gated: a Map-tier program gets no degree audit claim (branch fix/138-map-tier-paths-text).
- 2026-12-06 | decision | [[work-lite-2026-12-06-pr164-deps-review]] | Accept the full Dependabot group in #164; the next fix does not reach the vinext prod runtime (harness #262).
- 2026-12-06 | docs | docs/README.md | Weekly tidy: doc index added. `docs/ia.md` matches the static 404 in `lib/not-found.ts`. `docs/deploy.md` names vinext 1.4.7 and `@vinext/cloudflare` 1.5.0.
- 2026-12-07 | decision | [[work-lite-2026-12-07-155-lost-list-operator-view]] | Operator views read the list with readServedPrograms; an unpublished lost crawl stays queued in the app (PR #187).
- 2026-12-11 | root-cause | [[work-lite-2026-12-11-165-min-grade-clause]] | A grade floor after "(may be taken concurrently)" became its own unknown node; the parser now reads both orders (#165).
