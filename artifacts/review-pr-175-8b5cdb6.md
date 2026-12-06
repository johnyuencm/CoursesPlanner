---
reviewer: this agent, which did not write the PR
reviewed_head_sha: 8b5cdb65eaa1b8ef7635c7f08f586e34fcd17a0d
base_main: af68530
verdict: PASS
date: 2026-12-06
---

# Review of PR #175 at `8b5cdb6`

- Kind: fix (findings F1 to F7 of the 2026-12-06 1700 past-commit review).
- Verdict: PASS. No HIGH finding.
- Reviewer: this agent, read-only, before the merge. No subagent tool was available.

## Checked

- Scope: the diff `origin/master...8b5cdb6` (13 files) matches the PR table F1 to F7. It changes nothing else.
- F1: `readReadyRoadmap` throws "missing-programs" only for a published university. The fixture now writes `data/published.json`. The changed assertion is named in the PR body.
- F2: `courseRequirementIssue` picks an error before a warning. Both callers (plan card, add notice) use it. The semester filter stays on the plan card.
- F3: the scan from the end gives the same result as `/[.\s]+$/` for the test inputs.
- F4: README, `docs/deploy.md` and `wrangler.jsonc` comment now name `lib/not-found.ts`. The custom domain route is unchanged.
- F5, F6, F7: guard regex, type narrowing and one `PUBLISHED_FILE` (re-exported from `lib/snapshot-manifest.ts`, so old imports still work).
- Tests assert real behaviour (pill text, card text, add notice, HTTP status and body).
- No secret, no conflict marker, no generated file (the repo `AGENTS.md` lists none).

## Findings

- LOW: `tests/validation.test.ts` uses a fixed 500 ms wall-clock limit. It can flake on a slow runner. Issue #180.

## Not checked

- `npm start` (wrangler dev) and a browser walk of F2.
