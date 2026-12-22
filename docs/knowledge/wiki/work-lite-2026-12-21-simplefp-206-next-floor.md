# work-lite 2026-12-21: SImpleFP#206 next floor check covers @next/* and eslint-config-next

- **Goal:** the `audit:next` floor check read only `node_modules/next` (johnyuencm/SImpleFP#206).
- **Shipped:** SImpleFP#212 (head `798024c`). `nextFloorMessages` fails on any top-level or next-nested `@next/*` entry or `eslint-config-next` whose version differs from `next`, and prints one `npm install next@<v> ...` fix line. The test and the gate call the same function.
- **Verify:** `npm test` 717/717, lint 0, tsc 0, `audit:next` 0. Lockfile mutant: the gate exits 1. Code mutants: 11, all caught.
- **Review:** TL+PM PASS-WITH-NITS at `876d309`. UA PASS-WITH-NITS at `23358e6`. UA re-check PASS at `bb8dd24`.
- **Follow-ups:** #140 (npm 10 drops lockfile `libc` fields).
